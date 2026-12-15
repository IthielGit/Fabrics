import { useEffect } from 'react'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { CollabBinding, type CollabHost } from '../../features/collab/collabBinding'
import { SceneBinding } from '../../features/scene/sceneBinding'
import { collabProtocols, collabRoomBase } from '../../features/collab/collabUrl'
import { setCollabSession } from '../../features/collab/collabSession'
import { listPeers, MAX_SELECTION, reconnectNoticeId, uniqueUsers, userFromAccount } from '../../features/collab/presence'
import { isSaveLeader } from '../../features/collab/saveLeader'
import { t } from '../../i18n/t'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../stores/authStore'
import { useCollabStore } from '../../stores/collabStore'
import { setCollabHistory, setSharedPlanBinding, useEditorStore } from '../../stores/editorStore'
import { getActivePlanLevelId, onPlanLevelChange } from '../../editor-host/planLevel'

const ROOM_BASE = collabRoomBase(import.meta.env.VITE_COLLAB_URL as string | undefined)

/** Vrai si un serveur temps réel est configuré (`VITE_COLLAB_URL`) et Supabase disponible. */
export function isCollaborationConfigured(): boolean {
  return ROOM_BASE !== null && supabase !== null
}

/** Attente maximale entre deux tentatives de reconnexion (serveur injoignable ou accès refusé). */
const MAX_BACKOFF_MS = 30_000

/**
 * UX-03 : `y-websocket` coupe la connexion s'il ne reçoit rien pendant 30 s. Notre serveur ne renvoie
 * ni la présence ni les mises à jour à leur auteur : une personne seule sur son plan ne recevait donc
 * plus rien après la synchronisation, et la connexion tombait toutes les ~30 s (témoin « Hors ligne »
 * en pleine saisie). Toutes les 15 s, on redemande l'état du serveur (étape 1) : il répond toujours
 * (étape 2, presque vide), ce qui garde la connexion vivante.
 */
const RESYNC_INTERVAL_MS = 15_000

/** Délai minimal entre deux envois de présence (curseur, sélection) : ~16 par seconde. */
const PRESENCE_INTERVAL_MS = 60

/**
 * Collaboration temps réel (M14, lot D) : relie le projet ouvert au serveur, si une personne est
 * connectée et que `VITE_COLLAB_URL` est renseigné. Sans serveur, l'éditeur fonctionne comme avant.
 */
export function useCollaboration(projectId: string | undefined, ready: boolean) {
  const userId = useAuthStore((state) => state.user?.id ?? null)

  useEffect(() => {
    if (!ROOM_BASE || !supabase || !userId || !projectId || !ready) return
    const client = supabase
    const roomBase = ROOM_BASE
    const collab = useCollabStore.getState()
    let disposed = false
    let provider: WebsocketProvider | null = null
    let binding: CollabBinding | SceneBinding | null = null
    let unsubscribeEditor: (() => void) | null = null
    let stopPresence: (() => void) | null = null
    const ydoc = new Y.Doc()
    collab.setStatus('connecting')

    // Le jeton Supabase change toutes les heures : chaque reconnexion doit envoyer le jeton du moment.
    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      if (provider && session) provider.protocols = collabProtocols(session.access_token)
    })

    void client.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token
      if (disposed) return
      if (!token) {
        collab.setStatus('offline')
        return
      }

      const editor = useEditorStore
      const host: CollabHost = {
        getDocument: () => editor.getState().project?.document ?? null,
        isLiveEditing: () => editor.getState().liveEditing,
        applyRemoteDocument: (document, fromPeer) => editor.getState().applyRemoteDocument(document, fromPeer),
        getSavedAt: () => editor.getState().project?.updatedAt ?? null,
        onHistoryChange: (canUndo, canRedo) => useCollabStore.getState().setHistory(canUndo, canRedo),
      }
      // M18 (lot E) : un projet Plan partage sa scène Fabrics ; un projet Visuel, son document.
      const isPlan = editor.getState().project?.kind === 'plan'
      const shared = isPlan
        ? new SceneBinding(ydoc, {
            getDocument: host.getDocument,
            applyRemoteDocument: host.applyRemoteDocument,
            getSavedAt: host.getSavedAt,
            onHistoryChange: host.onHistoryChange,
            getScene: () => editor.getState().project?.scene ?? null,
            onSceneChanged: (scene) => {
              const project = editor.getState().project
              if (project && project.scene !== scene) editor.setState({ project: { ...project, scene } })
            },
          })
        : null
      const current = shared ?? new CollabBinding(ydoc, host)
      binding = current

      // Projet Visuel : chaque modification de l'éditeur (ou la fin d'un geste) part vers le document
      // partagé. Projet Plan : c'est l'éditeur du plan qui écrit sa scène (`setSharedPlanBinding`).
      if (current instanceof CollabBinding) {
        const visual = current
        unsubscribeEditor = editor.subscribe((state, previous) => {
          if (state.project?.document !== previous.project?.document || state.liveEditing !== previous.liveEditing) {
            visual.localChanged()
          }
        })
      }

      const ws = new WebsocketProvider(roomBase, projectId, ydoc, {
        protocols: collabProtocols(token),
        disableBc: true,
        maxBackoffTime: MAX_BACKOFF_MS,
        resyncInterval: RESYNC_INTERVAL_MS,
      })
      provider = ws
      stopPresence = startPresence(ws, userId)

      // « Connexion… » au premier essai seulement ; après un échec on reste « Hors ligne »
      // (les nouvelles tentatives sont automatiques), et « En direct » une fois synchronisé.
      // Lot F : après une coupure, Yjs fusionne tout seul ce qui a été fait de part et d'autre ;
      // on prévient la personne et on force un enregistrement (voir `useAutosave`).
      let wasOffline = false
      const goOffline = () => {
        if (current.started) wasOffline = true
        useCollabStore.getState().setStatus('offline')
      }
      ws.on('connection-close', goOffline)
      ws.on('status', ({ status }) => {
        if (status === 'disconnected') goOffline()
      })
      ws.on('sync', (synced: boolean) => {
        if (!synced) return
        if (!current.started) {
          current.start()
          if (!current.started) return
          if (current instanceof SceneBinding) setSharedPlanBinding(current)
          setCollabHistory({ undo: () => current.undo(), redo: () => current.redo() })
          setCollabSession({ projectId, markSaved: (savedAt) => current.markSaved(savedAt) })
          useCollabStore.getState().setActive(true)
        } else if (wasOffline) {
          wasOffline = false
          // B3 : pas de bandeau « Connexion retrouvée » ; le message de fusion seulement à plusieurs.
          const noticeId = reconnectNoticeId(uniqueUsers(useCollabStore.getState().peers, userId).length)
          if (noticeId) useEditorStore.getState().setNotice(t(noticeId), 'success')
          useCollabStore.getState().markReconnected()
        }
        useCollabStore.getState().setStatus('live')
      })
    })

    return () => {
      disposed = true
      authListener.subscription.unsubscribe()
      unsubscribeEditor?.()
      stopPresence?.()
      const wasShared = binding instanceof SceneBinding && binding.started
      if (binding?.started) setCollabHistory(null)
      setCollabSession(null)
      binding?.destroy()
      // Projet Plan : retour à une scène locale (le projet reste ouvert ou va se fermer).
      if (wasShared && useEditorStore.getState().project) setSharedPlanBinding(null)
      provider?.destroy()
      ydoc.destroy()
      useCollabStore.getState().reset()
    }
  }, [projectId, ready, userId])
}

/**
 * Présence (lot E) : publie qui je suis, où est ma souris et ce que je sélectionne, et range dans
 * `collabStore` les autres connexions. Renvoie la fonction qui arrête tout.
 */
function startPresence(provider: WebsocketProvider, userId: string): () => void {
  const awareness = provider.awareness
  const account = useAuthStore.getState().user
  const me = account && account.id === userId ? userFromAccount(account, t('presence.anonymous')) : null
  if (!me) return () => {}

  const publish = () => {
    const editor = useEditorStore.getState()
    awareness.setLocalState({
      user: me,
      cursor: useCollabStore.getState().localCursor,
      levelId: editor.project?.kind === 'plan' ? getActivePlanLevelId() : null,
      selection: editor.selectedIds.slice(0, MAX_SELECTION),
    })
  }

  // Au plus un envoi toutes les 60 ms ; le dernier état est toujours envoyé (fin de limite).
  let timer: ReturnType<typeof setTimeout> | null = null
  const schedule = () => {
    if (timer) return
    timer = setTimeout(() => {
      timer = null
      publish()
    }, PRESENCE_INTERVAL_MS)
  }

  const refreshPeers = () => {
    const states = awareness.getStates()
    const collab = useCollabStore.getState()
    collab.setPeers(listPeers(states, awareness.clientID))
    collab.setSaveLeader(isSaveLeader(awareness.clientID, states.keys()))
  }
  awareness.on('change', refreshPeers)
  publish()
  refreshPeers()

  const unsubscribeEditor = useEditorStore.subscribe((state, previous) => {
    if (state.selectedIds !== previous.selectedIds) schedule()
  })
  const unsubscribeLevel = onPlanLevelChange(schedule)
  const unsubscribeCursor = useCollabStore.subscribe((state, previous) => {
    if (state.localCursor !== previous.localCursor) schedule()
  })

  return () => {
    unsubscribeEditor()
    unsubscribeLevel()
    unsubscribeCursor()
    awareness.off('change', refreshPeers)
    if (timer) clearTimeout(timer)
    awareness.setLocalState(null)
  }
}
