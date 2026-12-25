// SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us)
// SPDX-License-Identifier: GPL-3.0-or-later

import Modal from './Modal'

interface ShortcutsModalProps {
  onClose: () => void
}

const SHORTCUTS: { keys: string[]; description: string }[] = [
  { keys: ['J'], description: 'Siguiente artículo' },
  { keys: ['K'], description: 'Artículo anterior' },
  { keys: ['M'], description: 'Marcar como leído / no leído' },
  { keys: ['F'], description: 'Añadir / quitar de favoritos' },
  { keys: ['?'], description: 'Mostrar esta ayuda' },
  { keys: ['Esc'], description: 'Cerrar diálogos' },
]

export default function ShortcutsModal({ onClose }: ShortcutsModalProps) {
  return (
    <Modal
      title="Atajos de teclado"
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <button type="button" onClick={onClose} className="btn-primary">
          Entendido
        </button>
      }
    >
      <p className="text-sm text-app-muted mb-4">
        Los atajos funcionan cuando no estás escribiendo en el buscador ni en un formulario.
      </p>
      <ul className="divide-y divide-app-border">
        {SHORTCUTS.map((shortcut) => (
          <li key={shortcut.description} className="flex items-center justify-between gap-4 py-2.5">
            <span className="text-sm text-app-text">{shortcut.description}</span>
            <span className="flex items-center gap-1 shrink-0">
              {shortcut.keys.map((key) => (
                <kbd
                  key={key}
                  className="min-w-[1.75rem] text-center px-2 py-0.5 rounded-md border border-app-border bg-app-surface text-xs font-semibold text-app-muted"
                >
                  {key}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
