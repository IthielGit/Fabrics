import { Editor, showSidebarPanel } from '@fabrics/editor'
import { EditorViewerToolbarLeft, EditorViewerToolbarRight } from '@shell/ViewerToolbar'
import { Calculator, Coins, History, ListChecks, MessageSquare, ScrollText } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ComponentType } from 'react'
import { Link, useParams } from 'react-router'
import HistoryPanel from '../components/editor/HistoryPanel'
import ControlsPanel from '../components/editor/ControlsPanel'
import MeasurementsPanel from '../components/editor/MeasurementsPanel'
import ProjectJournalPanel from '../components/editor/ProjectJournalPanel'
import DqePanel from '../components/pricing/DqePanel'
import GuideHost from '../components/guide/GuideHost'
import { useGuideStore } from '../stores/guideStore'
import Notice from '../components/editor/Notice'
import RescueBanner from '../components/editor/RescueBanner'
import { useAutosave } from '../components/editor/useAutosave'
import { useCollaboration } from '../components/editor/useCollaboration'
import { useComments } from '../components/editor/useComments'
import { usePendingRestore } from '../components/editor/usePendingRestore'
import { useProjectLoader } from '../components/editor/useProjectLoader'
import { commentsAvailable } from '../features/comments/commentsApi'
import { versionsAvailable } from '../features/versions/versionsApi'
import { useT } from '../i18n/useT'
import '../editor-host/bootstrap'
import type { WebXRFeature } from '../editor-host/PlanWebXR'
import PlanCommentsTab from '../editor-host/PlanCommentsTab'
import PlanNavbar, { CONTROLS_TAB_ID, METRES_TAB_ID } from '../editor-host/PlanNavbar'
import { planTabs, type PlanTab } from '../editor-host/planTabs'
import { usePlanThumbnail } from '../editor-host/usePlanThumbnail'
import { useWebXRInstalled } from '../editor-host/useWebXRInstalled'
import { EditorPage } from './lazyPages'
import { useAuthStore } from '../stores/authStore'
import { useEditorStore } from '../stores/editorStore'
import { useViewsStore } from '../stores/viewsStore'
import { setPlanFocusHost } from '../components/editor/warningActions'
import { showOnScenePlan } from '../editor-host/showOnPlan'
import { saveFromEditor, sceneForEditor, usePlanSceneSync } from '../editor-host/planSceneSync'
import { useDimensioningBridge } from '../editor-host/useDimensioningBridge'
import { useRoomAreaBridge } from '../editor-host/useRoomAreaBridge'

// Façades, coupes et planche : chargées quand on ouvre les Vues (lot Performance).
const ViewsScreen = lazy(() => import('../components/views/ViewsScreen'))

// Réalité virtuelle (A6) : chargée seulement quand le module WebXR est installé dans le projet.
const FabricsWebXRRuntime = lazy(() => import('../editor-host/PlanWebXR'))
const FabricsVrButton = lazy(() => import('../editor-host/PlanWebXR').then((m) => ({ default: m.FabricsVrButton })))


/** Panneau de Fabrics dans la barre latérale de Fabrics, ses couleurs claires passées en sombre. */
function fabricsPanel(Panel: ComponentType): ComponentType {
  return function FabricsPanel() {
    return (
      <div className="fabrics-on-dark h-full min-h-0 overflow-y-auto">
        <Panel />
      </div>
    )
  }
}

const ControlsTab = fabricsPanel(ControlsPanel)
const MetresTab = fabricsPanel(() => <MeasurementsPanel onOpenControls={() => showSidebarPanel(CONTROLS_TAB_ID)} />)
const HistoryTab = fabricsPanel(HistoryPanel)
const DqeTab = fabricsPanel(DqePanel)
const JournalTab = fabricsPanel(ProjectJournalPanel)

/**
 * Éditeur de Fabrics sur un projet Plan (M19 A2, `/p/:id/fabrics`). Le projet est ouvert dans
 * `editorStore` comme dans l'ancien éditeur : sa scène vit dans le `Y.Doc` (local ou partagé), d'où
 * l'enregistrement automatique, la collaboration, les versions et les commentaires. Les échanges entre
 * l'éditeur et cette scène passent par `planSceneSync.ts` (un seul historique, un seul enregistrement).
 */
export default function PlanEditorPage({ isOwner = true }: { isOwner?: boolean }) {
  const t = useT()
  const { projectId } = useParams()
  const userId = useAuthStore((state) => state.user?.id ?? null)
  useAutosave()

  useEffect(() => {
    document.body.classList.add('dark', 'editor-tokens')
    return () => document.body.classList.remove('dark', 'editor-tokens')
  }, [])
  // Un guide ouvert ne revient pas quand on rouvre l'éditeur (par exemple après la bibliothèque de prix).
  useEffect(() => () => useGuideStore.getState().closeGuide(), [])

  // Un projet Visuel ouvert à cette adresse garde son éditeur (`not-plan`).
  const loadState = useProjectLoader(projectId, { planOnly: true })
  const ready = loadState === 'ready'

  // Collaboration, restauration d'une version, commentaires : comme dans l'ancien éditeur.
  useCollaboration(projectId, ready)
  usePendingRestore(projectId, ready)
  useComments(projectId, ready)
  // Cotation de Fabrics ↔ plan de Fabrics ; « Voir sur le plan » cadre la vue de Fabrics (2026-11-30).
  useDimensioningBridge(ready)
  useRoomAreaBridge(ready)
  useEffect(() => (ready ? setPlanFocusHost(showOnScenePlan) : undefined), [ready])
  const handleThumbnail = usePlanThumbnail(projectId, ready)
  const viewsOpen = useViewsStore((state) => state.open)
  const webXRInstalled = useWebXRInstalled()
  const [vr, setVr] = useState<WebXRFeature | null>(null)

  // Un seul historique et un seul enregistrement : chaque geste est écrit dans la scène du projet,
  // annuler / rétablir passent par l'historique de la scène (M24 bis U7).
  usePlanSceneSync(ready)
  const handleLoad = useCallback(async () => sceneForEditor(), [])

  const signedIn = userId !== null
  const cloud = signedIn && versionsAvailable() && commentsAvailable()
  const sidebarTabs = useMemo<PlanTab[]>(() => {
    const tabs: PlanTab[] = [
      {
        id: METRES_TAB_ID,
        label: t('planEditor.tabMetres'),
        icon: <Calculator className="h-5 w-5" />,
        mobileIcon: <Calculator className="h-5 w-5" />,
        component: MetresTab,
      },
      {
        id: CONTROLS_TAB_ID,
        label: t('planEditor.tabControls'),
        icon: <ListChecks className="h-5 w-5" />,
        mobileIcon: <ListChecks className="h-5 w-5" />,
        component: ControlsTab,
      },
      {
        id: 'fabrics-dqe',
        label: t('planEditor.tabDqe'),
        icon: <Coins className="h-5 w-5" />,
        mobileIcon: <Coins className="h-5 w-5" />,
        component: DqeTab,
      },
    ]
    if (cloud) {
      tabs.push(
        {
          id: 'fabrics-comments',
          label: t('planEditor.tabComments'),
          icon: <MessageSquare className="h-5 w-5" />,
          mobileIcon: <MessageSquare className="h-5 w-5" />,
          component: PlanCommentsTab,
        },
        {
          id: 'fabrics-history',
          label: t('planEditor.tabHistory'),
          icon: <History className="h-5 w-5" />,
          mobileIcon: <History className="h-5 w-5" />,
          component: HistoryTab,
        },
      )
      if (isOwner) {
        tabs.push({
          id: 'fabrics-journal',
          label: t('planEditor.tabJournal'),
          icon: <ScrollText className="h-5 w-5" />,
          mobileIcon: <ScrollText className="h-5 w-5" />,
          component: JournalTab,
        })
      }
    }
    const { leading, trailing } = planTabs(t)
    return [...leading, ...tabs, ...trailing]
  }, [t, cloud, isOwner])

  const projectName = useEditorStore((state) => state.project?.name ?? '')

  if (loadState === 'loading') {
    return <p className="editor-shell p-8 text-muted-foreground">{t('common.loading')}</p>
  }
  // Un projet Visuel garde son éditeur (Konva) : même adresse `/p/:id` pour tous les projets.
  if (loadState === 'not-plan') return <EditorPage isOwner={isOwner} />
  if (loadState !== 'ready') {
    return (
      <main className="editor-shell p-8">
        <h1 className="text-lg font-semibold">{t('planEditor.unavailableTitle')}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {loadState === 'duplicate-ids'
            ? t('planEditor.duplicateIds')
            : loadState === 'error'
              ? t('planEditor.loadError')
              : t('planEditor.notFound')}
        </p>
        <Link to="/" className="mt-4 inline-block text-sm underline">
          {t('auth.backToHome')}
        </Link>
      </main>
    )
  }

  return (
    <div className="dark editor-tokens relative h-screen w-screen">
      <Editor
        layoutVersion="v2"
        navbarSlot={<PlanNavbar isOwner={isOwner} />}
        projectId={projectId}
        projectName={projectName}
        sidebarTabs={sidebarTabs}
        viewerToolbarLeft={<EditorViewerToolbarLeft />}
        viewerToolbarRight={
          <EditorViewerToolbarRight
            vrLabel={t('planEditor.enterVr')}
            vrButton={
              vr ? (
                <Suspense fallback={null}>
                  <FabricsVrButton feature={vr} />
                </Suspense>
              ) : null
            }
          />
        }
        immersive={vr?.session ? vr.immersive : undefined}
        onLoad={handleLoad}
        onSave={saveFromEditor}
        onThumbnailCapture={handleThumbnail}
      />
      {webXRInstalled && (
        <Suspense fallback={null}>
          <FabricsWebXRRuntime onFeature={setVr} />
        </Suspense>
      )}
      {viewsOpen && (
        <Suspense fallback={null}>
          <ViewsScreen />
        </Suspense>
      )}
      {/* Guide pas à pas (« Me guider », mise en route du DQE) : flotte au-dessus du plan sans le bloquer. */}
      <GuideHost />
      {/* Messages de Fabrics (enregistrement, export, versions) par-dessus l'éditeur. */}
      <div className="pointer-events-none absolute inset-x-0 top-14 z-50 [&>*]:pointer-events-auto">
        <Notice />
        <RescueBanner />
      </div>
    </div>
  )
}
