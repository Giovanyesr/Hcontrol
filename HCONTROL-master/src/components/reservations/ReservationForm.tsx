'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { XCircle, UserPlus, Check, ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { createReservation } from '@/app/(hotel-admin)/hotel/reservations/actions'
import { getRoomTypes } from '@/app/(hotel-admin)/hotel/settings/actions'
import { searchGuests, createGuest } from '@/lib/supabase/checkin-actions'

export function ReservationForm({ hotelId, onCreated, onCancel }: {
  hotelId: string; onCreated: () => void; onCancel: () => void
}) {
  const [step, setStep] = useState<'search' | 'register' | 'reservation'>('search')
  const [roomTypes, setRoomTypes] = useState<{ name: string; label: string }[]>([])
  const [dni, setDni] = useState('')
  const [guest, setGuest] = useState<any>(null)
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [newGuest, setNewGuest] = useState({ full_name: '', dni: '', phone: '', email: '' })
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ room_type: '', check_in_date: '', check_out_date: '', notes: '' })
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    getRoomTypes(hotelId).then((res) => {
      if (res.data) setRoomTypes(res.data)
    })
  }, [hotelId])

  useEffect(() => {
    if (dni.length === 8 && /^\d+$/.test(dni)) {
      setLoading(true)
      setNewGuest((prev) => ({ ...prev, full_name: '' }))
      searchGuests(hotelId, dni).then(async (results) => {
        setSearchResults(results)
        setLoading(false)
      })
    } else { setSearchResults([]) }
  }, [dni, hotelId])

  const selectGuest = (g: any) => { setGuest(g); setStep('reservation') }
  const showRegisterForm = () => { setNewGuest((prev) => ({ ...prev, dni })); setStep('register') }

  const handleRegister = async () => {
    if (!newGuest.full_name) { toast.error('El nombre es obligatorio'); return }
    setSubmitting(true)
    try {
      const g = await createGuest({ hotel_id: hotelId, full_name: newGuest.full_name, dni: newGuest.dni, phone: newGuest.phone, email: newGuest.email })
      toast.success('Huésped registrado')
      setGuest(g); setStep('reservation')
    } catch (e: any) {
      toast.error(e?.message || 'Error al registrar huésped')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.room_type || !form.check_in_date || !form.check_out_date) { toast.error('Todos los campos son requeridos'); return }
    const checkIn = new Date(form.check_in_date); const checkOut = new Date(form.check_out_date)
    if (checkOut <= checkIn) { toast.error('La fecha de salida debe ser posterior a la de entrada'); return }

    setChecking(true)
    const supabase = createClient()
    const { data: available } = await supabase.from('rooms').select('id, number').eq('hotel_id', hotelId).eq('type', form.room_type).limit(1)
    const room = available?.[0]
    if (!room) { toast.error(`No hay habitaciones tipo "${form.room_type}" en este hotel`); setChecking(false); return }

    const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24))
    const { data: priceData } = await supabase.from('rooms').select('price_per_night').eq('id', room.id).single()
    const total_price = nights * Number(priceData?.price_per_night ?? 0)

    try {
      await createReservation({ hotel_id: hotelId, room_id: room.id, guest_id: guest.id, check_in_date: form.check_in_date, check_out_date: form.check_out_date, total_price, notes: form.notes })
      setChecking(false); toast.success(`Reserva creada — ${form.room_type}`); onCreated()
    } catch (e: any) { setChecking(false); toast.error(e.message || 'Error al registrar reserva') }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-gray-100">
        <h3 className="font-bold text-gray-900">Nueva Reserva</h3>
        <button type="button" onClick={onCancel} className="text-gray-400 hover:text-gray-600"><XCircle size={18} /></button>
      </div>

      {step === 'search' && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">DNI del huésped *</label>
            <input value={dni} onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 8); setDni(v) }}
              placeholder="12345678" maxLength={8} autoFocus
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-center tracking-widest" />
          </div>
          {loading && <p className="text-sm text-gray-500 text-center">Buscando...</p>}
          {searchResults.length > 0 && !loading && (
            <div className="space-y-2">
              {searchResults.map((g) => (
                <div key={g.id} className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                  <p className="font-medium text-lg">{g.full_name}</p>
                  <p className="text-sm text-gray-500">DNI: {g.dni} | {g.phone ?? '—'}</p>
                  <button type="button" onClick={() => selectGuest(g)}
                    className="mt-3 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90">
                    Continuar
                  </button>
                </div>
              ))}
            </div>
          )}
          {searchResults.length === 0 && dni.length === 8 && !loading && (
            <button type="button" onClick={showRegisterForm}
              className="flex items-center gap-2 bg-orange-500 text-white px-4 py-2 rounded-lg font-medium hover:bg-orange-600 w-full justify-center text-sm">
              <UserPlus size={16} /> Registrar nuevo huésped
            </button>
          )}
        </div>
      )}

      {step === 'register' && (
        <div className="space-y-4">
          <p className="text-sm text-gray-500">Huésped no encontrado. Ingresa sus datos:</p>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Nombre completo *</label>
            <input value={newGuest.full_name} onChange={(e) => setNewGuest({ ...newGuest, full_name: e.target.value })}
              placeholder="Juan García"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Teléfono</label>
            <input value={newGuest.phone} onChange={(e) => setNewGuest({ ...newGuest, phone: e.target.value })}
              placeholder="987 654 321"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Email</label>
            <input value={newGuest.email} onChange={(e) => setNewGuest({ ...newGuest, email: e.target.value })}
              placeholder="cliente@email.com"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep('search')}
              className="flex items-center gap-1 px-4 py-2 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50 text-sm">
              <ArrowLeft size={16} /> Volver
            </button>
            <button type="button" onClick={handleRegister} disabled={submitting}
              className="flex-1 bg-primary text-primary-foreground px-4 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50 text-sm">
              {submitting ? 'Registrando...' : <><Check size={16} className="inline mr-1" /> Registrar y continuar</>}
            </button>
          </div>
        </div>
      )}

      {step === 'reservation' && (
        <>
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm">
            <p><strong>Huésped:</strong> {guest.full_name} {guest.dni ? `(${guest.dni})` : ''}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Tipo de Habitación *</label>
              <select required value={form.room_type} onChange={(e) => setForm({ ...form, room_type: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                <option value="">Seleccionar...</option>
                {roomTypes.length === 0 && <option value="">-- Configura tipos en Ajustes --</option>}
                {roomTypes.map((rt) => <option key={rt.name} value={rt.name}>{rt.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Check-in *</label>
              <input type="date" required value={form.check_in_date} onChange={(e) => setForm({ ...form, check_in_date: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Check-out *</label>
              <input type="date" required value={form.check_out_date} onChange={(e) => setForm({ ...form, check_out_date: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Notas</label>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" rows={2} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button type="button" onClick={() => setStep('search')}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 cursor-pointer">
              Cambiar huésped
            </button>
            <button type="submit" disabled={checking || !form.room_type || !form.check_in_date || !form.check_out_date}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-colors cursor-pointer disabled:bg-gray-300">
              {checking ? 'Verificando...' : 'Crear Reserva'}
            </button>
          </div>
        </>
      )}
    </form>
  )
}