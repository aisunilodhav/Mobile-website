-- Mobile Shop — seed data (idempotent: safe to run multiple times)
--   local:     npm run db:seed:local
--   production: npm run db:seed:remote
--
-- Default admin login (CHANGE THE PASSWORD AFTER FIRST LOGIN):
--   email:    admin@mobilehub.example
--   password: Admin@2026

/* ---------------- categories ---------------- */
INSERT OR IGNORE INTO categories (id, name, slug, type) VALUES
  (1, 'Smartphones',  'smartphones',  'product'),
  (2, 'Feature Phones', 'feature-phones', 'product'),
  (3, 'Accessories',  'accessories',  'product'),
  (4, 'Guides & Tips', 'guides-tips', 'blog');

/* ---------------- admin user ---------------- */
INSERT OR IGNORE INTO users (name, email, phone, password_hash, role, created_at) VALUES
  ('Shop Admin', 'admin@mobilehub.example', '+91 98765 43210',
   'pbkdf2$100000$3fza6K621hzZgOdK45phaw==$QXk8pjsG9M3Xzlv+9cc6XSraIJr0SymlnNxw0uuUuJo=',
   'admin', datetime('now'));

/* ---------------- repair services (Phase 2 prices) ---------------- */
INSERT INTO services (id, name, slug, description, base_price, estimated_minutes, icon, is_active, sort_order) VALUES
  ('svc-screen-replacement', 'Screen Replacement', 'screen-replacement', 'Cracked or dead display? We fit genuine replacement screens with a 90-day warranty.', 149900, 45, '📱', 1, 1),
  ('svc-battery-replacement', 'Battery Replacement', 'battery-replacement', 'Restore all-day battery life with a quality replacement battery.', 89900, 30, '🔋', 1, 2),
  ('svc-charging-port', 'Charging Port Repair', 'charging-port', 'Loose or dead charging port cleaned, repaired or replaced.', 69900, 40, '⚡', 1, 3),
  ('svc-water-damage', 'Water Damage Repair', 'water-damage', 'Ultrasonic cleaning, corrosion treatment and component-level recovery.', 199900, 120, '💧', 1, 4),
  ('svc-software-issue', 'Software Issue / Flashing', 'software-issue', 'Boot loops, updates gone wrong, backups, flashing and re-installs.', 49900, 30, '💻', 1, 5),
  ('svc-diagnosis-only', 'Diagnosis Only', 'diagnosis-only', 'Full professional inspection and a written report — free if you proceed with the repair.', 19900, 20, '🔍', 1, 6)
ON CONFLICT(slug) DO UPDATE SET
  name = excluded.name, description = excluded.description, base_price = excluded.base_price,
  estimated_minutes = excluded.estimated_minutes, icon = excluded.icon,
  is_active = 1, sort_order = excluded.sort_order;

/* Legacy service from Phase 1 seed — no longer offered */
UPDATE services SET is_active = 0 WHERE slug NOT IN
  ('screen-replacement','battery-replacement','charging-port','water-damage','software-issue','diagnosis-only');

/* ---------------- repair slot configuration ---------------- */
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('repair_slots', '{"open_days":[1,2,3,4,5,6],"start":"10:00","end":"20:00","slot_minutes":60,"max_per_slot":2,"advance_days":7}');

/* ---------------- products (prices in paise) ---------------- */
INSERT OR IGNORE INTO products (id, category_id, name, slug, description, price, sale_price, stock, brand, is_featured, is_active) VALUES
  (1,  1, 'Galaxy S24 Ultra 5G',      'samsung-galaxy-s24-ultra', 'Flagship 6.8-inch display, 200MP camera, S-Pen and all-day battery.', 12999900, 11499000, 8,  'Samsung', 1, 1),
  (2,  1, 'iPhone 15',                'apple-iphone-15',          'Dynamic Island, 48MP main camera and USB-C in a durable design.', 7990000, 7199000, 12, 'Apple', 1, 1),
  (3,  1, 'Redmi Note 13 Pro',        'redmi-note-13-pro',        '200MP camera, 120Hz AMOLED and 67W turbo charging — the value king.', 2499900, NULL, 20, 'Xiaomi', 1, 1),
  (4,  1, 'OnePlus 12R',              'oneplus-12r',              'Snapdragon 8 Gen 2, 120Hz LTPO display and 100W SUPERVOOC.', 4599900, 4299900, 10, 'OnePlus', 0, 1),
  (5,  1, 'Narzo 70 Pro 5G',          'realme-narzo-70-pro',      'Smooth 120Hz AMOLED and 5000mAh battery at a friendly price.', 1999900, NULL, 15, 'realme', 0, 1),
  (6,  1, 'Vivo V30 Pro',             'vivo-v30-pro',             'ZEISS portrait cameras in an ultra-slim body.', 4699900, NULL, 7, 'Vivo', 0, 1),
  (7,  1, 'Galaxy M35 5G',            'samsung-galaxy-m35',       '6000mAh battery and Super AMOLED display for marathon use.', 1799900, 1599900, 18, 'Samsung', 0, 1),
  (8,  2, 'JioBharat V3',             'jiobharat-v3',             '4G feature phone with JioPay UPI, camera and long battery life.', 129900, NULL, 30, 'Jio', 0, 1),
  (9,  3, 'boAt Rockerz 550 Headphones', 'boat-rockerz-550',     'Over-ear wireless headphones with 20-hour playback and plush cushions.', 199900, 149900, 25, 'boAt', 0, 1),
  (10, 3, 'Ambrane 20000mAh Power Bank', 'ambrane-20000-power-bank', '20000mAh power bank with 20W fast charging and dual output.', 249900, 199900, 22, 'Ambrane', 0, 1);

/* ---------------- blog posts ---------------- */
INSERT OR IGNORE INTO posts (id, title, slug, excerpt, content, category_id, author_id, meta_title, meta_description, status, published_at, created_at) VALUES
  (1,
   '5 Signs Your Phone Battery Needs Replacing',
   '5-signs-you-need-a-new-battery',
   'Draining fast, shutting down at 20%, or getting warm? Here is how to tell when the battery is the culprit.',
   '<p>Smartphone batteries are consumables. After 2-3 years of daily charging, every lithium-ion cell loses capacity. Here are the five signs that it is time for a replacement.</p><h2>1. It drains much faster than it used to</h2><p>If a full charge barely lasts half a day with normal use, the battery has lost significant capacity.</p><h2>2. Unexpected shutdowns</h2><p>Phones shutting down at 20-30% charge is a classic symptom of a worn battery with unstable voltage.</p><h2>3. It gets hot while charging</h2><p>Some warmth is normal, but excessive heat can indicate internal resistance building up in an aging cell.</p><h2>4. The phone only works while plugged in</h2><p>At this point the battery can no longer hold any meaningful charge.</p><h2>5. The back cover is bulging</h2><p>A swollen battery is dangerous — stop using the phone immediately and bring it to us for safe replacement.</p><p>Not sure? Bring the phone in for a <strong>free diagnostic</strong> and we will test the battery health for you.</p>',
   4,
   (SELECT id FROM users WHERE email = 'admin@mobilehub.example'),
   '5 Signs Your Phone Battery Needs Replacing | MobileHub',
   'Phone draining fast or shutting down early? Learn the 5 clear signs your smartphone battery needs replacing — plus free diagnostics in Patan.',
   'published', '2026-12-05 10:00:00', '2026-12-05 10:00:00'),

  (2,
   'Screen Protection 101: Tempered Glass vs. Hydrogel',
   'protect-your-screen',
   'We compared the two most popular screen protectors so you can pick the right one for your phone.',
   '<p>A good screen protector is cheap insurance for an expensive display. The two popular options are tempered glass and hydrogel (TPU) films — and they suit different people.</p><h2>Tempered glass</h2><p>Glass protectors feel exactly like the original screen, resist scratches well and absorb impact by cracking instead of your display. They are slightly thicker and may not fit every rugged case.</p><h2>Hydrogel films</h2><p>Thin, flexible and self-healing against minor scratches. They fit curved displays perfectly but offer less impact protection than glass.</p><h2>Which one should you pick?</h2><p>For most people we recommend <strong>tempered glass</strong>. If your phone has a strongly curved screen or you hate any added thickness, go with hydrogel. Either way, professional fitting matters more than the brand — bring yours to the shop and we will apply it bubble-free.</p>',
   4,
   (SELECT id FROM users WHERE email = 'admin@mobilehub.example'),
   'Tempered Glass vs Hydrogel Screen Protector | MobileHub',
   'Tempered glass or hydrogel? Compare the two popular screen protector types and find the right protection for your phone.',
   'published', '2026-11-22 10:00:00', '2026-11-22 10:00:00'),

  (3,
   'Monsoon-Proof Your Phone: A Complete Guide',
   'monsoon-phone-care',
   'Humidity, rain and pockets do not mix well. Simple habits that can save your device this season.',
   '<p>Monsoon season is hard on electronics. Humidity, sudden rain and sweaty pockets all work against your phone — but a few habits make a big difference.</p><h2>Keep moisture out of ports</h2><p>A simple port plug or a well-fitted case goes a long way. Never charge a damp phone — dry the port first.</p><h2>Silica gel is your friend</h2><p>If the phone does get wet, power it off, wipe it and place it in a bag with silica gel sachets. Skip the rice myth — it adds dust.</p><h2>Watch the humidity</h2><p>Condensation from moving between air-conditioned rooms and humid outdoors can fog cameras and damage internals over time.</p><p>Accidents still happen — our <strong>water damage recovery</strong> service includes ultrasonic cleaning and corrosion treatment. The sooner you bring it in, the higher the chances of a full recovery.</p>',
   4,
   (SELECT id FROM users WHERE email = 'admin@mobilehub.example'),
   'Monsoon Phone Care Guide | MobileHub',
   'Protect your phone from rain and humidity this monsoon. Practical tips plus water damage recovery services in Patan.',
   'published', '2026-11-10 10:00:00', '2026-11-10 10:00:00');
