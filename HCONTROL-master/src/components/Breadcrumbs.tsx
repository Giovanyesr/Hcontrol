'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronRight, LayoutDashboard } from 'lucide-react'

const LABELS: Record<string, string> = {
  dashboard: 'Dashboard', rooms: 'Habitaciones', reservations: 'Reservas',
  guests: 'Clientes', checkin: 'Check-in', checkout: 'Check-out',
  cash: 'Caja', invoices: 'Comprobantes', reports: 'Reportes',
  staff: 'Empleados', channels: 'Canales', settings: 'Configuración',
}

export function Breadcrumbs() {
  const pathname = usePathname()

  const segments = pathname.split('/').filter(Boolean)
  if (segments.length <= 1) return null

  const filteredSegments = segments.filter(s => s !== 'hotel' && s !== 'recepcion' && s !== 'admin')
  if (filteredSegments.length <= 1) return null

  return (
    <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-4 overflow-x-auto">
      <Link href={`/${segments[0]}/dashboard`} className="hover:text-foreground transition-colors shrink-0">
        <LayoutDashboard size={14} />
      </Link>
      {filteredSegments.map((seg, i) => {
        const isLast = i === filteredSegments.length - 1
        const label = LABELS[seg] || seg.charAt(0).toUpperCase() + seg.slice(1)
        return (
          <span key={seg} className="flex items-center gap-1.5">
            <ChevronRight size={12} className="shrink-0" />
            {isLast ? (
              <span className="text-foreground font-medium truncate max-w-[200px]">{label}</span>
            ) : (
              <Link href={`/${segments.slice(0, segments.indexOf(seg) + 1).join('/')}`}
                className="hover:text-foreground transition-colors truncate max-w-[150px]">
                {label}
              </Link>
            )}
          </span>
        )
      })}
    </nav>
  )
}
