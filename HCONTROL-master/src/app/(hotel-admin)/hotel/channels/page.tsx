'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/useUser'
import { Globe, Link2, Unlink, RefreshCw, Calendar, ExternalLink, CheckCircle2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'

interface Channel {
  id: string
  channel: string
  channel_hotel_id: string | null
  credentials: Record<string, string> | null
  active: boolean
  last_sync_at: string | null
  created_at: string
}

export default function ChannelsPage() {
  const { profile } = useUser()
  const supabase = createClient()
  const [channels, setChannels] = useState<Channel[]>([])
  const [loading, setLoading] = useState(true)
  const [showBookingForm, setShowBookingForm] = useState(false)
  const [bookingUser, setBookingUser] = useState('')
  const [bookingPass, setBookingPass] = useState('')
  const [syncing, setSyncing] = useState<string | null>(null)
  const [reservations, setReservations] = useState<any[]>([])
  const [showReservations, setShowReservations] = useState<string | null>(null)

  const fetchChannels = async () => {
    if (!profile?.hotel_id) return
    const { data } = await supabase
      .from('channel_connections')
      .select('*')
      .eq('hotel_id', profile.hotel_id)
      .order('created_at', { ascending: false })
    setChannels(data ?? [])
    setLoading(false)
  }

  useEffect(() => { fetchChannels() }, [profile?.hotel_id])

  const handleConnectBooking = async () => {
    if (!bookingUser || !bookingPass) { toast.error('Completa usuario y contraseña'); return }
    if (!profile?.hotel_id) return

    const { error } = await supabase.from('channel_connections').insert({
      hotel_id: profile.hotel_id,
      channel: 'booking',
      channel_hotel_id: bookingUser,
      credentials: { username: bookingUser, password: bookingPass },
      active: true,
    })

    if (error) { toast.error('Error al conectar: ' + error.message); return }
    toast.success('Booking.com conectado')
    setShowBookingForm(false)
    setBookingUser('')
    setBookingPass('')
    fetchChannels()
  }

  const handleDisconnect = async (id: string) => {
    const { error } = await supabase.from('channel_connections').delete().eq('id', id)
    if (error) { toast.error('Error al desconectar'); return }
    toast.success('Canal desconectado')
    fetchChannels()
  }

  const handleSync = async (channel: Channel) => {
    setSyncing(channel.id)
    try {
      const res = await fetch('/api/cron/channel-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connection_id: channel.id }),
      })
      const json = await res.json()
      if (json.success) {
        toast.success(`Sincronizado: ${json.imported} reservas importadas`)
      } else {
        toast.error(json.error || 'Error en sincronización')
      }
    } catch {
      toast.error('Error de red al sincronizar')
    }
    setSyncing(null)
    fetchChannels()
  }

  const loadReservations = async (channelId: string) => {
    const { data } = await supabase
      .from('channel_reservations')
      .select('*')
      .eq('connection_id', channelId)
      .order('check_in', { ascending: false })
      .limit(20)
    setReservations(data ?? [])
    setShowReservations(channelId)
  }

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Canales de Venta</h1>
        <Link href="/api/v1/openapi.json" target="_blank"
          className="flex items-center gap-2 text-sm text-primary hover:underline">
          <ExternalLink size={16} /> API Pública
        </Link>
      </div>

      <p className="text-muted-foreground text-sm">
        Conecta tu hotel con OTAs (Booking.com, Airbnb, Expedia) para sincronizar reservas y disponibilidad automáticamente.
      </p>

      {channels.length === 0 && (
        <div className="text-center py-12 bg-white border border-border rounded-2xl">
          <Globe size={40} className="mx-auto mb-3 opacity-20" />
          <p className="text-muted-foreground mb-4">No hay canales conectados aún</p>
        </div>
      )}

      <div className="space-y-4">
        {channels.map((ch) => (
          <div key={ch.id} className="bg-white border border-border rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${ch.active ? 'bg-green-100' : 'bg-gray-100'}`}>
                  {ch.active ? <CheckCircle2 size={20} className="text-green-600" /> : <AlertCircle size={20} className="text-gray-400" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold capitalize">{ch.channel}</span>
                    {ch.active && <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">Activo</span>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    ID: {ch.channel_hotel_id} · Última sincronización: {ch.last_sync_at ? new Date(ch.last_sync_at).toLocaleString('es-PE') : 'Nunca'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => handleSync(ch)} disabled={syncing === ch.id}
                  className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-50">
                  <RefreshCw size={14} className={syncing === ch.id ? 'animate-spin' : ''} />
                  {syncing === ch.id ? 'Sincronizando...' : 'Sincronizar'}
                </button>
                <button onClick={() => ch.id === showReservations ? setShowReservations(null) : loadReservations(ch.id)}
                  className="flex items-center gap-2 px-3 py-2 border border-border rounded-xl text-sm font-medium hover:bg-muted">
                  <Calendar size={14} /> Reservas
                </button>
                <button onClick={() => handleDisconnect(ch.id)}
                  className="flex items-center gap-2 px-3 py-2 text-red-600 border border-red-200 rounded-xl text-sm font-medium hover:bg-red-50">
                  <Unlink size={14} /> Desconectar
                </button>
              </div>
            </div>

            {showReservations === ch.id && (
              <div className="border-t border-border pt-4 space-y-2">
                {reservations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No hay reservas importadas</p>
                ) : reservations.map((r: any) => (
                  <div key={r.id} className="flex items-center justify-between bg-muted/50 rounded-xl px-4 py-3 text-sm">
                    <div>
                      <span className="font-medium">{r.guest_name}</span>
                      <span className="text-muted-foreground ml-2">{r.check_in} → {r.check_out}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">S/ {Number(r.total).toFixed(2)}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        r.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                        r.status === 'cancelled' ? 'bg-red-100 text-red-600' : 'bg-yellow-100 text-yellow-700'
                      }`}>{r.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {!showBookingForm ? (
        <button onClick={() => setShowBookingForm(true)}
          className="flex items-center gap-2 px-4 py-3 bg-white border-2 border-dashed border-border rounded-2xl w-full text-sm font-medium hover:border-primary hover:bg-primary/5">
          <Link2 size={18} /> Conectar Booking.com
        </button>
      ) : (
        <div className="bg-white border border-border rounded-2xl p-5 space-y-4">
          <h3 className="font-semibold">Conectar Booking.com</h3>
          <p className="text-xs text-muted-foreground">Ingresa tus credenciales de la API de Booking.com (obtenidas en el extranet de Booking).</p>
          <div className="space-y-3 max-w-md">
            <input value={bookingUser} onChange={(e) => setBookingUser(e.target.value)}
              placeholder="Usuario / Channel Hotel ID" className="w-full border border-border rounded-xl px-4 py-2.5 text-sm" />
            <input type="password" value={bookingPass} onChange={(e) => setBookingPass(e.target.value)}
              placeholder="Contraseña" className="w-full border border-border rounded-xl px-4 py-2.5 text-sm" />
            <div className="flex gap-2">
              <button onClick={handleConnectBooking}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90">
                Conectar
              </button>
              <button onClick={() => setShowBookingForm(false)}
                className="px-4 py-2 border border-border rounded-xl text-sm hover:bg-muted">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
