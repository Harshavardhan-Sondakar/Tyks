import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { supabaseAdmin } from "./supabase";
import { storage } from "./storage";
import { sendTicketConfirmationEmail, sendTicketTransferEmail, generateTransactionId } from "./email";

// Helper function to verify session token and get user
async function verifySessionToken(authHeader: string | undefined): Promise<{ user: any; error?: string } | null> {
  if (!authHeader?.startsWith("Bearer ")) {
    return { user: null, error: "Unauthorized" };
  }

  try {
    const token = authHeader.substring(7);
    const decoded = JSON.parse(Buffer.from(token, "base64").toString());
    
    if (!decoded.userId || !decoded.exp) {
      return { user: null, error: "Invalid token" };
    }
    
    if (Date.now() > decoded.exp) {
      return { user: null, error: "Token expired" };
    }
    
    const user = await storage.getUserById(decoded.userId);
    if (!user) {
      return { user: null, error: "User not found" };
    }
    
    return { user };
  } catch (e) {
    return { user: null, error: "Invalid token" };
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.get("/api/config/supabase", (req, res) => {
    res.json({
      url: process.env.SUPABASE_URL,
      anonKey: process.env.SUPABASE_ANON_KEY,
    });
  });

  // Legacy Supabase auth routes removed - using new OTP-based registration and password login

  app.get("/api/auth/me", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      // Remove password_hash from response
      const { password_hash, ...safeUser } = result.user as any;
      res.json({ user: safeUser });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events", async (req, res) => {
    try {
      const events = await storage.getEvents(true);
      res.json({ events });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events/all", async (req, res) => {
    try {
      const events = await storage.getEvents(false);
      res.json({ events });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events/:id", async (req, res) => {
    try {
      const event = await storage.getEvent(req.params.id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.json({ event });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/events", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { user } = result;
      if (!user || !["ADMIN", "ORGANIZER", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({ error: "Admin or organizer access required" });
      }

      const event = await storage.createEvent({
        ...req.body,
        created_by: user.id,
      });
      res.json({ event });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/events/:id", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { user } = result;
      if (!user || !["ADMIN", "ORGANIZER", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({ error: "Admin or organizer access required" });
      }

      const event = await storage.updateEvent(req.params.id, req.body);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.json({ event });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/events/:id", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { user } = result;
      if (!user || !["ADMIN", "ORGANIZER", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({ error: "Admin or organizer access required" });
      }

      const deleted = await storage.deleteEvent(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/tickets", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const tickets = await storage.getUserTickets(result.user.id);
      res.json({ tickets });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/tickets/purchase", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { eventId, paymentMethod, ticketTypeId, scheduleId } = req.body;
      if (!eventId) {
        return res.status(400).json({ error: "Event ID is required" });
      }

      const { user } = result;
      const event = await storage.getEvent(eventId);
      
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }

      // Get the correct price based on ticket type
      let price = event.price ?? event.base_price ?? 0;
      if (ticketTypeId) {
        const { data: ticketType } = await supabaseAdmin
          .from("ticket_types")
          .select("price")
          .eq("id", ticketTypeId)
          .single();
        
        if (ticketType) {
          price = ticketType.price;
        }
      }

      // Simulate payment processing (dummy payment)
      const transactionId = generateTransactionId();
      console.log(`\n💳 DUMMY PAYMENT PROCESSED`);
      console.log(`Transaction ID: ${transactionId}`);
      console.log(`Payment Method: ${paymentMethod || "Card"}`);
      console.log(`Amount: ${event.currency === "INR" ? "₹" : "$"}${price}`);
      console.log(`Status: SUCCESS\n`);

      const ticket = await storage.purchaseTicket(eventId, user.id, ticketTypeId, scheduleId);
      if (!ticket) {
        return res.status(400).json({ error: "Unable to purchase ticket. Event may be sold out." });
      }

      // Send confirmation email
      const emailSent = await sendTicketConfirmationEmail({
        to: user.email,
        userName: user.name,
        eventTitle: event.title,
        eventDate: new Date(event.date).toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
        eventTime: event.time,
        eventVenue: event.venue,
        eventLocation: event.location,
        ticketId: ticket.id,
        qrToken: ticket.qr_token,
        price: price,
        currency: event.currency,
        transactionId,
      });

      res.json({ 
        ticket,
        payment: {
          transactionId,
          status: "SUCCESS",
          emailSent,
        }
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/tickets/scan", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { user } = result;
      if (!["SCANNER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({ error: "Scanner access required" });
      }

      const { 
        qrToken, 
        gateName, 
        eventId,
        scannerDeviceId,
        latitude,
        longitude,
        isOffline = false
      } = req.body;
      
      console.log("Scan request received - qrToken:", qrToken?.substring(0, 50) + "...");
      console.log("Scanner:", user.name, "Gate:", gateName, "Offline:", isOffline);
      
      if (!qrToken) {
        return res.status(400).json({ error: "QR token is required" });
      }

      const scanResult = await storage.checkInTicket(
        qrToken, 
        user.id, 
        gateName,
        eventId,
        scannerDeviceId,
        latitude,
        longitude,
        isOffline
      );
      
      res.json(scanResult);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { user } = result;
      if (!["ADMIN", "ORGANIZER", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({ error: "Admin access required" });
      }

      const stats = await storage.getDashboardStats();
      res.json({ stats, currency: "INR" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/seed", async (req, res) => {
    try {
      await storage.seedDemoData();
      res.json({ success: true, message: "Demo data seeded" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // OTP Authentication - For Registration Only
  app.post("/api/auth/otp/send", async (req, res) => {
    try {
      const { email: rawEmail } = req.body;
      if (!rawEmail) {
        return res.status(400).json({ error: "Email is required" });
      }
      const email = rawEmail.trim().toLowerCase();

      // Check if user already exists with a password (already registered)
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser && (existingUser as any).password_hash) {
        return res.status(400).json({ 
          error: "This email is already registered. Please log in instead.",
          isRegistered: true 
        });
      }

      const { code, expiresAt } = await storage.createOTP(email, "VERIFY_EMAIL");
      
      // Log OTP to console (in production, send via email)
      console.log(`\n📧 OTP CODE FOR ${email}: ${code}`);
      console.log(`Expires at: ${expiresAt.toISOString()}\n`);
      
      res.json({ 
        success: true, 
        message: "OTP sent to your email",
        expiresAt: expiresAt.toISOString(),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/auth/otp/verify", async (req, res) => {
    try {
      const { email: rawEmail, code } = req.body;
      if (!rawEmail || !code) {
        return res.status(400).json({ error: "Email and OTP code are required" });
      }
      const email = rawEmail.trim().toLowerCase();

      const result = await storage.verifyOTP(email, code, "VERIFY_EMAIL");
      
      if (!result.valid) {
        return res.status(401).json({ error: result.message });
      }

      // OTP verified - user can now set password
      // Generate a temporary token for registration completion
      const registrationToken = Buffer.from(JSON.stringify({
        email,
        purpose: "registration",
        exp: Date.now() + 30 * 60 * 1000, // 30 minutes
      })).toString("base64");

      res.json({
        success: true,
        message: "Email verified. Please set your password.",
        registrationToken,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Complete registration with password
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { registrationToken, name, phone, password } = req.body;
      
      if (!registrationToken || !name || !password) {
        return res.status(400).json({ error: "Registration token, name, and password are required" });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }

      // Verify registration token
      let tokenData;
      try {
        tokenData = JSON.parse(Buffer.from(registrationToken, "base64").toString());
      } catch {
        return res.status(400).json({ error: "Invalid registration token" });
      }

      if (tokenData.purpose !== "registration" || tokenData.exp < Date.now()) {
        return res.status(400).json({ error: "Registration token expired. Please verify your email again." });
      }

      const email = tokenData.email;

      // Check if user already exists
      let existingUser = await storage.getUserByEmail(email);
      if (existingUser && (existingUser as any).password_hash) {
        return res.status(400).json({ error: "This email is already registered" });
      }

      // Hash password
      const bcrypt = await import("bcryptjs");
      const passwordHash = await bcrypt.hash(password, 10);

      let user;
      if (existingUser) {
        // Update existing user with password and name
        user = await storage.updateUser(existingUser.id, { 
          name, 
          phone, 
          password_hash: passwordHash,
          email_verified: true 
        } as any);
      } else {
        // Create new user
        user = await storage.createUserWithPassword({
          email,
          name,
          phone,
          passwordHash,
        });
      }

      if (!user) {
        return res.status(500).json({ error: "Failed to create account" });
      }

      // Generate session token
      const sessionToken = Buffer.from(JSON.stringify({
        userId: user.id,
        email: user.email,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
      })).toString("base64");

      // Remove password_hash from response
      const { password_hash, ...safeUser } = user as any;

      res.json({
        success: true,
        user: safeUser,
        session: {
          access_token: sessionToken,
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Password-based login
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email: rawEmail, password } = req.body;
      
      if (!rawEmail || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }
      const email = rawEmail.trim().toLowerCase();

      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      const passwordHash = (user as any).password_hash;
      if (!passwordHash) {
        return res.status(401).json({ error: "Please complete registration first" });
      }

      // Verify password
      const bcrypt = await import("bcryptjs");
      const isValid = await bcrypt.compare(password, passwordHash);
      
      if (!isValid) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      // Update last login
      await storage.updateUser(user.id, { last_login_at: new Date().toISOString() } as any);

      // Generate session token
      const sessionToken = Buffer.from(JSON.stringify({
        userId: user.id,
        email: user.email,
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
      })).toString("base64");

      // Remove password_hash from response
      const { password_hash, ...safeUser } = user as any;

      res.json({
        success: true,
        user: safeUser,
        session: {
          access_token: sessionToken,
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // User profile update
  app.patch("/api/user/profile", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { name, phone } = req.body;
      if (!name) {
        return res.status(400).json({ error: "Name is required" });
      }

      const updatedUser = await storage.updateUser(result.user.id, { name, phone });
      if (!updatedUser) {
        return res.status(500).json({ error: "Failed to update profile" });
      }

      // Remove password_hash from response
      const { password_hash, ...safeUser } = updatedUser as any;
      res.json({ success: true, user: safeUser });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Dynamic QR refresh
  app.post("/api/tickets/:id/refresh-qr", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const ticketId = req.params.id;
      const { sessionId } = req.body;

      const ticket = await storage.getTicketById(ticketId);
      if (!ticket) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      if (ticket.user_id !== result.user.id) {
        return res.status(403).json({ error: "Access denied" });
      }

      const qrResult = await storage.refreshTicketQR(ticketId, sessionId);
      if (!qrResult) {
        return res.status(400).json({ error: "Unable to refresh QR code" });
      }

      res.json({
        qrToken: qrResult.token,
        expiresAt: qrResult.expiresAt.toISOString(),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get single ticket with fresh QR
  app.get("/api/tickets/:id", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const ticketId = req.params.id;
      const ticket = await storage.getTicketById(ticketId);
      
      if (!ticket) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      if (ticket.user_id !== result.user.id) {
        return res.status(403).json({ error: "Access denied" });
      }

      // Refresh QR if expired or about to expire
      const qrExpiresAt = ticket.qr_expires_at ? new Date(ticket.qr_expires_at) : null;
      const now = new Date();
      const shouldRefresh = !qrExpiresAt || qrExpiresAt.getTime() - now.getTime() < 60000; // Refresh if <1 min left

      if (shouldRefresh && ticket.status === "ACTIVE") {
        const result = await storage.refreshTicketQR(ticketId);
        if (result) {
          ticket.qr_token = result.token;
          ticket.qr_expires_at = result.expiresAt.toISOString();
        }
      }

      res.json({ ticket });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Initiate ticket transfer (creates pending transfer)
  app.post("/api/tickets/:id/transfer", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const ticketId = req.params.id;
      const { toEmail } = req.body;

      if (!toEmail) {
        return res.status(400).json({ error: "Recipient email is required" });
      }

      const transferResult = await storage.initiateTransfer(ticketId, result.user.id, toEmail);
      
      if (!transferResult.success) {
        return res.status(400).json({ error: transferResult.message });
      }

      // Send email notification to recipient about pending transfer
      if (transferResult.event && transferResult.toUser && transferResult.fromUser) {
        const event = transferResult.event;
        await sendTicketTransferEmail({
          to: toEmail,
          recipientName: transferResult.toUser.name || toEmail.split("@")[0],
          senderName: transferResult.fromUser.name || "A TicketFlow user",
          senderEmail: transferResult.fromUser.email,
          eventTitle: event.title,
          eventDate: event.start_date || event.date || "TBD",
          eventTime: event.start_time || event.time || "TBD",
          eventVenue: event.venue_name || event.venue || "TBD",
          ticketId: ticketId,
        });
      }

      res.json({ 
        success: true, 
        message: transferResult.message,
        transfer: transferResult.transfer 
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get pending incoming transfers for current user
  app.get("/api/transfers/incoming", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const transfers = await storage.getPendingIncomingTransfers(result.user.id);
      res.json({ transfers });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get pending outgoing transfers for current user
  app.get("/api/transfers/outgoing", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const transfers = await storage.getPendingOutgoingTransfers(result.user.id);
      res.json({ transfers });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Accept a transfer
  app.post("/api/transfers/:id/accept", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const acceptResult = await storage.acceptTransfer(req.params.id, result.user.id);
      
      if (!acceptResult.success) {
        return res.status(400).json({ error: acceptResult.message });
      }

      res.json(acceptResult);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Decline a transfer
  app.post("/api/transfers/:id/decline", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const declineResult = await storage.declineTransfer(req.params.id, result.user.id, req.body.reason);
      
      if (!declineResult.success) {
        return res.status(400).json({ error: declineResult.message });
      }

      res.json(declineResult);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Cancel a transfer (by sender)
  app.post("/api/transfers/:id/cancel", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const cancelResult = await storage.cancelTransfer(req.params.id, result.user.id);
      
      if (!cancelResult.success) {
        return res.status(400).json({ error: cancelResult.message });
      }

      res.json(cancelResult);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Organizer endpoints
  app.get("/api/organizer/events", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { user } = result;
      if (!["ORGANIZER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({ error: "Organizer access required" });
      }

      const organizations = await storage.getUserOrganizations(user.id);
      if (organizations.length === 0) {
        return res.json({ events: [] });
      }

      const events = await storage.getEventsByOrganization(organizations[0].id);
      res.json({ events });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/organizer/stats", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { user } = result;
      if (!["ORGANIZER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({ error: "Organizer access required" });
      }

      const organizations = await storage.getUserOrganizations(user.id);
      const orgId = organizations.length > 0 ? organizations[0].id : undefined;

      const stats = await storage.getDashboardStats(orgId);
      res.json({ stats, currency: "INR" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Scanner endpoints
  app.get("/api/scanner/events", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { user } = result;
      if (!["SCANNER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({ error: "Scanner access required" });
      }

      const events = await storage.getScannerEvents(user.id);
      res.json({ events });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/scanner/check-ins/:eventId", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { user } = result;
      if (!["SCANNER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return res.status(403).json({ error: "Scanner access required" });
      }

      const checkIns = await storage.getEventCheckIns(req.params.eventId);
      res.json({ checkIns });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Organization management endpoints
  app.get("/api/organizations", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const organizations = await storage.getUserOrganizations(result.user.id);
      res.json({ organizations });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/organizations/:id", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const role = await storage.getUserOrgRole(result.user.id, req.params.id);
      if (!role && !["ADMIN", "SUPER_ADMIN"].includes(result.user.role)) {
        return res.status(403).json({ error: "Access denied" });
      }

      const organization = await storage.getOrganization(req.params.id);
      if (!organization) {
        return res.status(404).json({ error: "Organization not found" });
      }

      res.json({ organization, userRole: role });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/organizations", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const { name, contactEmail, contactPhone, description, city } = req.body;
      if (!name || !contactEmail) {
        return res.status(400).json({ error: "Name and contact email are required" });
      }

      const organization = await storage.createOrganization({
        name,
        contact_email: contactEmail,
        contact_phone: contactPhone,
        description,
        city,
        created_by: result.user.id,
      });

      res.json({ organization });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/organizations/:id", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const role = await storage.getUserOrgRole(result.user.id, req.params.id);
      if (!role || !["OWNER", "ADMIN"].includes(role)) {
        if (!["ADMIN", "SUPER_ADMIN"].includes(result.user.role)) {
          return res.status(403).json({ error: "Only organization owners can update settings" });
        }
      }

      const organization = await storage.updateOrganization(req.params.id, req.body);
      if (!organization) {
        return res.status(404).json({ error: "Organization not found" });
      }

      res.json({ organization });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/organizations/:id/members", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const role = await storage.getUserOrgRole(result.user.id, req.params.id);
      if (!role && !["ADMIN", "SUPER_ADMIN"].includes(result.user.role)) {
        return res.status(403).json({ error: "Access denied" });
      }

      const members = await storage.getOrgMembers(req.params.id);
      res.json({ members });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/organizations/:id/members", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const role = await storage.getUserOrgRole(result.user.id, req.params.id);
      if (!role || !["OWNER", "ADMIN"].includes(role)) {
        if (!["ADMIN", "SUPER_ADMIN"].includes(result.user.role)) {
          return res.status(403).json({ error: "Only organization admins can add members" });
        }
      }

      const { email, memberRole } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const addResult = await storage.addOrgMember(
        req.params.id,
        email,
        memberRole || "MEMBER",
        result.user.id
      );

      if (!addResult.success) {
        return res.status(400).json({ error: addResult.message });
      }

      res.json({ success: true, message: addResult.message });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/organizations/:id/members/:memberId", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const role = await storage.getUserOrgRole(result.user.id, req.params.id);
      if (!role || !["OWNER", "ADMIN"].includes(role)) {
        if (!["ADMIN", "SUPER_ADMIN"].includes(result.user.role)) {
          return res.status(403).json({ error: "Only organization admins can remove members" });
        }
      }

      const removed = await storage.removeOrgMember(req.params.id, req.params.memberId);
      if (!removed) {
        return res.status(404).json({ error: "Member not found" });
      }

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/organizations/:id/events", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const role = await storage.getUserOrgRole(result.user.id, req.params.id);
      if (!role && !["ADMIN", "SUPER_ADMIN"].includes(result.user.role)) {
        return res.status(403).json({ error: "Access denied" });
      }

      const events = await storage.getEventsByOrganization(req.params.id);
      res.json({ events });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/organizations/:id/events", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const role = await storage.getUserOrgRole(result.user.id, req.params.id);
      if (!role && !["ADMIN", "SUPER_ADMIN"].includes(result.user.role)) {
        return res.status(403).json({ error: "Only organization members can create events" });
      }

      const event = await storage.createEvent({
        ...req.body,
        organization_id: req.params.id,
        created_by: result.user.id,
      });

      res.json({ event });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/organizations/:id/stats", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const role = await storage.getUserOrgRole(result.user.id, req.params.id);
      if (!role && !["ADMIN", "SUPER_ADMIN"].includes(result.user.role)) {
        return res.status(403).json({ error: "Access denied" });
      }

      const period = (req.query.period as 'all' | 'today' | 'week' | 'month') || 'all';
      const stats = await storage.getDashboardStats(req.params.id, period);
      res.json({ stats, currency: "INR" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/organizations/:id/top-events", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const role = await storage.getUserOrgRole(result.user.id, req.params.id);
      if (!role && !["ADMIN", "SUPER_ADMIN"].includes(result.user.role)) {
        return res.status(403).json({ error: "Access denied" });
      }

      const limit = parseInt(req.query.limit as string) || 10;
      const events = await storage.getTopEvents(req.params.id, limit);
      res.json({ events });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/events/:id/stats", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      const stats = await storage.getEventStats(req.params.id);
      res.json({ stats, currency: "INR" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin endpoint to sync counters
  app.post("/api/admin/sync-counters", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      // Check if user is admin
      const { user } = result;
      if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
        return res.status(403).json({ error: "Admin access required" });
      }

      const results = await storage.syncAllCounters();
      res.json({ 
        success: true, 
        message: "Counters synced successfully",
        ...results 
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Sync single event counters
  app.post("/api/events/:id/sync-counters", async (req, res) => {
    try {
      const result = await verifySessionToken(req.headers.authorization);
      if (!result || result.error) {
        return res.status(401).json({ error: result?.error || "Unauthorized" });
      }

      await storage.syncEventCounters(req.params.id);
      res.json({ success: true, message: "Event counters synced" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
