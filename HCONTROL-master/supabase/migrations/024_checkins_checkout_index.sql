CREATE INDEX IF NOT EXISTS idx_checkins_hotel_status_checkout ON checkins(hotel_id, status, check_out_at);
