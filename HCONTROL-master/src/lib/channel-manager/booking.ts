// Booking.com API client
// Docs: https://distribution-interface.booking.com/

const BOOKING_API_BASE = 'https://distribution-interface.booking.com'

export interface BookingCredentials {
  username: string
  password: string
}

export interface BookingReservation {
  id: string
  guest_name: string
  guest_email?: string
  guest_phone?: string
  check_in: string
  check_out: string
  room_type: string
  adults: number
  total: number
  currency: string
  status: string
  raw: Record<string, unknown>
}

function authHeader(creds: BookingCredentials): string {
  return 'Basic ' + Buffer.from(`${creds.username}:${creds.password}`).toString('base64')
}

export async function fetchReservations(creds: BookingCredentials, dateFrom: string): Promise<BookingReservation[]> {
  try {
    const url = `${BOOKING_API_BASE}/bookings?checkin=${dateFrom}`
    const res = await fetch(url, {
      headers: { Authorization: authHeader(creds) },
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) {
      console.error('[Booking API] Error:', res.status, await res.text().catch(() => ''))
      return []
    }
    const json = await res.json()
    return (json?.bookings ?? []).map((b: any) => ({
      id: String(b.id),
      guest_name: `${b.guest?.first_name ?? ''} ${b.guest?.last_name ?? ''}`.trim(),
      guest_email: b.guest?.email,
      guest_phone: b.guest?.telephone,
      check_in: b.check_in,
      check_out: b.check_out,
      room_type: b.room_type ?? '',
      adults: b.guest_count ?? 1,
      total: Number(b.total_cost?.amount ?? 0),
      currency: b.total_cost?.currency ?? 'PEN',
      status: b.status ?? 'pending',
      raw: b,
    }))
  } catch (err) {
    console.error('[Booking API] Fetch error:', err)
    return []
  }
}

export async function updateAvailability(creds: BookingCredentials, rooms: { otaRoomId: string; available: number }[]) {
  try {
    const url = `${BOOKING_API_BASE}/availability`
    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader(creds),
      },
      body: JSON.stringify({ rooms: rooms.map(r => ({ room_id: r.otaRoomId, available: r.available })) }),
      signal: AbortSignal.timeout(15_000),
    })
    return res.ok
  } catch (err) {
    console.error('[Booking API] Availability update error:', err)
    return false
  }
}

export async function updatePrices(creds: BookingCredentials, rooms: { otaRoomId: string; rateId: string; price: number }[]) {
  try {
    const url = `${BOOKING_API_BASE}/rates`
    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader(creds),
      },
      body: JSON.stringify({ rooms: rooms.map(r => ({ room_id: r.otaRoomId, rate_id: r.rateId, price: r.price })) }),
      signal: AbortSignal.timeout(15_000),
    })
    return res.ok
  } catch (err) {
    console.error('[Booking API] Price update error:', err)
    return false
  }
}

export function validateCredentials(creds: BookingCredentials): boolean {
  return !!(creds.username && creds.password)
}
