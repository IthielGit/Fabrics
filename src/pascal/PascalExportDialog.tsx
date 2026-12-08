import ExportDialog from '../components/editor/ExportDialog'

/**
 * Fenêtre Exporter de l'éditeur du plan (lot Performance). Les exports PNG, JPG et PDF (cotes Client /
 * Exécution comprises) partent du dessin vectoriel du niveau, celui de l'écran Vues (M24 bis, U6) ; ce
 * fichier n'est chargé qu'à l'ouverture de la fenêtre.
 */
export default function PascalExportDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="fabrics-on-dark">
      <ExportDialog onClose={onClose} />
    </div>
  )
}
