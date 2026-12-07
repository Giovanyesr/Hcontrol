'use client'

import { X } from 'lucide-react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'warning' | 'info'
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
}

const variants = {
  danger: { icon: 'text-red-600', bg: 'bg-red-50 border-red-200', btn: 'bg-red-600 hover:bg-red-700', title: 'text-red-700' },
  warning: { icon: 'text-amber-600', bg: 'bg-amber-50 border-amber-200', btn: 'bg-amber-600 hover:bg-amber-700', title: 'text-amber-700' },
  info: { icon: 'text-blue-600', bg: 'bg-blue-50 border-blue-200', btn: 'bg-primary hover:opacity-90', title: 'text-blue-700' },
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', variant = 'danger', onConfirm, onCancel, loading }: ConfirmDialogProps) {
  if (!open) return null
  const v = variants[variant]

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onCancel}
      onKeyDown={(e) => { if (e.key === 'Escape') onCancel() }}
      role="dialog" aria-modal="true" aria-label={title}>
      <div className="bg-white rounded-xl shadow-xl border border-border w-full max-w-sm p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        role="presentation">
        <div className="flex items-center justify-between">
          <h2 className={`text-lg font-bold ${v.title}`}>{title}</h2>
          <button onClick={onCancel}
            className="text-gray-400 hover:text-gray-600 p-1 hover:bg-gray-100 rounded-lg">
            <X size={20} />
          </button>
        </div>
        <p className="text-sm text-gray-600">{message}</p>
        <div className="flex gap-3">
          <button onClick={onCancel}
            className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50">
            {cancelLabel}
          </button>
          <button onClick={onConfirm} disabled={loading}
            className={`flex-1 text-white px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 ${v.btn}`}>
            {loading ? 'Procesando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
