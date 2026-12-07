'use client'

import { useState, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { useUser } from '@/hooks/useUser'
import { BedDouble, LogIn, LogOut, DollarSign, TrendingUp, Users, Receipt, Rocket } from 'lucide-react'
import { fmtDate, fmtDateTime } from '@/lib/utils/dates'
import KpiCard from '@/components/charts/KpiCard'
import type { Room } from '@/types'
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard'
import { useQuery } from '@tanstack/react-query'
import { getAllDashboardData } from './actions'

const DashboardCharts = dynamic(() => import('./DashboardCharts'), { ssr: false })

interface DashResult { rooms: Room[]; free: number; occupied: number; cleaning: number; maintenance: number; todayCheckins: number; todayCheckouts: number; yesterdayCheckins: number; yesterdayCheckouts: number; todayIncome: number; todayExpense: number; yesterdayIncome: number; activeGuests: number; weekly: { date: string; income: number; expense: number }[] }

export default function DashboardPage() {
  const { profile } = useUser()
  const [showOnboarding, setShowOnboarding] = useState(false)

  const { data: dashData, isLoading } = useQuery({
    queryKey: ['dashboard-hotel', profile?.hotel_id],
    queryFn: () => getAllDashboardData(profile?.hotel_id!),
    enabled: !!profile?.hotel_id,
    staleTime: 30_000,
  })

  const data = dashData?.result as DashResult | null
  const recentCheckins = dashData?.checkins ?? []
  const prevWeek = dashData?.prevWeek ?? []
  const onboardingIncomplete = dashData ? !dashData.onboardingCompleted : false

  const stats = data ?? {
    free: 0, occupied: 0, cleaning: 0, maintenance: 0,
    todayCheckins: 0, todayCheckouts: 0,
    todayIncome: 0, todayExpense: 0,
    activeGuests: 0, yesterdayIncome: 0,
    yesterdayCheckins: 0, yesterdayCheckouts: 0,
  }

  const rooms = data?.rooms ?? []

  const incomeData = useMemo(() => {
    if (!data?.weekly) return []
    const weekdays: Record<string, string> = { Mon: 'Lun', Tue: 'Mar', Wed: 'Mié', Thu: 'Jue', Fri: 'Vie', Sat: 'Sáb', Sun: 'Dom' }
    return data.weekly.map((d: { date: string; income: number; expense: number }) => {
      const date = new Date(d.date + 'T12:00:00')
      const enDay = date.toLocaleDateString('en-US', { weekday: 'short' })
      return { label: weekdays[enDay] ?? enDay.slice(0, 3), income: d.income, expense: d.expense }
    })
  }, [data?.weekly])

  const roomsByFloor = useMemo(() => {
    return rooms.reduce<Record<number, Room[]>>((acc, room) => {
      const f = room.floor || 1
      if (!acc[f]) acc[f] = []
      acc[f].push(room)
      return acc
    }, {})
  }, [rooms])

  const roomsByType = useMemo(() => {
    const colors: Record<string, string> = { simple: '#16a34a', doble: '#2563eb', triple: '#d97706', matrimonial: '#dc2626', familiar: '#7c3aed', suite: '#0891b2' }
    const labels: Record<string, string> = { simple: 'Simple', doble: 'Doble', triple: 'Triple', matrimonial: 'Matrimonial', familiar: 'Familiar', suite: 'Suite' }
    const counts: Record<string, { total: number; occupied: number }> = {}
    for (const room of rooms) {
      const t = room.type || 'simple'
      if (!counts[t]) counts[t] = { total: 0, occupied: 0 }
      counts[t].total++
      if (room.status === 'occupied') counts[t].occupied++
    }
    return Object.entries(counts).map(([type, data]) => ({
      name: labels[type] || type,
      value: data.total,
      occupied: data.occupied,
      fill: colors[type] || '#6b7280',
    }))
  }, [rooms])

  const revPAR = useMemo(() => {
    if (!rooms.length) return 0
    const totalRooms = rooms.length
    const totalIncome = data?.todayIncome ?? 0
    return totalRooms > 0 ? totalIncome / totalRooms : 0
  }, [rooms, data?.todayIncome])

  const trendDir = (curr: number, prev: number) => curr > prev ? 'up' : curr < prev ? 'down' : 'neutral'
  const pct = (curr: number, prev: number) => prev === 0 ? (curr > 0 ? '+100%' : '0%') : `${((curr - prev) / prev * 100).toFixed(0)}%`
  const trendLabel = (curr: number, prev: number) => `${pct(curr, prev)} vs ayer`

  return (
    <div className="space-y-6">
      {onboardingIncomplete && !showOnboarding && (
        <div className="bg-gradient-to-r from-blue-600 to-cyan-500 rounded-xl p-5 text-white shadow-lg">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Rocket size={24} className="shrink-0 mt-1" />
              <div>
                <h3 className="font-bold text-lg">Configuración inicial pendiente</h3>
                <p className="text-sm text-white/80 mt-1">Completa los datos de tu hotel, token SUNAT y crea tu primer recepcionista.</p>
              </div>
            </div>
            <button onClick={() => setShowOnboarding(true)}
              className="shrink-0 bg-white text-blue-600 px-5 py-2 rounded-lg font-semibold text-sm hover:bg-blue-50 transition-colors">
              Configurar ahora
            </button>
          </div>
        </div>
      )}

      {showOnboarding && <OnboardingWizard onComplete={() => setShowOnboarding(false)} />}

      <div>
        <h1 className="text-2xl font-bold text-foreground">Panel del Hotel</h1>
        <p className="text-muted-foreground">{fmtDate(new Date())} — Resumen operativo diario</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="bg-white rounded-xl border border-border p-5 h-28 animate-pulse" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard title="Libres" value={String(stats.free)} icon={BedDouble} color="green" />
            <KpiCard title="Ocupadas" value={String(stats.occupied)} icon={BedDouble} color="red" />
            <KpiCard title="Huéspedes" value={String(stats.activeGuests)} icon={Users} color="primary" />
            <KpiCard title="Ingresos hoy" value={`S/ ${stats.todayIncome.toFixed(2)}`} icon={DollarSign} color="primary"
              trend={trendDir(stats.todayIncome, stats.yesterdayIncome)} trendLabel={trendLabel(stats.todayIncome, stats.yesterdayIncome)} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <KpiCard title="Check-ins hoy" value={String(stats.todayCheckins)} icon={LogIn} color="green"
              trend={trendDir(stats.todayCheckins, stats.yesterdayCheckins)} trendLabel={trendLabel(stats.todayCheckins, stats.yesterdayCheckins)} />
            <KpiCard title="Check-outs hoy" value={String(stats.todayCheckouts)} icon={LogOut} color="amber"
              trend={trendDir(stats.todayCheckouts, stats.yesterdayCheckouts)} trendLabel={trendLabel(stats.todayCheckouts, stats.yesterdayCheckouts)} />
            <KpiCard title="Gastos hoy" value={`S/ ${stats.todayExpense.toFixed(2)}`} icon={DollarSign} color="red" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DashboardCharts section="incomeChart" data={incomeData} />
            <DashboardCharts section="occupancyChart" data={{ available: stats.free, occupied: stats.occupied, cleaning: stats.cleaning, maintenance: stats.maintenance }} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-gradient-to-r from-primary/5 to-transparent border border-primary/20 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Resumen del día</h3>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                <div className="bg-white rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">Ocupación</p>
                  <p className="text-lg font-bold text-foreground">{rooms.length ? Math.round(stats.occupied / rooms.length * 100) : 0}%</p>
                </div>
                <div className="bg-white rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">Check-ins hoy</p>
                  <p className="text-lg font-bold text-foreground">{stats.todayCheckins}</p>
                </div>
                <div className="bg-white rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">RevPAR</p>
                  <p className="text-lg font-bold text-foreground">S/ {revPAR.toFixed(2)}</p>
                </div>
                <div className="bg-white rounded-lg border border-border p-3">
                  <p className="text-muted-foreground">Habitaciones libres</p>
                  <p className="text-lg font-bold text-foreground">{stats.free} / {rooms.length}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-border p-5 shadow-sm">
              <h3 className="text-sm font-bold text-foreground mb-4">Habitaciones por tipo</h3>
                      <DashboardCharts section="roomsPieChart" roomsByType={roomsByType} />
            </div>
          </div>

          <DashboardCharts section="prevWeekChart" data={prevWeek} />

          {recentCheckins.length > 0 && (
            <div className="bg-white rounded-xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <Receipt className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Últimos check-ins</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-2 text-muted-foreground font-medium">Huésped</th>
                      <th className="text-left py-2 px-2 text-muted-foreground font-medium">Habitación</th>
                      <th className="text-left py-2 px-2 text-muted-foreground font-medium">Check-in</th>
                      <th className="text-right py-2 px-2 text-muted-foreground font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentCheckins.map((c: any) => (
                      <tr key={c.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-2 px-2 font-medium">{c.guests?.full_name || '—'}</td>
                        <td className="py-2 px-2 text-muted-foreground">{c.rooms?.number || '—'}</td>
                        <td className="py-2 px-2 text-muted-foreground">{fmtDateTime(c.check_in_at)}</td>
                        <td className="py-2 px-2 text-right font-semibold">S/ {Number(c.total_price || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border border-border p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-foreground">Mapa de Habitaciones</h2>
              <div className="flex gap-2 md:gap-3 text-[11px] md:text-xs font-semibold">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-500" /> Libre</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-500" /> Ocupada</span>
                <span className="hidden sm:flex items-center gap-1"><span className="w-3 h-3 rounded bg-yellow-500" /> Limpieza</span>
                <span className="hidden sm:flex items-center gap-1"><span className="w-3 h-3 rounded bg-gray-500" /> Mant.</span>
              </div>
            </div>
            {rooms.length === 0 ? (
              <p className="text-center py-12 text-muted-foreground">No hay habitaciones registradas.</p>
            ) : (
              <div className="space-y-6">
                {Object.entries(roomsByFloor).sort(([a], [b]) => Number(a) - Number(b)).map(([floor, floorRooms]) => (
                  <div key={floor} className="border-b border-border last:border-0 pb-4 last:pb-0">
                    <h3 className="text-sm font-bold text-foreground mb-3">Piso {floor}</h3>
                    <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-1.5 md:gap-2">
                      {floorRooms.map(room => {
                        const sc = room.status === 'available' ? 'bg-green-500 hover:bg-green-600 text-white' :
                          room.status === 'occupied' ? 'bg-red-500 hover:bg-red-600 text-white' :
                          room.status === 'cleaning' ? 'bg-yellow-500 hover:bg-yellow-600 text-white' : 'bg-gray-500 hover:bg-gray-600 text-white'
                        return (
                          <div key={room.id} title={`Hab ${room.number} - ${room.status}`}
                            className={`aspect-square rounded-xl flex flex-col items-center justify-center p-1 transition-all cursor-pointer shadow-sm ${sc}`}>
                            <span className="text-sm font-bold">{room.number}</span>
                            <span className="text-[9px] md:text-[10px] uppercase tracking-wider opacity-90">{room.type.substring(0, 3)}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
