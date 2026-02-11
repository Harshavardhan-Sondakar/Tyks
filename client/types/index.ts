export type UserRole = "USER" | "ADMIN" | "SCANNER" | "ORGANIZER" | "SUPER_ADMIN";

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
}

export interface EventSchedule {
  id: string;
  eventId: string;
  date: string;
  time: string;
  endTime?: string;
  totalSeats: number;
  soldSeats: number;
  isActive: boolean;
  sortOrder: number;
}

export interface TicketType {
  id: string;
  eventId: string;
  name: string;
  description?: string;
  price: number;
  currency: string;
  quantityTotal: number;
  quantitySold: number;
  maxPerOrder: number;
  minPerOrder: number;
  isActive: boolean;
  sortOrder: number;
}

export type EventCategory = 
  | "concert"
  | "club_party"
  | "festival"
  | "sports"
  | "comedy"
  | "theater"
  | "conference"
  | "workshop"
  | "exhibition"
  | "other";

export interface Event {
  id: string;
  title: string;
  description: string;
  category?: EventCategory;
  imageUrl?: string;
  location: string;
  venue: string;
  date: string;
  time: string;
  price: number;
  currency: string;
  totalTickets: number;
  soldTickets: number;
  isPublished: boolean;
  createdBy: string;
  createdAt: string;
  schedules?: EventSchedule[];
  ticketTypes?: TicketType[];
}

export interface Ticket {
  id: string;
  eventId: string;
  scheduleId?: string;
  ticketTypeId?: string;
  userId: string;
  qrToken: string;
  status: "ACTIVE" | "USED" | "CANCELLED" | "EXPIRED";
  purchaseDate: string;
  price: number;
  currency: string;
  event?: Event;
  schedule?: EventSchedule;
  ticketType?: TicketType;
}

export interface CheckIn {
  id: string;
  ticketId: string;
  scannerId: string;
  scanTime: string;
  gateName?: string;
  status: "SUCCESS" | "DUPLICATE" | "INVALID";
  ticket?: Ticket;
}

export interface ScanResult {
  success: boolean;
  status: "SUCCESS" | "DUPLICATE" | "INVALID" | "EXPIRED";
  message: string;
  ticket?: Ticket;
  checkIn?: CheckIn;
}

export interface DashboardStats {
  totalSales: number;
  ticketsSold: number;
  checkedIn: number;
  revenue: number;
  currency: string;
}
