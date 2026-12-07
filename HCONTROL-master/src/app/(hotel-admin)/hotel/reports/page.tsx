'use client'

import { useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/useUser'
import { BarChart3, Building2, Users, Receipt, FileDown, Calendar, BookOpen, Landmark } from 'lucide-react'
import { toast } from 'sonner'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { exportToExcel } from '@/lib/excel'

const ReportsCharts = dynamic(() => import('./ReportsCharts'), { ssr: false })

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

type Tab = 'dashboard' | 'balance' | 'diario'

export default function ReportsPage() {
  const { profile } = useUser()
  const [tab, setTab] = useState<Tab>('dashboard')
  const [diarioDate, setDiarioDate] = useState(new Date().toISOString().split('T')[0])

  const sixMonthsAgo = useMemo(() => { const d = new Date(); d.setMonth(d.getMonth() - 6); return d }, [])

  const { data: reportData, isLoading } = useQuery({
    queryKey: ['reports', profile?.hotel_id],
    queryFn: async () => {
      const supabase = createClient()
      const hid = profile?.hotel_id
      if (!hid) return { monthlyIncome: [], occupancy: 0, topGuests: [], cashClosures: [] }

      const [incomeRes, roomsRes, checkinsRes, closuresRes] = await Promise.all([
        supabase.from('cash_movements').select('amount, created_at').eq('hotel_id', hid).eq('type', 'income').gte('created_at', sixMonthsAgo.toISOString()).order('created_at'),
        supabase.from('rooms').select('status').eq('hotel_id', hid),
        supabase.from('checkins').select('guest_id').eq('hotel_id', hid),
        supabase.from('cash_closures').select('*').eq('hotel_id', hid).order('date', { ascending: false }),
      ])

      const monthlyIncome = incomeRes.data ?? []
      const total = roomsRes.data?.length ?? 0
      const occ = roomsRes.data?.filter(r => r.status === 'occupied').length ?? 0
      const occupancy = total > 0 ? Math.round((occ / total) * 100) : 0

      const guestCounts: Record<string, number> = {}
      checkinsRes.data?.forEach(g => { guestCounts[g.guest_id] = (guestCounts[g.guest_id] ?? 0) + 1 })
      const sorted = Object.entries(guestCounts).sort(([, a], [, b]) => b - a).slice(0, 5)
      let topGuests: { name: string; visits: number }[] = []
      if (sorted.length > 0) {
        const { data: guests } = await supabase.from('guests').select('id, full_name').in('id', sorted.map(([id]) => id))
        const guestMap = Object.fromEntries((guests || []).map(g => [g.id, g.full_name]))
        topGuests = sorted.map(([id, count]) => ({ name: guestMap[id] || '—', visits: count }))
      }

      return { monthlyIncome, occupancy, topGuests, cashClosures: closuresRes.data ?? [] }
    },
    enabled: !!profile?.hotel_id,
    staleTime: 60_000,
  })

  const { data: balanceData, isLoading: balanceLoading } = useQuery({
    queryKey: ['balance-mensual', profile?.hotel_id],
    queryFn: async () => {
      const hid = profile?.hotel_id
      if (!hid) return []
      const supabase = createClient()
      const yearAgo = new Date(); yearAgo.setMonth(yearAgo.getMonth() - 12)
      const { data } = await supabase.from('cash_movements').select('amount, type, created_at').eq('hotel_id', hid).gte('created_at', yearAgo.toISOString())
      const byMonth: Record<string, { income: number; expense: number }> = {}
      for (const m of data ?? []) {
        const month = m.created_at?.slice(0, 7)
        if (!month) continue
        if (!byMonth[month]) byMonth[month] = { income: 0, expense: 0 }
        if (m.type === 'income') byMonth[month].income += Number(m.amount)
        else byMonth[month].expense += Number(m.amount)
      }
      return Object.entries(byMonth).map(([m, v]) => {
        const [y, mn] = m.split('-')
        return { mes: `${MONTHS[parseInt(mn) - 1]} ${y}`, ingresos: v.income, egresos: v.expense, balance: v.income - v.expense }
      })
    },
    enabled: !!profile?.hotel_id,
    staleTime: 120_000,
  })

  const { data: diarioData, isLoading: diarioLoading } = useQuery({
    queryKey: ['libro-diario', profile?.hotel_id, diarioDate],
    queryFn: async () => {
      const hid = profile?.hotel_id
      if (!hid) return []
      const supabase = createClient()
      const dayStart = `${diarioDate}T00:00:00${(() => { const o = -new Date().getTimezoneOffset(); return `${o >= 0 ? '+' : '-'}${String(Math.abs(Math.floor(o / 60))).padStart(2, '0')}:${String(o % 60).padStart(2, '0')}` })()}`
      const dayEnd = `${diarioDate}T23:59:59${(() => { const o = -new Date().getTimezoneOffset(); return `${o >= 0 ? '+' : '-'}${String(Math.abs(Math.floor(o / 60))).padStart(2, '0')}:${String(o % 60).padStart(2, '0')}` })()}`
      const { data } = await supabase.from('cash_movements')
        .select('*, checkins!left(guests(full_name))')
        .eq('hotel_id', hid)
        .gte('created_at', dayStart)
        .lte('created_at', dayEnd)
        .order('created_at', { ascending: true })
      return (data ?? []).map(m => ({
        hora: new Date(m.created_at).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
        tipo: m.type === 'income' ? 'Ingreso' : 'Egreso',
        metodo: m.payment_method || '—',
        concepto: m.description || '—',
        cliente: (m as any).checkins?.guests?.full_name || '—',
        monto: Number(m.amount).toFixed(2),
      }))
    },
    enabled: !!profile?.hotel_id && !!diarioDate,
    staleTime: 60_000,
  })

  const monthlyIncome = reportData?.monthlyIncome ?? []
  const occupancy = reportData?.occupancy ?? 0
  const topGuests = reportData?.topGuests ?? []
  const cashClosures = reportData?.cashClosures ?? []

  const incomeByMonth: Record<string, number> = {}
  monthlyIncome.forEach(m => {
    const month = m.created_at?.slice(0, 7)
    if (month) incomeByMonth[month] = (incomeByMonth[month] ?? 0) + Number(m.amount)
  })
  const chartData = Object.entries(incomeByMonth).map(([m, total]) => {
    const [y, mn] = m.split('-')
    return { label: `${MONTHS[parseInt(mn) - 1]} ${y.slice(2)}`, income: total }
  })
  const totalIncome = monthlyIncome.reduce((s, m) => s + Number(m.amount), 0)
  const totalClosures = cashClosures.length

  const handleExportBalance = () => {
    if (!balanceData?.length) { toast.error('No hay datos para exportar'); return }
    exportToExcel(balanceData as any, `balance-mensual-${new Date().toISOString().split('T')[0]}`)
    toast.success('Balance exportado')
  }

  const handleExportDiario = () => {
    if (!diarioData?.length) { toast.error('No hay movimientos en esta fecha'); return }
    exportToExcel(diarioData as any, `libro-diario-${diarioDate}`)
    toast.success('Libro diario exportado')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Reportes</h1>
        <p className="text-muted-foreground">Estadísticas, balance mensual y libro diario.</p>
      </div>

      <div className="flex gap-1 bg-muted rounded-lg p-1 w-fit">
        <button onClick={() => setTab('dashboard')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === 'dashboard' ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
          <BarChart3 size={16} /> Dashboard
        </button>
        <button onClick={() => setTab('balance')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === 'balance' ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
          <Landmark size={16} /> Balance Mensual
        </button>
        <button onClick={() => setTab('diario')}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === 'diario' ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
          <BookOpen size={16} /> Libro Diario
        </button>
      </div>

      {tab === 'dashboard' && (
        isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => <div key={i} className="bg-white rounded-xl border border-border p-6 h-32 animate-pulse" />)}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-border p-5">
                <div className="flex items-center gap-2 text-primary mb-2">
                  <BarChart3 size={18} />
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Total Ingresos</span>
                </div>
                <p className="text-2xl font-bold text-foreground">S/ {totalIncome.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground mt-1">Últimos 6 meses</p>
              </div>
              <div className="bg-white rounded-xl border border-border p-5">
                <div className="flex items-center gap-2 text-green-600 mb-2">
                  <Building2 size={18} />
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Ocupación</span>
                </div>
                <p className="text-2xl font-bold text-foreground">{occupancy}%</p>
                <div className="mt-2 w-full h-1.5 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-green-500 rounded-full transition-all duration-500" style={{ width: `${occupancy}%` }} />
                </div>
              </div>
              <div className="bg-white rounded-xl border border-border p-5">
                <div className="flex items-center gap-2 text-amber-600 mb-2">
                  <Users size={18} />
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Top Huéspedes</span>
                </div>
                <div className="space-y-1">
                  {topGuests.map((g, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <span className="text-foreground truncate">{g.name}</span>
                      <span className="font-bold text-primary ml-2">{g.visits}</span>
                    </div>
                  ))}
                  {topGuests.length === 0 && <p className="text-xs text-muted-foreground">Sin datos</p>}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-border p-5">
                <div className="flex items-center gap-2 text-violet-600 mb-2">
                  <Receipt size={18} />
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Cierres de Caja</span>
                </div>
                <p className="text-2xl font-bold text-foreground">{totalClosures}</p>
                <p className="text-xs text-muted-foreground mt-1">Histórico total</p>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-border p-5">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4">
                <BarChart3 className="w-4 h-4 text-primary" /> Ingresos Mensuales
              </h3>
              {chartData.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Sin datos de ingresos</p>
              ) : (
                <ReportsCharts data={chartData} />
              )}
            </div>

            <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
              <div className="p-5 border-b border-border">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-primary" /> Historial de Cierres de Caja
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-muted border-b border-border">
                    <tr>
                      <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Fecha</th>
                      <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Ingresos</th>
                      <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Egresos</th>
                      <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {cashClosures.map((c) => (
                      <tr key={c.id} className="hover:bg-muted/50 transition-colors">
                        <td className="px-5 py-3 text-sm text-foreground">{c.date?.slice(0, 10)}</td>
                        <td className="px-5 py-3 text-sm text-green-600 font-medium">S/ {Number(c.total_income).toFixed(2)}</td>
                        <td className="px-5 py-3 text-sm text-red-500 font-medium">S/ {Number(c.total_expense).toFixed(2)}</td>
                        <td className="px-5 py-3 text-sm font-bold text-foreground">S/ {Number(c.balance).toFixed(2)}</td>
                      </tr>
                    ))}
                    {cashClosures.length === 0 && (
                      <tr><td colSpan={4} className="px-5 py-8 text-center text-muted-foreground text-sm">Sin cierres registrados.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )
      )}

      {tab === 'balance' && (
        <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="p-5 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Landmark className="w-4 h-4 text-primary" /> Balance Mensual (12 meses)
            </h3>
            <button onClick={handleExportBalance} disabled={!balanceData?.length}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50">
              <FileDown size={16} /> Exportar Excel
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-muted border-b border-border">
                <tr>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Mes</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Ingresos</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Egresos</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {balanceLoading ? (
                  <tr><td colSpan={4} className="px-5 py-8 text-center text-muted-foreground">Cargando...</td></tr>
                ) : balanceData?.length === 0 ? (
                  <tr><td colSpan={4} className="px-5 py-8 text-center text-muted-foreground">Sin datos de movimientos.</td></tr>
                ) : (
                  balanceData?.map((row, i) => (
                    <tr key={i} className="hover:bg-muted/50 transition-colors">
                      <td className="px-5 py-3 text-sm font-medium text-foreground">{row.mes}</td>
                      <td className="px-5 py-3 text-sm text-green-600 font-medium">S/ {row.ingresos.toFixed(2)}</td>
                      <td className="px-5 py-3 text-sm text-red-500 font-medium">S/ {row.egresos.toFixed(2)}</td>
                      <td className={`px-5 py-3 text-sm font-bold ${row.balance >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                        S/ {row.balance.toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'diario' && (
        <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-4">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" /> Libro Diario
            </h3>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-muted-foreground" />
                <input type="date" value={diarioDate} onChange={(e) => setDiarioDate(e.target.value)}
                  className="border border-border rounded-lg px-3 py-2 text-sm" />
              </div>
              <button onClick={handleExportDiario} disabled={!diarioData?.length}
                className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50">
                <FileDown size={16} /> Exportar Excel
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-muted border-b border-border">
                <tr>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Hora</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Tipo</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Método</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Concepto</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Cliente</th>
                  <th className="px-5 py-3 text-xs font-semibold text-muted-foreground uppercase">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {diarioLoading ? (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">Cargando...</td></tr>
                ) : diarioData?.length === 0 ? (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">Sin movimientos en esta fecha.</td></tr>
                ) : (
                  diarioData?.map((row, i) => (
                    <tr key={i} className="hover:bg-muted/50 transition-colors">
                      <td className="px-5 py-3 text-sm text-muted-foreground">{row.hora}</td>
                      <td className="px-5 py-3 text-sm">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase ${row.tipo === 'Ingreso' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {row.tipo}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-sm text-muted-foreground capitalize">{row.metodo}</td>
                      <td className="px-5 py-3 text-sm text-foreground">{row.concepto}</td>
                      <td className="px-5 py-3 text-sm text-foreground">{row.cliente}</td>
                      <td className={`px-5 py-3 text-sm font-bold ${row.tipo === 'Ingreso' ? 'text-green-600' : 'text-red-500'}`}>
                        S/ {row.monto}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}