import {
  ActivityReport,
  Appointment,
  AppointmentStatus,
  AppointmentStatusHistory,
  AppointmentWithRelations,
  AvailabilityException,
  AvailabilityWindow,
  Profile,
  ProviderApprovalStatus,
  ProviderCategory,
  ReportStatus,
  ReportTargetType,
  ServiceItem,
  ServiceProvider,
  UserRole,
} from '../types/domain';

export interface ProviderSummaryItem extends ServiceProvider {
  active_service_count: number;
  min_price_cents: number | null;
}

export interface ServiceWithProvider extends ServiceItem {
  provider: Pick<ServiceProvider, 'id' | 'business_name' | 'slug' | 'category' | 'city' | 'timezone'>;
}

export interface AdminProviderItem extends ServiceProvider {
  owner?: Pick<Profile, 'email' | 'full_name' | 'is_active'>;
}

export interface DataStore {
  healthCheck(): Promise<boolean>;
  verifyAuthToken(token: string): Promise<{ id: string; email: string } | null>;
  resolveEmailByIdentifier(identifier: string): Promise<string | null>;
  checkRegistrationAvailability(params: {
    email?: string;
    username?: string;
  }): Promise<{ emailAvailable: boolean; usernameAvailable: boolean }>;
  getProfileById(id: string): Promise<Profile | null>;
  updateProfile(
    id: string,
    data: Partial<Pick<Profile, 'username' | 'full_name' | 'phone' | 'timezone' | 'avatar_url'>>
  ): Promise<Profile>;

  getProviderByUserId(userId: string): Promise<ServiceProvider | null>;
  getProviderById(providerId: string): Promise<ServiceProvider | null>;
  getProviderBySlugOrId(slugOrId: string): Promise<ServiceProvider | null>;
  upsertProviderOnboarding(
    userId: string,
    data: {
      business_name: string;
      category: ProviderCategory;
      description?: string | null;
      address?: string | null;
      city?: string | null;
      phone?: string | null;
      timezone: string;
      auto_confirm_bookings: boolean;
    }
  ): Promise<ServiceProvider>;
  updateProviderProfile(
    providerId: string,
    data: Partial<{
      business_name: string;
      category: ProviderCategory;
      description: string | null;
      address: string | null;
      city: string | null;
      phone: string | null;
      timezone: string;
      auto_confirm_bookings: boolean;
    }>
  ): Promise<ServiceProvider>;

  listApprovedProviders(filters: {
    q?: string;
    category?: ProviderCategory;
    city?: string;
    page: number;
    limit: number;
  }): Promise<{ items: ProviderSummaryItem[]; total: number }>;

  listPublicServices(filters: {
    q?: string;
    category?: string;
    city?: string;
    minPriceCents?: number;
    maxPriceCents?: number;
    maxDuration?: number;
    sort?: 'price_asc' | 'price_desc' | 'duration_asc';
    page: number;
    limit: number;
  }): Promise<{ items: ServiceWithProvider[]; total: number }>;

  getServiceById(serviceId: string): Promise<ServiceItem | null>;
  listProviderServices(providerId: string, activeOnly?: boolean): Promise<ServiceItem[]>;
  createProviderService(
    providerId: string,
    data: {
      name: string;
      description?: string | null;
      category: string;
      duration_minutes: number;
      buffer_minutes: number;
      price_cents: number;
      currency: string;
      is_active: boolean;
    }
  ): Promise<ServiceItem>;
  updateProviderService(
    providerId: string,
    serviceId: string,
    data: Partial<{
      name: string;
      description: string | null;
      category: string;
      duration_minutes: number;
      buffer_minutes: number;
      price_cents: number;
      currency: string;
      is_active: boolean;
    }>
  ): Promise<ServiceItem>;
  deleteProviderService(providerId: string, serviceId: string): Promise<void>;

  listProviderAvailability(providerId: string, activeOnly?: boolean): Promise<AvailabilityWindow[]>;
  replaceProviderAvailability(
    providerId: string,
    windows: Array<{
      day_of_week: number;
      start_time: string;
      end_time: string;
      is_available: boolean;
    }>
  ): Promise<AvailabilityWindow[]>;

  listProviderExceptions(
    providerId: string,
    dateFrom?: string,
    dateTo?: string
  ): Promise<AvailabilityException[]>;
  getProviderExceptionByDate(
    providerId: string,
    date: string
  ): Promise<AvailabilityException | null>;
  upsertProviderException(
    providerId: string,
    data: {
      exception_date: string;
      is_closed: boolean;
      start_time: string | null;
      end_time: string | null;
      reason?: string | null;
    }
  ): Promise<AvailabilityException>;
  deleteProviderException(providerId: string, exceptionId: string): Promise<void>;

  listProviderAppointmentsForDateRange(
    providerId: string,
    startIso: string,
    endIso: string
  ): Promise<Appointment[]>;

  createAppointmentAtomic(params: {
    customerId: string;
    providerId: string;
    serviceId: string;
    startAt: string;
    customerNotes?: string | null;
  }): Promise<Appointment>;

  rescheduleAppointmentAtomic(params: {
    appointmentId: string;
    actorId: string;
    newStartAt: string;
    reason?: string | null;
  }): Promise<Appointment>;

  transitionAppointmentStatusAtomic(params: {
    appointmentId: string;
    actorId: string;
    actorRole: UserRole;
    newStatus: AppointmentStatus;
    reason?: string | null;
    providerNotes?: string | null;
  }): Promise<Appointment>;

  getAppointmentWithDetails(
    appointmentId: string
  ): Promise<{ appointment: AppointmentWithRelations; history: AppointmentStatusHistory[] } | null>;

  listCustomerAppointments(
    customerId: string,
    filters: {
      scope: 'upcoming' | 'past' | 'all';
      status?: AppointmentStatus[];
      page: number;
      limit: number;
    }
  ): Promise<{ items: AppointmentWithRelations[]; total: number }>;

  listProviderAppointments(
    providerId: string,
    filters: {
      view: 'incoming' | 'upcoming' | 'history' | 'all';
      status?: AppointmentStatus[];
      dateFrom?: string;
      dateTo?: string;
      page: number;
      limit: number;
    }
  ): Promise<{ items: AppointmentWithRelations[]; total: number }>;

  getProviderAnalytics(
    providerId: string,
    timezone: string
  ): Promise<{
    pending_count: number;
    today_confirmed_count: number;
    completed_30d_count: number;
    cancelled_30d_count: number;
    estimated_revenue_30d_cents: number;
  }>;

  createActivityReport(
    reporterId: string,
    data: {
      target_type: ReportTargetType;
      target_provider_id?: string | null;
      target_user_id?: string | null;
      target_appointment_id?: string | null;
      reason_category: string;
      description: string;
    }
  ): Promise<ActivityReport>;
  listMyReports(reporterId: string): Promise<ActivityReport[]>;

  getAdminOverview(): Promise<{
    users_by_role: Record<UserRole, number>;
    providers_by_status: Record<ProviderApprovalStatus, number>;
    appointments_by_status: Record<AppointmentStatus, number>;
    open_reports_count: number;
  }>;
  listUsersAdmin(filters: {
    q?: string;
    role?: UserRole;
    isActive?: boolean;
    page: number;
    limit: number;
  }): Promise<{ items: Profile[]; total: number }>;
  updateUserActiveAdmin(userId: string, isActive: boolean): Promise<Profile>;
  listProvidersAdmin(filters: {
    q?: string;
    approvalStatus?: ProviderApprovalStatus;
    category?: ProviderCategory;
    page: number;
    limit: number;
  }): Promise<{ items: AdminProviderItem[]; total: number }>;
  updateProviderApprovalAdmin(
    providerId: string,
    adminId: string,
    approvalStatus: 'approved' | 'rejected' | 'suspended',
    statusReason?: string | null
  ): Promise<ServiceProvider>;
  listAppointmentsAdmin(filters: {
    providerId?: string;
    customerId?: string;
    status?: AppointmentStatus[];
    dateFrom?: string;
    dateTo?: string;
    page: number;
    limit: number;
  }): Promise<{ items: AppointmentWithRelations[]; total: number }>;
  listReportsAdmin(filters: {
    status?: ReportStatus;
    page: number;
    limit: number;
  }): Promise<{ items: ActivityReport[]; total: number }>;
  updateReportAdmin(
    reportId: string,
    adminId: string,
    data: { status: ReportStatus; admin_notes?: string | null }
  ): Promise<ActivityReport>;
}
