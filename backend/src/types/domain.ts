export type UserRole = 'customer' | 'provider' | 'admin';

export type ProviderCategory =
  | 'clinic'
  | 'salon'
  | 'tutor'
  | 'repair'
  | 'consulting'
  | 'fitness'
  | 'other';

export type ProviderApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'rejected'
  | 'no_show';

export type ReportTargetType = 'provider' | 'customer' | 'appointment' | 'service';
export type ReportStatus = 'open' | 'under_review' | 'resolved' | 'dismissed';

export interface Profile {
  id: string;
  email: string;
  username?: string | null;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  is_active: boolean;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface ServiceProvider {
  id: string;
  user_id: string;
  business_name: string;
  slug: string;
  category: ProviderCategory;
  description: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  timezone: string;
  approval_status: ProviderApprovalStatus;
  auto_confirm_bookings: boolean;
  status_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceItem {
  id: string;
  provider_id: string;
  name: string;
  description: string | null;
  category: string;
  duration_minutes: number;
  buffer_minutes: number;
  price_cents: number;
  currency: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AvailabilityWindow {
  id: string;
  provider_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_available: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AvailabilityException {
  id: string;
  provider_id: string;
  exception_date: string;
  is_closed: boolean;
  start_time: string | null;
  end_time: string | null;
  reason: string | null;
  created_at: string;
}

export interface Appointment {
  id: string;
  customer_id: string;
  provider_id: string;
  service_id: string;
  appointment_date: string;
  start_at: string;
  end_at: string;
  blocked_until: string;
  status: AppointmentStatus;
  price_cents_snapshot: number;
  duration_minutes_snapshot: number;
  customer_notes: string | null;
  provider_notes: string | null;
  cancellation_reason: string | null;
  cancelled_by: string | null;
  reschedule_count: number;
  created_at: string;
  updated_at: string;
}

export interface AppointmentStatusHistory {
  id: string;
  appointment_id: string;
  previous_status: AppointmentStatus | null;
  new_status: AppointmentStatus;
  changed_by: string;
  changed_by_role: UserRole;
  reason: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ActivityReport {
  id: string;
  reporter_id: string;
  target_type: ReportTargetType;
  target_provider_id: string | null;
  target_user_id: string | null;
  target_appointment_id: string | null;
  reason_category: string;
  description: string;
  status: ReportStatus;
  admin_notes: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AvailableSlot {
  start_at: string;
  end_at: string;
  local_start: string;
  local_end: string;
}

export interface AppointmentWithRelations extends Appointment {
  provider?: Pick<ServiceProvider, 'id' | 'business_name' | 'slug' | 'category' | 'city' | 'address' | 'timezone'>;
  service?: Pick<ServiceItem, 'id' | 'name' | 'category' | 'currency'>;
  customer?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'>;
}
