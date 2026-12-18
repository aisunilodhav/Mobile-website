-- Phase 2 repair-booking schema rebuild.
-- Rebuilds services / bookings / booking_status_history to the Phase 2 spec
-- (text ids, icon + sort_order on services, guest_* + updated_at on bookings,
-- changed_by on history, slot-capacity index instead of slot uniqueness)
-- while preserving any existing rows.

PRAGMA foreign_keys=OFF;

/* ---------------- services: integer id -> text id ('svc-'||slug) ---------------- */
CREATE TABLE `services_new` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `slug` text NOT NULL,
  `description` text DEFAULT '' NOT NULL,
  `base_price` integer DEFAULT 0 NOT NULL,
  `estimated_minutes` integer DEFAULT 60 NOT NULL,
  `icon` text DEFAULT '🔧' NOT NULL,
  `is_active` integer DEFAULT 1 NOT NULL,
  `sort_order` integer DEFAULT 0 NOT NULL,
  `created_at` text DEFAULT (datetime('now')) NOT NULL
);
INSERT INTO `services_new` (`id`, `name`, `slug`, `description`, `base_price`, `estimated_minutes`, `icon`, `is_active`, `sort_order`, `created_at`)
  SELECT 'svc-' || `slug`, `name`, `slug`, `description`, `base_price`, `estimated_minutes`, '🔧', `is_active`, `id`, datetime('now') FROM `services`;

/* ---------------- bookings_new (copy maps old customer_* -> guest_*) ---------------- */
CREATE TABLE `bookings_new` (
  `id` text PRIMARY KEY NOT NULL,
  `booking_number` text NOT NULL,
  `user_id` integer,
  `guest_name` text,
  `guest_phone` text,
  `guest_email` text,
  `service_id` text,
  `device_brand` text NOT NULL,
  `device_model` text NOT NULL,
  `issue_description` text NOT NULL,
  `slot_date` text NOT NULL,
  `slot_time` text NOT NULL,
  `status` text DEFAULT 'pending' NOT NULL,
  `estimated_price` integer,
  `final_price` integer,
  `admin_notes` text,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  `updated_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
  FOREIGN KEY (`service_id`) REFERENCES `services_new`(`id`) ON UPDATE no action ON DELETE set null
);
INSERT INTO `bookings_new` (`id`, `booking_number`, `user_id`, `guest_name`, `guest_phone`, `guest_email`, `service_id`, `device_brand`, `device_model`, `issue_description`, `slot_date`, `slot_time`, `status`, `estimated_price`, `final_price`, `admin_notes`, `created_at`, `updated_at`)
  SELECT CAST(`b`.`id` AS TEXT), `b`.`booking_number`, `b`.`user_id`, `b`.`customer_name`, `b`.`customer_phone`, `b`.`customer_email`,
         (SELECT 'svc-' || `s`.`slug` FROM `services` `s` WHERE `s`.`id` = `b`.`service_id`),
         `b`.`device_brand`, `b`.`device_model`, `b`.`issue_description`, `b`.`slot_date`, `b`.`slot_time`, `b`.`status`,
         `b`.`estimated_price`, `b`.`final_price`, `b`.`admin_notes`, `b`.`created_at`, `b`.`created_at`
  FROM `bookings` `b`;

/* ---------------- history_new ---------------- */
CREATE TABLE `booking_status_history_new` (
  `id` text PRIMARY KEY NOT NULL,
  `booking_id` text NOT NULL,
  `status` text NOT NULL,
  `note` text,
  `changed_by` text DEFAULT 'system' NOT NULL,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`booking_id`) REFERENCES `bookings_new`(`id`) ON UPDATE no action ON DELETE cascade
);
INSERT INTO `booking_status_history_new` (`id`, `booking_id`, `status`, `note`, `changed_by`, `created_at`)
  SELECT CAST(`id` AS TEXT), CAST(`booking_id` AS TEXT), `status`, `note`, 'system', `changed_at` FROM `booking_status_history`;

/* ---------------- swap ---------------- */
DROP TABLE `booking_status_history`;
DROP TABLE `bookings`;
DROP TABLE `services`;
ALTER TABLE `services_new` RENAME TO `services`;
ALTER TABLE `bookings_new` RENAME TO `bookings`;
ALTER TABLE `booking_status_history_new` RENAME TO `booking_status_history`;

/* ---------------- indexes ---------------- */
CREATE UNIQUE INDEX `services_slug_unique` ON `services` (`slug`);
CREATE UNIQUE INDEX `bookings_number_unique` ON `bookings` (`booking_number`);
CREATE INDEX `bookings_slot_idx` ON `bookings` (`slot_date`,`slot_time`,`status`);
CREATE INDEX `bookings_guest_phone_idx` ON `bookings` (`guest_phone`);
CREATE INDEX `bookings_user_idx` ON `bookings` (`user_id`);
CREATE INDEX `booking_history_booking_idx` ON `booking_status_history` (`booking_id`);

PRAGMA foreign_keys=ON;
