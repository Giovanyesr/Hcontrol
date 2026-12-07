'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Search, Plus, Trash2, Receipt } from 'lucide-react'
import { toast } from 'sonner'
import { performCheckout } from '@/lib/supabase/checkin-actions'

interface ExtraService {
  id: string; description: string; amount: number; quantity: number; created_at: string
}

export function ActiveCheckins({ hotelId }: { hotelId: string }) {
  const [checkins, setCheckins] = useState<any[]>([])
  const [services, setServices] = useState<Record<string, ExtraService[]>>({})
  const [search, setSearch] = useState('')
  const [addingService, setAddingService] = useState<string | null>(null)
  const [serviceForm, setServiceForm] = useState({ description: '', amount: '', quantity: '1' })

  const fetch = async () => {
    if (!hotelId) return
    const supabase = createClient()
    const { data } = await supabase.from('checkins').select('*, guests(full_name, dni), rooms(number, type, price_per_night)')
      .eq('hotel_id', hotelId).eq('status', 'active')
    setCheckins(data ?? [])
  }

  const fetchServices = async (checkinId: string) => {
    const supabase = createClient()
    const { data } = await supabase.from('extra_services').select('*').eq('checkin_id', checkinId)
    setServices(prev => ({ ...prev, [checkinId]: data ?? [] }))
  }

  useEffect(() => { fetch() }, [hotelId])

  const filtered = checkins.filter((c) => {
    if (!search) return true
    const q = search.toLowerCase()
    return c.rooms?.number?.toLowerCase().includes(q) || c.guests?.full_name?.toLowerCase().includes(q)
  })

  const checkout = async (checkin: any) => {
    try {
      await performCheckout({ checkin_id: checkin.id, room_id: checkin.room_id, hotel_id: hotelId })
      toast.success('Check-out completado'); fetch()
    } catch { toast.error('Error al hacer check-out') }
  }

  const handleAddService = async (checkinId: string) => {
    if (!serviceForm.description || !serviceForm.amount) { toast.error('Completa descripción y monto'); return }
    try {
      const { addExtraService } = await import('@/lib/extra-services')
      await addExtraService(checkinId, hotelId, serviceForm.description, Number(serviceForm.amount), Number(serviceForm.quantity) || 1)
      toast.success('Servicio agregado')
      setAddingService(null)
      setServiceForm({ description: '', amount: '', quantity: '1' })
      fetchServices(checkinId)
    } catch (e: any) { toast.error(e.message) }
  }

  const handleRemoveService = async (serviceId: string) => {
    try {
      const { removeExtraService } = await import('@/lib/extra-services')
      await removeExtraService(serviceId, hotelId)
      setServices(prev => {
        const updated = { ...prev }
        for (const key of Object.keys(updated)) {
          updated[key] = updated[key].filter(s => s.id !== serviceId)
        }
        return updated
      })
    } catch (e: any) { toast.error(e.message) }
  }

  const calcTotal = (c: any) => {
    const base = Number(c.price_per_night) * Number(c.nights || 1)
    const extras = (services[c.id] || []).reduce((s, e) => s + Number(e.amount) * Number(e.quantity), 0)
    return base + extras
  }

  return (
    <div className="bg-card rounded-xl shadow-sm border border-border p-6">
      <h2 className="text-lg font-semibold mb-4">Check-ins activos</h2>
      <div className="relative mb-4">
        <Search className="absolute left-3 top-2.5 text-muted-foreground" size={16} />
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por habitación o huésped..." className="w-full border border-border rounded-lg pl-9 pr-3 py-2 text-sm" />
      </div>
      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">{search ? 'Sin resultados' : 'No hay check-ins activos'}</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => (
            <div key={c.id} className="bg-muted rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="font-medium">{c.guests?.full_name}</p>
                  <p className="text-sm text-muted-foreground">Hab {c.rooms?.number} ({c.rooms?.type})</p>
                  <p className="text-xs text-muted-foreground">
                    Desde {c.check_in_at?.split('T')[0]} · S/ {Number(c.price_per_night).toFixed(2)}/noche
                    · {c.nights || 1} noche(s)
                  </p>
                  <p className="text-sm font-semibold mt-1">Total: S/ {calcTotal(c).toFixed(2)}</p>
                </div>
                <button onClick={() => checkout(c)}
                  className="bg-orange-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-orange-600 shrink-0 ml-3">Check-out</button>
              </div>

              {/* Extra services */}
              <div className="border-t border-border/50 pt-2">
                <button onClick={() => {
                  if (addingService === c.id) { setAddingService(null); return }
                  setAddingService(c.id)
                  fetchServices(c.id)
                }} className="flex items-center gap-1.5 text-xs text-primary font-medium hover:underline">
                  <Receipt size={14} /> {addingService === c.id ? 'Ocultar servicios' : 'Agregar servicios extra'}
                </button>

                {addingService === c.id && (
                  <div className="mt-2 space-y-2">
                    {services[c.id]?.length > 0 && (
                      <div className="space-y-1">
                        {services[c.id].map((s) => (
                          <div key={s.id} className="flex items-center justify-between bg-white rounded-lg px-3 py-2 text-xs">
                            <span>{s.description} {s.quantity > 1 && `(x${s.quantity})`}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">S/ {Number(s.amount * s.quantity).toFixed(2)}</span>
                              <button onClick={() => handleRemoveService(s.id)} className="text-red-500 hover:text-red-700">
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <input value={serviceForm.description} onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                        placeholder="Ej: Minibar, Lavandería" className="flex-1 border border-border rounded-lg px-3 py-1.5 text-xs" />
                      <input type="number" value={serviceForm.amount} onChange={(e) => setServiceForm({ ...serviceForm, amount: e.target.value })}
                        placeholder="S/ 0.00" className="w-20 border border-border rounded-lg px-3 py-1.5 text-xs" />
                      <input type="number" value={serviceForm.quantity} onChange={(e) => setServiceForm({ ...serviceForm, quantity: e.target.value })}
                        min="1" className="w-14 border border-border rounded-lg px-3 py-1.5 text-xs" />
                      <button onClick={() => handleAddService(c.id)}
                        className="bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-xs font-medium hover:opacity-90">
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
