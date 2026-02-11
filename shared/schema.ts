import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, timestamp, decimal, integer, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false),
  passwordHash: text("password_hash"),
  phone: text("phone"),
  phoneVerified: boolean("phone_verified").default(false),
  name: text("name").notNull(),
  avatarUrl: text("avatar_url"),
  role: text("role").notNull().default("USER"),
  isActive: boolean("is_active").default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logoUrl: text("logo_url"),
  description: text("description"),
  website: text("website"),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone"),
  address: text("address"),
  city: text("city"),
  country: text("country").default("IN"),
  currency: text("currency").default("INR"),
  paymentProvider: text("payment_provider"),
  paymentAccountId: text("payment_account_id"),
  paymentAccountVerified: boolean("payment_account_verified").default(false),
  platformFeePercent: decimal("platform_fee_percent", { precision: 5, scale: 2 }).default("0"),
  platformFeeFixed: decimal("platform_fee_fixed", { precision: 10, scale: 2 }).default("0"),
  isActive: boolean("is_active").default(true),
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const orgMembers = pgTable("org_members", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull().default("MEMBER"),
  isActive: boolean("is_active").default(true),
  invitedBy: varchar("invited_by", { length: 36 }).references(() => users.id),
  invitedAt: timestamp("invited_at", { withTimezone: true }).defaultNow(),
  joinedAt: timestamp("joined_at", { withTimezone: true }),
});

export const eventCategories = [
  "concert",
  "club_party",
  "festival",
  "sports",
  "comedy",
  "theater",
  "conference",
  "workshop",
  "exhibition",
  "other",
] as const;

export type EventCategory = typeof eventCategories[number];

export const events = pgTable("events", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  slug: text("slug").notNull(),
  category: text("category").default("other"),
  description: text("description"),
  shortDescription: text("short_description"),
  coverImageUrl: text("cover_image_url"),
  thumbnailUrl: text("thumbnail_url"),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
  startTime: text("start_time").notNull(),
  endTime: text("end_time"),
  timezone: text("timezone").default("Asia/Kolkata"),
  venueName: text("venue_name").notNull(),
  venueAddress: text("venue_address"),
  city: text("city").notNull(),
  state: text("state"),
  country: text("country").default("IN"),
  latitude: decimal("latitude", { precision: 10, scale: 8 }),
  longitude: decimal("longitude", { precision: 11, scale: 8 }),
  isOnline: boolean("is_online").default(false),
  onlineUrl: text("online_url"),
  totalTickets: integer("total_tickets").notNull().default(100),
  ticketsSold: integer("tickets_sold").default(0),
  ticketsCheckedIn: integer("tickets_checked_in").default(0),
  minTicketsPerOrder: integer("min_tickets_per_order").default(1),
  maxTicketsPerOrder: integer("max_tickets_per_order").default(10),
  basePrice: decimal("base_price", { precision: 10, scale: 2 }).notNull().default("0"),
  currency: text("currency").default("INR"),
  status: text("status").default("DRAFT"),
  isFeatured: boolean("is_featured").default(false),
  isPrivate: boolean("is_private").default(false),
  requiresApproval: boolean("requires_approval").default(false),
  allowTransfers: boolean("allow_transfers").default(true),
  transferDeadlineHours: integer("transfer_deadline_hours").default(24),
  checkInStartsBeforeMinutes: integer("check_in_starts_before_minutes").default(60),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdBy: varchar("created_by", { length: 36 }).references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const eventSchedules = pgTable("event_schedules", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  time: text("time").notNull(),
  endTime: text("end_time"),
  totalSeats: integer("total_seats").notNull().default(100),
  soldSeats: integer("sold_seats").default(0),
  isActive: boolean("is_active").default(true),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const ticketTypes = pgTable("ticket_types", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("INR"),
  quantityTotal: integer("quantity_total").notNull(),
  quantitySold: integer("quantity_sold").default(0),
  maxPerOrder: integer("max_per_order").default(10),
  minPerOrder: integer("min_per_order").default(1),
  saleStartsAt: timestamp("sale_starts_at", { withTimezone: true }),
  saleEndsAt: timestamp("sale_ends_at", { withTimezone: true }),
  isActive: boolean("is_active").default(true),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  scheduleId: uuid("schedule_id").references(() => eventSchedules.id),
  ticketTypeId: uuid("ticket_type_id").references(() => ticketTypes.id),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
  orderId: uuid("order_id"),
  ticketNumber: text("ticket_number").notNull().unique(),
  
  // QR Security Fields
  qrSecret: text("qr_secret").notNull(), // HMAC secret for this ticket
  qrToken: text("qr_token").notNull(), // The QR data: {ticketId}:{eventId}:{signature}
  qrSignature: text("qr_signature").notNull(), // HMAC signature for verification
  qrGeneratedAt: timestamp("qr_generated_at", { withTimezone: true }).defaultNow(),
  qrExpiresAt: timestamp("qr_expires_at", { withTimezone: true }),
  qrVersion: integer("qr_version").default(1), // Version for signature algorithm changes
  
  pricePaid: decimal("price_paid", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("INR"),
  status: text("status").notNull().default("ACTIVE"),
  checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
  checkedInBy: varchar("checked_in_by", { length: 36 }).references(() => users.id),
  checkInGate: text("check_in_gate"),
  isTransferable: boolean("is_transferable").default(true),
  originalOwnerId: varchar("original_owner_id", { length: 36 }).references(() => users.id),
  transferCount: integer("transfer_count").default(0),
  activeSessionId: uuid("active_session_id"),
  lastViewedAt: timestamp("last_viewed_at", { withTimezone: true }),
  purchasedAt: timestamp("purchased_at", { withTimezone: true }).defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const scannerAssignments = pgTable("scanner_assignments", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  gateName: text("gate_name"),
  canScan: boolean("can_scan").default(true),
  canViewStats: boolean("can_view_stats").default(false),
  validFrom: timestamp("valid_from", { withTimezone: true }).defaultNow(),
  validUntil: timestamp("valid_until", { withTimezone: true }),
  isActive: boolean("is_active").default(true),
  assignedBy: varchar("assigned_by", { length: 36 }).references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const checkIns = pgTable("check_ins", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: uuid("ticket_id").notNull().references(() => tickets.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  scannerId: varchar("scanner_id", { length: 36 }).notNull().references(() => users.id),
  scannerDeviceId: text("scanner_device_id"),
  gateName: text("gate_name"),
  qrTokenUsed: text("qr_token_used").notNull(),
  scanResult: text("scan_result").notNull(), // SUCCESS, ALREADY_USED, INVALID, EXPIRED, etc.
  scanMessage: text("scan_message"),
  isValid: boolean("is_valid").default(true),
  
  // Grace period support - allow re-scan within X minutes
  gracePeriodMinutes: integer("grace_period_minutes").default(3),
  isWithinGracePeriod: boolean("is_within_grace_period").default(false),
  
  // Location tracking
  latitude: decimal("latitude", { precision: 10, scale: 8 }),
  longitude: decimal("longitude", { precision: 11, scale: 8 }),
  
  // Offline sync support
  wasOffline: boolean("was_offline").default(false),
  syncedAt: timestamp("synced_at", { withTimezone: true }),
  
  scannedAt: timestamp("scanned_at", { withTimezone: true }).defaultNow(),
});

export const ticketTransfers = pgTable("ticket_transfers", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: uuid("ticket_id").notNull().references(() => tickets.id, { onDelete: "cascade" }),
  fromUserId: varchar("from_user_id", { length: 36 }).notNull().references(() => users.id),
  toUserId: varchar("to_user_id", { length: 36 }).notNull().references(() => users.id),
  status: text("status").default("PENDING"),
  initiatedAt: timestamp("initiated_at", { withTimezone: true }).defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  message: text("message"),
  rejectionReason: text("rejection_reason"),
});

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  orderNumber: text("order_number").notNull().unique(),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
  eventId: uuid("event_id").notNull().references(() => events.id),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  platformFee: decimal("platform_fee", { precision: 10, scale: 2 }).default("0"),
  paymentFee: decimal("payment_fee", { precision: 10, scale: 2 }).default("0"),
  tax: decimal("tax", { precision: 10, scale: 2 }).default("0"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("INR"),
  paymentStatus: text("payment_status").default("PENDING"),
  paymentProvider: text("payment_provider"),
  paymentId: text("payment_id"),
  paymentMethod: text("payment_method"),
  status: text("status").default("PENDING"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
});

export const userSessions = pgTable("user_sessions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  deviceId: text("device_id"),
  deviceName: text("device_name"),
  deviceType: text("device_type"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  activeTicketId: uuid("active_ticket_id").references(() => tickets.id),
  isActive: boolean("is_active").default(true),
  lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const otpCodes = pgTable("otp_codes", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 }).references(() => users.id),
  email: text("email"),
  phone: text("phone"),
  code: text("code").notNull(),
  purpose: text("purpose").notNull(),
  attempts: integer("attempts").default(0),
  maxAttempts: integer("max_attempts").default(3),
  isUsed: boolean("is_used").default(false),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  name: true,
});

export const insertOrganizationSchema = createInsertSchema(organizations).pick({
  name: true,
  slug: true,
  contactEmail: true,
});

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTicketSchema = createInsertSchema(tickets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type OrgMember = typeof orgMembers.$inferSelect;
export type Event = typeof events.$inferSelect;
export type EventSchedule = typeof eventSchedules.$inferSelect;
export type TicketType = typeof ticketTypes.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type ScannerAssignment = typeof scannerAssignments.$inferSelect;
export type CheckIn = typeof checkIns.$inferSelect;
export type TicketTransfer = typeof ticketTransfers.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type UserSession = typeof userSessions.$inferSelect;
export type OtpCode = typeof otpCodes.$inferSelect;
