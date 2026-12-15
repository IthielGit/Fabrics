/**
 * Décision pure : Échap ferme-t-il le panneau d'outils ? (M24 quater B1, UX-04)
 *
 * Échap annule d'abord le tracé, puis quitte l'outil (Échap de l'éditeur) ; le panneau ne se
 * ferme jamais tant qu'un outil est en main, même quand le focus est dans le panneau (la tuile
 * cliquée garde le focus). Il ne se ferme qu'une fois qu'Échap n'a plus rien d'autre à faire :
 * outil de sélection, rien de sélectionné (ou focus dans le panneau), hors dialogue, menu ou saisie.
 * La peinture fait exception : son pinceau est le mode même du panneau Peinture, il se ferme avec.
 */
export interface PanelEscapeContext {
  /** La touche vient d'un dialogue, d'un menu ou d'une fenêtre flottante : ils gardent leur Échap. */
  inOverlay: boolean
  /** Le focus est dans le panneau d'outils. */
  inPanel: boolean
  /** Le focus est dans un champ de saisie (input, textarea, contenu éditable). */
  typing: boolean
  /** Mode de l'éditeur (`select`, `build`, `material-paint`…). */
  mode: string
  /** Au moins un élément est sélectionné. */
  hasSelection: boolean
}

export function shouldEscapeClosePanel(context: PanelEscapeContext): boolean {
  if (context.inOverlay) return false
  // Un outil en main : Échap le quitte (ou annule son tracé), le panneau reste ouvert.
  if (context.mode !== 'select' && context.mode !== 'material-paint') return false
  if (context.inPanel) return true
  if (context.typing) return false
  return !context.hasSelection
}
