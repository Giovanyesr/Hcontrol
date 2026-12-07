'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getActiveStay, getGuestData } from '../actions'
import { BedDouble, Calendar, Clock, DollarSign, Building2, History, FileText, ClipboardCheck } from 'lucide-react'
import Link from 'next/link'

export default function GuestDashboard() {
  const router = useRouter()
  const [stay, setStay] = useState<any>(null)
  const [guest, setGuest] = useState<any>(null)
  const [hotel, setHotel] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = sessionStorage.getItem('guest_token')
    if (!token) { router.replace('/portal'); return }

    Promise.all([
      getGuestData(token),
      getActiveStay(token),
    ]).then(([guestData, stayData]) => {
      if (guestData.error) { router.replace('/portal'); return }
      setGuest(guestData.guest)
      setHotel(guestData.hotel)
      setStay(stayData)
      setLoading(false)
    })
  }, [router])

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Hola, {guest?.full_name?.split(' ')[0]}</h1>
        <p className="text-sm text-muted-foreground">{hotel?.name}</p>
      </div>

      {stay ? (
        <div className="bg-primary text-primary-foreground rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <BedDouble size={24} />
            <div>
              <p className="text-sm opacity-80">Habitación</p>
              <p className="text-2xl font-bold">{stay.room_number}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/20">
            <div className="flex items-center gap-2">
              <Calendar size={16} className="opacity-80" />
              <div>
                <p className="text-xs opacity-80">Check-in</p>
                <p className="font-semibold text-sm">{new Date(stay.check_in_at).toLocaleDateString('es-PE')}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Calendar size={16} className="opacity-80" />
              <div>
                <p className="text-xs opacity-80">Check-out</p>
                <p className="font-semibold text-sm">{stay.check_out_at ? new Date(stay.check_out_at).toLocaleDateString('es-PE') : '—'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock size={16} className="opacity-80" />
              <div>
                <p className="text-xs opacity-80">Noches</p>
                <p className="font-semibold text-sm">{stay.nights ?? '—'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <DollarSign size={16} className="opacity-80" />
              <div>
                <p className="text-xs opacity-80">Total</p>
                <p className="font-semibold text-sm">S/ {Number(stay.total_price).toFixed(2)}</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-muted rounded-2xl p-8 text-center">
          <BedDouble size={40} className="mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-muted-foreground">No tienes una estadía activa actualmente.</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Link href="/portal/history"
          className="bg-white rounded-xl border border-border p-4 flex flex-col items-center gap-2 hover:shadow-md transition-shadow">
          <History className="w-6 h-6 text-primary" />
          <span className="text-sm font-medium">Historial</span>
        </Link>
        <Link href="/portal/invoices"
          className="bg-white rounded-xl border border-border p-4 flex flex-col items-center gap-2 hover:shadow-md transition-shadow">
          <FileText className="w-6 h-6 text-primary" />
          <span className="text-sm font-medium">Facturas</span>
        </Link>
        <Link href="/portal/pre-checkin"
          className="bg-white rounded-xl border border-border p-4 flex flex-col items-center gap-2 hover:shadow-md transition-shadow">
          <ClipboardCheck className="w-6 h-6 text-primary" />
          <span className="text-sm font-medium">Pre-check-in</span>
        </Link>
        <div className="bg-white rounded-xl border border-border p-4 flex flex-col items-center gap-2 opacity-50">
          <Building2 className="w-6 h-6 text-muted-foreground" />
          <span className="text-sm font-medium">Servicios</span>
        </div>
      </div>

      {hotel && (
        <div className="bg-white rounded-xl border border-border p-4 text-sm space-y-1">
          <p className="font-semibold">{hotel.name}</p>
          {hotel.address && <p className="text-muted-foreground">{hotel.address}</p>}
          {hotel.phone && <p className="text-muted-foreground">📞 {hotel.phone}</p>}
        </div>
      )}
    </div>
  )
}
