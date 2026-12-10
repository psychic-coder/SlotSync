export type UserRole = 'admin' | 'member';
export type ResourceType = 'ROOM' | 'LAB' | 'EQUIPMENT';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResult {
  token: string;
  user: AuthUser;
}

export interface Resource {
  _id: string;
  name: string;
  type: ResourceType;
  capacity: number;
  openHour: number;
  closeHour: number;
  maxDurationMins: number;
  isActive: boolean;
}

export interface Booking {
  _id: string;
  resourceId: string;
  userId: string;
  start: string;
  end: string;
  status: BookingStatus;
  cancelledAt?: string | null;
}

export interface WaitlistEntry {
  _id: string;
  resourceId: string;
  userId: string;
  start: string;
  end: string;
  createdAt: string;
}

export interface Availability {
  resourceId: string;
  date: string;
  operatingWindow: {
    start: string;
    end: string;
  };
  bookings: Array<{
    start: string;
    end: string;
    isMine: boolean;
  }>;
  freeIntervals: Array<{
    start: string;
    end: string;
  }>;
}

export interface BookingInput {
  resourceId: string;
  start: string;
  end: string;
}

export interface ResourceInput {
  name: string;
  type: ResourceType;
  capacity: number;
  openHour: number;
  closeHour: number;
  maxDurationMins: number;
}

export interface ApiErrorShape {
  code: string;
  message: string;
  details: unknown;
}
