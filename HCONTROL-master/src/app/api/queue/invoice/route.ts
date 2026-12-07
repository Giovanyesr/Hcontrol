import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { emitirComprobanteConReintento } from '@/lib/facturacion/lucode'

export async function POST(req: NextRequest) {
  try {
    if (req.headers.get('authorization') !== `Bearer ${process.env.QSTASH_CURRENT_SIGNING_KEY}` &&
        req.headers.get('authorization') !== `Bearer ${process.env.QSTASH_NEXT_SIGNING_KEY}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { hotel_id, checkin_id, tipo, cliente_tipo_documento, cliente_numero_documento, cliente_denominacion, cliente_direccion } = body

    if (!hotel_id || !checkin_id || !tipo) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const svc = createServiceClient()

    const { data: config } = await svc.from('hotel_fiscal_config')
      .select('lucode_token, serie_factura, serie_boleta')
      .eq('hotel_id', hotel_id)
      .single()

    if (!config?.lucode_token) {
      return NextResponse.json({ error: 'Fiscal config not found' }, { status: 400 })
    }

    const serie = tipo === 'factura' ? config.serie_factura : config.serie_boleta

    const { data: lastInvoice } = await svc
      .from('invoices')
      .select('numero')
      .eq('hotel_id', hotel_id)
      .eq('tipo', tipo)
      .eq('serie', serie)
      .order('numero', { ascending: false })
      .limit(1)
      .maybeSingle()

    const numero = (lastInvoice?.numero ?? 0) + 1

    const { data: checkin } = await svc
      .from('checkins')
      .select('*, guests(full_name, dni, email), rooms(number)')
      .eq('id', checkin_id)
      .single()

    if (!checkin) {
      return NextResponse.json({ error: 'Check-in not found' }, { status: 404 })
    }

    const total = Number(checkin.total_price)
    const valorUnitario = total / 1.18

    const items = [{
      unidad_de_medida: 'ZZ',
      descripcion: `Alojamiento - Hab. ${checkin.rooms?.number} - ${checkin.guests?.full_name}`,
      cantidad: 1,
      valor_unitario: Math.round(valorUnitario * 1000000) / 1000000,
      porcentaje_igv: '18',
      codigo_tipo_afectacion_igv: '10',
      nombre_tributo: 'IGV',
    }]

    const result = await emitirComprobanteConReintento({
      token: config.lucode_token,
      tipo,
      serie,
      numero,
      cliente_tipo_documento,
      cliente_numero_documento,
      cliente_denominacion,
      cliente_direccion: cliente_direccion || '',
      items,
      total,
      sandbox: false,
    })

    const { error: dbError } = await svc.from('invoices').insert({
      hotel_id,
      checkin_id,
      tipo,
      serie,
      numero,
      monto: total,
      cliente_tipo_documento,
      cliente_numero_documento,
      cliente_denominacion,
      estado: result.payload?.estado ?? (result.success ? 'aceptado' : 'pendiente'),
      hash: result.payload?.hash,
      xml_url: result.payload?.xml,
      cdr_url: result.payload?.cdr,
      pdf_url: result.payload?.pdf?.ticket,
    })

    if (dbError) {
      return NextResponse.json({ error: 'DB insert failed: ' + dbError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, tipo, serie, numero, estado: result.payload?.estado })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: 'Emission failed: ' + msg }, { status: 500 })
  }
}
