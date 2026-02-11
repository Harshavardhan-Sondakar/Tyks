import { User, Event, Ticket, CheckIn, ScanResult } from "@/types";
import { getApiUrl } from "./query-client";

async function fetchWithAuth(path: string, token: string | null, options: RequestInit = {}) {
  const apiUrl = getApiUrl();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers,
  });

  return response;
}

function transformEvent(dbEvent: any): Event {
  return {
    id: dbEvent.id,
    title: dbEvent.title,
    description: dbEvent.description || dbEvent.short_description || "",
    category: dbEvent.category || "other",
    imageUrl: dbEvent.image_url || dbEvent.cover_image_url || dbEvent.thumbnail_url,
    location: dbEvent.location || dbEvent.city || "",
    venue: dbEvent.venue || dbEvent.venue_name || "",
    date: dbEvent.date || dbEvent.start_date || "",
    time: dbEvent.time || dbEvent.start_time || "",
    price: dbEvent.price ?? 0,
    currency: dbEvent.currency || "INR",
    totalTickets: dbEvent.total_tickets ?? 100,
    soldTickets: dbEvent.sold_tickets ?? dbEvent.tickets_sold ?? 0,
    isPublished: dbEvent.is_published ?? dbEvent.status === "published",
    createdBy: dbEvent.created_by || dbEvent.organization_id || "",
    createdAt: dbEvent.created_at || "",
    schedules: dbEvent.schedules,
    ticketTypes: dbEvent.ticketTypes,
  };
}

function transformTicket(dbTicket: any): Ticket {
  return {
    id: dbTicket.id,
    eventId: dbTicket.event_id,
    userId: dbTicket.user_id,
    qrToken: dbTicket.qr_token,
    status: dbTicket.status,
    purchaseDate: dbTicket.purchase_date,
    price: dbTicket.price,
    currency: dbTicket.currency,
    event: dbTicket.event ? transformEvent(dbTicket.event) : undefined,
  };
}

export const storage = {
  async getEvents(): Promise<Event[]> {
    const response = await fetchWithAuth("/api/events", null);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.events || []).map(transformEvent);
  },

  async getEvent(id: string): Promise<Event | null> {
    const response = await fetchWithAuth(`/api/events/${id}`, null);
    if (!response.ok) return null;
    const data = await response.json();
    return data.event ? transformEvent(data.event) : null;
  },

  async getAllEvents(token: string): Promise<Event[]> {
    const response = await fetchWithAuth("/api/events/all", token);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.events || []).map(transformEvent);
  },

  async createEvent(
    token: string,
    eventData: Omit<Event, "id" | "createdAt" | "soldTickets">
  ): Promise<Event | null> {
    const response = await fetchWithAuth("/api/events", token, {
      method: "POST",
      body: JSON.stringify({
        title: eventData.title,
        description: eventData.description,
        image_url: eventData.imageUrl,
        location: eventData.location,
        venue: eventData.venue,
        date: eventData.date,
        time: eventData.time,
        price: eventData.price,
        currency: eventData.currency,
        total_tickets: eventData.totalTickets,
        is_published: eventData.isPublished,
      }),
    });

    if (!response.ok) return null;
    const data = await response.json();
    return data.event ? transformEvent(data.event) : null;
  },

  async updateEvent(
    token: string,
    id: string,
    updates: Partial<Event>
  ): Promise<Event | null> {
    const dbUpdates: any = {};
    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.description !== undefined) dbUpdates.description = updates.description;
    if (updates.imageUrl !== undefined) dbUpdates.image_url = updates.imageUrl;
    if (updates.location !== undefined) dbUpdates.location = updates.location;
    if (updates.venue !== undefined) dbUpdates.venue = updates.venue;
    if (updates.date !== undefined) dbUpdates.date = updates.date;
    if (updates.time !== undefined) dbUpdates.time = updates.time;
    if (updates.price !== undefined) dbUpdates.price = updates.price;
    if (updates.currency !== undefined) dbUpdates.currency = updates.currency;
    if (updates.totalTickets !== undefined) dbUpdates.total_tickets = updates.totalTickets;
    if (updates.isPublished !== undefined) dbUpdates.is_published = updates.isPublished;

    const response = await fetchWithAuth(`/api/events/${id}`, token, {
      method: "PUT",
      body: JSON.stringify(dbUpdates),
    });

    if (!response.ok) return null;
    const data = await response.json();
    return data.event ? transformEvent(data.event) : null;
  },

  async deleteEvent(token: string, id: string): Promise<boolean> {
    const response = await fetchWithAuth(`/api/events/${id}`, token, {
      method: "DELETE",
    });
    return response.ok;
  },

  async getUserTickets(token: string): Promise<Ticket[]> {
    const response = await fetchWithAuth("/api/tickets", token);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.tickets || []).map(transformTicket);
  },

  async purchaseTicket(
    token: string, 
    eventId: string, 
    options?: {
      scheduleId?: string;
      ticketTypeId?: string;
      paymentMethod?: string;
    }
  ): Promise<Ticket> {
    const response = await fetchWithAuth("/api/tickets/purchase", token, {
      method: "POST",
      body: JSON.stringify({ 
        eventId, 
        scheduleId: options?.scheduleId,
        ticketTypeId: options?.ticketTypeId,
        paymentMethod: options?.paymentMethod || "card" 
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || "Failed to purchase ticket");
    }
    
    if (!data.ticket) {
      throw new Error("No ticket returned from server");
    }
    
    return transformTicket(data.ticket);
  },

  async checkInTicket(
    token: string,
    qrToken: string,
    gateName?: string
  ): Promise<ScanResult> {
    const response = await fetchWithAuth("/api/tickets/scan", token, {
      method: "POST",
      body: JSON.stringify({ qrToken, gateName }),
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        status: "INVALID",
        message: data.error || "Scan failed",
      };
    }

    return {
      success: data.success,
      status: data.status,
      message: data.message,
      ticket: data.ticket ? transformTicket(data.ticket) : undefined,
      checkIn: data.checkIn,
    };
  },

  async getDashboardStats(token: string): Promise<{
    totalSales: number;
    ticketsSold: number;
    checkedIn: number;
    revenue: number;
    currency: string;
  } | null> {
    const response = await fetchWithAuth("/api/dashboard/stats", token);
    if (!response.ok) return null;
    const data = await response.json();
    return {
      ...data.stats,
      currency: data.currency || "INR",
    };
  },

  async seedDemoData(): Promise<void> {
    const apiUrl = getApiUrl();
    await fetch(`${apiUrl}/api/seed`, { method: "POST" });
  },

  // Organization management
  async getOrganizations(token: string): Promise<any[]> {
    const response = await fetchWithAuth("/api/organizations", token);
    if (!response.ok) return [];
    const data = await response.json();
    return data.organizations || [];
  },

  async getOrganization(token: string, orgId: string): Promise<{ organization: any; userRole: string } | null> {
    const response = await fetchWithAuth(`/api/organizations/${orgId}`, token);
    if (!response.ok) return null;
    return await response.json();
  },

  async createOrganization(token: string, orgData: {
    name: string;
    contactEmail: string;
    contactPhone?: string;
    description?: string;
    city?: string;
  }): Promise<any> {
    const response = await fetchWithAuth("/api/organizations", token, {
      method: "POST",
      body: JSON.stringify(orgData),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Failed to create organization");
    }
    const data = await response.json();
    return data.organization;
  },

  async updateOrganization(token: string, orgId: string, updates: any): Promise<any> {
    const response = await fetchWithAuth(`/api/organizations/${orgId}`, token, {
      method: "PUT",
      body: JSON.stringify(updates),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.organization;
  },

  async getOrgMembers(token: string, orgId: string): Promise<any[]> {
    const response = await fetchWithAuth(`/api/organizations/${orgId}/members`, token);
    if (!response.ok) return [];
    const data = await response.json();
    return data.members || [];
  },

  async addOrgMember(token: string, orgId: string, email: string, role: string): Promise<{ success: boolean; message: string }> {
    const response = await fetchWithAuth(`/api/organizations/${orgId}/members`, token, {
      method: "POST",
      body: JSON.stringify({ email, memberRole: role }),
    });
    const data = await response.json();
    if (!response.ok) {
      return { success: false, message: data.error || "Failed to add member" };
    }
    return { success: true, message: data.message };
  },

  async removeOrgMember(token: string, orgId: string, memberId: string): Promise<boolean> {
    const response = await fetchWithAuth(`/api/organizations/${orgId}/members/${memberId}`, token, {
      method: "DELETE",
    });
    return response.ok;
  },

  async getOrgEvents(token: string, orgId: string): Promise<Event[]> {
    const response = await fetchWithAuth(`/api/organizations/${orgId}/events`, token);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.events || []).map(transformEvent);
  },

  async createOrgEvent(token: string, orgId: string, eventData: any): Promise<Event | null> {
    const response = await fetchWithAuth(`/api/organizations/${orgId}/events`, token, {
      method: "POST",
      body: JSON.stringify(eventData),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Failed to create event");
    }
    const data = await response.json();
    return data.event ? transformEvent(data.event) : null;
  },

  async getOrgStats(token: string, orgId: string, period: 'all' | 'today' | 'week' | 'month' = 'all'): Promise<{
    ticketsSold: number;
    checkedIn: number;
    revenue: number;
    events: number;
    currency: string;
  } | null> {
    const response = await fetchWithAuth(`/api/organizations/${orgId}/stats?period=${period}`, token);
    if (!response.ok) return null;
    const data = await response.json();
    return {
      ...data.stats,
      currency: data.currency || "INR",
    };
  },

  async getTopEvents(token: string, orgId: string, limit: number = 10): Promise<{
    id: string;
    title: string;
    totalTickets: number;
    ticketsSold: number;
    revenue: number;
    date: string;
    status: string;
  }[]> {
    const response = await fetchWithAuth(`/api/organizations/${orgId}/top-events?limit=${limit}`, token);
    if (!response.ok) return [];
    const data = await response.json();
    return data.events || [];
  },

  async getEventStats(token: string, eventId: string): Promise<{
    ticketsSold: number;
    checkedIn: number;
    revenue: number;
    ticketTypeBreakdown: { name: string; sold: number; total: number; revenue: number; price: number }[];
    currency: string;
  } | null> {
    const response = await fetchWithAuth(`/api/events/${eventId}/stats`, token);
    if (!response.ok) return null;
    const data = await response.json();
    return {
      ...data.stats,
      currency: data.currency || "INR",
    };
  },

  async getOrganizerEvents(token: string): Promise<Event[]> {
    const response = await fetchWithAuth("/api/organizer/events", token);
    if (!response.ok) return [];
    const data = await response.json();
    return (data.events || []).map(transformEvent);
  },

  async getOrganizerStats(token: string): Promise<{
    ticketsSold: number;
    checkedIn: number;
    revenue: number;
    events: number;
    currency: string;
  } | null> {
    const response = await fetchWithAuth("/api/organizer/stats", token);
    if (!response.ok) return null;
    const data = await response.json();
    return {
      ...data.stats,
      currency: data.currency || "INR",
    };
  },
};
