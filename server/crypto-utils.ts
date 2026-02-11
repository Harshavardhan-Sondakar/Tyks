import * as crypto from 'crypto';

/**
 * Cryptographic utilities for secure QR code generation and validation
 * Uses HMAC-SHA256 for message authentication
 */

const ALGORITHM = 'sha256';
const QR_VERSION = 1; // Can be incremented if algorithm changes

/**
 * Generates a cryptographically secure random secret
 */
export function generateSecret(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Generate HMAC signature for ticket data
 * @param ticketId - Unique ticket identifier
 * @param eventId - Event identifier
 * @param secret - Secret key for HMAC
 * @param version - QR version number
 */
export function generateSignature(
  ticketId: string,
  eventId: string,
  secret: string,
  version: number = QR_VERSION
): string {
  const data = `${ticketId}:${eventId}:${version}`;
  const hmac = crypto.createHmac(ALGORITHM, secret);
  hmac.update(data);
  return hmac.digest('hex');
}

/**
 * Verify HMAC signature for ticket data
 * @param ticketId - Unique ticket identifier
 * @param eventId - Event identifier
 * @param signature - Signature to verify
 * @param secret - Secret key for HMAC
 * @param version - QR version number
 */
export function verifySignature(
  ticketId: string,
  eventId: string,
  signature: string,
  secret: string,
  version: number = QR_VERSION
): boolean {
  const expectedSignature = generateSignature(ticketId, eventId, secret, version);
  
  // Use constant-time comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex')
    );
  } catch (error) {
    // If buffers are different lengths, timingSafeEqual throws
    return false;
  }
}

/**
 * Generate complete QR token for a ticket
 * Format: ticketId:eventId:version:signature
 */
export function generateQRToken(
  ticketId: string,
  eventId: string,
  secret: string
): { qrToken: string; qrSignature: string; qrVersion: number } {
  const version = QR_VERSION;
  const signature = generateSignature(ticketId, eventId, secret, version);
  const qrToken = `${ticketId}:${eventId}:${version}:${signature}`;
  
  return {
    qrToken,
    qrSignature: signature,
    qrVersion: version,
  };
}

/**
 * Parse and validate QR token
 * Returns null if invalid format
 */
export function parseQRToken(qrToken: string): {
  ticketId: string;
  eventId: string;
  version: number;
  signature: string;
} | null {
  const parts = qrToken.split(':');
  
  if (parts.length !== 4) {
    return null;
  }
  
  const [ticketId, eventId, versionStr, signature] = parts;
  const version = parseInt(versionStr, 10);
  
  if (isNaN(version) || !ticketId || !eventId || !signature) {
    return null;
  }
  
  return { ticketId, eventId, version, signature };
}

/**
 * Validate complete QR token with signature verification
 */
export function validateQRToken(
  qrToken: string,
  secret: string
): { valid: boolean; ticketId?: string; eventId?: string; error?: string } {
  const parsed = parseQRToken(qrToken);
  
  if (!parsed) {
    return { valid: false, error: 'Invalid QR code format' };
  }
  
  const { ticketId, eventId, version, signature } = parsed;
  
  // Verify signature
  const isValid = verifySignature(ticketId, eventId, signature, secret, version);
  
  if (!isValid) {
    return { valid: false, error: 'QR code signature verification failed' };
  }
  
  return { valid: true, ticketId, eventId };
}

/**
 * Generate a secure ticket number
 * Format: TKT-YYYYMMDD-XXXXX
 */
export function generateTicketNumber(eventId: string): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TKT-${date}-${random}`;
}
