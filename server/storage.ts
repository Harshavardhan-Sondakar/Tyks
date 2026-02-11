import { supabaseAdmin } from "./supabase";
import * as crypto from "crypto";
import { 
  generateSecret, 
  generateQRToken, 
  generateTicketNumber as generateSecureTicketNumber,
  validateQRToken 
} from "./crypto-utils";

const QR_TOKEN_VALIDITY_MINUTES = 15;
const OTP_VALIDITY_MINUTES = 10;
const OTP_LENGTH = 6;

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: "USER" | "ADMIN" | "SCANNER" | "ORGANIZER" | "SUPER_ADMIN";
  avatar_url?: string;
  email_verified?: boolean;
  is_active?: boolean;
  created_at: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo_url?: string;
  description?: string;
  contact_email: string;
  contact_phone?: string;
  city?: string;
  country: string;
  currency: string;
  payment_provider?: string;
  payment_account_id?: string;
  payment_account_verified: boolean;
  platform_fee_percent: number;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface Event {
  id: string;
  organization_id?: string;
  title: string;
  description: string;
  image_url?: string;
  cover_image_url?: string;
  thumbnail_url?: string;
  location: string;
  venue: string;
  venue_name?: string;
  city?: string;
  date: string;
  start_date?: string;
  time: string;
  start_time?: string;
  price: number;
  base_price?: number;
  currency: string;
  total_tickets: number;
  sold_tickets: number;
  tickets_sold?: number;
  tickets_checked_in?: number;
  is_published: boolean;
  status?: string;
  allow_transfers?: boolean;
  created_by: string;
  created_at: string;
}

export interface Ticket {
  id: string;
  event_id: string;
  user_id: string;
  ticket_number?: string;
  qr_secret: string;
  qr_token: string;
  qr_signature?: string; // New field for signature verification
  qr_version?: number;   // New field for version tracking
  qr_generated_at?: string;
  qr_expires_at?: string;
  status: "PENDING" | "ACTIVE" | "USED" | "CANCELLED" | "EXPIRED" | "TRANSFERRED";
  price_paid?: number;
  purchase_date?: string;
  purchased_at?: string;
  price?: number;
  currency: string;
  active_session_id?: string;
  is_transferable?: boolean;
  original_owner_id?: string;
  transfer_count?: number;
}

export interface CheckIn {
  id: string;
  ticket_id: string;
  event_id?: string;
  scanner_id: string;
  scanner_device_id?: string;
  gate_name?: string;
  qr_token_used?: string;
  scan_result?: string;
  scan_message?: string;
  scanned_at?: string;
  status?: "SUCCESS" | "DUPLICATE" | "INVALID" | "EXPIRED" | "WRONG_EVENT";
}

export interface ScannerAssignment {
  id: string;
  event_id: string;
  user_id: string;
  gate_name?: string;
  can_scan: boolean;
  can_view_stats: boolean;
  is_active: boolean;
  valid_from?: string;
  valid_until?: string;
}

export interface OtpCode {
  id: string;
  email?: string;
  phone?: string;
  code: string;
  purpose: string;
  attempts: number;
  max_attempts: number;
  is_used: boolean;
  expires_at: string;
}

export interface TicketTransfer {
  id: string;
  ticket_id: string;
  from_user_id: string;
  to_user_id: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "EXPIRED";
  initiated_at: string;
  completed_at?: string;
  expires_at?: string;
}

function generateTicketNumber(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "TF-";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function generateQRSecret(): string {
  return crypto.randomBytes(32).toString("hex");
}

function generateDynamicQRToken(ticketId: string, qrSecret: string): { token: string; expiresAt: Date } {
  const expiresAt = new Date(Date.now() + QR_TOKEN_VALIDITY_MINUTES * 60 * 1000);
  const timestamp = Math.floor(expiresAt.getTime() / 1000);
  
  const payload = {
    tid: ticketId,
    exp: timestamp,
    nonce: crypto.randomBytes(8).toString("hex"),
  };
  
  const payloadStr = JSON.stringify(payload);
  const signature = crypto
    .createHmac("sha256", qrSecret)
    .update(payloadStr)
    .digest("hex")
    .substring(0, 16);
  
  const token = Buffer.from(payloadStr).toString("base64url") + "." + signature;
  
  return { token, expiresAt };
}

function verifyQRToken(token: string, qrSecret: string, ticketId: string): { valid: boolean; expired?: boolean; message: string } {
  try {
    const [payloadB64, signature] = token.split(".");
    if (!payloadB64 || !signature) {
      return { valid: false, message: "Invalid token format" };
    }
    
    const payloadStr = Buffer.from(payloadB64, "base64url").toString();
    const payload = JSON.parse(payloadStr);
    
    if (payload.tid !== ticketId) {
      return { valid: false, message: "Token does not match ticket" };
    }
    
    const expectedSig = crypto
      .createHmac("sha256", qrSecret)
      .update(payloadStr)
      .digest("hex")
      .substring(0, 16);
    
    if (signature !== expectedSig) {
      return { valid: false, message: "Invalid signature" };
    }
    
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) {
      return { valid: false, expired: true, message: "Token expired" };
    }
    
    return { valid: true, message: "Valid" };
  } catch (e) {
    return { valid: false, message: "Token parsing failed" };
  }
}

function generateOTPCode(): string {
  const digits = "0123456789";
  let code = "";
  for (let i = 0; i < OTP_LENGTH; i++) {
    code += digits.charAt(Math.floor(Math.random() * digits.length));
  }
  return code;
}

export const storage = {
  async getUserByEmail(email: string): Promise<User | null> {
    const { data, error } = await supabaseAdmin
      .from("users")
      .select("*")
      .ilike("email", email.toLowerCase())
      .single();

    if (error || !data) return null;
    return data as User;
  },

  async getUserById(id: string): Promise<User | null> {
    const { data, error } = await supabaseAdmin
      .from("users")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !data) return null;
    return data as User;
  },

  async createUser(userData: {
    id?: string;
    email: string;
    name: string;
    phone?: string;
    role?: string;
  }): Promise<User> {
    const insertData: Record<string, any> = {
      email: userData.email,
      name: userData.name,
      role: userData.role || "USER",
    };
    
    if (userData.id) {
      insertData.id = userData.id;
    }
    
    if (userData.phone) {
      insertData.phone = userData.phone;
    }

    const { data, error } = await supabaseAdmin
      .from("users")
      .insert(insertData)
      .select()
      .single();

    if (error) throw new Error(`Failed to create user: ${error.message}`);
    return data as User;
  },

  async updateUser(id: string, updates: Partial<User>): Promise<User | null> {
    const { data, error } = await supabaseAdmin
      .from("users")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) return null;
    return data as User;
  },

  async createUserWithPassword(userData: {
    email: string;
    name: string;
    phone?: string;
    passwordHash: string;
  }): Promise<User> {
    const insertData: Record<string, any> = {
      email: userData.email,
      name: userData.name,
      password_hash: userData.passwordHash,
      email_verified: true,
      role: "USER",
    };
    
    if (userData.phone) {
      insertData.phone = userData.phone;
    }

    const { data, error } = await supabaseAdmin
      .from("users")
      .insert(insertData)
      .select()
      .single();

    if (error) throw new Error(`Failed to create user: ${error.message}`);
    return data as User;
  },

  async createOTP(email: string, purpose: string = "VERIFY_EMAIL"): Promise<{ code: string; expiresAt: Date }> {
    const code = generateOTPCode();
    const expiresAt = new Date(Date.now() + OTP_VALIDITY_MINUTES * 60 * 1000);
    
    // Invalidate any existing OTPs for this email/purpose
    await supabaseAdmin
      .from("otp_codes")
      .update({ is_used: true })
      .eq("email", email)
      .eq("purpose", purpose)
      .eq("is_used", false);
    
    // Insert new OTP
    const { error } = await supabaseAdmin.from("otp_codes").insert({
      email,
      code,
      purpose,
      expires_at: expiresAt.toISOString(),
    });
    
    if (error) {
      console.error("Failed to create OTP:", error);
      throw new Error(`Failed to create OTP: ${error.message}`);
    }
    
    return { code, expiresAt };
  },

  async verifyOTP(email: string, code: string, purpose: string = "LOGIN"): Promise<{ valid: boolean; userId?: string; message: string }> {
    const { data: otp, error } = await supabaseAdmin
      .from("otp_codes")
      .select("*")
      .eq("email", email)
      .eq("code", code)
      .eq("purpose", purpose)
      .eq("is_used", false)
      .gte("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    
    if (error || !otp) {
      return { valid: false, message: "Invalid or expired OTP" };
    }
    
    if (otp.attempts >= otp.max_attempts) {
      return { valid: false, message: "Maximum attempts exceeded" };
    }
    
    await supabaseAdmin
      .from("otp_codes")
      .update({ is_used: true })
      .eq("id", otp.id);
    
    // Just verify the OTP, don't create user here
    // User will be created in the registration step
    return { valid: true, message: "OTP verified successfully" };
  },

  async getEvents(publishedOnly = true): Promise<Event[]> {
    let query = supabaseAdmin.from("events").select("*");
    if (publishedOnly) {
      query = query.eq("status", "PUBLISHED");
    }
    const { data, error } = await query.order("start_date", { ascending: true });

    if (error) {
      console.error("Failed to get events:", error.message);
      return [];
    }
    // Map Supabase columns to Event interface
    return (data || []).map((e: any) => ({
      ...e,
      date: e.start_date,
      time: e.start_time,
      price: e.base_price,
      venue: e.venue_name,
      location: `${e.city || ''}, ${e.state || 'India'}`,
      sold_tickets: e.tickets_sold,
      is_published: e.status === 'PUBLISHED',
    })) as Event[];
  },

  async getEventsByOrganization(organizationId: string): Promise<Event[]> {
    const { data, error } = await supabaseAdmin
      .from("events")
      .select("*")
      .eq("organization_id", organizationId)
      .order("start_date", { ascending: false });

    if (error) return [];
    // Map Supabase columns to Event interface
    return (data || []).map((e: any) => ({
      ...e,
      date: e.start_date,
      time: e.start_time,
      price: e.base_price,
      venue: e.venue_name,
      location: `${e.city || ''}, ${e.state || 'India'}`,
      sold_tickets: e.tickets_sold,
      is_published: e.status === 'PUBLISHED',
    })) as Event[];
  },

  async getEvent(id: string): Promise<Event | null> {
    const { data, error } = await supabaseAdmin
      .from("events")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !data) return null;

    const { data: schedules } = await supabaseAdmin
      .from("event_schedules")
      .select("*")
      .eq("event_id", id)
      .eq("is_active", true)
      .order("date", { ascending: true })
      .order("time", { ascending: true });

    const { data: ticketTypes } = await supabaseAdmin
      .from("ticket_types")
      .select("*")
      .eq("event_id", id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    return {
      ...data,
      date: data.start_date,
      time: data.start_time,
      price: data.base_price,
      venue: data.venue_name,
      location: `${data.city || ''}, ${data.state || 'India'}`,
      sold_tickets: data.tickets_sold,
      is_published: data.status === 'PUBLISHED',
      schedules: (schedules || []).map((s: any) => ({
        id: s.id,
        eventId: s.event_id,
        date: s.date,
        time: s.time,
        endTime: s.end_time,
        totalSeats: s.total_seats,
        soldSeats: s.sold_seats,
        isActive: s.is_active,
        sortOrder: s.sort_order,
      })),
      ticketTypes: (ticketTypes || []).map((t: any) => ({
        id: t.id,
        eventId: t.event_id,
        name: t.name,
        description: t.description,
        price: parseFloat(t.price),
        currency: t.currency,
        quantityTotal: t.quantity_total,
        quantitySold: t.quantity_sold,
        maxPerOrder: t.max_per_order,
        minPerOrder: t.min_per_order,
        isActive: t.is_active,
        sortOrder: t.sort_order,
      })),
    } as Event;
  },

  async createEvent(eventData: any): Promise<Event> {
    const slug = (eventData.title || "event")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") + "-" + Date.now().toString(36);

    const dbData: Record<string, any> = {
      title: eventData.title,
      slug,
      description: eventData.description || "",
      start_date: eventData.date || eventData.start_date,
      start_time: eventData.time || eventData.start_time || "18:00",
      end_date: eventData.endDate || eventData.end_date,
      end_time: eventData.endTime || eventData.end_time,
      venue_name: eventData.venue || eventData.venue_name || "TBD",
      city: eventData.location?.split(",")[0]?.trim() || eventData.city || "Unknown",
      state: eventData.location?.split(",")[1]?.trim() || eventData.state,
      country: eventData.country || "IN",
      base_price: parseFloat(eventData.price) || parseFloat(eventData.base_price) || 0,
      currency: eventData.currency || "INR",
      total_tickets: parseInt(eventData.totalTickets) || parseInt(eventData.total_tickets) || 100,
      tickets_sold: 0,
      tickets_checked_in: 0,
      status: eventData.isPublished !== false ? "PUBLISHED" : "DRAFT",
      category: eventData.category || "other",
      allow_transfers: eventData.allowTransfers !== false,
      created_by: eventData.created_by || eventData.createdBy,
    };

    if (eventData.organization_id) {
      dbData.organization_id = eventData.organization_id;
    }

    const { data, error } = await supabaseAdmin
      .from("events")
      .insert(dbData)
      .select()
      .single();

    if (error) throw new Error(`Failed to create event: ${error.message}`);

    const eventId = data.id;

    if (eventData.schedules && eventData.schedules.length > 0) {
      const schedulesData = eventData.schedules.map((s: any, index: number) => ({
        event_id: eventId,
        date: s.date,
        time: s.startTime || s.time,
        end_time: s.endTime || s.end_time,
        total_seats: parseInt(s.capacity) || parseInt(s.totalSeats) || 100,
        sold_seats: 0,
        is_active: true,
        sort_order: index,
      }));

      await supabaseAdmin.from("event_schedules").insert(schedulesData);
    }

    if (eventData.ticketTypes && eventData.ticketTypes.length > 0) {
      const ticketTypesData = eventData.ticketTypes.map((t: any, index: number) => ({
        event_id: eventId,
        name: t.name,
        description: t.description || "",
        price: parseFloat(t.price) || 0,
        currency: eventData.currency || "INR",
        quantity_total: parseInt(t.quantity) || 1000,
        quantity_sold: 0,
        is_active: true,
        sort_order: t.sortOrder ?? index,
      }));

      await supabaseAdmin.from("ticket_types").insert(ticketTypesData);
    }

    return this.getEvent(eventId) as Promise<Event>;
  },

  async updateEvent(id: string, updates: any): Promise<Event | null> {
    const dbUpdates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.description !== undefined) dbUpdates.description = updates.description;
    if (updates.date || updates.start_date) dbUpdates.start_date = updates.date || updates.start_date;
    if (updates.time || updates.start_time) dbUpdates.start_time = updates.time || updates.start_time;
    if (updates.endDate || updates.end_date) dbUpdates.end_date = updates.endDate || updates.end_date;
    if (updates.endTime || updates.end_time) dbUpdates.end_time = updates.endTime || updates.end_time;
    if (updates.venue || updates.venue_name) dbUpdates.venue_name = updates.venue || updates.venue_name;
    if (updates.location) {
      const parts = updates.location.split(",");
      dbUpdates.city = parts[0]?.trim();
      if (parts[1]) dbUpdates.state = parts[1]?.trim();
    }
    if (updates.city) dbUpdates.city = updates.city;
    if (updates.price !== undefined || updates.base_price !== undefined) {
      dbUpdates.base_price = parseFloat(updates.price) || parseFloat(updates.base_price) || 0;
    }
    if (updates.totalTickets !== undefined || updates.total_tickets !== undefined) {
      dbUpdates.total_tickets = parseInt(updates.totalTickets) || parseInt(updates.total_tickets);
    }
    if (updates.isPublished !== undefined) {
      dbUpdates.status = updates.isPublished ? "PUBLISHED" : "DRAFT";
    }
    if (updates.category) dbUpdates.category = updates.category;

    const { data, error } = await supabaseAdmin
      .from("events")
      .update(dbUpdates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Failed to update event:", error);
      return null;
    }

    if (updates.schedules) {
      await supabaseAdmin.from("event_schedules").delete().eq("event_id", id);
      if (updates.schedules.length > 0) {
        const schedulesData = updates.schedules.map((s: any, index: number) => ({
          event_id: id,
          date: s.date,
          time: s.startTime || s.time,
          end_time: s.endTime || s.end_time,
          total_seats: parseInt(s.capacity) || parseInt(s.totalSeats) || 100,
          sold_seats: 0,
          is_active: true,
          sort_order: index,
        }));
        await supabaseAdmin.from("event_schedules").insert(schedulesData);
      }
    }

    if (updates.ticketTypes) {
      await supabaseAdmin.from("ticket_types").delete().eq("event_id", id);
      if (updates.ticketTypes.length > 0) {
        const ticketTypesData = updates.ticketTypes.map((t: any, index: number) => ({
          event_id: id,
          name: t.name,
          description: t.description || "",
          price: parseFloat(t.price) || 0,
          currency: updates.currency || "INR",
          quantity_total: parseInt(t.quantity) || 1000,
          quantity_sold: 0,
          is_active: true,
          sort_order: t.sortOrder ?? index,
        }));
        await supabaseAdmin.from("ticket_types").insert(ticketTypesData);
      }
    }

    return this.getEvent(id);
  },

  async deleteEvent(id: string): Promise<boolean> {
    const { error } = await supabaseAdmin.from("events").delete().eq("id", id);
    return !error;
  },

  async getTickets(): Promise<Ticket[]> {
    const { data, error } = await supabaseAdmin.from("tickets").select("*");
    if (error) return [];
    return data as Ticket[];
  },

  async getUserTickets(userId: string): Promise<(Ticket & { event?: Event })[]> {
    const { data, error } = await supabaseAdmin
      .from("tickets")
      .select("*, events(*)")
      .eq("user_id", userId)
      .in("status", ["ACTIVE", "PENDING"]);

    if (error) return [];
    return data.map((t: any) => ({
      ...t,
      event: t.events,
      events: undefined,
    }));
  },

  async getTicketByQR(qrToken: string): Promise<(Ticket & { event?: Event }) | null> {
    try {
      // Parse the QR token format: ticketId:eventId:version:signature
      const parts = qrToken.split(':');
      if (parts.length !== 4) {
        console.log("Invalid QR token format");
        return null;
      }
      
      const [ticketId, eventId, version, signature] = parts;
      
      if (!ticketId || !eventId) {
        console.log("Missing ticketId or eventId in QR token");
        return null;
      }
      
      // Fetch the ticket from database
      const { data, error } = await supabaseAdmin
        .from("tickets")
        .select("*, events(*)")
        .eq("id", ticketId)
        .single();

      if (error || !data) {
        console.log("Ticket not found in database");
        return null;
      }
      
      // Validate the QR token signature using our crypto utilities
      const validation = validateQRToken(qrToken, data.qr_secret);
      if (!validation.valid) {
        console.log("QR signature verification failed:", validation.error);
        return null;
      }
      
      // Verify that the event ID matches
      if (validation.eventId !== data.event_id) {
        console.log("Event ID mismatch in QR token");
        return null;
      }
      
      return {
        ...data,
        event: data.events,
        events: undefined,
      };
    } catch (e) {
      console.error("Error parsing QR token:", e);
      return null;
    }
  },

  async getTicketById(ticketId: string): Promise<(Ticket & { event?: Event }) | null> {
    const { data, error } = await supabaseAdmin
      .from("tickets")
      .select("*, events(*)")
      .eq("id", ticketId)
      .single();

    if (error || !data) return null;
    return {
      ...data,
      event: data.events,
      events: undefined,
    };
  },

  async refreshTicketQR(ticketId: string, sessionId?: string): Promise<{ token: string; expiresAt: Date } | null> {
    const { data: ticket, error } = await supabaseAdmin
      .from("tickets")
      .select("*")
      .eq("id", ticketId)
      .single();
    
    if (error || !ticket) return null;
    
    if (ticket.status !== "ACTIVE") return null;
    
    if (sessionId && ticket.active_session_id && ticket.active_session_id !== sessionId) {
      return null;
    }
    
    const { token, expiresAt } = generateDynamicQRToken(ticketId, ticket.qr_secret);
    
    await supabaseAdmin
      .from("tickets")
      .update({
        qr_token: token,
        qr_generated_at: new Date().toISOString(),
        qr_expires_at: expiresAt.toISOString(),
        active_session_id: sessionId || ticket.active_session_id,
        last_viewed_at: new Date().toISOString(),
      })
      .eq("id", ticketId);
    
    return { token, expiresAt };
  },

  async claimTicketSession(ticketId: string, sessionId: string): Promise<boolean> {
    const { data, error } = await supabaseAdmin
      .from("tickets")
      .update({ active_session_id: sessionId, last_viewed_at: new Date().toISOString() })
      .eq("id", ticketId)
      .or(`active_session_id.is.null,active_session_id.eq.${sessionId}`)
      .select()
      .single();
    
    return !error && !!data;
  },

  async releaseTicketSession(ticketId: string, sessionId: string): Promise<void> {
    await supabaseAdmin
      .from("tickets")
      .update({ active_session_id: null })
      .eq("id", ticketId)
      .eq("active_session_id", sessionId);
  },

  async purchaseTicket(eventId: string, userId: string, ticketTypeId?: string, scheduleId?: string): Promise<Ticket | null> {
    const event = await this.getEvent(eventId);
    if (!event) return null;
    
    // Determine price and validate availability
    let price = event.price ?? event.base_price ?? 0;
    let ticketTypeName = "General";
    
    // If ticket type is specified, validate and use its price
    if (ticketTypeId) {
      const { data: ticketType } = await supabaseAdmin
        .from("ticket_types")
        .select("*")
        .eq("id", ticketTypeId)
        .single();
      
      if (!ticketType) {
        console.error("Ticket type not found:", ticketTypeId);
        return null;
      }
      
      // Check if ticket type is sold out
      const soldCount = ticketType.quantity_sold ?? 0;
      if (soldCount >= ticketType.quantity_total) {
        console.error("Ticket type sold out:", ticketType.name);
        return null;
      }
      
      price = ticketType.price;
      ticketTypeName = ticketType.name;
      
      // Increment ticket type sold count
      await supabaseAdmin
        .from("ticket_types")
        .update({ quantity_sold: soldCount + 1 })
        .eq("id", ticketTypeId);
    }
    
    // Check overall event capacity
    const soldCount = event.sold_tickets ?? event.tickets_sold ?? 0;
    if (soldCount >= event.total_tickets) {
      console.error("Event sold out");
      return null;
    }
    
    // If schedule is specified, validate and update schedule
    if (scheduleId) {
      const { data: schedule } = await supabaseAdmin
        .from("event_schedules")
        .select("*")
        .eq("id", scheduleId)
        .single();
      
      if (!schedule) {
        console.error("Schedule not found:", scheduleId);
        return null;
      }
      
      // Check if schedule is sold out
      const scheduleSoldCount = schedule.sold_seats ?? 0;
      if (scheduleSoldCount >= schedule.total_seats) {
        console.error("Schedule sold out");
        return null;
      }
      
      // Increment schedule sold count
      await supabaseAdmin
        .from("event_schedules")
        .update({ sold_seats: scheduleSoldCount + 1 })
        .eq("id", scheduleId);
    }

    const ticketId = crypto.randomUUID();
    const ticketNumber = generateSecureTicketNumber(eventId);
    const qrSecret = generateSecret();
    const { qrToken, qrSignature, qrVersion } = generateQRToken(ticketId, eventId, qrSecret);

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from("tickets")
      .insert({
        id: ticketId,
        event_id: eventId,
        user_id: userId,
        ticket_type_id: ticketTypeId,
        schedule_id: scheduleId,
        ticket_number: ticketNumber,
        qr_secret: qrSecret,
        qr_token: qrToken,
        qr_signature: qrSignature,
        qr_version: qrVersion,
        qr_generated_at: new Date().toISOString(),
        price_paid: price,
        currency: event.currency || "INR",
        status: "ACTIVE",
        is_transferable: event.allow_transfers !== false,
      })
      .select()
      .single();

    if (ticketError) {
      console.error("Error creating ticket:", ticketError);
      return null;
    }

    // Increment event-level sold count
    await supabaseAdmin
      .from("events")
      .update({ 
        sold_tickets: soldCount + 1,
        tickets_sold: soldCount + 1,
      })
      .eq("id", eventId);

    console.log(`✅ Ticket purchased: ${ticketTypeName} - $${price}`);
    return { ...ticket, event } as Ticket & { event: Event };
  },

  async initiateTransfer(ticketId: string, fromUserId: string, toEmail: string): Promise<{ 
    success: boolean; 
    message: string;
    transfer?: any;
    ticket?: any;
    event?: any;
    toUser?: any;
    fromUser?: any;
  }> {
    const ticket = await this.getTicketById(ticketId);
    if (!ticket) {
      return { success: false, message: "Ticket not found" };
    }
    
    if (ticket.user_id !== fromUserId) {
      return { success: false, message: "You do not own this ticket" };
    }
    
    if (ticket.status !== "ACTIVE") {
      return { success: false, message: "Ticket is not transferable" };
    }
    
    if (ticket.is_transferable === false) {
      return { success: false, message: "Transfers are not allowed for this ticket" };
    }

    // Check if there's already a pending transfer for this ticket
    const { data: existingTransfer } = await supabaseAdmin
      .from("ticket_transfers")
      .select("*")
      .eq("ticket_id", ticketId)
      .eq("status", "PENDING")
      .single();
    
    if (existingTransfer) {
      return { success: false, message: "This ticket already has a pending transfer. Please cancel it first." };
    }

    const fromUser = await this.getUserById(fromUserId);
    
    let toUser = await this.getUserByEmail(toEmail);
    if (!toUser) {
      return { success: false, message: "Recipient must be a registered user. Ask them to create an account first." };
    }

    if (toUser.id === fromUserId) {
      return { success: false, message: "You cannot transfer a ticket to yourself" };
    }

    // Fetch event details for email notification
    const { data: eventData } = await supabaseAdmin
      .from("events")
      .select("*")
      .eq("id", ticket.event_id)
      .single();
    const event = eventData;

    // Create pending transfer (expires in 24 hours)
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    
    const { data: transfer, error } = await supabaseAdmin
      .from("ticket_transfers")
      .insert({
        ticket_id: ticketId,
        from_user_id: fromUserId,
        to_user_id: toUser.id,
        status: "PENDING",
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single();
    
    if (error) {
      return { success: false, message: "Failed to initiate transfer" };
    }
    
    return { 
      success: true, 
      message: `Transfer request sent to ${toEmail}. They have 24 hours to accept.`,
      transfer,
      ticket,
      event,
      toUser,
      fromUser
    };
  },

  async acceptTransfer(transferId: string, userId: string): Promise<{ success: boolean; message: string }> {
    const { data: transfer, error: fetchError } = await supabaseAdmin
      .from("ticket_transfers")
      .select("*, tickets(*)")
      .eq("id", transferId)
      .single();
    
    if (fetchError || !transfer) {
      return { success: false, message: "Transfer not found" };
    }

    if (transfer.to_user_id !== userId) {
      return { success: false, message: "You are not the recipient of this transfer" };
    }

    if (transfer.status !== "PENDING") {
      return { success: false, message: `Transfer is ${transfer.status.toLowerCase()}` };
    }

    if (new Date(transfer.expires_at) < new Date()) {
      await supabaseAdmin
        .from("ticket_transfers")
        .update({ status: "EXPIRED" })
        .eq("id", transferId);
      return { success: false, message: "Transfer has expired" };
    }

    // Generate new QR for recipient
    const newQrSecret = generateQRSecret();
    const { token: newQrToken, expiresAt: qrExpiresAt } = generateDynamicQRToken(transfer.ticket_id, newQrSecret);

    // Transfer the ticket
    const { error: ticketError } = await supabaseAdmin
      .from("tickets")
      .update({
        user_id: userId,
        qr_secret: newQrSecret,
        qr_token: newQrToken,
        qr_generated_at: new Date().toISOString(),
        qr_expires_at: qrExpiresAt.toISOString(),
        original_owner_id: transfer.tickets?.original_owner_id || transfer.from_user_id,
        transfer_count: (transfer.tickets?.transfer_count || 0) + 1,
        active_session_id: null,
      })
      .eq("id", transfer.ticket_id);
    
    if (ticketError) {
      return { success: false, message: "Failed to transfer ticket" };
    }

    // Update transfer status
    await supabaseAdmin
      .from("ticket_transfers")
      .update({ status: "ACCEPTED", completed_at: new Date().toISOString() })
      .eq("id", transferId);

    return { success: true, message: "Ticket transfer accepted!" };
  },

  async declineTransfer(transferId: string, userId: string, reason?: string): Promise<{ success: boolean; message: string }> {
    const { data: transfer, error: fetchError } = await supabaseAdmin
      .from("ticket_transfers")
      .select("*")
      .eq("id", transferId)
      .single();
    
    if (fetchError || !transfer) {
      return { success: false, message: "Transfer not found" };
    }

    if (transfer.to_user_id !== userId) {
      return { success: false, message: "You are not the recipient of this transfer" };
    }

    if (transfer.status !== "PENDING") {
      return { success: false, message: `Transfer is already ${transfer.status.toLowerCase()}` };
    }

    await supabaseAdmin
      .from("ticket_transfers")
      .update({ 
        status: "REJECTED", 
        completed_at: new Date().toISOString(),
        rejection_reason: reason || null
      })
      .eq("id", transferId);

    return { success: true, message: "Transfer declined" };
  },

  async cancelTransfer(transferId: string, userId: string): Promise<{ success: boolean; message: string }> {
    const { data: transfer, error: fetchError } = await supabaseAdmin
      .from("ticket_transfers")
      .select("*")
      .eq("id", transferId)
      .single();
    
    if (fetchError || !transfer) {
      return { success: false, message: "Transfer not found" };
    }

    if (transfer.from_user_id !== userId) {
      return { success: false, message: "You are not the sender of this transfer" };
    }

    if (transfer.status !== "PENDING") {
      return { success: false, message: `Transfer is already ${transfer.status.toLowerCase()}` };
    }

    await supabaseAdmin
      .from("ticket_transfers")
      .update({ status: "CANCELLED", completed_at: new Date().toISOString() })
      .eq("id", transferId);

    return { success: true, message: "Transfer cancelled" };
  },

  async getPendingIncomingTransfers(userId: string): Promise<any[]> {
    const { data, error } = await supabaseAdmin
      .from("ticket_transfers")
      .select(`
        *,
        tickets (*, events (*)),
        from_user:users!ticket_transfers_from_user_id_fkey (id, name, email)
      `)
      .eq("to_user_id", userId)
      .eq("status", "PENDING")
      .gt("expires_at", new Date().toISOString())
      .order("initiated_at", { ascending: false });
    
    if (error) return [];
    return data || [];
  },

  async getPendingOutgoingTransfers(userId: string): Promise<any[]> {
    const { data, error } = await supabaseAdmin
      .from("ticket_transfers")
      .select(`
        *,
        tickets (*, events (*)),
        to_user:users!ticket_transfers_to_user_id_fkey (id, name, email)
      `)
      .eq("from_user_id", userId)
      .eq("status", "PENDING")
      .order("initiated_at", { ascending: false });
    
    if (error) return [];
    return data || [];
  },

  async getScannerAssignment(userId: string, eventId: string): Promise<ScannerAssignment | null> {
    const { data, error } = await supabaseAdmin
      .from("scanner_assignments")
      .select("*")
      .eq("user_id", userId)
      .eq("event_id", eventId)
      .eq("is_active", true)
      .single();
    
    if (error || !data) return null;
    return data as ScannerAssignment;
  },

  async getScannerEvents(userId: string): Promise<Event[]> {
    const { data: assignments, error } = await supabaseAdmin
      .from("scanner_assignments")
      .select("event_id")
      .eq("user_id", userId)
      .eq("is_active", true);
    
    if (error || !assignments) return [];
    
    const eventIds = assignments.map((a: any) => a.event_id);
    if (eventIds.length === 0) return [];
    
    const { data: events } = await supabaseAdmin
      .from("events")
      .select("*")
      .in("id", eventIds);
    
    return (events || []) as Event[];
  },

  async assignScanner(eventId: string, userId: string, gateName?: string, assignedBy?: string): Promise<ScannerAssignment | null> {
    const { data, error } = await supabaseAdmin
      .from("scanner_assignments")
      .upsert({
        event_id: eventId,
        user_id: userId,
        gate_name: gateName,
        can_scan: true,
        is_active: true,
        assigned_by: assignedBy,
      })
      .select()
      .single();
    
    if (error) return null;
    return data as ScannerAssignment;
  },

  async getCheckIns(): Promise<CheckIn[]> {
    const { data, error } = await supabaseAdmin.from("check_ins").select("*");
    if (error) return [];
    return data as CheckIn[];
  },

  async getEventCheckIns(eventId: string): Promise<CheckIn[]> {
    const { data, error } = await supabaseAdmin
      .from("check_ins")
      .select("*")
      .eq("event_id", eventId)
      .order("scanned_at", { ascending: false });
    
    if (error) return [];
    return data as CheckIn[];
  },

  async checkInTicket(
    qrToken: string,
    scannerId: string,
    gateName?: string,
    eventId?: string,
    scannerDeviceId?: string,
    latitude?: string,
    longitude?: string,
    isOffline: boolean = false
  ): Promise<{
    success: boolean;
    status: "SUCCESS" | "DUPLICATE" | "INVALID" | "EXPIRED" | "WRONG_EVENT";
    message: string;
    checkIn?: CheckIn;
    ticket?: Ticket & { event?: Event };
  }> {
    // First, validate the QR token format and signature
    const ticket = await this.getTicketByQR(qrToken);

    if (!ticket) {
      console.log("Ticket not found or QR invalid");
      
      try {
        await supabaseAdmin.from("check_ins").insert({
          event_id: eventId,
          scanner_id: scannerId,
          scanner_device_id: scannerDeviceId,
          gate_name: gateName,
          qr_token_used: qrToken,
          scan_result: "INVALID",
          scan_message: "Invalid QR code or signature verification failed",
          is_valid: false,
          was_offline: isOffline,
          latitude,
          longitude,
        });
      } catch (e) {
        console.error("Failed to log invalid scan:", e);
      }
      
      return { success: false, status: "INVALID", message: "Invalid or tampered QR code" };
    }
    
    console.log("Ticket found:", ticket.id, "status:", ticket.status);

    // Check if ticket is for the correct event
    if (eventId && ticket.event_id !== eventId) {
      await supabaseAdmin.from("check_ins").insert({
        ticket_id: ticket.id,
        event_id: eventId,
        scanner_id: scannerId,
        scanner_device_id: scannerDeviceId,
        gate_name: gateName,
        qr_token_used: qrToken,
        scan_result: "WRONG_EVENT",
        scan_message: "Ticket is for a different event",
        is_valid: false,
        was_offline: isOffline,
        latitude,
        longitude,
      });
      
      return { success: false, status: "WRONG_EVENT", message: "Ticket is for a different event", ticket };
    }

    // Check if ticket was already used - no grace period, always reject
    if (ticket.status === "USED") {
      await supabaseAdmin.from("check_ins").insert({
        ticket_id: ticket.id,
        event_id: ticket.event_id,
        scanner_id: scannerId,
        scanner_device_id: scannerDeviceId,
        gate_name: gateName,
        qr_token_used: qrToken,
        scan_result: "DUPLICATE",
        scan_message: "Ticket already used",
        is_valid: false,
        was_offline: isOffline,
        latitude,
        longitude,
      });
      
      return { success: false, status: "DUPLICATE", message: "Ticket already used", ticket };
    }

    // Check if ticket is cancelled or expired
    if (ticket.status === "CANCELLED" || ticket.status === "EXPIRED") {
      await supabaseAdmin.from("check_ins").insert({
        ticket_id: ticket.id,
        event_id: ticket.event_id,
        scanner_id: scannerId,
        scanner_device_id: scannerDeviceId,
        gate_name: gateName,
        qr_token_used: qrToken,
        scan_result: "EXPIRED",
        scan_message: "Ticket is no longer valid",
        is_valid: false,
        was_offline: isOffline,
        latitude,
        longitude,
      });
      
      return { success: false, status: "EXPIRED", message: "Ticket is no longer valid", ticket };
    }

    // Valid ticket - proceed with check-in
    const { data: checkIn, error } = await supabaseAdmin
      .from("check_ins")
      .insert({
        ticket_id: ticket.id,
        event_id: ticket.event_id,
        scanner_id: scannerId,
        scanner_device_id: scannerDeviceId,
        gate_name: gateName,
        qr_token_used: qrToken,
        scan_result: "SUCCESS",
        scan_message: "Entry granted",
        is_valid: true,
        was_offline: isOffline,
        synced_at: isOffline ? null : new Date().toISOString(),
        latitude,
        longitude,
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to record check-in:", error);
      return { success: false, status: "INVALID", message: "Failed to record check-in: " + error.message };
    }

    // Update ticket status to USED
    await supabaseAdmin
      .from("tickets")
      .update({ 
        status: "USED",
        checked_in_at: new Date().toISOString(),
        checked_in_by: scannerId,
        check_in_gate: gateName,
      })
      .eq("id", ticket.id);
    
    // Update event check-in count
    await supabaseAdmin
      .from("events")
      .update({ tickets_checked_in: (ticket.event?.tickets_checked_in || 0) + 1 })
      .eq("id", ticket.event_id);

    return {
      success: true,
      status: "SUCCESS",
      message: "Entry granted",
      checkIn: checkIn as CheckIn,
      ticket: { ...ticket, status: "USED" },
    };
  },

  async getDashboardStats(organizationId?: string, period: 'all' | 'today' | 'week' | 'month' = 'all'): Promise<{
    ticketsSold: number;
    checkedIn: number;
    revenue: number;
    events?: number;
  }> {
    const getDateFilter = () => {
      const now = new Date();
      if (period === 'today') {
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        return start.toISOString();
      } else if (period === 'week') {
        const start = new Date(now);
        start.setDate(now.getDate() - 7);
        return start.toISOString();
      } else if (period === 'month') {
        const start = new Date(now);
        start.setMonth(now.getMonth() - 1);
        return start.toISOString();
      }
      return null;
    };
    
    const dateFilter = getDateFilter();

    // For "All Time" stats, use pre-aggregated counters from events table
    if (period === 'all' && organizationId) {
      let eventsQuery = supabaseAdmin
        .from("events")
        .select("id, tickets_sold, tickets_checked_in, base_price, currency");
      
      if (organizationId) {
        eventsQuery = eventsQuery.eq("organization_id", organizationId);
      }
      
      const { data: events } = await eventsQuery;
      
      if (!events || events.length === 0) {
        return { ticketsSold: 0, checkedIn: 0, revenue: 0, events: 0 };
      }
      
      // For revenue, we still need to query tickets to get actual price_paid
      const eventIds = events.map((e: any) => e.id);
      const { data: tickets } = await supabaseAdmin
        .from("tickets")
        .select("price_paid, status")
        .in("event_id", eventIds)
        .neq("status", "CANCELLED");
      
      const ticketsSold = events.reduce((sum: number, e: any) => sum + (e.tickets_sold || 0), 0);
      const checkedIn = events.reduce((sum: number, e: any) => sum + (e.tickets_checked_in || 0), 0);
      const revenue = (tickets || []).reduce((sum: number, t: any) => sum + parseFloat(t.price_paid || 0), 0);

      return { 
        ticketsSold, 
        checkedIn, 
        revenue,
        events: events.length,
      };
    }

    // For time-windowed stats, query only necessary columns
    let eventsQuery = supabaseAdmin.from("events").select("id");
    if (organizationId) {
      eventsQuery = eventsQuery.eq("organization_id", organizationId);
    }
    const { data: events } = await eventsQuery;
    
    if (!events || events.length === 0) {
      return { ticketsSold: 0, checkedIn: 0, revenue: 0, events: 0 };
    }
    
    const eventIds = events.map((e: any) => e.id);
    
    // Fetch only price_paid and status for revenue calculation
    let ticketsQuery = supabaseAdmin
      .from("tickets")
      .select("price_paid, status")
      .in("event_id", eventIds);
    
    if (dateFilter) {
      ticketsQuery = ticketsQuery.gte("purchased_at", dateFilter);
    }
    
    const { data: tickets } = await ticketsQuery;
    
    // Count check-ins efficiently
    let checkInsQuery = supabaseAdmin
      .from("check_ins")
      .select("id", { count: "exact", head: true })
      .in("event_id", eventIds)
      .in("scan_result", ["SUCCESS"]);
    
    if (dateFilter) {
      checkInsQuery = checkInsQuery.gte("scanned_at", dateFilter);
    }
    
    const { count: checkedInCount } = await checkInsQuery;

    const allTickets = (tickets || []).filter((t: any) => t.status !== "CANCELLED");
    const ticketsSold = allTickets.length;
    const checkedIn = checkedInCount || 0;
    const revenue = allTickets.reduce((sum: number, t: any) => sum + parseFloat(t.price_paid || 0), 0);

    return { 
      ticketsSold, 
      checkedIn, 
      revenue,
      events: events.length,
    };
  },

  async getTopEvents(organizationId: string, limit: number = 10): Promise<any[]> {
    const { data: events } = await supabaseAdmin
      .from("events")
      .select("id, title, total_tickets, tickets_sold, start_date, status, base_price")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false });

    if (!events || events.length === 0) return [];

    const eventIds = events.map(e => e.id);
    
    // Fetch all tickets in a single optimized query
    const { data: tickets } = await supabaseAdmin
      .from("tickets")
      .select("event_id, price_paid, status")
      .in("event_id", eventIds)
      .neq("status", "CANCELLED");

    // Group tickets by event_id for fast lookup
    const ticketsByEvent = (tickets || []).reduce((acc: any, ticket: any) => {
      if (!acc[ticket.event_id]) {
        acc[ticket.event_id] = [];
      }
      acc[ticket.event_id].push(ticket);
      return acc;
    }, {});

    const eventStats = events.map(event => {
      const eventTickets = ticketsByEvent[event.id] || [];
      const ticketsSold = eventTickets.length;
      const revenue = eventTickets.reduce((sum: number, t: any) => sum + parseFloat(t.price_paid || 0), 0);
      
      return {
        id: event.id,
        title: event.title,
        totalTickets: event.total_tickets || 0,
        ticketsSold,
        revenue,
        date: event.start_date,
        status: event.status,
      };
    });

    return eventStats.sort((a, b) => b.revenue - a.revenue).slice(0, limit);
  },

  async getEventStats(eventId: string): Promise<{
    ticketsSold: number;
    checkedIn: number;
    revenue: number;
    ticketTypeBreakdown: { name: string; sold: number; total: number; revenue: number; price: number }[];
  }> {
    const { data: event } = await supabaseAdmin
      .from("events")
      .select("tickets_sold, tickets_checked_in, total_tickets, base_price")
      .eq("id", eventId)
      .single();

    if (!event) {
      return { ticketsSold: 0, checkedIn: 0, revenue: 0, ticketTypeBreakdown: [] };
    }

    // Use pre-aggregated counters for ticket counts
    const ticketsSold = event.tickets_sold || 0;
    const checkedIn = event.tickets_checked_in || 0;

    // Get ticket types with their pre-aggregated sold counts
    const { data: ticketTypes } = await supabaseAdmin
      .from("ticket_types")
      .select("id, name, price, quantity_total, quantity_sold")
      .eq("event_id", eventId)
      .eq("is_active", true);

    // Fetch only price_paid for revenue calculation (no full ticket objects)
    const { data: tickets } = await supabaseAdmin
      .from("tickets")
      .select("price_paid, status, ticket_type_id")
      .eq("event_id", eventId)
      .neq("status", "CANCELLED");

    const revenue = (tickets || []).reduce((sum: number, t: any) => sum + parseFloat(t.price_paid || 0), 0);

    // Build ticket type breakdown using pre-aggregated quantities
    const ticketTypeBreakdown = (ticketTypes || []).map((type: any) => {
      // Calculate revenue for this ticket type
      const typeTickets = (tickets || []).filter((t: any) => t.ticket_type_id === type.id);
      const typeRevenue = typeTickets.reduce((sum: number, t: any) => sum + parseFloat(t.price_paid || 0), 0);
      
      return {
        name: type.name,
        sold: type.quantity_sold || 0, // Use pre-aggregated counter
        total: type.quantity_total || 0,
        revenue: typeRevenue,
        price: parseFloat(type.price || 0),
      };
    });

    // If no ticket types exist, create a general admission entry
    if (ticketTypeBreakdown.length === 0) {
      ticketTypeBreakdown.push({
        name: "General",
        sold: ticketsSold,
        total: event.total_tickets || 0,
        revenue,
        price: parseFloat(event.base_price || 0),
      });
    }

    return { ticketsSold, checkedIn, revenue, ticketTypeBreakdown };
  },

  async getOrganization(id: string): Promise<Organization | null> {
    const { data, error } = await supabaseAdmin
      .from("organizations")
      .select("*")
      .eq("id", id)
      .single();
    
    if (error || !data) return null;
    return data as Organization;
  },

  async getOrganizationBySlug(slug: string): Promise<Organization | null> {
    const { data, error } = await supabaseAdmin
      .from("organizations")
      .select("*")
      .eq("slug", slug)
      .single();
    
    if (error || !data) return null;
    return data as Organization;
  },

  async getUserOrganizations(userId: string): Promise<Organization[]> {
    const { data: memberships, error } = await supabaseAdmin
      .from("org_members")
      .select("organization_id")
      .eq("user_id", userId)
      .eq("is_active", true);
    
    if (error || !memberships) return [];
    
    const orgIds = memberships.map((m: any) => m.organization_id);
    if (orgIds.length === 0) return [];
    
    const { data: orgs } = await supabaseAdmin
      .from("organizations")
      .select("*")
      .in("id", orgIds);
    
    return (orgs || []) as Organization[];
  },

  async createOrganization(orgData: {
    name: string;
    slug?: string;
    contact_email: string;
    contact_phone?: string;
    description?: string;
    city?: string;
    created_by: string;
  }): Promise<Organization> {
    const slug = orgData.slug || orgData.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") + "-" + Date.now().toString(36);

    const { data: org, error: orgError } = await supabaseAdmin
      .from("organizations")
      .insert({
        name: orgData.name,
        slug,
        contact_email: orgData.contact_email,
        contact_phone: orgData.contact_phone,
        description: orgData.description,
        city: orgData.city,
        currency: "INR",
        is_active: true,
      })
      .select()
      .single();
    
    if (orgError) throw new Error(`Failed to create organization: ${orgError.message}`);
    
    await supabaseAdmin.from("org_members").insert({
      organization_id: org.id,
      user_id: orgData.created_by,
      role: "OWNER",
      is_active: true,
      joined_at: new Date().toISOString(),
    });

    await supabaseAdmin
      .from("users")
      .update({ role: "ORGANIZER" })
      .eq("id", orgData.created_by);
    
    return org as Organization;
  },

  async updateOrganization(id: string, updates: Partial<Organization>): Promise<Organization | null> {
    const { data, error } = await supabaseAdmin
      .from("organizations")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();
    
    if (error) return null;
    return data as Organization;
  },

  async getOrgMembers(organizationId: string): Promise<any[]> {
    const { data, error } = await supabaseAdmin
      .from("org_members")
      .select("*, users(*)")
      .eq("organization_id", organizationId)
      .eq("is_active", true);
    
    if (error) return [];
    return data.map((m: any) => ({
      id: m.id,
      organizationId: m.organization_id,
      userId: m.user_id,
      role: m.role,
      user: m.users ? {
        id: m.users.id,
        name: m.users.name,
        email: m.users.email,
        avatarUrl: m.users.avatar_url,
      } : null,
      joinedAt: m.joined_at,
    }));
  },

  async addOrgMember(organizationId: string, email: string, role: string, invitedBy: string): Promise<{ success: boolean; message: string }> {
    const user = await this.getUserByEmail(email);
    if (!user) {
      return { success: false, message: "User not found. They need to register first." };
    }

    const { data: existing } = await supabaseAdmin
      .from("org_members")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("user_id", user.id)
      .single();

    if (existing) {
      if (existing.is_active) {
        return { success: false, message: "User is already a member of this organization." };
      }
      await supabaseAdmin
        .from("org_members")
        .update({ is_active: true, role, joined_at: new Date().toISOString() })
        .eq("id", existing.id);
    } else {
      await supabaseAdmin.from("org_members").insert({
        organization_id: organizationId,
        user_id: user.id,
        role,
        invited_by: invitedBy,
        is_active: true,
        joined_at: new Date().toISOString(),
      });
    }

    if (user.role === "USER" && role === "SCANNER") {
      await supabaseAdmin.from("users").update({ role: "SCANNER" }).eq("id", user.id);
    }

    return { success: true, message: `${user.name} has been added to the organization.` };
  },

  async removeOrgMember(organizationId: string, memberId: string): Promise<boolean> {
    const { error } = await supabaseAdmin
      .from("org_members")
      .update({ is_active: false })
      .eq("id", memberId)
      .eq("organization_id", organizationId);
    
    return !error;
  },

  async getUserOrgRole(userId: string, organizationId: string): Promise<string | null> {
    const { data, error } = await supabaseAdmin
      .from("org_members")
      .select("role")
      .eq("organization_id", organizationId)
      .eq("user_id", userId)
      .eq("is_active", true)
      .single();
    
    if (error || !data) return null;
    return data.role;
  },

  async seedDemoData(): Promise<void> {
    const { data: existingEvents } = await supabaseAdmin
      .from("events")
      .select("id")
      .limit(1);

    if (existingEvents && existingEvents.length > 0) return;

    // First, ensure we have an organization
    let orgId: string;
    const { data: existingOrg } = await supabaseAdmin
      .from("organizations")
      .select("id")
      .limit(1)
      .single();

    if (existingOrg) {
      orgId = existingOrg.id;
    } else {
      // Create a demo organization
      const { data: newOrg, error: orgError } = await supabaseAdmin
        .from("organizations")
        .insert({
          name: "TicketFlow Demo",
          slug: "ticketflow-demo",
          contact_email: "demo@ticketflow.com",
          currency: "INR",
          is_active: true,
          is_verified: true,
        })
        .select()
        .single();

      if (orgError) {
        console.error("Failed to create organization:", orgError.message);
        return;
      }
      orgId = newOrg.id;
    }

    const demoEvents = [
      {
        organization_id: orgId,
        title: "Annatsav Belagavi 2026",
        slug: "annatsav-belagavi-2026",
        description: "The biggest cultural festival of Karnataka featuring music, dance, food, and entertainment. Join thousands of attendees for an unforgettable experience.",
        venue_name: "Central Stadium",
        city: "Belagavi",
        start_date: "2026-02-15",
        start_time: "18:00",
        base_price: 500,
        currency: "INR",
        total_tickets: 5000,
        tickets_sold: 0,
        tickets_checked_in: 0,
        status: "PUBLISHED",
        allow_transfers: true,
      },
      {
        organization_id: orgId,
        title: "Tech Fest 2026",
        slug: "tech-fest-2026",
        description: "Annual technology and innovation festival with workshops, hackathons, and keynote speakers from top tech companies.",
        venue_name: "IISc Convention Center",
        city: "Bangalore",
        start_date: "2026-03-10",
        start_time: "09:00",
        base_price: 299,
        currency: "INR",
        total_tickets: 2000,
        tickets_sold: 0,
        tickets_checked_in: 0,
        status: "PUBLISHED",
        allow_transfers: true,
      },
      {
        organization_id: orgId,
        title: "Spring Music Festival",
        slug: "spring-music-festival-2026",
        description: "A celebration of music featuring local and international artists. Three stages, food trucks, and art installations.",
        venue_name: "Mahalaxmi Racecourse",
        city: "Mumbai",
        start_date: "2026-04-05",
        start_time: "16:00",
        base_price: 1500,
        currency: "INR",
        total_tickets: 10000,
        tickets_sold: 0,
        tickets_checked_in: 0,
        status: "PUBLISHED",
        allow_transfers: true,
      },
    ];

    const { error } = await supabaseAdmin.from("events").insert(demoEvents);
    if (error) {
      console.error("Failed to seed events:", error.message);
    } else {
      console.log("Seeded", demoEvents.length, "demo events");
    }
  },

  async syncEventCounters(eventId: string): Promise<void> {
    // Sync tickets_sold counter
    const { data: tickets } = await supabaseAdmin
      .from("tickets")
      .select("id")
      .eq("event_id", eventId)
      .neq("status", "CANCELLED");

    const ticketsSold = tickets?.length || 0;

    // Sync tickets_checked_in counter
    const { data: checkIns } = await supabaseAdmin
      .from("check_ins")
      .select("ticket_id")
      .eq("event_id", eventId)
      .eq("scan_result", "SUCCESS");

    const uniqueCheckIns = new Set(checkIns?.map(c => c.ticket_id) || []);
    const ticketsCheckedIn = uniqueCheckIns.size;

    // Update event counters
    await supabaseAdmin
      .from("events")
      .update({
        tickets_sold: ticketsSold,
        tickets_checked_in: ticketsCheckedIn,
      })
      .eq("id", eventId);

    console.log(`✅ Synced counters for event ${eventId}: ${ticketsSold} sold, ${ticketsCheckedIn} checked in`);
  },

  async syncAllCounters(): Promise<{ synced: number; errors: number }> {
    let synced = 0;
    let errors = 0;

    // Get all events
    const { data: events } = await supabaseAdmin
      .from("events")
      .select("id");

    if (!events) return { synced: 0, errors: 0 };

    // Sync each event
    for (const event of events) {
      try {
        await this.syncEventCounters(event.id);
        synced++;
      } catch (error) {
        console.error(`Failed to sync event ${event.id}:`, error);
        errors++;
      }
    }

    // Sync ticket types
    const { data: ticketTypes } = await supabaseAdmin
      .from("ticket_types")
      .select("id, event_id");

    if (ticketTypes) {
      for (const type of ticketTypes) {
        try {
          const { data: typeTickets } = await supabaseAdmin
            .from("tickets")
            .select("id")
            .eq("ticket_type_id", type.id)
            .neq("status", "CANCELLED");

          await supabaseAdmin
            .from("ticket_types")
            .update({ quantity_sold: typeTickets?.length || 0 })
            .eq("id", type.id);
        } catch (error) {
          console.error(`Failed to sync ticket type ${type.id}:`, error);
        }
      }
    }

    console.log(`✅ Synced all counters: ${synced} events, ${errors} errors`);
    return { synced, errors };
  },
};
