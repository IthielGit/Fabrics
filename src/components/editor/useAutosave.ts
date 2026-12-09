import { useEffect } from 'react'
import { markProjectSaved } from '../../features/collab/collabSession'
import { createAutosaver } from '../../features/persistence/autosave'
import { dropRescueCopy, keepRescueCopy, saveErrorReason } from '../../features/persistence/rescue'
import { useSaveRecoveryStore } from '../../stores/saveRecoveryStore'
import { repository } from '../../features/persistence/repository'
import { useCollabStore } from '../../stores/collabStore'
import { useEditorStore } from '../../stores/editorStore'
import { planExportExtent } from '../../features/export/bounds'
import { captureThumbnail, onThumbnailCaptured } from './thumbnail'

const AUTOSAVE_DELAY_MS = 1000

/** Écritures à faire juste avant d'enregistrer en partant (geste de l'éditeur du plan pas encore écrit). */
const beforeFlush = new Set<() => void>()

/** Fait passer `write` avant chaque enregistrement immédiat (onglet caché ou fermé). Rend la fonction qui le retire. */
export function onBeforeAutosaveFlush(write: () => void): () => void {
  beforeFlush.add(write)
  return () => {
    beforeFlush.delete(write)
  }
}

/** Enregistre le projet ouvert 1 seconde après la dernière modification, et à la fermeture de l'onglet. */
export function useAutosave() {
  useEffect(() => {
    const autosaver = createAutosaver({
      delayMs: AUTOSAVE_DELAY_MS,
      save: async (project) => {
        // Miniature régénérée à chaque sauvegarde ; si la capture échoue, on garde l'ancienne.
        // Pour un plan, la miniature cadre le dessin (et non la page, presque vide autour).
        const extent = project.kind === 'plan' ? planExportExtent(project.document.elements) : null
        const thumbnail = captureThumbnail(project.document.page, extent ?? undefined) ?? project.thumbnail
        const result = await repository.save({ ...project, thumbnail })
        // Lot F : la salle note l'heure serveur de l'enregistrement (voir `CollabBinding.start`).
        if (result?.updatedAt) markProjectSaved(project.id, result.updatedAt)
        // Enregistré : plus besoin de la copie de secours ni du message.
        if (useSaveRecoveryStore.getState().failed?.id === project.id) {
          useSaveRecoveryStore.getState().clear()
          void dropRescueCopy(project.id).catch(() => {})
        }
      },
      onStatus: (status) => useEditorStore.getState().setSaveStatus(status),
      // Refus (droits, données) : copie gardée sur l'appareil, message avec « Réessayer » (D24-8).
      onError: (project, error) => {
        console.error('Enregistrement refusé', error)
        void keepRescueCopy(project).catch(() => {})
        useSaveRecoveryStore.getState().setFailure(saveErrorReason(error), project, () => autosaver.retry())
      },
    })

    // Lot F : une modification venue d'une autre personne n'est enregistrée que par l'enregistreur
    // désigné (voir `saveLeader.ts`) ; on retient qu'on l'a laissée passer, pour la reprendre si
    // l'enregistreur quitte la salle.
    let skippedForLeader = false

    // `revision` repasse à 0 à l'ouverture d'un projet : seules les vraies modifications comptent.
    const unsubscribe = useEditorStore.subscribe((state, previous) => {
      // Projet Plan : la scène (seule enregistrée) est mise à jour juste après la vue, sans nouvelle
      // révision ; on reprogramme alors avec la scène à jour (M19 A2, éditeur de Fabrics).
      const changed = state.revision !== previous.revision || state.project?.scene !== previous.project?.scene
      if (changed && state.revision > 0 && state.project) {
        const fromPeer = state.remoteRevision === state.revision
        if (fromPeer && !useCollabStore.getState().saveLeader) {
          skippedForLeader = true
          return
        }
        skippedForLeader = false
        autosaver.schedule(state.project)
      }
    })

    const unsubscribeCollab = useCollabStore.subscribe((state, previous) => {
      const project = useEditorStore.getState().project
      if (!project) return
      const becameLeader = state.saveLeader && !previous.saveLeader && skippedForLeader
      // Reconnexion après une coupure : on enregistre l'état fusionné sans attendre une modification.
      if (becameLeader || state.reconnections !== previous.reconnections) {
        skippedForLeader = false
        autosaver.schedule(project)
      }
    })

    // Un plan ouvert sans miniature (maison d'exemple, ancien projet) en reçoit une, sans attendre une modification.
    let missingTimer: ReturnType<typeof setTimeout> | undefined
    const unsubscribeOpen = useEditorStore.subscribe((state, previous) => {
      if (state.project?.id === previous.project?.id) return
      clearTimeout(missingTimer)
      const opened = state.project
      if (opened && opened.kind === 'plan' && !opened.thumbnail && opened.document.elements.length > 0) {
        missingTimer = setTimeout(() => {
          const current = useEditorStore.getState().project
          if (current && current.id === opened.id && !current.thumbnail) autosaver.schedule(current)
        }, 600)
      }
    })

    // Nouvelle photo de l'éditeur de Fabrics : on l'enregistre avec le projet.
    const unsubscribeCaptured = onThumbnailCaptured(() => {
      const current = useEditorStore.getState().project
      if (current) autosaver.schedule(current)
    })

    const flushNow = () => {
      for (const write of beforeFlush) write()
      void autosaver.flush()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushNow()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flushNow)

    return () => {
      unsubscribe()
      unsubscribeCollab()
      unsubscribeOpen()
      unsubscribeCaptured()
      clearTimeout(missingTimer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flushNow)
      flushNow() // quitter l'éditeur : on n'attend pas la seconde
    }
  }, [])
}
