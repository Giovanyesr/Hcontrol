export interface GuestToken {
  id: string
  guest_id: string
  hotel_id: string
  token: string
  expires_at: string
  used_at: string | null
  created_at: string
}

export interface PreCheckin {
  id: string
  hotel_id: string
  guest_id: string
  check_in_date: string
  check_out_date: string
  room_type_pref: string | null
  adults: number
  children: number
  vehicle_plate: string | null
  notes: string | null
  status: 'pending' | 'completed' | 'cancelled'
  completed_at: string | null
  created_at: string
}

export interface ApiKey {
  id: string
  hotel_id: string
  name: string
  key: string
  scopes: string[]
  active: boolean
  last_used_at: string | null
  created_at: string
}

export type Channel = 'booking' | 'airbnb' | 'expedia' | 'despegar'

export interface ChannelConnection {
  id: string
  hotel_id: string
  channel: Channel
  name: string
  credentials: Record<string, string>
  active: boolean
  last_sync_at: string | null
  last_sync_ok: boolean | null
  last_error: string | null
  created_at: string
}

export interface ChannelListing {
  id: string
  connection_id: string
  hotel_id: string
  room_id: string
  ota_room_id: string | null
  ota_rate_id: string | null
  active: boolean
  created_at: string
}

export interface ChannelReservation {
  id: string
  hotel_id: string
  connection_id: string
  ota_reservation_id: string
  guest_name: string
  guest_email: string | null
  guest_phone: string | null
  check_in_date: string
  check_out_date: string
  room_type: string | null
  adults: number
  status: 'pending' | 'confirmed' | 'cancelled' | 'checked_in' | 'checked_out'
  total: number | null
  currency: string
  raw_data: Record<string, unknown>
  imported_at: string
  matched_checkin_id: string | null
}

export interface SyncLog {
  id: string
  connection_id: string | null
  hotel_id: string
  sync_type: string
  status: string
  details: string | null
  duration_ms: number | null
  created_at: string
}
