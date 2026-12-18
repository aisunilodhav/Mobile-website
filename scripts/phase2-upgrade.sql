-- Phase 2 repair-table upgrade for EXISTING databases (mobile-console safe).
-- 100% ASCII: no emoji, no smart quotes. Each statement is pasted SEPARATELY
-- in the Cloudflare D1 console (one statement -> Execute), or the whole file
-- can be executed at once from the GitHub "Database Tools" workflow / wrangler.
-- Safe to run twice (DROPs + INSERT OR IGNORE).

DROP TABLE IF EXISTS booking_status_history;

DROP TABLE IF EXISTS bookings;

DROP TABLE IF EXISTS services;

CREATE TABLE services (
  id text PRIMARY KEY NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  description text DEFAULT '' NOT NULL,
  base_price integer DEFAULT 0 NOT NULL,
  estimated_minutes integer DEFAULT 60 NOT NULL,
  icon text DEFAULT (char(128295)) NOT NULL,
  is_active integer DEFAULT 1 NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at text DEFAULT (datetime('now')) NOT NULL
);

CREATE UNIQUE INDEX services_slug_unique ON services (slug);

CREATE TABLE bookings (
  id text PRIMARY KEY NOT NULL,
  booking_number text NOT NULL,
  user_id integer,
  guest_name text,
  guest_phone text,
  guest_email text,
  service_id text,
  device_brand text NOT NULL,
  device_model text NOT NULL,
  issue_description text NOT NULL,
  slot_date text NOT NULL,
  slot_time text NOT NULL,
  status text DEFAULT 'pending' NOT NULL,
  estimated_price integer,
  final_price integer,
  admin_notes text,
  created_at text DEFAULT (datetime('now')) NOT NULL,
  updated_at text DEFAULT (datetime('now')) NOT NULL
);

CREATE UNIQUE INDEX bookings_number_unique ON bookings (booking_number);

CREATE INDEX bookings_slot_idx ON bookings (slot_date, slot_time, status);

CREATE INDEX bookings_guest_phone_idx ON bookings (guest_phone);

CREATE INDEX bookings_user_idx ON bookings (user_id);

CREATE TABLE booking_status_history (
  id text PRIMARY KEY NOT NULL,
  booking_id text NOT NULL,
  status text NOT NULL,
  note text,
  changed_by text DEFAULT 'system' NOT NULL,
  created_at text DEFAULT (datetime('now')) NOT NULL
);

CREATE INDEX booking_history_booking_idx ON booking_status_history (booking_id);

INSERT OR IGNORE INTO services (id, name, slug, description, base_price, estimated_minutes, icon, is_active, sort_order) VALUES ('svc-screen-replacement', 'Screen Replacement', 'screen-replacement', 'Cracked or dead display? We fit genuine replacement screens with a 90-day warranty.', 149900, 45, char(128241), 1, 1);

INSERT OR IGNORE INTO services (id, name, slug, description, base_price, estimated_minutes, icon, is_active, sort_order) VALUES ('svc-battery-replacement', 'Battery Replacement', 'battery-replacement', 'Restore all-day battery life with a quality replacement battery.', 89900, 30, char(128267), 1, 2);

INSERT OR IGNORE INTO services (id, name, slug, description, base_price, estimated_minutes, icon, is_active, sort_order) VALUES ('svc-charging-port', 'Charging Port Repair', 'charging-port', 'Loose or dead charging port cleaned, repaired or replaced.', 69900, 40, char(9889), 1, 3);

INSERT OR IGNORE INTO services (id, name, slug, description, base_price, estimated_minutes, icon, is_active, sort_order) VALUES ('svc-water-damage', 'Water Damage Repair', 'water-damage', 'Ultrasonic cleaning, corrosion treatment and component-level recovery.', 199900, 120, char(128167), 1, 4);

INSERT OR IGNORE INTO services (id, name, slug, description, base_price, estimated_minutes, icon, is_active, sort_order) VALUES ('svc-software-issue', 'Software Issue / Flashing', 'software-issue', 'Boot loops, updates gone wrong, backups, flashing and re-installs.', 49900, 30, char(128187), 1, 5);

INSERT OR IGNORE INTO services (id, name, slug, description, base_price, estimated_minutes, icon, is_active, sort_order) VALUES ('svc-diagnosis-only', 'Diagnosis Only', 'diagnosis-only', 'Full professional inspection and a written report - free if you proceed with the repair.', 19900, 20, char(128269), 1, 6);

UPDATE services SET is_active = 0 WHERE slug NOT IN ('screen-replacement', 'battery-replacement', 'charging-port', 'water-damage', 'software-issue', 'diagnosis-only');

INSERT OR IGNORE INTO settings (key, value) VALUES ('repair_slots', '{"open_days":[1,2,3,4,5,6],"start":"10:00","end":"20:00","slot_minutes":60,"max_per_slot":2,"advance_days":7}');
