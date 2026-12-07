import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const spec = {
    openapi: '3.0.3',
    info: {
      title: 'HControl API',
      version: '1.0.0',
      description: 'API pública REST para integrar tu hotel con sistemas externos.\n\nAutenticación: Bearer token en header Authorization.\n\nObtén tu API Key en el panel de administración del hotel → Configuración → API.',
      contact: { url: 'https://hcontrol.org.pe' },
    },
    servers: [
      { url: 'https://hcontrol.org.pe/api/v1', description: 'Producción' },
    ],
    security: [{ bearerAuth: [] }],
    paths: {
      '/hotels': {
        get: {
          summary: 'Obtener información del hotel',
          description: 'Retorna los datos del hotel asociado a la API Key.',
          responses: {
            '200': {
              description: 'Datos del hotel',
              content: { 'application/json': { schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean' },
                  data: { $ref: '#/components/schemas/Hotel' },
                },
              }}},
            },
            '401': { description: 'API Key inválida o no proporcionada' },
          },
        },
      },
      '/rooms': {
        get: {
          summary: 'Listar habitaciones',
          description: 'Retorna todas las habitaciones del hotel. Opcionalmente filtrar por status.',
          parameters: [
            { name: 'status', in: 'query', schema: { type: 'string', enum: ['available', 'occupied', 'cleaning', 'maintenance'] }, description: 'Filtrar por estado' },
          ],
          responses: {
            '200': {
              description: 'Lista de habitaciones',
              content: { 'application/json': { schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean' },
                  data: { type: 'array', items: { $ref: '#/components/schemas/Room' } },
                },
              }}},
            },
          },
        },
      },
      '/availability': {
        get: {
          summary: 'Consultar disponibilidad',
          description: 'Retorna las habitaciones disponibles para un rango de fechas.',
          parameters: [
            { name: 'check_in', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Fecha de check-in (YYYY-MM-DD)' },
            { name: 'check_out', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Fecha de check-out (YYYY-MM-DD)' },
          ],
          responses: {
            '200': {
              description: 'Disponibilidad',
              content: { 'application/json': { schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean' },
                  data: {
                    type: 'object',
                    properties: {
                      total_rooms: { type: 'integer' },
                      available_rooms: { type: 'integer' },
                      rooms: { type: 'array', items: { $ref: '#/components/schemas/Room' } },
                    },
                  },
                },
              }}},
            },
          },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'API Key',
          description: 'API Key generada desde el panel del hotel',
        },
      },
      schemas: {
        Hotel: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            ruc: { type: 'string' },
            address: { type: 'string' },
            city: { type: 'string' },
            phone: { type: 'string' },
            logo_url: { type: 'string', format: 'uri' },
            status: { type: 'string', enum: ['active', 'suspended', 'deleted'] },
            plan: { type: 'string' },
          },
        },
        Room: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            number: { type: 'string' },
            type: { type: 'string' },
            capacity: { type: 'integer' },
            price_per_night: { type: 'number' },
            status: { type: 'string', enum: ['available', 'occupied', 'cleaning', 'maintenance'] },
            floor: { type: 'integer' },
            description: { type: 'string' },
          },
        },
      },
    },
  }

  return NextResponse.json(spec)
}
