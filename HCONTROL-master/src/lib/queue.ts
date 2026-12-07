import { Client } from '@upstash/qstash'

function getClient() {
  const token = process.env.QSTASH_TOKEN
  if (!token) return null
  return new Client({ token })
}

export async function enqueueInvoiceEmission(payload: {
  hotel_id: string
  checkin_id: string
  tipo: 'boleta' | 'factura'
  cliente_tipo_documento: string
  cliente_numero_documento: string
  cliente_denominacion: string
  cliente_direccion?: string
}) {
  const client = getClient()
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://hcontrol.org.pe'

  if (!client) {
    // Fallback: process synchronously
    const { emitirComprobanteAction } = await import('@/app/(hotel-admin)/hotel/invoices/actions')
    const formData = new FormData()
    Object.entries(payload).forEach(([k, v]) => formData.append(k, String(v)))
    return emitirComprobanteAction(formData)
  }

  const job = await client.publishJSON({
    url: `${baseUrl}/api/queue/invoice`,
    body: payload,
    retries: 2,
  })

  return { queued: true, messageId: job.messageId }
}
