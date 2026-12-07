const BASE_SANDBOX = 'https://sandbox.apisunat.pe/api/v3'
const BASE_PROD = 'https://app.apisunat.pe/api/v3'
const FETCH_TIMEOUT = 15_000

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = FETCH_TIMEOUT) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...options, signal: controller.signal })
    return res
  } finally {
    clearTimeout(timer)
  }
}

export interface LucodeItem {
  unidad_de_medida: string
  descripcion: string
  cantidad: number
  valor_unitario: number
  porcentaje_igv: string
  codigo_tipo_afectacion_igv: string
  nombre_tributo: string
}

export interface EmitirParams {
  token: string
  tipo: 'boleta' | 'factura'
  serie: string
  numero: number
  moneda?: string
  cliente_tipo_documento: string
  cliente_numero_documento: string
  cliente_denominacion: string
  cliente_direccion?: string
  items: LucodeItem[]
  total: number
  observacion?: string
  sandbox?: boolean
}

export interface LucodeResponse {
  success: boolean
  message: string
  payload?: {
    estado: 'ACEPTADO' | 'PENDIENTE' | 'RECHAZADO'
    hash: string
    xml: string
    cdr: string | null
    pdf: { ticket: string; a4?: string }
  }
}

export interface NotaCreditoParams {
  token: string
  tipo: 'boleta' | 'factura'
  serie: string
  numero: number
  serie_referencia: string
  numero_referencia: number
  motivo_baja: string
  moneda?: string
  cliente_tipo_documento: string
  cliente_numero_documento: string
  cliente_denominacion: string
  cliente_direccion?: string
  items: LucodeItem[]
  total: number
  sandbox?: boolean
}

export async function emitirComprobante(params: EmitirParams): Promise<LucodeResponse> {
  const base = params.sandbox ? BASE_SANDBOX : BASE_PROD
  const res = await fetchWithTimeout(`${base}/documents`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.token}`,
    },
    body: JSON.stringify({
      documento: params.tipo,
      serie: params.serie,
      numero: params.numero,
      fecha_de_emision: new Date().toISOString().split('T')[0],
      moneda: params.moneda ?? 'PEN',
      tipo_operacion: '0101',
      cliente_tipo_de_documento: params.cliente_tipo_documento,
      cliente_numero_de_documento: params.cliente_numero_documento,
      cliente_denominacion: params.cliente_denominacion,
      cliente_direccion: params.cliente_direccion ?? '',
      items: params.items,
      total: params.total.toFixed(2),
      observacion: params.observacion,
    }),
  })
  return res.json()
}

export async function emitirComprobanteConReintento(params: EmitirParams, maxRetries = 2): Promise<LucodeResponse> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await emitirComprobante(params)
      if (result.success || attempt === maxRetries) return result
      if (attempt < maxRetries) await new Promise(r => setTimeout(r, (attempt + 1) * 2000))
    } catch (err) {
      if (attempt === maxRetries) return { success: false, message: err instanceof Error ? err.message : 'Error de conexión con SUNAT' }
      await new Promise(r => setTimeout(r, (attempt + 1) * 2000))
    }
  }
  return { success: false, message: 'Máximo de reintentos alcanzado' }
}

export async function emitirNotaCredito(params: NotaCreditoParams): Promise<LucodeResponse> {
  const base = params.sandbox ? BASE_SANDBOX : BASE_PROD
  const res = await fetchWithTimeout(`${base}/documents`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.token}`,
    },
    body: JSON.stringify({
      documento: 'nota_credito',
      serie: params.serie,
      numero: params.numero,
      fecha_de_emision: new Date().toISOString().split('T')[0],
      moneda: params.moneda ?? 'PEN',
      tipo_operacion: '0101',
      documento_referencia: {
        tipo: params.tipo === 'factura' ? '01' : '02',
        serie: params.serie_referencia,
        numero: params.numero_referencia,
      },
      motivo_baja: params.motivo_baja,
      cliente_tipo_de_documento: params.cliente_tipo_documento,
      cliente_numero_de_documento: params.cliente_numero_documento,
      cliente_denominacion: params.cliente_denominacion,
      cliente_direccion: params.cliente_direccion ?? '',
      items: params.items,
      total: params.total.toFixed(2),
    }),
  })
  return res.json()
}

export async function consultarEstado(token: string, serie: string, numero: number, sandbox?: boolean) {
  const base = sandbox ? BASE_SANDBOX : BASE_PROD
  const res = await fetchWithTimeout(`${base}/status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ documento: 'factura', serie, numero }),
  })
  return res.json() as Promise<LucodeResponse>
}

export interface RucData {
  ruc: string
  razon_social: string
  estado: string
  condicion: string
  direccion: string
  departamento: string
  provincia: string
  distrito: string
}

export interface DniData {
  dni: string
  nombres: string
  apellido_paterno: string
  apellido_materno: string
}

export async function consultarDni(token: string, dni: string): Promise<DniData | null> {
  try {
    const res = await fetchWithTimeout(`https://dev.apisunat.pe/api/v1/dni/${dni}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return null
    const json = await res.json()
    if (!json.success) return null
    return {
      dni: json.payload.dni,
      nombres: json.payload.nombres,
      apellido_paterno: json.payload.apellido_paterno,
      apellido_materno: json.payload.apellido_materno,
    }
  } catch {
    return null
  }
}

export async function consultarRuc(token: string, ruc: string): Promise<RucData | null> {
  try {
    const res = await fetchWithTimeout(`https://dev.apisunat.pe/api/v1/business/ruc/${ruc}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return null
    const json = await res.json()
    if (!json.success) return null
    return {
      ruc: json.payload.ruc,
      razon_social: json.payload.razon_social,
      estado: json.payload.estado,
      condicion: json.payload.condicion,
      direccion: json.payload.direccion_fiscal,
      departamento: json.payload.departamento,
      provincia: json.payload.provincia,
      distrito: json.payload.distrito,
    }
  } catch {
    return null
  }
}

export function getNextNumber(ultimoNumero: number | null): number {
  return (ultimoNumero ?? 0) + 1
}

export async function verifyLucodeToken(token: string): Promise<{ valid: boolean; message: string }> {
  try {
    const res = await fetchWithTimeout(`https://dev.apisunat.pe/api/v1/business/ruc/20123456789`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (res.status === 401) {
      return { valid: false, message: 'Token inválido o revocado (error 401)' }
    }
    if (!res.ok) {
      return { valid: false, message: `Error al verificar token (HTTP ${res.status})` }
    }
    return { valid: true, message: 'Token válido' }
  } catch {
    return { valid: false, message: 'No se pudo conectar con Lucode API. Verifica tu conexión.' }
  }
}
