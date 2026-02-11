// Email Service - Mock implementation for testing
// Replace with real email provider (SendGrid, Resend, etc.) for production

export interface TicketEmailData {
  to: string;
  userName: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  eventVenue: string;
  eventLocation: string;
  ticketId: string;
  qrToken: string;
  price: number;
  currency: string;
  transactionId: string;
}

export async function sendTicketConfirmationEmail(data: TicketEmailData): Promise<boolean> {
  // For testing, log the email content
  console.log("\n========== TICKET CONFIRMATION EMAIL ==========");
  console.log(`To: ${data.to}`);
  console.log(`Subject: Your Ticket for ${data.eventTitle} - Confirmed!`);
  console.log("------------------------------------------------");
  console.log(`
Dear ${data.userName},

Thank you for your purchase! Your ticket has been confirmed.

EVENT DETAILS:
--------------
Event: ${data.eventTitle}
Date: ${data.eventDate}
Time: ${data.eventTime}
Venue: ${data.eventVenue}, ${data.eventLocation}

TICKET INFORMATION:
-------------------
Ticket ID: #${data.ticketId.slice(-8).toUpperCase()}
Transaction ID: ${data.transactionId}
Amount Paid: ${data.currency === "INR" ? "₹" : "$"}${data.price}

YOUR QR CODE:
-------------
Please show this QR code at the venue entrance for scanning.
QR Token: ${data.qrToken.slice(0, 20)}...

IMPORTANT:
- Please arrive at least 30 minutes before the event starts
- Carry a valid ID for verification
- This ticket can only be used once
- Do not share your QR code with anyone

Thank you for choosing TicketFlow!

Best regards,
The TicketFlow Team
  `);
  console.log("=================================================\n");

  // In a real implementation, you would call an email API here
  // Example with SendGrid:
  // await sgMail.send({
  //   to: data.to,
  //   from: 'tickets@ticketflow.com',
  //   subject: `Your Ticket for ${data.eventTitle} - Confirmed!`,
  //   html: generateEmailHTML(data),
  // });

  return true;
}

export function generateTransactionId(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TXN-${timestamp}-${random}`;
}

export interface TicketTransferEmailData {
  to: string;
  recipientName: string;
  senderName: string;
  senderEmail: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  eventVenue: string;
  ticketId: string;
}

export async function sendTicketTransferEmail(data: TicketTransferEmailData): Promise<boolean> {
  console.log("\n========== TICKET TRANSFER EMAIL ==========");
  console.log(`To: ${data.to}`);
  console.log(`Subject: You've received a ticket for ${data.eventTitle}!`);
  console.log("--------------------------------------------");
  console.log(`
Dear ${data.recipientName},

Great news! ${data.senderName} (${data.senderEmail}) has transferred a ticket to you!

EVENT DETAILS:
--------------
Event: ${data.eventTitle}
Date: ${data.eventDate}
Time: ${data.eventTime}
Venue: ${data.eventVenue}

TICKET INFORMATION:
-------------------
Ticket ID: #${data.ticketId.slice(-8).toUpperCase()}

HOW TO ACCESS YOUR TICKET:
--------------------------
1. Open the TicketFlow app
2. Log in with this email address (${data.to})
3. Go to "My Tickets" to view your ticket
4. Show the QR code at the venue entrance

IMPORTANT:
- Please arrive at least 30 minutes before the event starts
- Carry a valid ID for verification
- This ticket can only be used once

Thank you for using TicketFlow!

Best regards,
The TicketFlow Team
  `);
  console.log("============================================\n");

  return true;
}
