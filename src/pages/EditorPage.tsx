import RescueBanner from '../components/editor/RescueBanner'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import EditorHeader from '../components/editor/EditorHeader'
import EditorStage from '../components/editor/EditorStage'
import MiniMap from '../components/editor/MiniMap'
import ScrollBars from '../components/editor/ScrollBars'
import Notice from '../components/editor/Notice'
import ShortcutsDialog from '../components/editor/ShortcutsDialog'
import SidePanel from '../components/editor/SidePanel'
import ToolHint from '../components/editor/ToolHint'
import Toolbar from '../components/editor/Toolbar'
import { useAutosave } from '../components/editor/useAutosave'
import { useCollaboration } from '../components/editor/useCollaboration'
import { useComments } from '../components/editor/useComments'
import { useEditorShortcuts } from '../components/editor/useEditorShortcuts'
import { usePendingRestore } from '../components/editor/usePendingRestore'
import { useProjectLoader } from '../components/editor/useProjectLoader'
import ZoomControls from '../components/editor/ZoomControls'
import { t } from '../i18n/t'

interface EditorPageProps {
  /** Faux pour un éditeur invité : il n'a pas le bouton « Partager ». */
  isOwner?: boolean
}

export default function EditorPage({ isOwner = true }: EditorPageProps) {
  const { projectId } = useParams()
  useEditorShortcuts()
  useAutosave()
  // M19 A4 : l'éditeur Visuel porte les couleurs de Fabrics (thème sombre) ; sur <body> aussi, pour les
  // menus et fenêtres affichés hors de la page.
  useEffect(() => {
    const classes = ['dark', 'editor-tokens', 'fabrics-on-dark']
    document.body.classList.add(...classes)
    return () => document.body.classList.remove(...classes)
  }, [])
  // Les projets ne sont lus qu'une fois la session connue (local ou compte), et relus si le compte change.
  const loadState = useProjectLoader(projectId)

  // M14 : collaboration temps réel une fois le projet chargé (sans effet en mode local).
  useCollaboration(projectId, loadState === 'ready')
  // M15 : restauration demandée depuis l'aperçu d'une version.
  usePendingRestore(projectId, loadState === 'ready')
  // M16 : commentaires du projet (avec un compte connecté).
  useComments(projectId, loadState === 'ready')

  if (loadState === 'loading') {
    return <p className="editor-shell p-8 text-muted-foreground">{t('common.loading')}</p>
  }

  if (loadState !== 'ready') {
    return (
      <main className="editor-shell p-8">
        <h1 className="text-2xl font-bold">{t('editor.notFoundTitle')}</h1>
        <p className="mt-2 text-muted-foreground">
          {loadState === 'error' || loadState === 'duplicate-ids' ? t('editor.loadError') : t('editor.notFoundText')}
        </p>
        <Link to="/" className="mt-4 inline-block underline">
          {t('editor.backToHome')}
        </Link>
      </main>
    )
  }

  return (
    <div className="fabrics-on-dark editor-tokens dark flex h-screen w-screen flex-col overflow-hidden bg-white text-slate-900">
      <EditorHeader isOwner={isOwner} />
      <div className="flex min-h-0 flex-1">
        {/* M15 bis : rail d'outils collé au bord gauche, hors du canevas. */}
        <Toolbar />
        {/* @container : les barres du bas se rangent selon la largeur du plan (M15 bis, lot D). */}
        <div className="@container relative min-w-0 flex-1">
          <EditorStage />
          <ZoomControls />
          <MiniMap />
          <ScrollBars />
          <Notice />
          <div className="pointer-events-auto absolute inset-x-0 top-14 z-20">
            <RescueBanner />
          </div>
          <ToolHint />
        </div>
        <SidePanel />
      </div>
      <ShortcutsDialog />
    </div>
  )
}
