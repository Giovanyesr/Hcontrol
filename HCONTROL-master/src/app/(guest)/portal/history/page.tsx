'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getGuestHistory } from '../actions'
import { ArrowLeft, BedDouble, Calendar, Clock, DollarSign } from 'lucide-react'
import Link from 'next/link'

export default function GuestHistoryPage() {
  const router = useRouter()
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = sessionStorage.getItem('guest_token')
    if (!token) { router.replace('/portal'); return }
    getGuestHistory(token).then(data => { setHistory(data); setLoading(false) })
  }, [router])

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/portal/dashboard" className="p-2 hover:bg-muted rounded-lg">
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-xl font-bold">Historial de Estadías</h1>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : history.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <BedDouble size={40} className="mx-auto mb-3 opacity-30" />
          <p>No tienes estadías registradas.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((s) => (
            <div key={s.id} className="bg-white rounded-xl border border-border p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Hab. {s.room_number}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                  s.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                }`}>{s.status === 'active' ? 'Activa' : 'Finalizada'}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><Calendar size={14} /> {new Date(s.check_in_at).toLocaleDateString('es-PE')}</span>
                <span className="flex items-center gap-1"><Calendar size={14} /> {s.check_out_at ? new Date(s.check_out_at).toLocaleDateString('es-PE') : '—'}</span>
                <span className="flex items-center gap-1"><Clock size={14} /> {s.nights ?? '—'} noches</span>
                <span className="flex items-center gap-1 font-bold text-foreground"><DollarSign size={14} /> S/ {Number(s.total_price).toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
