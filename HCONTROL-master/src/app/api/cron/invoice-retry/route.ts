import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { consultarEstado } from '@/lib/facturacion/lucode'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  const expectedToken = process.env.CRON_SECRET
  if (!expectedToken || authHeader !== `Bearer ${expectedToken}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const svc = createServiceClient()
  const resultados: { invoice: string; estadoAnterior: string; estadoNuevo: string }[] = []

  // 1. Poll PENDIENTE invoices — consultar estado actual en SUNAT
  const { data: pending } = await svc
    .from('invoices')
    .select('*, hotel_fiscal_config!inner(lucode_token)')
    .eq('estado', 'PENDIENTE')
    .limit(50)

  for (const inv of pending ?? []) {
    try {
      const token = (inv as any).hotel_fiscal_config?.lucode_token
      if (!token) continue
      const estadoRes = await consultarEstado(token, inv.serie, inv.numero)
      const nuevoEstado = estadoRes.payload?.estado
      if (nuevoEstado && nuevoEstado !== 'PENDIENTE') {
        await svc.from('invoices').update({
          estado: nuevoEstado,
          hash: estadoRes.payload?.hash,
          xml_url: estadoRes.payload?.xml,
          cdr_url: estadoRes.payload?.cdr,
          pdf_url: estadoRes.payload?.pdf?.ticket,
        }).eq('id', inv.id)
        resultados.push({ invoice: `${inv.serie}-${inv.numero}`, estadoAnterior: 'PENDIENTE', estadoNuevo: nuevoEstado })
      }
    } catch {
      /* individual invoice failure, continue with next */
    }
  }

  // 2. Retry RECHAZADO invoices (up to 3 days old)
  const tresDiasAtras = new Date(Date.now() - 3 * 86400000).toISOString()
  const { data: rejected } = await svc
    .from('invoices')
    .select('*, hotel_fiscal_config!inner(lucode_token)')
    .eq('estado', 'RECHAZADO')
    .gte('created_at', tresDiasAtras)
    .limit(20)

  for (const inv of rejected ?? []) {
    try {
      const token = (inv as any).hotel_fiscal_config?.lucode_token
      if (!token) continue
      const estadoRes = await consultarEstado(token, inv.serie, inv.numero)
      const nuevoEstado = estadoRes.payload?.estado
      if (nuevoEstado && nuevoEstado !== 'RECHAZADO') {
        await svc.from('invoices').update({
          estado: nuevoEstado,
          hash: estadoRes.payload?.hash,
          xml_url: estadoRes.payload?.xml,
          cdr_url: estadoRes.payload?.cdr,
          pdf_url: estadoRes.payload?.pdf?.ticket,
        }).eq('id', inv.id)
        resultados.push({ invoice: `${inv.serie}-${inv.numero}`, estadoAnterior: 'RECHAZADO', estadoNuevo: nuevoEstado })
      }
    } catch {
      /* individual invoice failure */
    }
  }

  return NextResponse.json({
    ok: true,
    procesados: resultados.length,
    resultados,
    timestamp: new Date().toISOString(),
  })
}
