'use client'

import IncomeChart from '@/components/charts/IncomeChart'
import OccupancyChart from '@/components/charts/OccupancyChart'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell, PieChart, Pie } from 'recharts'

const ROOM_TYPE_COLORS: Record<string, string> = {
  simple: '#16a34a', doble: '#2563eb', triple: '#d97706',
  matrimonial: '#dc2626', familiar: '#7c3aed', suite: '#0891b2',
}

const ROOM_TYPE_LABELS: Record<string, string> = {
  simple: 'Simple', doble: 'Doble', triple: 'Triple',
  matrimonial: 'Matrimonial', familiar: 'Familiar', suite: 'Suite',
}

export default function DashboardCharts({ section, ...props }: any) {
  if (section === 'incomeChart') return <IncomeChartSection {...props} />
  if (section === 'occupancyChart') return <OccupancyChartSection {...props} />
  if (section === 'prevWeekChart') return <PrevWeekChart {...props} />
  if (section === 'roomsPieChart') return <RoomsPieChart {...props} />
  return null
}

function IncomeChartSection({ data }: { data: { label: string; income: number; expense: number }[] }) {
  return <IncomeChart data={data} title="Últimos 7 días — Ingresos vs Egresos" />
}

function OccupancyChartSection({ data }: { data: { available: number; occupied: number; cleaning: number; maintenance: number } }) {
  return <OccupancyChart data={data} />
}

function PrevWeekChart({ data }: { data: { label: string; income: number; expense: number }[] }) {
  if (!data.length) return null
  return (
    <div className="bg-white rounded-xl border border-border p-5 shadow-sm">
      <h3 className="text-sm font-bold text-foreground mb-4">Semana anterior — Ingresos vs Egresos</h3>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
          <Tooltip />
          <Bar dataKey="income" name="Ingresos" fill="var(--primary)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="expense" name="Egresos" fill="var(--danger)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function RoomsPieChart({ roomsByType }: { roomsByType: { name: string; value: number; occupied: number; fill: string }[] }) {
  if (roomsByType.every(d => d.value === 0)) return <p className="text-sm text-muted-foreground text-center py-8">Sin datos</p>
  return (
    <div className="flex items-center gap-6">
      <ResponsiveContainer width={140} height={140}>
        <PieChart>
          <Pie data={roomsByType} cx="50%" cy="50%" innerRadius={38} outerRadius={60} paddingAngle={2} dataKey="value">
            {roomsByType.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
      <div className="space-y-1.5">
        {roomsByType.map((d) => (
          <div key={d.name} className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.fill }} />
            <span className="text-muted-foreground">{d.name}</span>
            <span className="font-bold text-foreground">{d.value}</span>
            {d.occupied > 0 && <span className="text-red-500">({d.occupied} occ.)</span>}
          </div>
        ))}
      </div>
    </div>
  )
}