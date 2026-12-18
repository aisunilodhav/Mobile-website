-- ============================================================
--  Mobile Shop — Cloudflare D1 CONSOLE SETUP (schema + seed)
--  Paste this whole file into:  Cloudflare dashboard → D1 →
--  mobile-shop-db → Console → Execute
--  Safe to run multiple times (IF NOT EXISTS / INSERT OR IGNORE).
-- ============================================================

CREATE TABLE IF NOT EXISTS `users` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `email` text NOT NULL,
  `phone` text,
  `password_hash` text NOT NULL,
  `role` text DEFAULT 'customer' NOT NULL,
  `avatar_key` text,
  `created_at` text DEFAULT (datetime('now')) NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS `users_email_unique` ON `users` (`email`);

CREATE TABLE IF NOT EXISTS `sessions` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` integer NOT NULL,
  `token` text NOT NULL,
  `expires_at` text NOT NULL,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);

CREATE UNIQUE INDEX IF NOT EXISTS `sessions_token_unique` ON `sessions` (`token`);
CREATE INDEX IF NOT EXISTS `sessions_user_idx` ON `sessions` (`user_id`);

CREATE TABLE IF NOT EXISTS `addresses` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `user_id` integer NOT NULL,
  `label` text DEFAULT 'Home' NOT NULL,
  `line1` text NOT NULL,
  `line2` text,
  `city` text NOT NULL,
  `state` text NOT NULL,
  `pincode` text NOT NULL,
  `phone` text,
  `is_default` integer DEFAULT 0 NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);

CREATE INDEX IF NOT EXISTS `addresses_user_idx` ON `addresses` (`user_id`);

CREATE TABLE IF NOT EXISTS `categories` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `slug` text NOT NULL,
  `type` text DEFAULT 'product' NOT NULL,
  `image_key` text
);

CREATE UNIQUE INDEX IF NOT EXISTS `categories_slug_unique` ON `categories` (`slug`);

CREATE TABLE IF NOT EXISTS `products` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `category_id` integer,
  `name` text NOT NULL,
  `slug` text NOT NULL,
  `description` text DEFAULT '' NOT NULL,
  `price` integer NOT NULL,
  `sale_price` integer,
  `stock` integer DEFAULT 0 NOT NULL,
  `brand` text,
  `is_featured` integer DEFAULT 0 NOT NULL,
  `is_active` integer DEFAULT 1 NOT NULL,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null
);

CREATE UNIQUE INDEX IF NOT EXISTS `products_slug_unique` ON `products` (`slug`);
CREATE INDEX IF NOT EXISTS `products_category_idx` ON `products` (`category_id`);

CREATE TABLE IF NOT EXISTS `product_images` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `product_id` integer NOT NULL,
  `r2_key` text NOT NULL,
  `sort_order` integer DEFAULT 0 NOT NULL,
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);

CREATE INDEX IF NOT EXISTS `product_images_product_idx` ON `product_images` (`product_id`);

CREATE TABLE IF NOT EXISTS `carts` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `user_id` integer,
  `session_token` text,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);

CREATE INDEX IF NOT EXISTS `carts_user_idx` ON `carts` (`user_id`);

CREATE TABLE IF NOT EXISTS `cart_items` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `cart_id` integer NOT NULL,
  `product_id` integer NOT NULL,
  `qty` integer DEFAULT 1 NOT NULL,
  FOREIGN KEY (`cart_id`) REFERENCES `carts`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);

CREATE UNIQUE INDEX IF NOT EXISTS `cart_items_unique` ON `cart_items` (`cart_id`,`product_id`);
CREATE INDEX IF NOT EXISTS `cart_items_cart_idx` ON `cart_items` (`cart_id`);

CREATE TABLE IF NOT EXISTS `orders` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `user_id` integer,
  `order_number` text NOT NULL,
  `status` text DEFAULT 'pending' NOT NULL,
  `subtotal` integer NOT NULL,
  `discount` integer DEFAULT 0 NOT NULL,
  `shipping_fee` integer DEFAULT 0 NOT NULL,
  `total` integer NOT NULL,
  `coupon_code` text,
  `shipping_address` text,
  `razorpay_order_id` text,
  `razorpay_payment_id` text,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);

CREATE UNIQUE INDEX IF NOT EXISTS `orders_number_unique` ON `orders` (`order_number`);
CREATE INDEX IF NOT EXISTS `orders_user_idx` ON `orders` (`user_id`);

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `order_id` integer NOT NULL,
  `product_id` integer,
  `name_snapshot` text NOT NULL,
  `price_snapshot` integer NOT NULL,
  `qty` integer NOT NULL,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE set null
);

CREATE INDEX IF NOT EXISTS `order_items_order_idx` ON `order_items` (`order_id`);

CREATE TABLE IF NOT EXISTS `services` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `name` text NOT NULL,
  `slug` text NOT NULL,
  `description` text DEFAULT '' NOT NULL,
  `base_price` integer DEFAULT 0 NOT NULL,
  `estimated_minutes` integer DEFAULT 60 NOT NULL,
  `is_active` integer DEFAULT 1 NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS `services_slug_unique` ON `services` (`slug`);

CREATE TABLE IF NOT EXISTS `bookings` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `user_id` integer,
  `booking_number` text NOT NULL,
  `service_id` integer,
  `device_brand` text NOT NULL,
  `device_model` text NOT NULL,
  `issue_description` text NOT NULL,
  `slot_date` text NOT NULL,
  `slot_time` text NOT NULL,
  `status` text DEFAULT 'pending' NOT NULL,
  `estimated_price` integer,
  `final_price` integer,
  `admin_notes` text,
  `customer_name` text,
  `customer_phone` text,
  `customer_email` text,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
  FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE set null
);

CREATE UNIQUE INDEX IF NOT EXISTS `bookings_number_unique` ON `bookings` (`booking_number`);
CREATE UNIQUE INDEX IF NOT EXISTS `bookings_slot_unique` ON `bookings` (`slot_date`,`slot_time`);
CREATE INDEX IF NOT EXISTS `bookings_user_idx` ON `bookings` (`user_id`);

CREATE TABLE IF NOT EXISTS `booking_status_history` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `booking_id` integer NOT NULL,
  `status` text NOT NULL,
  `note` text,
  `changed_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE cascade
);

CREATE INDEX IF NOT EXISTS `booking_history_booking_idx` ON `booking_status_history` (`booking_id`);

CREATE TABLE IF NOT EXISTS `posts` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `title` text NOT NULL,
  `slug` text NOT NULL,
  `excerpt` text DEFAULT '' NOT NULL,
  `content` text DEFAULT '' NOT NULL,
  `cover_image_key` text,
  `category_id` integer,
  `author_id` integer,
  `meta_title` text,
  `meta_description` text,
  `status` text DEFAULT 'draft' NOT NULL,
  `published_at` text,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null,
  FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);

CREATE UNIQUE INDEX IF NOT EXISTS `posts_slug_unique` ON `posts` (`slug`);
CREATE INDEX IF NOT EXISTS `posts_status_idx` ON `posts` (`status`);

CREATE TABLE IF NOT EXISTS `coupons` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `code` text NOT NULL,
  `discount_type` text DEFAULT 'percent' NOT NULL,
  `value` integer NOT NULL,
  `min_order` integer DEFAULT 0 NOT NULL,
  `max_uses` integer DEFAULT 0 NOT NULL,
  `used_count` integer DEFAULT 0 NOT NULL,
  `valid_from` text,
  `valid_till` text,
  `is_active` integer DEFAULT 1 NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS `coupons_code_unique` ON `coupons` (`code`);

CREATE TABLE IF NOT EXISTS `settings` (
  `key` text PRIMARY KEY NOT NULL,
  `value` text
);

-- ---------------- seed data ----------------

INSERT OR IGNORE INTO categories (id, name, slug, type) VALUES
  (1, 'Smartphones',  'smartphones',  'product'),
  (2, 'Feature Phones', 'feature-phones', 'product'),
  (3, 'Accessories',  'accessories',  'product'),
  (4, 'Guides & Tips', 'guides-tips', 'blog');

INSERT OR IGNORE INTO users (name, email, phone, password_hash, role, created_at) VALUES
  ('Shop Admin', 'admin@mobilehub.example', '+91 98765 43210',
   'pbkdf2$100000$3fza6K621hzZgOdK45phaw==$QXk8pjsG9M3Xzlv+9cc6XSraIJr0SymlnNxw0uuUuJo=',
   'admin', datetime('now'));

INSERT OR IGNORE INTO services (id, name, slug, description, base_price, estimated_minutes, is_active) VALUES
  (1, 'Screen Replacement',     'screen-replacement',     'Cracked or dead display? We fit genuine replacement screens with a 90-day warranty.', 249900, 45, 1),
  (2, 'Battery Replacement',    'battery-replacement',    'Restore all-day battery life with a quality replacement battery.', 149900, 30, 1),
  (3, 'Charging Port Repair',   'charging-port',          'Loose or dead charging port cleaned, repaired or replaced.', 99900, 40, 1),
  (4, 'Water Damage Recovery',  'water-damage',           'Ultrasonic cleaning, corrosion treatment and component-level recovery.', 199900, 120, 1),
  (5, 'Software & OS Issues',   'software-issue',         'Boot loops, updates gone wrong, backups and re-installs.', 49900, 30, 1),
  (6, 'Other / Not Sure',       'other-repair',           'Describe the problem and our technician will diagnose it for free.', 0, 20, 1);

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

INSERT OR IGNORE INTO posts (id, title, slug, excerpt, content, category_id, author_id, meta_title, meta_description, status, published_at, created_at) VALUES
  (1,
   '5 Signs Your Phone Battery Needs Replacing',
   '5-signs-you-need-a-new-battery',
   'Draining fast, shutting down at 20%, or getting warm? Here is how to tell when the battery is the culprit.',
   '<p>Smartphone batteries are consumables. After 2-3 years of daily charging, every lithium-ion cell loses capacity. Here are the five signs that it is time for a replacement.</p><h2>1. It drains much faster than it used to</h2><p>If a full charge barely lasts half a day with normal use, the battery has lost significant capacity.</p><h2>2. Unexpected shutdowns</h2><p>Phones shutting down at 20-30% charge is a classic symptom of a worn battery with unstable voltage.</p><h2>3. It gets hot while charging</h2><p>Some warmth is normal, but excessive heat can indicate internal resistance building up in an aging cell.</p><h2>4. The phone only works while plugged in</h2><p>At this point the battery can no longer hold any meaningful charge.</p><h2>5. The back cover is bulging</h2><p>A swollen battery is dangerous — stop using the phone immediately and bring it to us for safe replacement.</p><p>Not sure? Bring the phone in for a <strong>free diagnostic</strong> and we will test the battery health for you.</p>',
   4, (SELECT id FROM users WHERE email = 'admin@mobilehub.example'),
   '5 Signs Your Phone Battery Needs Replacing | MobileHub',
   'Phone draining fast or shutting down early? Learn the 5 clear signs your smartphone battery needs replacing — plus free diagnostics in Patan.',
   'published', '2026-12-05 10:00:00', '2026-12-05 10:00:00'),
  (2,
   'Screen Protection 101: Tempered Glass vs. Hydrogel',
   'protect-your-screen',
   'We compared the two most popular screen protectors so you can pick the right one for your phone.',
   '<p>A good screen protector is cheap insurance for an expensive display. The two popular options are tempered glass and hydrogel (TPU) films — and they suit different people.</p><h2>Tempered glass</h2><p>Glass protectors feel exactly like the original screen, resist scratches well and absorb impact by cracking instead of your display. They are slightly thicker and may not fit every rugged case.</p><h2>Hydrogel films</h2><p>Thin, flexible and self-healing against minor scratches. They fit curved displays perfectly but offer less impact protection than glass.</p><h2>Which one should you pick?</h2><p>For most people we recommend <strong>tempered glass</strong>. If your phone has a strongly curved screen or you hate any added thickness, go with hydrogel. Either way, professional fitting matters more than the brand — bring yours to the shop and we will apply it bubble-free.</p>',
   4, (SELECT id FROM users WHERE email = 'admin@mobilehub.example'),
   'Tempered Glass vs Hydrogel Screen Protector | MobileHub',
   'Tempered glass or hydrogel? Compare the two popular screen protector types and find the right protection for your phone.',
   'published', '2026-11-22 10:00:00', '2026-11-22 10:00:00'),
  (3,
   'Monsoon-Proof Your Phone: A Complete Guide',
   'monsoon-phone-care',
   'Humidity, rain and pockets do not mix well. Simple habits that can save your device this season.',
   '<p>Monsoon season is hard on electronics. Humidity, sudden rain and sweaty pockets all work against your phone — but a few habits make a big difference.</p><h2>Keep moisture out of ports</h2><p>A simple port plug or a well-fitted case goes a long way. Never charge a damp phone — dry the port first.</p><h2>Silica gel is your friend</h2><p>If the phone does get wet, power it off, wipe it and place it in a bag with silica gel sachets. Skip the rice myth — it adds dust.</p><h2>Watch the humidity</h2><p>Condensation from moving between air-conditioned rooms and humid outdoors can fog cameras and damage internals over time.</p><p>Accidents still happen — our <strong>water damage recovery</strong> service includes ultrasonic cleaning and corrosion treatment. The sooner you bring it in, the higher the chances of a full recovery.</p>',
   4, (SELECT id FROM users WHERE email = 'admin@mobilehub.example'),
   'Monsoon Phone Care Guide | MobileHub',
   'Protect your phone from rain and humidity this monsoon. Practical tips plus water damage recovery services in Patan.',
   'published', '2026-11-10 10:00:00', '2026-11-10 10:00:00');

-- Final check (agar neeche counts dikh gaye = setup SUCCESS).
SELECT 'SETUP OK' AS status,
  (SELECT count(*) FROM users) AS users,
  (SELECT count(*) FROM services) AS services,
  (SELECT count(*) FROM products) AS products,
  (SELECT count(*) FROM posts) AS posts
