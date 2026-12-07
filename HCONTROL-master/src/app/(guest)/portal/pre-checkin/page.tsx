'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { submitPreCheckin } from '../actions'
import { ArrowLeft, ClipboardCheck, Car, Users, MessageSquare, Send } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'

export default function PreCheckinPage() {
  const router = useRouter()
  const [form, setForm] = useState({ vehicle_plate: '', adults: 1, children: 0, notes: '' })
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async () => {
    const token = sessionStorage.getItem('guest_token')
    if (!token) { router.replace('/portal'); return }

    setLoading(true)
    const result = await submitPreCheckin(token, {
      vehicle_plate: form.vehicle_plate || undefined,
      adults: form.adults,
      children: form.children,
      notes: form.notes || undefined,
    })
    setLoading(false)

    if (result.error) { toast.error(result.error); return }
    setSent(true)
    toast.success('Información enviada')
  }

  if (sent) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/portal/dashboard" className="p-2 hover:bg-muted rounded-lg">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-xl font-bold">Pre-check-in</h1>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-2xl p-8 text-center space-y-3">
          <ClipboardCheck className="w-12 h-12 text-green-600 mx-auto" />
          <h2 className="text-lg font-bold text-green-800">¡Información enviada!</h2>
          <p className="text-sm text-green-700">Tu pre-check-in ha sido registrado. Te esperamos.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/portal/dashboard" className="p-2 hover:bg-muted rounded-lg">
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-xl font-bold">Pre-check-in</h1>
      </div>

      <p className="text-sm text-muted-foreground">Completa tus datos antes de llegar para agilizar tu registro.</p>

      <div className="space-y-4">
        <div>
          <label className="flex items-center gap-2 text-sm font-medium mb-1"><Car size={16} /> Placa del vehículo</label>
          <input value={form.vehicle_plate} onChange={(e) => setForm({ ...form, vehicle_plate: e.target.value.toUpperCase() })}
            placeholder="ABC-123 (opcional)"
            className="w-full border border-border rounded-xl px-4 py-3 text-sm" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-2 text-sm font-medium mb-1"><Users size={16} /> Adultos</label>
            <select value={form.adults} onChange={(e) => setForm({ ...form, adults: Number(e.target.value) })}
              className="w-full border border-border rounded-xl px-4 py-3 text-sm">
              {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm font-medium mb-1"><Users size={16} /> Niños</label>
            <select value={form.children} onChange={(e) => setForm({ ...form, children: Number(e.target.value) })}
              className="w-full border border-border rounded-xl px-4 py-3 text-sm">
              {[0, 1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="flex items-center gap-2 text-sm font-medium mb-1"><MessageSquare size={16} /> Notas</label>
          <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Horario de llegada, preferencias, etc. (opcional)"
            rows={3}
            className="w-full border border-border rounded-xl px-4 py-3 text-sm resize-none" />
        </div>

        <button onClick={handleSubmit} disabled={loading}
          className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2">
          {loading ? 'Enviando...' : 'Enviar información'} <Send size={18} />
        </button>
      </div>
    </div>
  )
}
