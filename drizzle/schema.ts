/**
 * D1 (SQLite) schema for the Mobile Shop platform.
 * Generate migrations with:  npm run db:generate
 * Apply locally:             npm run db:migrate:local
 * Apply to production:       npm run db:migrate:remote
 */
import { sql } from 'drizzle-orm';
import {
  integer,
  sqliteTable,
  text,
  uniqueIndex,
  index,
} from 'drizzle-orm/sqlite-core';

const now = sql`(datetime('now'))`;

/* ------------------------------------------------------------------ */
/* Auth & users                                                        */
/* ------------------------------------------------------------------ */

export const users = sqliteTable(
  'users',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    passwordHash: text('password_hash').notNull(),
    role: text('role', { enum: ['customer', 'admin'] })
      .notNull()
      .default('customer'),
    avatarKey: text('avatar_key'),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [uniqueIndex('users_email_unique').on(t.email)]
);

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: text('token').notNull(),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [
    uniqueIndex('sessions_token_unique').on(t.token),
    index('sessions_user_idx').on(t.userId),
  ]
);

export const addresses = sqliteTable(
  'addresses',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    label: text('label').notNull().default('Home'),
    line1: text('line1').notNull(),
    line2: text('line2'),
    city: text('city').notNull(),
    state: text('state').notNull(),
    pincode: text('pincode').notNull(),
    phone: text('phone'),
    isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
  },
  (t) => [index('addresses_user_idx').on(t.userId)]
);

/* ------------------------------------------------------------------ */
/* Catalog (e-commerce)                                                */
/* ------------------------------------------------------------------ */

export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    type: text('type', { enum: ['product', 'blog'] }).notNull().default('product'),
    imageKey: text('image_key'),
  },
  (t) => [uniqueIndex('categories_slug_unique').on(t.slug)]
);

export const products = sqliteTable(
  'products',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id').references(() => categories.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description').notNull().default(''),
    /** Prices are stored in paise (₹1 = 100). */
    price: integer('price').notNull(),
    salePrice: integer('sale_price'),
    stock: integer('stock').notNull().default(0),
    brand: text('brand'),
    isFeatured: integer('is_featured', { mode: 'boolean' }).notNull().default(false),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [
    uniqueIndex('products_slug_unique').on(t.slug),
    index('products_category_idx').on(t.categoryId),
  ]
);

export const productImages = sqliteTable(
  'product_images',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    r2Key: text('r2_key').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [index('product_images_product_idx').on(t.productId)]
);

/* ------------------------------------------------------------------ */
/* Cart & orders                                                       */
/* ------------------------------------------------------------------ */

export const carts = sqliteTable(
  'carts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Null for guest carts, identified by session token. */
    userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
    sessionToken: text('session_token'),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [index('carts_user_idx').on(t.userId)]
);

export const cartItems = sqliteTable(
  'cart_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    cartId: integer('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    qty: integer('qty').notNull().default(1),
  },
  (t) => [
    uniqueIndex('cart_items_unique').on(t.cartId, t.productId),
    index('cart_items_cart_idx').on(t.cartId),
  ]
);

export const orders = sqliteTable(
  'orders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    /** Human-readable, e.g. MS-2026-0001 */
    orderNumber: text('order_number').notNull(),
    status: text('status', {
      enum: ['pending', 'paid', 'shipped', 'delivered', 'cancelled', 'refunded'],
    })
      .notNull()
      .default('pending'),
    /** Prices in paise. */
    subtotal: integer('subtotal').notNull(),
    discount: integer('discount').notNull().default(0),
    shippingFee: integer('shipping_fee').notNull().default(0),
    total: integer('total').notNull(),
    couponCode: text('coupon_code'),
    /** Snapshot of the shipping address at checkout time. */
    shippingAddress: text('shipping_address', { mode: 'json' }),
    razorpayOrderId: text('razorpay_order_id'),
    razorpayPaymentId: text('razorpay_payment_id'),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [
    uniqueIndex('orders_number_unique').on(t.orderNumber),
    index('orders_user_idx').on(t.userId),
  ]
);

export const orderItems = sqliteTable(
  'order_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: integer('product_id').references(() => products.id, {
      onDelete: 'set null',
    }),
    /** Snapshots so history survives product edits/deletes. */
    nameSnapshot: text('name_snapshot').notNull(),
    priceSnapshot: integer('price_snapshot').notNull(),
    qty: integer('qty').notNull(),
  },
  (t) => [index('order_items_order_idx').on(t.orderId)]
);

/* ------------------------------------------------------------------ */
/* Repair bookings (Phase 2)                                           */
/* ------------------------------------------------------------------ */

export const services = sqliteTable(
  'services',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description').notNull().default(''),
    /** Starting price in paise. */
    basePrice: integer('base_price').notNull().default(0),
    estimatedMinutes: integer('estimated_minutes').notNull().default(60),
    /** Emoji or icon name shown in the booking wizard. */
    icon: text('icon').notNull().default('\u{1F527}'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [uniqueIndex('services_slug_unique').on(t.slug)]
);

export const bookings = sqliteTable(
  'bookings',
  {
    id: text('id').primaryKey(),
    /** Human-readable, sequential per year: RB-2026-00001 */
    bookingNumber: text('booking_number').notNull(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    /** Guest booking fields (when no logged-in user). */
    guestName: text('guest_name'),
    guestPhone: text('guest_phone'),
    guestEmail: text('guest_email'),
    serviceId: text('service_id').references(() => services.id, { onDelete: 'set null' }),
    deviceBrand: text('device_brand').notNull(),
    deviceModel: text('device_model').notNull(),
    issueDescription: text('issue_description').notNull(),
    /** YYYY-MM-DD and HH:MM (24h). */
    slotDate: text('slot_date').notNull(),
    slotTime: text('slot_time').notNull(),
    status: text('status', {
      enum: [
        'pending',
        'confirmed',
        'received',
        'diagnosing',
        'repairing',
        'ready',
        'delivered',
        'cancelled',
      ],
    })
      .notNull()
      .default('pending'),
    /** Prices in paise. */
    estimatedPrice: integer('estimated_price'),
    finalPrice: integer('final_price'),
    adminNotes: text('admin_notes'),
    createdAt: text('created_at').notNull().default(now),
    updatedAt: text('updated_at').notNull().default(now),
  },
  (t) => [
    uniqueIndex('bookings_number_unique').on(t.bookingNumber),
    index('bookings_slot_idx').on(t.slotDate, t.slotTime, t.status),
    index('bookings_guest_phone_idx').on(t.guestPhone),
    index('bookings_user_idx').on(t.userId),
  ]
);

export const bookingStatusHistory = sqliteTable(
  'booking_status_history',
  {
    id: text('id').primaryKey(),
    bookingId: text('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    status: text('status').notNull(),
    note: text('note'),
    changedBy: text('changed_by', { enum: ['customer', 'admin', 'system'] })
      .notNull()
      .default('system'),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [index('booking_history_booking_idx').on(t.bookingId)]
);

/* ------------------------------------------------------------------ */
/* Blog                                                                */
/* ------------------------------------------------------------------ */

export const posts = sqliteTable(
  'posts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    title: text('title').notNull(),
    slug: text('slug').notNull(),
    excerpt: text('excerpt').notNull().default(''),
    /** Sanitized HTML from the admin editor. */
    content: text('content').notNull().default(''),
    coverImageKey: text('cover_image_key'),
    categoryId: integer('category_id').references(() => categories.id, {
      onDelete: 'set null',
    }),
    authorId: integer('author_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    metaTitle: text('meta_title'),
    metaDescription: text('meta_description'),
    status: text('status', { enum: ['draft', 'published'] })
      .notNull()
      .default('draft'),
    publishedAt: text('published_at'),
    createdAt: text('created_at').notNull().default(now),
  },
  (t) => [
    uniqueIndex('posts_slug_unique').on(t.slug),
    index('posts_status_idx').on(t.status),
  ]
);

/* ------------------------------------------------------------------ */
/* Coupons & settings                                                  */
/* ------------------------------------------------------------------ */

export const coupons = sqliteTable(
  'coupons',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    code: text('code').notNull(),
    discountType: text('discount_type', { enum: ['percent', 'flat'] })
      .notNull()
      .default('percent'),
    /** percent: 1–100 · flat: paise. */
    value: integer('value').notNull(),
    minOrder: integer('min_order').notNull().default(0),
    maxUses: integer('max_uses').notNull().default(0),
    usedCount: integer('used_count').notNull().default(0),
    validFrom: text('valid_from'),
    validTill: text('valid_till'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  },
  (t) => [uniqueIndex('coupons_code_unique').on(t.code)]
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value'),
});
