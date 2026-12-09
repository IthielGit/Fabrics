import Konva from 'konva'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Ellipse, Layer, Line, Rect, Stage } from 'react-konva'
import {
  createEllipseElement,
  createLineElement,
  createRectElement,
  createTextElement,
  defaultFontSize,
  defaultShapeSize,
  defaultStrokeWidth,
  nextElementName,
} from '../../features/documents/elements'
import { drawOrder } from '../../features/documents/layers'
import { boxesIntersect, distance, normalizeBox, type Box } from '../../features/geometry/box'
import { panView, wheelAction } from '../../features/geometry/navigation'
import { screenToDocument, zoomAtPoint, type Point } from '../../features/geometry/viewport'
import { pxPerUnit } from '../../features/units/scale'
import { t } from '../../i18n/t'
import { useEditorStore } from '../../stores/editorStore'
import AlignmentGuides from './AlignmentGuides'
import ElementNode from './ElementNode'
import { importImageFiles } from './importImages'
import { isTypingTarget } from './isTypingTarget'
import SelectionTransformer from './SelectionTransformer'
import TextEditorOverlay from './TextEditorOverlay'
import { setThumbnailStage } from './thumbnail'
import ChangesLayer from './ChangesLayer'
import CommentComposerOverlay from './CommentComposerOverlay'
import CommentPinsLayer, { COMMENT_PIN_NAME } from './CommentPinsLayer'
import PresenceLayer from './PresenceLayer'
import { commentTargetAt } from '../../features/comments/commentTarget'
import { useCommentsStore } from '../../stores/commentsStore'
import { useCollabStore } from '../../stores/collabStore'
import { useContainerSize } from './useContainerSize'
import { useElementInteractions } from './useElementInteractions'
import { usePanDrag } from './usePanDrag'
import { useTouchGestures } from './useTouchGestures'

// Seul le bouton gauche déplace un élément : le bouton du milieu sert à déplacer la vue.
Konva.dragButtons = [0]

/** Marge de visée (pixels écran) de l'outil « Commenter » autour des éléments fins. */
const COMMENT_HIT_TOLERANCE_PX = 8
/** En dessous de cette taille (px écran), un tracé ou une sélection est un simple clic. */
const MIN_DRAG_PX = 4

type PointerEvent = Konva.KonvaEventObject<MouseEvent | TouchEvent>

interface Gesture {
  start: Point
  current: Point
  /** Maj enfoncée au départ : le rectangle de sélection s'ajoute à la sélection existante. */
  additive: boolean
}

interface EditorStageProps {
  /** Lecture seule (page de partage) : on peut déplacer la vue et zoomer, mais rien ne se sélectionne ni ne se modifie. */
  readOnly?: boolean
  /** Lecture seule d'un membre (M16, lot D) : épingles visibles et outil « Commenter » permis. */
  showComments?: boolean
}

/**
 * Canevas de l'éditeur Visuel (Konva) : formes, textes, images et commentaires. Depuis M24 bis (U6),
 * Konva ne dessine plus les plans : ils ont leur éditeur 2D, et leurs exports partent du dessin des vues.
 */
export default function EditorStage({ readOnly = false, showComments = false }: EditorStageProps) {
  // Épingles et bulle de saisie : dans l'éditeur, et sur la page en lecture seule d'un membre (pas sur le lien public).
  const commentsVisible = !readOnly || showComments
  const project = useEditorStore((state) => state.project)
  const zoom = useEditorStore((state) => state.zoom)
  const stagePosition = useEditorStore((state) => state.stagePosition)
  const activeTool = useEditorStore((state) => state.activeTool)
  const setView = useEditorStore((state) => state.setView)
  const setViewportSize = useEditorStore((state) => state.setViewportSize)
  const fitView = useEditorStore((state) => state.fitView)
  const addElement = useEditorStore((state) => state.addElement)
  const setTool = useEditorStore((state) => state.setTool)
  const setSelection = useEditorStore((state) => state.setSelection)
  const editingTextId = useEditorStore((state) => state.editingTextId)
  const startEditingText = useEditorStore((state) => state.startEditingText)
  const commitTextEdit = useEditorStore((state) => state.commitTextEdit)
  const stopEditingText = useEditorStore((state) => state.stopEditingText)
  const elementHandlers = useElementInteractions()
  const commentPeople = useCommentsStore((state) => state.people)
  const { ref: containerRef, size } = useContainerSize<HTMLDivElement>()
  const [spaceDown, setSpaceDown] = useState(false)
  const panDrag = usePanDrag()
  // Tracé d'une forme (outils rectangle / ellipse)
  const [draft, setDraft] = useState<Gesture | null>(null)
  // Rectangle de sélection (outil Sélection)
  const [band, setBand] = useState<Gesture | null>(null)
  const fittedProjectId = useRef<string | null>(null)

  const projectId = project?.id ?? null
  // Pixels écran par unité du document (les hooks ci-dessous doivent précéder le `return` anticipé).
  const unitScale = pxPerUnit(project?.document.unit ?? 'px')
  // Tablette : deux doigts = déplacer et zoomer ; le tracé d'un seul doigt en cours est abandonné.
  const cancelGestures = useCallback(() => {
    setDraft(null)
    setBand(null)
  }, [])
  useTouchGestures(containerRef, unitScale, cancelGestures)
  const scale = zoom * unitScale
  // Formes tracées au glisser (rectangle, ellipse, ligne, texte).
  const drawing =
    activeTool === 'rect' ||
    activeTool === 'ellipse' ||
    activeTool === 'line' ||
    activeTool === 'text'
  const selecting = activeTool === 'select' && !spaceDown && !readOnly

  // Communique la taille de la zone au store, et ajuste la page à l'écran à l'ouverture.
  useEffect(() => {
    setViewportSize(size)
    if (projectId && size.width > 0 && fittedProjectId.current !== projectId) {
      fittedProjectId.current = projectId
      fitView()
    }
  }, [size, projectId, setViewportSize, fitView])

  // Quitter l'outil « Commenter » ferme la bulle de saisie en cours (M16).
  useEffect(() => {
    if (activeTool !== 'comment') useCommentsStore.getState().closeDraft()
  }, [activeTool])

  // Espace + glisser = déplacer la vue. Échap annule un tracé en cours.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return
      if (event.code === 'Space') {
        event.preventDefault()
        setSpaceDown(true)
      } else if (event.key === 'Escape') {
        setDraft(null)
        setBand(null)
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpaceDown(false)
    }
    const onBlur = () => setSpaceDown(false)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  if (!project) return null
  const { page, unit } = project.document
  const elements = project.document.elements

  const handleWheel = (event: Konva.KonvaEventObject<WheelEvent>) => {
    event.evt.preventDefault()
    const pointer = event.target.getStage()?.getPointerPosition()
    if (!pointer) return
    const { deltaX, deltaY, deltaMode, ctrlKey, shiftKey } = event.evt
    const action = wheelAction({ deltaX, deltaY, deltaMode, ctrlKey, shiftKey })
    if (!action) return
    const view = { zoom, x: stagePosition.x, y: stagePosition.y }
    // Glissement à deux doigts ou Maj + molette : on déplace la vue ; sinon on zoome vers le curseur.
    const next =
      action.kind === 'pan'
        ? panView(view, action.dx, action.dy)
        : zoomAtPoint(view, pointer, zoom * action.factor, unitScale)
    setView({ zoom: next.zoom, stagePosition: { x: next.x, y: next.y } })
  }

  const handleDragEnd = (event: Konva.KonvaEventObject<DragEvent>) => {
    // Les glissers d'éléments remontent jusqu'ici : seul le déplacement de la vue nous concerne.
    if (event.target !== event.target.getStage()) return
    setView({ zoom, stagePosition: { x: event.target.x(), y: event.target.y() } })
  }

  const pointerInDocument = (event: PointerEvent) =>
    event.target.getStage()?.getRelativePointerPosition() ?? null

  /** Outil « Commenter » (M16) : ouvre la bulle de saisie sur l'élément visé, sinon sur un point libre. */
  const startComment = (event: PointerEvent, point: Point) => {
    // Un clic sur l'épingle d'un commentaire n'en pose pas un autre dessus.
    if (event.target.findAncestor(`.${COMMENT_PIN_NAME}`, true)) return
    const target = commentTargetAt(elements, point.x, point.y, COMMENT_HIT_TOLERANCE_PX / scale)
    useCommentsStore.getState().openDraft({
      elementId: target.elementId,
      levelId: null,
      x: target.x,
      y: target.y,
    })
  }

  const handlePointerDown = (event: PointerEvent) => {
    if (readOnly) {
      // Lecture seule : la vue se déplace par le glisser de la scène ; seul l'outil « Commenter » agit.
      const leftButton = !(event.evt instanceof MouseEvent) || event.evt.button === 0
      if (showComments && activeTool === 'comment' && leftButton) {
        const point = pointerInDocument(event)
        if (point) startComment(event, point)
      }
      return
    }
    // Clic molette maintenu : déplace la vue, quel que soit l'outil.
    if (event.evt instanceof MouseEvent && event.evt.button === 1) {
      panDrag.start(event.evt)
      return
    }
    if (spaceDown) return
    if (event.evt instanceof MouseEvent && event.evt.button !== 0) return
    const point = pointerInDocument(event)
    if (!point) return

    if (activeTool === 'comment') {
      startComment(event, point)
    } else if (drawing) {
      setDraft({ start: point, current: point, additive: false })
    } else if (activeTool === 'select') {
      // Un clic sur un élément est géré par l'élément lui-même ; un clic sur une poignée du
      // transformateur ne doit pas non plus démarrer de sélection : seul le vide compte.
      const onEmptyArea =
        event.target === event.target.getStage() || event.target.name() === 'page'
      if (!onEmptyArea) return
      setBand({ start: point, current: point, additive: event.evt.shiftKey })
    }
  }

  /** Publie ma position aux autres participants (lot E) ; sans effet hors collaboration. */
  const shareCursor = (event: PointerEvent | null) => {
    if (readOnly || useCollabStore.getState().status !== 'live') return
    const point = event ? pointerInDocument(event) : null
    useCollabStore.getState().setLocalCursor(point ? { x: point.x, y: point.y } : null)
  }

  const handlePointerMove = (event: PointerEvent) => {
    shareCursor(event)
    if (!draft && !band) return
    const point = pointerInDocument(event)
    if (!point) return
    if (draft) setDraft({ ...draft, current: point })
    if (band) setBand({ ...band, current: point })
  }

  const finishDraft = (gesture: Gesture) => {
    if (activeTool === 'text') {
      // Un clic pose un texte à cet endroit et ouvre directement la saisie.
      const fontSize = defaultFontSize(unit)
      const text = createTextElement(
        nextElementName(t('elements.text'), 'text', elements),
        gesture.start.x,
        gesture.start.y,
        t('elements.defaultText'),
        fontSize,
      )
      addElement(text)
      startEditingText(text.id)
      return
    }
    if (activeTool === 'line') {
      const isClick = distance(gesture.start, gesture.current) * scale < MIN_DRAG_PX
      const side = defaultShapeSize(unit)
      const dx = isClick ? side : gesture.current.x - gesture.start.x
      const dy = isClick ? 0 : gesture.current.y - gesture.start.y
      addElement(
        createLineElement(
          nextElementName(t('elements.line'), 'line', elements),
          gesture.start.x,
          gesture.start.y,
          dx,
          dy,
          defaultStrokeWidth(unit),
        ),
      )
      setTool('select')
      return
    }
    if (activeTool !== 'rect' && activeTool !== 'ellipse') return
    const dragged = normalizeBox(gesture.start, gesture.current)
    const isClick = Math.min(dragged.width, dragged.height) * scale < MIN_DRAG_PX
    const side = defaultShapeSize(unit)
    const box: Box = isClick
      ? {
          x: gesture.start.x - side / 2,
          y: gesture.start.y - side / 2,
          width: side,
          height: side,
        }
      : dragged

    const element =
      activeTool === 'rect'
        ? createRectElement(
            nextElementName(t('elements.rect'), 'rect', elements),
            box.x,
            box.y,
            box.width,
            box.height,
          )
        : createEllipseElement(
            nextElementName(t('elements.ellipse'), 'ellipse', elements),
            box.x,
            box.y,
            box.width,
            box.height,
          )
    addElement(element) // l'élément créé devient la sélection
    setTool('select')
  }

  const finishBand = (gesture: Gesture, stage: Konva.Stage) => {
    const { selectedIds } = useEditorStore.getState()
    if (distance(gesture.start, gesture.current) * scale < MIN_DRAG_PX) {
      // Simple clic dans le vide : on désélectionne (sauf avec Maj).
      if (!gesture.additive) setSelection([])
      return
    }
    const bandBox = normalizeBox(gesture.start, gesture.current)
    const hitIds = Array.from(stage.find('.element'))
      .filter((node) => node.isVisible() && node.listening())
      .filter((node) =>
        boxesIntersect(bandBox, node.getClientRect({ relativeTo: node.getLayer() ?? undefined })),
      )
      .map((node) => node.id())
    setSelection(gesture.additive ? [...new Set([...selectedIds, ...hitIds])] : hitIds)
  }

  const handlePointerUp = (event: PointerEvent) => {
    const stage = event.target.getStage()
    if (draft) {
      setDraft(null)
      finishDraft(draft)
    }
    if (band) {
      setBand(null)
      if (stage) finishBand(band, stage)
    }
  }

  const editingElement = elements.find((el) => el.id === editingTextId)
  const draftBox = draft ? normalizeBox(draft.start, draft.current) : null
  const bandBox = band ? normalizeBox(band.start, band.current) : null
  const cursor = panDrag.panning
    ? 'grabbing'
    : spaceDown
      ? 'grab'
      : activeTool !== 'select'
        ? 'crosshair'
        : 'default'

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden bg-slate-200"
      style={{ cursor, touchAction: 'none' }}
      onDragOver={(event) => {
        // Autorise le dépôt de fichiers (sans cela le navigateur ouvrirait l'image).
        if (event.dataTransfer.types.includes('Files')) event.preventDefault()
      }}
      onDrop={(event) => {
        if (readOnly) {
          event.preventDefault()
          return
        }
        if (event.dataTransfer.files.length === 0) return
        event.preventDefault()
        const bounds = event.currentTarget.getBoundingClientRect()
        const dropPoint = screenToDocument(
          { x: event.clientX - bounds.left, y: event.clientY - bounds.top },
          { zoom, x: stagePosition.x, y: stagePosition.y },
          unitScale,
        )
        void importImageFiles(Array.from(event.dataTransfer.files), dropPoint)
      }}
    >
      {size.width > 0 && (
        <Stage
          ref={setThumbnailStage}
          width={size.width}
          height={size.height}
          x={stagePosition.x}
          y={stagePosition.y}
          scaleX={scale}
          scaleY={scale}
          // En lecture seule la scène se glisse pour déplacer la vue, sauf avec l'outil « Commenter » (un clic y pose un commentaire).
          draggable={spaceDown || (readOnly && !(showComments && activeTool === 'comment'))}
          onWheel={handleWheel}
          onDragEnd={handleDragEnd}
          onMouseDown={handlePointerDown}
          onTouchStart={handlePointerDown}
          onMouseMove={handlePointerMove}
          onTouchMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onTouchEnd={handlePointerUp}
          onMouseLeave={(event) => {
            shareCursor(null)
            handlePointerUp(event)
          }}
        >
          <Layer>
            <Rect
              name="page"
              x={0}
              y={0}
              width={page.width}
              height={page.height}
              fill={page.background}
              stroke="#94a3b8"
              strokeWidth={1 / scale}
            />
            {drawOrder(elements).map((element) => (
              <ElementNode
                key={element.id}
                element={element}
                interactive={selecting}
                viewScale={scale}
                editing={element.id === editingTextId}
                {...elementHandlers}
              />
            ))}
            <SelectionTransformer enabled={selecting && editingTextId === null} />
          </Layer>
          <Layer listening={false}>
            {draftBox && activeTool === 'rect' && (
              <Rect
                {...draftBox}
                fill="rgba(99,102,241,0.15)"
                stroke="#4f46e5"
                strokeWidth={1 / scale}
                dash={[6 / scale, 4 / scale]}
              />
            )}
            {draftBox && activeTool === 'ellipse' && (
              <Ellipse
                x={draftBox.x + draftBox.width / 2}
                y={draftBox.y + draftBox.height / 2}
                radiusX={draftBox.width / 2}
                radiusY={draftBox.height / 2}
                fill="rgba(99,102,241,0.15)"
                stroke="#4f46e5"
                strokeWidth={1 / scale}
                dash={[6 / scale, 4 / scale]}
              />
            )}
            {draft && activeTool === 'line' && (
              <Line
                points={[draft.start.x, draft.start.y, draft.current.x, draft.current.y]}
                stroke="#4f46e5"
                strokeWidth={2 / scale}
                dash={[6 / scale, 4 / scale]}
              />
            )}
            <AlignmentGuides pageWidth={page.width} pageHeight={page.height} scale={scale} />
            {bandBox && (
              <Rect
                {...bandBox}
                fill="rgba(79,70,229,0.08)"
                stroke="#4f46e5"
                strokeWidth={1 / scale}
              />
            )}
            <ChangesLayer elements={elements} activeLevelId={null} scale={scale} />
            <PresenceLayer elements={elements} activeLevelId={null} scale={scale} />
          </Layer>
          {commentsVisible && (
            <Layer>
              <CommentPinsLayer elements={elements} activeLevelId={null} scale={scale} people={commentPeople} />
            </Layer>
          )}
        </Stage>
      )}
      {commentsVisible && activeTool === 'comment' && (
        <CommentComposerOverlay scale={scale} stagePosition={stagePosition} size={size} />
      )}
      {editingElement?.type === 'text' && (
        <TextEditorOverlay
          key={editingElement.id}
          element={editingElement}
          scale={scale}
          stagePosition={stagePosition}
          onCommit={(text) => commitTextEdit(editingElement.id, text)}
          onCancel={() => {
            // Échap : on abandonne la saisie ; un texte tout juste créé garde son texte par défaut.
            stopEditingText()
          }}
        />
      )}
    </div>
  )
}
