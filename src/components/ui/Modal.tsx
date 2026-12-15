import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@fabrics/viewer/primitives'
import { useState, type ReactNode } from 'react'

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** « wide » : fenêtre plus large (aperçu d'un import). */
  size?: 'normal' | 'wide'
  /**
   * Boutons du bas, toujours visibles (M24 ter B7) : avec eux, le titre et les boutons restent fixes et
   * seul le contenu défile quand la fenêtre est plus haute que l'écran.
   */
  footer?: ReactNode
}

/** Écrans qui fixent leurs couleurs : la fenêtre s'y affiche pour garder le même thème. */
const THEMED = '.fabrics-light, .fabrics-on-dark, .editor-tokens, .editor-shell'

/**
 * Fenêtre d'un écran de l'application : la fenêtre commune (`Dialog`), avec un titre, le bouton
 * fermer, Échap et le clic à côté qui ferment.
 */
export default function Modal({ title, onClose, children, size = 'normal', footer }: ModalProps) {
  const [container, setContainer] = useState<HTMLElement | null>(null)

  return (
    <>
      <span
        hidden
        ref={(anchor) => {
          if (anchor && !container) setContainer(anchor.closest<HTMLElement>(THEMED) ?? document.body)
        }}
      />
      {container && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) onClose()
          }}
        >
          <DialogContent
            container={container}
            aria-describedby={undefined}
            className={
              footer
                ? `flex max-h-[90vh] flex-col rounded-xl bg-popover text-popover-foreground${size === 'wide' ? ' sm:max-w-3xl' : ''}`
                : size === 'wide'
                  ? 'block max-h-[90vh] overflow-y-auto rounded-xl bg-popover text-popover-foreground sm:max-w-3xl'
                  : 'block max-h-[90vh] overflow-y-auto rounded-xl bg-popover text-popover-foreground'
            }
          >
            <DialogHeader className="mb-4 shrink-0 pr-8">
              <DialogTitle className="text-foreground">{title}</DialogTitle>
            </DialogHeader>
            {footer ? (
              <>
                <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">{children}</div>
                <div className="mt-4 shrink-0 border-t border-border pt-4">{footer}</div>
              </>
            ) : (
              children
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
