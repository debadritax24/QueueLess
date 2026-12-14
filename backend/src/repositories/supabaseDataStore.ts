import { SupabaseClient } from '@supabase/supabase-js';
import { DateTime } from 'luxon';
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
import { AppError, mapDatabaseError } from '../utils/errors';
import {
  AdminProviderItem,
  DataStore,
  ProviderSummaryItem,
  ServiceWithProvider,
} from './dataStore';

function slugifyBusinessName(name: string, userId: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = userId.slice(0, 6);
  return `${base || 'provider'}-${suffix}`;
}

const PROVIDER_CATEGORY_ENUMS = new Set([
  'clinic',
  'salon',
  'tutor',
  'repair',
  'consulting',
  'fitness',
  'other',
]);

function sanitizePostgrestSearchTerm(raw: string): string {
  return raw.replace(/[%_,()\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

export class SupabaseDataStore implements DataStore {
  constructor(private readonly client: SupabaseClient | null) {}

  private db(): SupabaseClient {
    if (!this.client) {
      throw new AppError(
        500,
        'INTERNAL_ERROR',
        'Supabase client is not configured. Check backend environment variables.'
      );
    }
    return this.client;
  }

  async healthCheck(): Promise<boolean> {
    if (!this.client) return false;
    const { error } = await this.client.from('profiles').select('id').limit(1);
    return !error;
  }

  async verifyAuthToken(token: string): Promise<{ id: string; email: string } | null> {
    const { data, error } = await this.db().auth.getUser(token);
    if (error || !data?.user) {
      return null;
    }
    return { id: data.user.id, email: data.user.email ?? '' };
  }

  async resolveEmailByIdentifier(identifier: string): Promise<string | null> {
    const normalized = identifier.trim().toLowerCase();
    if (!normalized || normalized.includes('@')) return null;

    const { data, error } = await this.db()
      .from('profiles')
      .select('email')
      .ilike('username', normalized)
      .maybeSingle();

    if (error) {
      throw mapDatabaseError(error);
    }

    return (data?.email as string | undefined) ?? null;
  }

  async checkRegistrationAvailability(params: {
    email?: string;
    username?: string;
  }): Promise<{ emailAvailable: boolean; usernameAvailable: boolean }> {
    const emailNorm = params.email?.trim().toLowerCase();
    const usernameNorm = params.username?.trim().toLowerCase();

    let emailAvailable = true;
    if (emailNorm) {
      const { data, error } = await this.db()
        .from('profiles')
        .select('id')
        .ilike('email', emailNorm)
        .maybeSingle();
      if (error) throw mapDatabaseError(error);
      emailAvailable = !data;
    }

    let usernameAvailable = true;
    if (usernameNorm) {
      const { data, error } = await this.db()
        .from('profiles')
        .select('id')
        .ilike('username', usernameNorm)
        .maybeSingle();
      if (error) throw mapDatabaseError(error);
      usernameAvailable = !data;
    }

    return { emailAvailable, usernameAvailable };
  }

  async getProfileById(id: string): Promise<Profile | null> {
    const { data, error } = await this.db()
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    return data as Profile | null;
  }

  async updateProfile(
    id: string,
    payload: Partial<Pick<Profile, 'username' | 'full_name' | 'phone' | 'timezone' | 'avatar_url'>>
  ): Promise<Profile> {
    const normalizedPayload =
      payload.username !== undefined && payload.username !== null
        ? { ...payload, username: payload.username.trim().toLowerCase() }
        : payload;
    const { data, error } = await this.db()
      .from('profiles')
      .update(normalizedPayload)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw mapDatabaseError(error);
    return data as Profile;
  }

  async getProviderByUserId(userId: string): Promise<ServiceProvider | null> {
    const { data, error } = await this.db()
      .from('service_providers')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    return data as ServiceProvider | null;
  }

  async getProviderById(providerId: string): Promise<ServiceProvider | null> {
    const { data, error } = await this.db()
      .from('service_providers')
      .select('*')
      .eq('id', providerId)
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    return data as ServiceProvider | null;
  }

  async getProviderBySlugOrId(slugOrId: string): Promise<ServiceProvider | null> {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    const query = this.db().from('service_providers').select('*');
    const { data, error } = await (isUuid ? query.eq('id', slugOrId) : query.eq('slug', slugOrId))
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    return data as ServiceProvider | null;
  }

  async upsertProviderOnboarding(
    userId: string,
    payload: {
      business_name: string;
      category: ProviderCategory;
      description?: string | null;
      address?: string | null;
      city?: string | null;
      phone?: string | null;
      timezone: string;
      auto_confirm_bookings: boolean;
    }
  ): Promise<ServiceProvider> {
    const existing = await this.getProviderByUserId(userId);
    if (existing) {
      const nextStatus = existing.approval_status === 'rejected' ? 'pending' : existing.approval_status;
      const { data, error } = await this.db()
        .from('service_providers')
        .update({ ...payload, approval_status: nextStatus })
        .eq('id', existing.id)
        .select('*')
        .single();
      if (error) throw mapDatabaseError(error);
      return data as ServiceProvider;
    }

    const slug = slugifyBusinessName(payload.business_name, userId);
    const { data, error } = await this.db()
      .from('service_providers')
      .insert({
        user_id: userId,
        slug,
        ...payload,
      })
      .select('*')
      .single();
    if (error) throw mapDatabaseError(error);
    return data as ServiceProvider;
  }

  async updateProviderProfile(
    providerId: string,
    payload: Partial<{
      business_name: string;
      category: ProviderCategory;
      description: string | null;
      address: string | null;
      city: string | null;
      phone: string | null;
      timezone: string;
      auto_confirm_bookings: boolean;
    }>
  ): Promise<ServiceProvider> {
    const { data, error } = await this.db()
      .from('service_providers')
      .update(payload)
      .eq('id', providerId)
      .select('*')
      .single();
    if (error) throw mapDatabaseError(error);
    return data as ServiceProvider;
  }

  async listApprovedProviders(filters: {
    q?: string;
    category?: ProviderCategory;
    city?: string;
    page: number;
    limit: number;
  }): Promise<{ items: ProviderSummaryItem[]; total: number }> {
    const offset = (filters.page - 1) * filters.limit;
    let query = this.db()
      .from('service_providers')
      .select(
        '*, owner:profiles!service_providers_user_id_fkey!inner(is_active), services(id, price_cents, is_active)',
        { count: 'exact' }
      )
      .eq('approval_status', 'approved')
      .eq('owner.is_active', true);

    if (filters.category) {
      query = query.eq('category', filters.category);
    }
    if (filters.city) {
      query = query.ilike('city', `%${sanitizePostgrestSearchTerm(filters.city)}%`);
    }
    if (filters.q) {
      const term = sanitizePostgrestSearchTerm(filters.q);
      if (term) {
        query = query.or(`business_name.ilike.%${term}%,description.ilike.%${term}%`);
      }
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + filters.limit - 1);

    if (error) throw mapDatabaseError(error);

    const items: ProviderSummaryItem[] = ((data ?? []) as Array<
      ServiceProvider & {
        owner?: { is_active: boolean };
        services?: Array<{ id: string; price_cents: number; is_active: boolean }>;
      }
    >).map((row) => {
      const activeServices = (row.services ?? []).filter((s) => s.is_active);
      const minPrice =
        activeServices.length > 0
          ? Math.min(...activeServices.map((s) => s.price_cents))
          : null;
      const { services: _s, owner: _o, ...provider } = row;
      return {
        ...provider,
        active_service_count: activeServices.length,
        min_price_cents: minPrice,
      };
    });

    return { items, total: count ?? items.length };
  }

  async listPublicServices(filters: {
    q?: string;
    category?: string;
    city?: string;
    minPriceCents?: number;
    maxPriceCents?: number;
    maxDuration?: number;
    sort?: 'price_asc' | 'price_desc' | 'duration_asc';
    page: number;
    limit: number;
  }): Promise<{ items: ServiceWithProvider[]; total: number }> {
    const offset = (filters.page - 1) * filters.limit;
    let query = this.db()
      .from('services')
      .select(
        '*, provider:service_providers!inner(id, business_name, slug, category, city, timezone, approval_status, owner:profiles!service_providers_user_id_fkey!inner(is_active))',
        { count: 'exact' }
      )
      .eq('is_active', true)
      .eq('provider.approval_status', 'approved')
      .eq('provider.owner.is_active', true);

    if (filters.category) {
      const catTerm = sanitizePostgrestSearchTerm(filters.category);
      if (catTerm) {
        if (PROVIDER_CATEGORY_ENUMS.has(catTerm.toLowerCase())) {
          query = query.eq('provider.category', catTerm.toLowerCase());
        } else {
          query = query.ilike('category', `%${catTerm}%`);
        }
      }
    }
    if (filters.city) {
      query = query.ilike('provider.city', `%${sanitizePostgrestSearchTerm(filters.city)}%`);
    }
    if (filters.q) {
      const term = sanitizePostgrestSearchTerm(filters.q);
      if (term) {
        query = query.or(`name.ilike.%${term}%,description.ilike.%${term}%`);
      }
    }
    if (filters.minPriceCents !== undefined) {
      query = query.gte('price_cents', filters.minPriceCents);
    }
    if (filters.maxPriceCents !== undefined) {
      query = query.lte('price_cents', filters.maxPriceCents);
    }
    if (filters.maxDuration !== undefined) {
      query = query.lte('duration_minutes', filters.maxDuration);
    }

    if (filters.sort === 'price_asc') {
      query = query.order('price_cents', { ascending: true });
    } else if (filters.sort === 'price_desc') {
      query = query.order('price_cents', { ascending: false });
    } else if (filters.sort === 'duration_asc') {
      query = query.order('duration_minutes', { ascending: true });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    const { data, error, count } = await query.range(offset, offset + filters.limit - 1);
    if (error) throw mapDatabaseError(error);

    return { items: (data ?? []) as unknown as ServiceWithProvider[], total: count ?? 0 };
  }

  async getServiceById(serviceId: string): Promise<ServiceItem | null> {
    const { data, error } = await this.db()
      .from('services')
      .select('*')
      .eq('id', serviceId)
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    return data as ServiceItem | null;
  }

  async listProviderServices(providerId: string, activeOnly = false): Promise<ServiceItem[]> {
    let query = this.db().from('services').select('*').eq('provider_id', providerId);
    if (activeOnly) {
      query = query.eq('is_active', true);
    }
    const { data, error } = await query.order('created_at', { ascending: true });
    if (error) throw mapDatabaseError(error);
    return (data ?? []) as ServiceItem[];
  }

  async createProviderService(
    providerId: string,
    payload: {
      name: string;
      description?: string | null;
      category: string;
      duration_minutes: number;
      buffer_minutes: number;
      price_cents: number;
      currency: string;
      is_active: boolean;
    }
  ): Promise<ServiceItem> {
    const { data, error } = await this.db()
      .from('services')
      .insert({ provider_id: providerId, ...payload })
      .select('*')
      .single();
    if (error) throw mapDatabaseError(error);
    return data as ServiceItem;
  }

  async updateProviderService(
    providerId: string,
    serviceId: string,
    payload: Partial<{
      name: string;
      description: string | null;
      category: string;
      duration_minutes: number;
      buffer_minutes: number;
      price_cents: number;
      currency: string;
      is_active: boolean;
    }>
  ): Promise<ServiceItem> {
    const { data, error } = await this.db()
      .from('services')
      .update(payload)
      .eq('id', serviceId)
      .eq('provider_id', providerId)
      .select('*')
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    if (!data) throw new AppError(404, 'NOT_FOUND', 'Service not found for this provider.');
    return data as ServiceItem;
  }

  async deleteProviderService(providerId: string, serviceId: string): Promise<void> {
    const { count, error: countErr } = await this.db()
      .from('appointments')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', serviceId)
      .eq('provider_id', providerId);
    if (countErr) throw mapDatabaseError(countErr);

    if ((count ?? 0) > 0) {
      throw new AppError(
        409,
        'DUPLICATE_RESOURCE',
        'Cannot delete a service with existing appointments. Deactivate it instead.'
      );
    }

    const { error, count: deleted } = await this.db()
      .from('services')
      .delete({ count: 'exact' })
      .eq('id', serviceId)
      .eq('provider_id', providerId);
    if (error) throw mapDatabaseError(error);
    if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Service not found.');
  }

  async listProviderAvailability(
    providerId: string,
    activeOnly = false
  ): Promise<AvailabilityWindow[]> {
    let query = this.db()
      .from('provider_availability')
      .select('*')
      .eq('provider_id', providerId);
    if (activeOnly) {
      query = query.eq('is_available', true);
    }
    const { data, error } = await query
      .order('day_of_week', { ascending: true })
      .order('start_time', { ascending: true });
    if (error) throw mapDatabaseError(error);
    return (data ?? []) as AvailabilityWindow[];
  }

  async replaceProviderAvailability(
    providerId: string,
    windows: Array<{
      day_of_week: number;
      start_time: string;
      end_time: string;
      is_available: boolean;
    }>
  ): Promise<AvailabilityWindow[]> {
    const { data, error } = await this.db().rpc('replace_provider_availability_atomic', {
      p_provider_id: providerId,
      p_windows: windows,
    });
    if (error) throw mapDatabaseError(error);
    return (data ?? []) as AvailabilityWindow[];
  }

  async listProviderExceptions(
    providerId: string,
    dateFrom?: string,
    dateTo?: string
  ): Promise<AvailabilityException[]> {
    let query = this.db()
      .from('provider_availability_exceptions')
      .select('*')
      .eq('provider_id', providerId);
    if (dateFrom) query = query.gte('exception_date', dateFrom);
    if (dateTo) query = query.lte('exception_date', dateTo);
    const { data, error } = await query.order('exception_date', { ascending: true });
    if (error) throw mapDatabaseError(error);
    return (data ?? []) as AvailabilityException[];
  }

  async getProviderExceptionByDate(
    providerId: string,
    date: string
  ): Promise<AvailabilityException | null> {
    const { data, error } = await this.db()
      .from('provider_availability_exceptions')
      .select('*')
      .eq('provider_id', providerId)
      .eq('exception_date', date)
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    return data as AvailabilityException | null;
  }

  async upsertProviderException(
    providerId: string,
    payload: {
      exception_date: string;
      is_closed: boolean;
      start_time: string | null;
      end_time: string | null;
      reason?: string | null;
    }
  ): Promise<AvailabilityException> {
    const { data, error } = await this.db()
      .from('provider_availability_exceptions')
      .upsert(
        { provider_id: providerId, ...payload },
        { onConflict: 'provider_id,exception_date' }
      )
      .select('*')
      .single();
    if (error) throw mapDatabaseError(error);
    return data as AvailabilityException;
  }

  async deleteProviderException(providerId: string, exceptionId: string): Promise<void> {
    const { error, count } = await this.db()
      .from('provider_availability_exceptions')
      .delete({ count: 'exact' })
      .eq('id', exceptionId)
      .eq('provider_id', providerId);
    if (error) throw mapDatabaseError(error);
    if (!count) throw new AppError(404, 'NOT_FOUND', 'Availability exception not found.');
  }

  async listProviderAppointmentsForDateRange(
    providerId: string,
    startIso: string,
    endIso: string
  ): Promise<Appointment[]> {
    const { data, error } = await this.db()
      .from('appointments')
      .select('*')
      .eq('provider_id', providerId)
      .in('status', ['pending', 'confirmed', 'in_progress'])
      .lt('start_at', endIso)
      .gt('blocked_until', startIso);
    if (error) throw mapDatabaseError(error);
    return (data ?? []) as Appointment[];
  }

  async createAppointmentAtomic(params: {
    customerId: string;
    providerId: string;
    serviceId: string;
    startAt: string;
    customerNotes?: string | null;
  }): Promise<Appointment> {
    const { data, error } = await this.db().rpc('create_appointment_atomic', {
      p_customer_id: params.customerId,
      p_provider_id: params.providerId,
      p_service_id: params.serviceId,
      p_start_at: params.startAt,
      p_customer_notes: params.customerNotes ?? null,
    });
    if (error) throw mapDatabaseError(error);
    return data as Appointment;
  }

  async rescheduleAppointmentAtomic(params: {
    appointmentId: string;
    actorId: string;
    newStartAt: string;
    reason?: string | null;
  }): Promise<Appointment> {
    const { data, error } = await this.db().rpc('reschedule_appointment_atomic', {
      p_appointment_id: params.appointmentId,
      p_actor_id: params.actorId,
      p_new_start_at: params.newStartAt,
      p_reason: params.reason ?? null,
    });
    if (error) throw mapDatabaseError(error);
    return data as Appointment;
  }

  async transitionAppointmentStatusAtomic(params: {
    appointmentId: string;
    actorId: string;
    actorRole: UserRole;
    newStatus: AppointmentStatus;
    reason?: string | null;
    providerNotes?: string | null;
  }): Promise<Appointment> {
    const { data, error } = await this.db().rpc('transition_appointment_status_atomic', {
      p_appointment_id: params.appointmentId,
      p_actor_id: params.actorId,
      p_actor_role: params.actorRole,
      p_new_status: params.newStatus,
      p_reason: params.reason ?? null,
      p_provider_notes: params.providerNotes ?? null,
    });
    if (error) throw mapDatabaseError(error);
    return data as Appointment;
  }

  async getAppointmentWithDetails(
    appointmentId: string
  ): Promise<{ appointment: AppointmentWithRelations; history: AppointmentStatusHistory[] } | null> {
    const { data: appt, error } = await this.db()
      .from('appointments')
      .select(
        `
        *,
        provider:service_providers(id, business_name, slug, category, city, address, timezone, user_id),
        service:services(id, name, category, currency),
        customer:profiles!appointments_customer_id_fkey(id, full_name, email, phone)
      `
      )
      .eq('id', appointmentId)
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    if (!appt) return null;

    const { data: history, error: histErr } = await this.db()
      .from('appointment_status_history')
      .select('*')
      .eq('appointment_id', appointmentId)
      .order('created_at', { ascending: true });
    if (histErr) throw mapDatabaseError(histErr);

    return {
      appointment: appt as unknown as AppointmentWithRelations,
      history: (history ?? []) as AppointmentStatusHistory[],
    };
  }

  async listCustomerAppointments(
    customerId: string,
    filters: {
      scope: 'upcoming' | 'past' | 'all';
      status?: AppointmentStatus[];
      page: number;
      limit: number;
    }
  ): Promise<{ items: AppointmentWithRelations[]; total: number }> {
    const offset = (filters.page - 1) * filters.limit;
    const nowIso = new Date().toISOString();

    let query = this.db()
      .from('appointments')
      .select(
        `
        *,
        provider:service_providers(id, business_name, slug, category, city, address, timezone),
        service:services(id, name, category, currency)
      `,
        { count: 'exact' }
      )
      .eq('customer_id', customerId);

    if (filters.status && filters.status.length > 0) {
      query = query.in('status', filters.status);
    }

    if (filters.scope === 'upcoming') {
      query = query
        .in('status', ['pending', 'confirmed', 'in_progress'])
        .or(`end_at.gt.${nowIso},status.eq.in_progress`)
        .order('start_at', { ascending: true });
    } else if (filters.scope === 'past') {
      query = query
        .or(`and(end_at.lte.${nowIso},status.neq.in_progress),status.in.(completed,cancelled,rejected,no_show)`)
        .order('start_at', { ascending: false });
    } else {
      query = query.order('start_at', { ascending: false });
    }

    const { data, error, count } = await query.range(offset, offset + filters.limit - 1);
    if (error) throw mapDatabaseError(error);
    return { items: (data ?? []) as unknown as AppointmentWithRelations[], total: count ?? 0 };
  }

  async listProviderAppointments(
    providerId: string,
    filters: {
      view: 'incoming' | 'upcoming' | 'history' | 'all';
      status?: AppointmentStatus[];
      dateFrom?: string;
      dateTo?: string;
      page: number;
      limit: number;
    }
  ): Promise<{ items: AppointmentWithRelations[]; total: number }> {
    const offset = (filters.page - 1) * filters.limit;
    let query = this.db()
      .from('appointments')
      .select(
        `
        *,
        service:services(id, name, category, currency),
        customer:profiles!appointments_customer_id_fkey(id, full_name, email, phone)
      `,
        { count: 'exact' }
      )
      .eq('provider_id', providerId);

    if (filters.status && filters.status.length > 0) {
      query = query.in('status', filters.status);
    }
    if (filters.dateFrom) query = query.gte('appointment_date', filters.dateFrom);
    if (filters.dateTo) query = query.lte('appointment_date', filters.dateTo);

    if (filters.view === 'incoming') {
      query = query.eq('status', 'pending').order('start_at', { ascending: true });
    } else if (filters.view === 'upcoming') {
      const nowIso = new Date().toISOString();
      query = query
        .in('status', ['pending', 'confirmed', 'in_progress'])
        .or(`end_at.gt.${nowIso},status.eq.in_progress`)
        .order('start_at', { ascending: true });
    } else if (filters.view === 'history') {
      query = query
        .in('status', ['completed', 'cancelled', 'rejected', 'no_show'])
        .order('start_at', { ascending: false });
    } else {
      query = query.order('start_at', { ascending: false });
    }

    const { data, error, count } = await query.range(offset, offset + filters.limit - 1);
    if (error) throw mapDatabaseError(error);
    return { items: (data ?? []) as unknown as AppointmentWithRelations[], total: count ?? 0 };
  }

  async getProviderAnalytics(
    providerId: string,
    timezone: string
  ): Promise<{
    pending_count: number;
    today_confirmed_count: number;
    completed_30d_count: number;
    cancelled_30d_count: number;
    estimated_revenue_30d_cents: number;
  }> {
    const safeZone = DateTime.now().setZone(timezone).isValid ? timezone : 'UTC';
    const todayLocal = DateTime.now().setZone(safeZone).toFormat('yyyy-MM-dd');
    const nowMs = Date.now();
    const thirtyDaysAgoMs = DateTime.now().minus({ days: 30 }).toMillis();

    const { data, error } = await this.db()
      .from('appointments')
      .select('status, appointment_date, price_cents_snapshot, start_at')
      .eq('provider_id', providerId);
    if (error) throw mapDatabaseError(error);

    const rows = (data ?? []) as Array<{
      status: AppointmentStatus;
      appointment_date: string;
      price_cents_snapshot: number;
      start_at: string;
    }>;

    let pending_count = 0;
    let today_confirmed_count = 0;
    let completed_30d_count = 0;
    let cancelled_30d_count = 0;
    let estimated_revenue_30d_cents = 0;

    for (const r of rows) {
      if (r.status === 'pending') pending_count++;
      if (r.appointment_date === todayLocal && ['confirmed', 'in_progress'].includes(r.status)) {
        today_confirmed_count++;
      }
      const startMs = new Date(r.start_at).getTime();
      if (startMs >= thirtyDaysAgoMs && startMs <= nowMs) {
        if (r.status === 'completed') {
          completed_30d_count++;
          estimated_revenue_30d_cents += r.price_cents_snapshot;
        } else if (r.status === 'cancelled' || r.status === 'rejected') {
          cancelled_30d_count++;
        }
      }
    }

    return {
      pending_count,
      today_confirmed_count,
      completed_30d_count,
      cancelled_30d_count,
      estimated_revenue_30d_cents,
    };
  }

  async createActivityReport(
    reporterId: string,
    payload: {
      target_type: ReportTargetType;
      target_provider_id?: string | null;
      target_user_id?: string | null;
      target_appointment_id?: string | null;
      reason_category: string;
      description: string;
    }
  ): Promise<ActivityReport> {
    if (payload.target_type === 'appointment' && payload.target_appointment_id) {
      const appt = await this.getAppointmentWithDetails(payload.target_appointment_id);
      if (!appt) {
        throw new AppError(404, 'NOT_FOUND', 'Target appointment not found.');
      }
      const prov = await this.getProviderById(appt.appointment.provider_id);
      const isParticipant =
        appt.appointment.customer_id === reporterId ||
        prov?.user_id === reporterId;
      if (!isParticipant) {
        throw new AppError(
          403,
          'FORBIDDEN_RESOURCE',
          'You may only report appointments you participated in.'
        );
      }
    }

    const { data, error } = await this.db()
      .from('activity_reports')
      .insert({ reporter_id: reporterId, ...payload })
      .select('*')
      .single();
    if (error) throw mapDatabaseError(error);
    return data as ActivityReport;
  }

  async listMyReports(reporterId: string): Promise<ActivityReport[]> {
    const { data, error } = await this.db()
      .from('activity_reports')
      .select('*')
      .eq('reporter_id', reporterId)
      .order('created_at', { ascending: false });
    if (error) throw mapDatabaseError(error);
    return (data ?? []) as ActivityReport[];
  }

  async getAdminOverview() {
    const [profilesRes, providersRes, apptsRes, reportsRes] = await Promise.all([
      this.db().from('profiles').select('role'),
      this.db().from('service_providers').select('approval_status'),
      this.db().from('appointments').select('status'),
      this.db().from('activity_reports').select('id', { count: 'exact', head: true }).in('status', ['open', 'under_review']),
    ]);

    if (profilesRes.error) throw mapDatabaseError(profilesRes.error);
    if (providersRes.error) throw mapDatabaseError(providersRes.error);
    if (apptsRes.error) throw mapDatabaseError(apptsRes.error);
    if (reportsRes.error) throw mapDatabaseError(reportsRes.error);

    const users_by_role: Record<UserRole, number> = { customer: 0, provider: 0, admin: 0 };
    for (const p of (profilesRes.data ?? []) as Array<{ role: UserRole }>) {
      users_by_role[p.role] = (users_by_role[p.role] ?? 0) + 1;
    }

    const providers_by_status: Record<ProviderApprovalStatus, number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      suspended: 0,
    };
    for (const sp of (providersRes.data ?? []) as Array<{ approval_status: ProviderApprovalStatus }>) {
      providers_by_status[sp.approval_status] = (providers_by_status[sp.approval_status] ?? 0) + 1;
    }

    const appointments_by_status: Record<AppointmentStatus, number> = {
      pending: 0,
      confirmed: 0,
      in_progress: 0,
      completed: 0,
      cancelled: 0,
      rejected: 0,
      no_show: 0,
    };
    for (const a of (apptsRes.data ?? []) as Array<{ status: AppointmentStatus }>) {
      appointments_by_status[a.status] = (appointments_by_status[a.status] ?? 0) + 1;
    }

    return {
      users_by_role,
      providers_by_status,
      appointments_by_status,
      open_reports_count: reportsRes.count ?? 0,
    };
  }

  async listUsersAdmin(filters: {
    q?: string;
    role?: UserRole;
    isActive?: boolean;
    page: number;
    limit: number;
  }): Promise<{ items: Profile[]; total: number }> {
    const offset = (filters.page - 1) * filters.limit;
    let query = this.db().from('profiles').select('*', { count: 'exact' });
    if (filters.role) query = query.eq('role', filters.role);
    if (filters.isActive !== undefined) query = query.eq('is_active', filters.isActive);
    if (filters.q) {
      const term = sanitizePostgrestSearchTerm(filters.q);
      if (term) {
        query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
      }
    }
    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + filters.limit - 1);
    if (error) throw mapDatabaseError(error);
    return { items: (data ?? []) as Profile[], total: count ?? 0 };
  }

  async updateUserActiveAdmin(userId: string, isActive: boolean): Promise<Profile> {
    const { data, error } = await this.db()
      .from('profiles')
      .update({ is_active: isActive })
      .eq('id', userId)
      .select('*')
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    if (!data) throw new AppError(404, 'NOT_FOUND', 'User not found.');
    return data as Profile;
  }

  async listProvidersAdmin(filters: {
    q?: string;
    approvalStatus?: ProviderApprovalStatus;
    category?: ProviderCategory;
    page: number;
    limit: number;
  }): Promise<{ items: AdminProviderItem[]; total: number }> {
    const offset = (filters.page - 1) * filters.limit;
    let query = this.db()
      .from('service_providers')
      .select('*, owner:profiles!service_providers_user_id_fkey(email, full_name, is_active)', {
        count: 'exact',
      });
    if (filters.approvalStatus) query = query.eq('approval_status', filters.approvalStatus);
    if (filters.category) query = query.eq('category', filters.category);
    if (filters.q) {
      const term = sanitizePostgrestSearchTerm(filters.q);
      if (term) {
        query = query.or(`business_name.ilike.%${term}%,city.ilike.%${term}%`);
      }
    }
    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + filters.limit - 1);
    if (error) throw mapDatabaseError(error);
    return { items: (data ?? []) as unknown as AdminProviderItem[], total: count ?? 0 };
  }

  async updateProviderApprovalAdmin(
    providerId: string,
    adminId: string,
    approvalStatus: 'approved' | 'rejected' | 'suspended',
    statusReason?: string | null
  ): Promise<ServiceProvider> {
    const { data, error } = await this.db()
      .from('service_providers')
      .update({
        approval_status: approvalStatus,
        status_reason: statusReason ?? null,
        reviewed_by: adminId,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', providerId)
      .select('*')
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    if (!data) throw new AppError(404, 'NOT_FOUND', 'Provider not found.');
    return data as ServiceProvider;
  }

  async listAppointmentsAdmin(filters: {
    providerId?: string;
    customerId?: string;
    status?: AppointmentStatus[];
    dateFrom?: string;
    dateTo?: string;
    page: number;
    limit: number;
  }): Promise<{ items: AppointmentWithRelations[]; total: number }> {
    const offset = (filters.page - 1) * filters.limit;
    let query = this.db()
      .from('appointments')
      .select(
        `
        *,
        provider:service_providers(id, business_name, slug, category, city, timezone),
        service:services(id, name, category, currency),
        customer:profiles!appointments_customer_id_fkey(id, full_name, email, phone)
      `,
        { count: 'exact' }
      );
    if (filters.providerId) query = query.eq('provider_id', filters.providerId);
    if (filters.customerId) query = query.eq('customer_id', filters.customerId);
    if (filters.status && filters.status.length > 0) query = query.in('status', filters.status);
    if (filters.dateFrom) query = query.gte('appointment_date', filters.dateFrom);
    if (filters.dateTo) query = query.lte('appointment_date', filters.dateTo);

    const { data, error, count } = await query
      .order('start_at', { ascending: false })
      .range(offset, offset + filters.limit - 1);
    if (error) throw mapDatabaseError(error);
    return { items: (data ?? []) as unknown as AppointmentWithRelations[], total: count ?? 0 };
  }

  async listReportsAdmin(filters: {
    status?: ReportStatus;
    page: number;
    limit: number;
  }): Promise<{ items: ActivityReport[]; total: number }> {
    const offset = (filters.page - 1) * filters.limit;
    let query = this.db().from('activity_reports').select('*', { count: 'exact' });
    if (filters.status) query = query.eq('status', filters.status);
    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + filters.limit - 1);
    if (error) throw mapDatabaseError(error);
    return { items: (data ?? []) as ActivityReport[], total: count ?? 0 };
  }

  async updateReportAdmin(
    reportId: string,
    adminId: string,
    payload: { status: ReportStatus; admin_notes?: string | null }
  ): Promise<ActivityReport> {
    const isResolved = payload.status === 'resolved' || payload.status === 'dismissed';
    const { data, error } = await this.db()
      .from('activity_reports')
      .update({
        status: payload.status,
        admin_notes: payload.admin_notes ?? null,
        resolved_by: isResolved ? adminId : null,
        resolved_at: isResolved ? new Date().toISOString() : null,
      })
      .eq('id', reportId)
      .select('*')
      .maybeSingle();
    if (error) throw mapDatabaseError(error);
    if (!data) throw new AppError(404, 'NOT_FOUND', 'Report not found.');
    return data as ActivityReport;
  }
}
