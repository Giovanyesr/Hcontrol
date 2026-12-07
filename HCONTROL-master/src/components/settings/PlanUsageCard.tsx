'use client'

import { useEffect, useState } from 'react'
import { CreditCard, AlertTriangle } from 'lucide-react'

interface PlanUsage {
  plan: string
  plan_expires_at: string | null
  limits: { max_rooms: number; max_staff: number; has_facturacion: boolean; max_monthly_invoices: number }
  usage: { rooms: number; staff: number; monthly_invoices: number }
  blocked: { rooms: boolean; staff: boolean; invoices: boolean }
}

export function PlanUsageCard({ hotelId }: { hotelId: string }) {
  const [usage, setUsage] = useState<PlanUsage | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    import('@/app/(hotel-admin)/hotel/settings/actions').then(({ getPlanUsageAction }) => {
      return getPlanUsageAction(hotelId)
    }).then((data) => {
      setUsage(data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [hotelId])

  if (loading) return <div className="bg-card rounded-xl shadow-sm border border-border p-6"><p className="text-sm text-muted-foreground">Cargando uso del plan...</p></div>
  if (!usage) return null

  const bars = [
    { label: 'Habitaciones', current: usage.usage.rooms, max: usage.limits.max_rooms, blocked: usage.blocked.rooms },
    { label: 'Usuarios', current: usage.usage.staff, max: usage.limits.max_staff, blocked: usage.blocked.staff },
    { label: 'Comprobantes/mes', current: usage.usage.monthly_invoices, max: usage.limits.max_monthly_invoices, blocked: usage.blocked.invoices },
  ]

  return (
    <div className="bg-card rounded-xl shadow-sm border border-border p-6 space-y-4">
      <div className="flex items-center gap-2">
        <CreditCard className="w-5 h-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Uso del Plan</h2>
      </div>

      {usage.blocked.rooms || usage.blocked.staff || usage.blocked.invoices ? (
        <div className="flex items-start gap-2 bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 text-sm text-yellow-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>Has alcanzado el límite de tu plan. Actualiza a un plan superior para seguir agregando recursos.</span>
        </div>
      ) : null}

      <div className="space-y-3">
        {bars.filter(b => b.max > 0).map((b) => {
          const pct = Math.min(100, Math.round((b.current / b.max) * 100))
          return (
            <div key={b.label}>
              <div className="flex items-center justify-between text-sm mb-1">
                <span>{b.label}</span>
                <span className={b.blocked ? 'text-red-600 font-bold' : 'text-muted-foreground'}>
                  {b.current} / {b.max}
                </span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all ${b.blocked ? 'bg-red-500' : pct > 80 ? 'bg-yellow-500' : 'bg-primary'}`}
                  style={{ width: `${pct}%` }} />
              </div>
            </div>
          )
        })}
      </div>

      {usage.plan_expires_at && (
        <p className="text-xs text-muted-foreground">
          Vence: {new Date(usage.plan_expires_at).toLocaleDateString('es-PE')}
        </p>
      )}
    </div>
  )
}
