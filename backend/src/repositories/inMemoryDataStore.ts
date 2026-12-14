import crypto from 'crypto';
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
import { AppError } from '../utils/errors';
import { hasOverlappingAvailabilityWindows, isSlotWithinWorkingHours } from '../utils/slots';
import { validateStatusTransition } from '../utils/stateMachine';
import {
  AdminProviderItem,
  DataStore,
  ProviderSummaryItem,
  ServiceWithProvider,
} from './dataStore';

const BLOCKING_STATUSES = new Set<AppointmentStatus>(['pending', 'confirmed', 'in_progress']);
const PROVIDER_CATEGORY_ENUMS = new Set([
  'clinic',
  'salon',
  'tutor',
  'repair',
  'consulting',
  'fitness',
  'other',
]);

/**
 * Deterministic in-memory DataStore implementing the exact same invariants,
 * locking semantics, GIST overlap checks, and state machine rules as PostgreSQL
 * for isolated API integration & concurrency tests.
 */
export class InMemoryDataStore implements DataStore {
  public tokens = new Map<string, { id: string; email: string }>();
  public profiles = new Map<string, Profile>();
  public providers = new Map<string, ServiceProvider>();
  public services = new Map<string, ServiceItem>();
  public availability = new Map<string, AvailabilityWindow[]>();
  public exceptions = new Map<string, AvailabilityException[]>();
  public appointments = new Map<string, Appointment>();
  public statusHistory = new Map<string, AppointmentStatusHistory[]>();
  public reports = new Map<string, ActivityReport>();

  private providerLocks = new Map<string, Promise<void>>();

  private async withProviderLock<T>(providerId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.providerLocks.get(providerId) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((res) => {
      release = res;
    });
    this.providerLocks.set(providerId, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }

  async verifyAuthToken(token: string): Promise<{ id: string; email: string } | null> {
    return this.tokens.get(token) ?? null;
  }

  async resolveEmailByIdentifier(identifier: string): Promise<string | null> {
    const normalized = identifier.trim().toLowerCase();
    if (!normalized) return null;

    if (normalized.includes('@')) {
      const match = Array.from(this.profiles.values()).find(
        (p) => p.email.toLowerCase() === normalized
      );
      return match?.email ?? null;
    }

    const byUsername = Array.from(this.profiles.values()).find(
      (p) => p.username?.toLowerCase() === normalized
    );
    return byUsername?.email ?? null;
  }

  async checkRegistrationAvailability(params: {
    email?: string;
    username?: string;
  }): Promise<{ emailAvailable: boolean; usernameAvailable: boolean }> {
    const emailNorm = params.email?.trim().toLowerCase();
    const usernameNorm = params.username?.trim().toLowerCase();

    const emailAvailable = emailNorm
      ? !Array.from(this.profiles.values()).some((p) => p.email.toLowerCase() === emailNorm)
      : true;

    const usernameAvailable = usernameNorm
      ? !Array.from(this.profiles.values()).some(
          (p) => p.username?.toLowerCase() === usernameNorm
        )
      : true;

    return { emailAvailable, usernameAvailable };
  }

  async getProfileById(id: string): Promise<Profile | null> {
    return this.profiles.get(id) ?? null;
  }

  async updateProfile(
    id: string,
    data: Partial<Pick<Profile, 'username' | 'full_name' | 'phone' | 'timezone' | 'avatar_url'>>
  ): Promise<Profile> {
    const existing = this.profiles.get(id);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Profile not found');
    if (data.username) {
      const normalized = data.username.trim().toLowerCase();
      const taken = Array.from(this.profiles.values()).some(
        (p) => p.id !== id && p.username?.toLowerCase() === normalized
      );
      if (taken) {
        throw new AppError(409, 'DUPLICATE_RESOURCE', 'This username is already taken.');
      }
      data = { ...data, username: normalized };
    }
    const updated = { ...existing, ...data, updated_at: new Date().toISOString() };
    this.profiles.set(id, updated);
    return updated;
  }

  async getProviderByUserId(userId: string): Promise<ServiceProvider | null> {
    return Array.from(this.providers.values()).find((p) => p.user_id === userId) ?? null;
  }

  async getProviderById(providerId: string): Promise<ServiceProvider | null> {
    return this.providers.get(providerId) ?? null;
  }

  async getProviderBySlugOrId(slugOrId: string): Promise<ServiceProvider | null> {
    return (
      this.providers.get(slugOrId) ??
      Array.from(this.providers.values()).find((p) => p.slug === slugOrId) ??
      null
    );
  }

  async upsertProviderOnboarding(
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
  ): Promise<ServiceProvider> {
    const existing = await this.getProviderByUserId(userId);
    const now = new Date().toISOString();
    if (existing) {
      const updated: ServiceProvider = {
        ...existing,
        ...data,
        description: data.description ?? existing.description,
        address: data.address ?? existing.address,
        city: data.city ?? existing.city,
        phone: data.phone ?? existing.phone,
        approval_status: existing.approval_status === 'rejected' ? 'pending' : existing.approval_status,
        updated_at: now,
      };
      this.providers.set(updated.id, updated);
      return updated;
    }

    const id = crypto.randomUUID();
    const slug = `${data.business_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${userId.slice(0, 6)}`;
    const created: ServiceProvider = {
      id,
      user_id: userId,
      business_name: data.business_name,
      slug,
      category: data.category,
      description: data.description ?? null,
      address: data.address ?? null,
      city: data.city ?? null,
      phone: data.phone ?? null,
      timezone: data.timezone,
      approval_status: 'pending',
      auto_confirm_bookings: data.auto_confirm_bookings,
      status_reason: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: now,
      updated_at: now,
    };
    this.providers.set(id, created);
    return created;
  }

  async updateProviderProfile(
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
  ): Promise<ServiceProvider> {
    const existing = this.providers.get(providerId);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Provider not found');
    const updated = { ...existing, ...data, updated_at: new Date().toISOString() };
    this.providers.set(providerId, updated);
    return updated;
  }

  async listApprovedProviders(filters: {
    q?: string;
    category?: ProviderCategory;
    city?: string;
    page: number;
    limit: number;
  }): Promise<{ items: ProviderSummaryItem[]; total: number }> {
    let list = Array.from(this.providers.values()).filter(
      (p) => p.approval_status === 'approved' && this.profiles.get(p.user_id)?.is_active !== false
    );
    if (filters.category) list = list.filter((p) => p.category === filters.category);
    if (filters.city) {
      const c = filters.city.toLowerCase();
      list = list.filter((p) => (p.city ?? '').toLowerCase().includes(c));
    }
    if (filters.q) {
      const q = filters.q.toLowerCase();
      list = list.filter(
        (p) =>
          p.business_name.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q)
      );
    }

    const total = list.length;
    const start = (filters.page - 1) * filters.limit;
    const paged = list.slice(start, start + filters.limit).map((p) => {
      const activeServices = Array.from(this.services.values()).filter(
        (s) => s.provider_id === p.id && s.is_active
      );
      return {
        ...p,
        active_service_count: activeServices.length,
        min_price_cents:
          activeServices.length > 0 ? Math.min(...activeServices.map((s) => s.price_cents)) : null,
      };
    });

    return { items: paged, total };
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
    let list: ServiceWithProvider[] = [];
    for (const svc of this.services.values()) {
      if (!svc.is_active) continue;
      const provider = this.providers.get(svc.provider_id);
      if (
        !provider ||
        provider.approval_status !== 'approved' ||
        this.profiles.get(provider.user_id)?.is_active === false
      ) {
        continue;
      }
      list.push({
        ...svc,
        provider: {
          id: provider.id,
          business_name: provider.business_name,
          slug: provider.slug,
          category: provider.category,
          city: provider.city,
          timezone: provider.timezone,
        },
      });
    }

    if (filters.q) {
      const q = filters.q.toLowerCase();
      list = list.filter(
        (s) => s.name.toLowerCase().includes(q) || (s.description ?? '').toLowerCase().includes(q)
      );
    }
    if (filters.category) {
      const c = filters.category.toLowerCase();
      if (PROVIDER_CATEGORY_ENUMS.has(c)) {
        list = list.filter((s) => s.provider.category === c);
      } else {
        list = list.filter((s) => s.category.toLowerCase().includes(c));
      }
    }
    if (filters.city) {
      const c = filters.city.toLowerCase();
      list = list.filter((s) => (s.provider.city ?? '').toLowerCase().includes(c));
    }
    if (filters.minPriceCents !== undefined) {
      list = list.filter((s) => s.price_cents >= filters.minPriceCents!);
    }
    if (filters.maxPriceCents !== undefined) {
      list = list.filter((s) => s.price_cents <= filters.maxPriceCents!);
    }
    if (filters.maxDuration !== undefined) {
      list = list.filter((s) => s.duration_minutes <= filters.maxDuration!);
    }

    if (filters.sort === 'price_asc') list.sort((a, b) => a.price_cents - b.price_cents);
    else if (filters.sort === 'price_desc') list.sort((a, b) => b.price_cents - a.price_cents);
    else if (filters.sort === 'duration_asc')
      list.sort((a, b) => a.duration_minutes - b.duration_minutes);

    const total = list.length;
    const start = (filters.page - 1) * filters.limit;
    return { items: list.slice(start, start + filters.limit), total };
  }

  async getServiceById(serviceId: string): Promise<ServiceItem | null> {
    return this.services.get(serviceId) ?? null;
  }

  async listProviderServices(providerId: string, activeOnly = false): Promise<ServiceItem[]> {
    return Array.from(this.services.values()).filter(
      (s) => s.provider_id === providerId && (!activeOnly || s.is_active)
    );
  }

  async createProviderService(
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
  ): Promise<ServiceItem> {
    const duplicate = Array.from(this.services.values()).some(
      (s) => s.provider_id === providerId && s.name.toLowerCase() === data.name.toLowerCase()
    );
    if (duplicate) {
      throw new AppError(409, 'DUPLICATE_RESOURCE', 'A service with this name already exists.');
    }
    const now = new Date().toISOString();
    const created: ServiceItem = {
      id: crypto.randomUUID(),
      provider_id: providerId,
      name: data.name,
      description: data.description ?? null,
      category: data.category,
      duration_minutes: data.duration_minutes,
      buffer_minutes: data.buffer_minutes,
      price_cents: data.price_cents,
      currency: data.currency,
      is_active: data.is_active,
      created_at: now,
      updated_at: now,
    };
    this.services.set(created.id, created);
    return created;
  }

  async updateProviderService(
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
  ): Promise<ServiceItem> {
    const existing = this.services.get(serviceId);
    if (!existing || existing.provider_id !== providerId) {
      throw new AppError(404, 'NOT_FOUND', 'Service not found for this provider.');
    }
    const updated = { ...existing, ...data, updated_at: new Date().toISOString() };
    this.services.set(serviceId, updated);
    return updated;
  }

  async deleteProviderService(providerId: string, serviceId: string): Promise<void> {
    const existing = this.services.get(serviceId);
    if (!existing || existing.provider_id !== providerId) {
      throw new AppError(404, 'NOT_FOUND', 'Service not found.');
    }
    const hasAppt = Array.from(this.appointments.values()).some(
      (a) => a.service_id === serviceId
    );
    if (hasAppt) {
      throw new AppError(
        409,
        'DUPLICATE_RESOURCE',
        'Cannot delete a service with existing appointments. Deactivate it instead.'
      );
    }
    this.services.delete(serviceId);
  }

  async listProviderAvailability(
    providerId: string,
    activeOnly = false
  ): Promise<AvailabilityWindow[]> {
    const list = this.availability.get(providerId) ?? [];
    return activeOnly ? list.filter((w) => w.is_available) : list;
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
    if (hasOverlappingAvailabilityWindows(windows)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Availability windows overlap.');
    }
    const created: AvailabilityWindow[] = windows.map((w) => ({
      id: crypto.randomUUID(),
      provider_id: providerId,
      ...w,
    }));
    this.availability.set(providerId, created);
    return created;
  }

  async listProviderExceptions(
    providerId: string,
    dateFrom?: string,
    dateTo?: string
  ): Promise<AvailabilityException[]> {
    let list = this.exceptions.get(providerId) ?? [];
    if (dateFrom) list = list.filter((e) => e.exception_date >= dateFrom);
    if (dateTo) list = list.filter((e) => e.exception_date <= dateTo);
    return list;
  }

  async getProviderExceptionByDate(
    providerId: string,
    date: string
  ): Promise<AvailabilityException | null> {
    return (
      (this.exceptions.get(providerId) ?? []).find((e) => e.exception_date === date) ?? null
    );
  }

  async upsertProviderException(
    providerId: string,
    data: {
      exception_date: string;
      is_closed: boolean;
      start_time: string | null;
      end_time: string | null;
      reason?: string | null;
    }
  ): Promise<AvailabilityException> {
    const list = this.exceptions.get(providerId) ?? [];
    const existingIdx = list.findIndex((e) => e.exception_date === data.exception_date);
    const record: AvailabilityException = {
      id: existingIdx >= 0 ? list[existingIdx].id : crypto.randomUUID(),
      provider_id: providerId,
      exception_date: data.exception_date,
      is_closed: data.is_closed,
      start_time: data.start_time,
      end_time: data.end_time,
      reason: data.reason ?? null,
      created_at: existingIdx >= 0 ? list[existingIdx].created_at : new Date().toISOString(),
    };
    if (existingIdx >= 0) list[existingIdx] = record;
    else list.push(record);
    this.exceptions.set(providerId, list);
    return record;
  }

  async deleteProviderException(providerId: string, exceptionId: string): Promise<void> {
    const list = this.exceptions.get(providerId) ?? [];
    const next = list.filter((e) => e.id !== exceptionId);
    if (next.length === list.length) {
      throw new AppError(404, 'NOT_FOUND', 'Availability exception not found.');
    }
    this.exceptions.set(providerId, next);
  }

  async listProviderAppointmentsForDateRange(
    providerId: string,
    startIso: string,
    endIso: string
  ): Promise<Appointment[]> {
    const rangeStart = new Date(startIso).getTime();
    const rangeEnd = new Date(endIso).getTime();
    return Array.from(this.appointments.values()).filter((a) => {
      if (a.provider_id !== providerId || !BLOCKING_STATUSES.has(a.status)) return false;
      const aStart = new Date(a.start_at).getTime();
      const aBlockedEnd = new Date(a.blocked_until).getTime();
      return aStart < rangeEnd && aBlockedEnd > rangeStart;
    });
  }

  async createAppointmentAtomic(params: {
    customerId: string;
    providerId: string;
    serviceId: string;
    startAt: string;
    customerNotes?: string | null;
  }): Promise<Appointment> {
    return this.withProviderLock(params.providerId, async () => {
      const provider = this.providers.get(params.providerId);
      if (!provider) throw new AppError(404, 'NOT_FOUND', 'Service provider not found.');

      const owner = this.profiles.get(provider.user_id);
      if (provider.approval_status !== 'approved' || !owner?.is_active) {
        throw new AppError(
          422,
          'PROVIDER_UNAVAILABLE',
          'Service provider is not currently accepting bookings.'
        );
      }

      const customer = this.profiles.get(params.customerId);
      if (!customer || !customer.is_active) {
        throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Customer account is inactive.');
      }
      if (customer.role !== 'customer') {
        throw new AppError(403, 'FORBIDDEN_ROLE', 'Only customer accounts can book appointments.');
      }
      if (provider.user_id === params.customerId) {
        throw new AppError(403, 'FORBIDDEN_RESOURCE', 'Providers cannot book with themselves.');
      }

      const service = this.services.get(params.serviceId);
      if (!service || service.provider_id !== provider.id || !service.is_active) {
        throw new AppError(422, 'SERVICE_UNAVAILABLE', 'Service does not exist or is inactive.');
      }

      const startMs = new Date(params.startAt).getTime();
      if (Number.isNaN(startMs) || startMs <= Date.now()) {
        throw new AppError(422, 'OUTSIDE_AVAILABILITY', 'Past time slots cannot be booked.');
      }

      const endDate = new Date(startMs + service.duration_minutes * 60_000);
      const blockedEnd = new Date(endDate.getTime() + service.buffer_minutes * 60_000);

      const weeklyWindows = await this.listProviderAvailability(provider.id, true);
      const localDate = DateTime.fromMillis(startMs, { zone: provider.timezone }).toFormat('yyyy-MM-dd');
      const exception = await this.getProviderExceptionByDate(provider.id, localDate);

      const availabilityCheck = isSlotWithinWorkingHours({
        startAtIso: new Date(startMs).toISOString(),
        durationMinutes: service.duration_minutes,
        timezone: provider.timezone,
        weeklyWindows,
        exception,
      });
      if (!availabilityCheck.valid) {
        throw new AppError(422, 'OUTSIDE_AVAILABILITY', availabilityCheck.reason ?? 'Outside working hours.');
      }

      const conflict = Array.from(this.appointments.values()).some((a) => {
        if (a.provider_id !== provider.id || !BLOCKING_STATUSES.has(a.status)) return false;
        const aStart = new Date(a.start_at).getTime();
        const aBlockedEnd = new Date(a.blocked_until).getTime();
        return startMs < aBlockedEnd && blockedEnd.getTime() > aStart;
      });
      if (conflict) {
        throw new AppError(
          409,
          'SLOT_CONFLICT',
          'The selected appointment slot is no longer available.'
        );
      }

      const now = new Date().toISOString();
      const status: AppointmentStatus = provider.auto_confirm_bookings ? 'confirmed' : 'pending';
      const appt: Appointment = {
        id: crypto.randomUUID(),
        customer_id: params.customerId,
        provider_id: provider.id,
        service_id: service.id,
        appointment_date: availabilityCheck.appointmentDate,
        start_at: new Date(startMs).toISOString(),
        end_at: endDate.toISOString(),
        blocked_until: blockedEnd.toISOString(),
        status,
        price_cents_snapshot: service.price_cents,
        duration_minutes_snapshot: service.duration_minutes,
        customer_notes: params.customerNotes?.trim() || null,
        provider_notes: null,
        cancellation_reason: null,
        cancelled_by: null,
        reschedule_count: 0,
        created_at: now,
        updated_at: now,
      };
      this.appointments.set(appt.id, appt);
      this.statusHistory.set(appt.id, [
        {
          id: crypto.randomUUID(),
          appointment_id: appt.id,
          previous_status: null,
          new_status: status,
          changed_by: params.customerId,
          changed_by_role: 'customer',
          reason: 'Appointment created',
          metadata: { action: 'created', start_at: appt.start_at, end_at: appt.end_at },
          created_at: now,
        },
      ]);
      return appt;
    });
  }

  async rescheduleAppointmentAtomic(params: {
    appointmentId: string;
    actorId: string;
    newStartAt: string;
    reason?: string | null;
  }): Promise<Appointment> {
    const existingAppt = this.appointments.get(params.appointmentId);
    if (!existingAppt) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');

    return this.withProviderLock(existingAppt.provider_id, async () => {
      const appt = this.appointments.get(params.appointmentId);
      if (!appt) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
      if (appt.customer_id !== params.actorId) {
        throw new AppError(403, 'FORBIDDEN_RESOURCE', 'You may only reschedule your own appointments.');
      }
      const provider = this.providers.get(appt.provider_id);
      const owner = provider ? this.profiles.get(provider.user_id) : null;
      if (!provider || provider.approval_status !== 'approved' || !owner?.is_active) {
        throw new AppError(422, 'PROVIDER_UNAVAILABLE', 'Provider is not currently active.');
      }
      if (!['pending', 'confirmed'].includes(appt.status)) {
        throw new AppError(
          422,
          'INVALID_STATUS_TRANSITION',
          'Only pending or confirmed appointments can be rescheduled.'
        );
      }
      if (new Date(appt.start_at).getTime() <= Date.now()) {
        throw new AppError(
          422,
          'INVALID_STATUS_TRANSITION',
          'Past appointments cannot be rescheduled.'
        );
      }
      const newStartMs = new Date(params.newStartAt).getTime();
      if (Number.isNaN(newStartMs) || newStartMs <= Date.now()) {
        throw new AppError(
          422,
          'OUTSIDE_AVAILABILITY',
          'New appointment time must be in the future.'
        );
      }

      const service = this.services.get(appt.service_id);
      const bufferMinutes = service?.buffer_minutes ?? 0;
      const newEndMs = newStartMs + appt.duration_minutes_snapshot * 60_000;
      const newBlockedEndMs = newEndMs + bufferMinutes * 60_000;

      const weeklyWindows = await this.listProviderAvailability(provider.id, true);
      const localDate = DateTime.fromMillis(newStartMs, { zone: provider.timezone }).toFormat('yyyy-MM-dd');
      const exception = await this.getProviderExceptionByDate(provider.id, localDate);

      const check = isSlotWithinWorkingHours({
        startAtIso: new Date(newStartMs).toISOString(),
        durationMinutes: appt.duration_minutes_snapshot,
        timezone: provider.timezone,
        weeklyWindows,
        exception,
      });
      if (!check.valid) {
        throw new AppError(422, 'OUTSIDE_AVAILABILITY', check.reason ?? 'Outside working hours.');
      }

      const conflict = Array.from(this.appointments.values()).some((other) => {
        if (other.id === appt.id || other.provider_id !== provider.id || !BLOCKING_STATUSES.has(other.status)) {
          return false;
        }
        const oStart = new Date(other.start_at).getTime();
        const oBlockedEnd = new Date(other.blocked_until).getTime();
        return newStartMs < oBlockedEnd && newBlockedEndMs > oStart;
      });
      if (conflict) {
        throw new AppError(409, 'SLOT_CONFLICT', 'The selected new slot is not available.');
      }

      const now = new Date().toISOString();
      const oldStart = appt.start_at;
      const updated: Appointment = {
        ...appt,
        appointment_date: check.appointmentDate,
        start_at: new Date(newStartMs).toISOString(),
        end_at: new Date(newEndMs).toISOString(),
        blocked_until: new Date(newBlockedEndMs).toISOString(),
        reschedule_count: appt.reschedule_count + 1,
        updated_at: now,
      };
      this.appointments.set(appt.id, updated);
      const hist = this.statusHistory.get(appt.id) ?? [];
      hist.push({
        id: crypto.randomUUID(),
        appointment_id: appt.id,
        previous_status: appt.status,
        new_status: updated.status,
        changed_by: params.actorId,
        changed_by_role: 'customer',
        reason: params.reason?.trim() || 'Appointment rescheduled',
        metadata: { action: 'rescheduled', old_start_at: oldStart, new_start_at: updated.start_at },
        created_at: now,
      });
      this.statusHistory.set(appt.id, hist);
      return updated;
    });
  }

  async transitionAppointmentStatusAtomic(params: {
    appointmentId: string;
    actorId: string;
    actorRole: UserRole;
    newStatus: AppointmentStatus;
    reason?: string | null;
    providerNotes?: string | null;
  }): Promise<Appointment> {
    const existingAppt = this.appointments.get(params.appointmentId);
    if (!existingAppt) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');

    return this.withProviderLock(existingAppt.provider_id, async () => {
      const appt = this.appointments.get(params.appointmentId);
      if (!appt) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');

      const provider = this.providers.get(appt.provider_id);
      if (params.actorRole === 'customer' && appt.customer_id !== params.actorId) {
        throw new AppError(403, 'FORBIDDEN_RESOURCE', 'Cannot modify another customer appointment.');
      }
      if (params.actorRole === 'provider' && provider?.user_id !== params.actorId) {
        throw new AppError(403, 'FORBIDDEN_RESOURCE', 'Providers can only manage their own appointments.');
      }
      if (
        params.actorRole === 'provider' &&
        (provider?.approval_status !== 'approved' || this.profiles.get(params.actorId)?.is_active === false)
      ) {
        throw new AppError(403, 'PROVIDER_UNAVAILABLE', 'Provider must be approved and active.');
      }

      const check = validateStatusTransition({
        role: params.actorRole,
        currentStatus: appt.status,
        nextStatus: params.newStatus,
        startAt: appt.start_at,
      });
      if (!check.allowed) {
        throw new AppError(422, 'INVALID_STATUS_TRANSITION', check.reason ?? 'Invalid status transition.');
      }

      const now = new Date().toISOString();
      const updated: Appointment = {
        ...appt,
        status: params.newStatus,
        cancellation_reason:
          params.newStatus === 'cancelled' || params.newStatus === 'rejected'
            ? params.reason?.trim() || appt.cancellation_reason
            : appt.cancellation_reason,
        cancelled_by:
          params.newStatus === 'cancelled' || params.newStatus === 'rejected'
            ? params.actorId
            : appt.cancelled_by,
        provider_notes:
          params.actorRole === 'provider' && params.providerNotes !== undefined
            ? params.providerNotes?.trim() || null
            : appt.provider_notes,
        updated_at: now,
      };
      this.appointments.set(appt.id, updated);

      const hist = this.statusHistory.get(appt.id) ?? [];
      hist.push({
        id: crypto.randomUUID(),
        appointment_id: appt.id,
        previous_status: appt.status,
        new_status: params.newStatus,
        changed_by: params.actorId,
        changed_by_role: params.actorRole,
        reason: params.reason?.trim() || null,
        metadata: { action: 'status_transition' },
        created_at: now,
      });
      this.statusHistory.set(appt.id, hist);
      return updated;
    });
  }

  private hydrateAppointment(appt: Appointment): AppointmentWithRelations & {
    provider?: AppointmentWithRelations['provider'] & { user_id?: string };
  } {
    const provider = this.providers.get(appt.provider_id);
    const service = this.services.get(appt.service_id);
    const customer = this.profiles.get(appt.customer_id);
    return {
      ...appt,
      provider: provider
        ? {
            id: provider.id,
            business_name: provider.business_name,
            slug: provider.slug,
            category: provider.category,
            city: provider.city,
            address: provider.address,
            timezone: provider.timezone,
            user_id: provider.user_id,
          }
        : undefined,
      service: service
        ? {
            id: service.id,
            name: service.name,
            category: service.category,
            currency: service.currency,
          }
        : undefined,
      customer: customer
        ? {
            id: customer.id,
            full_name: customer.full_name,
            email: customer.email,
            phone: customer.phone,
          }
        : undefined,
    };
  }

  async getAppointmentWithDetails(
    appointmentId: string
  ): Promise<{ appointment: AppointmentWithRelations; history: AppointmentStatusHistory[] } | null> {
    const appt = this.appointments.get(appointmentId);
    if (!appt) return null;
    return {
      appointment: this.hydrateAppointment(appt),
      history: this.statusHistory.get(appointmentId) ?? [],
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
    const nowMs = Date.now();
    let list = Array.from(this.appointments.values()).filter((a) => a.customer_id === customerId);
    if (filters.status && filters.status.length > 0) {
      list = list.filter((a) => filters.status!.includes(a.status));
    }
    if (filters.scope === 'upcoming') {
      list = list
        .filter(
          (a) =>
            BLOCKING_STATUSES.has(a.status) &&
            (new Date(a.end_at).getTime() > nowMs || a.status === 'in_progress')
        )
        .sort((a, b) => a.start_at.localeCompare(b.start_at));
    } else if (filters.scope === 'past') {
      list = list
        .filter(
          (a) =>
            !BLOCKING_STATUSES.has(a.status) ||
            (new Date(a.end_at).getTime() <= nowMs && a.status !== 'in_progress')
        )
        .sort((a, b) => b.start_at.localeCompare(a.start_at));
    } else {
      list.sort((a, b) => b.start_at.localeCompare(a.start_at));
    }
    const total = list.length;
    const start = (filters.page - 1) * filters.limit;
    return {
      items: list.slice(start, start + filters.limit).map((a) => this.hydrateAppointment(a)),
      total,
    };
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
    let list = Array.from(this.appointments.values()).filter((a) => a.provider_id === providerId);
    if (filters.status && filters.status.length > 0) {
      list = list.filter((a) => filters.status!.includes(a.status));
    }
    if (filters.dateFrom) list = list.filter((a) => a.appointment_date >= filters.dateFrom!);
    if (filters.dateTo) list = list.filter((a) => a.appointment_date <= filters.dateTo!);

    if (filters.view === 'incoming') {
      list = list.filter((a) => a.status === 'pending').sort((a, b) => a.start_at.localeCompare(b.start_at));
    } else if (filters.view === 'upcoming') {
      const nowMs = Date.now();
      list = list
        .filter(
          (a) =>
            BLOCKING_STATUSES.has(a.status) &&
            (new Date(a.end_at).getTime() > nowMs || a.status === 'in_progress')
        )
        .sort((a, b) => a.start_at.localeCompare(b.start_at));
    } else if (filters.view === 'history') {
      list = list
        .filter((a) => !BLOCKING_STATUSES.has(a.status))
        .sort((a, b) => b.start_at.localeCompare(a.start_at));
    } else {
      list.sort((a, b) => b.start_at.localeCompare(a.start_at));
    }

    const total = list.length;
    const start = (filters.page - 1) * filters.limit;
    return {
      items: list.slice(start, start + filters.limit).map((a) => this.hydrateAppointment(a)),
      total,
    };
  }

  async getProviderAnalytics(providerId: string, timezone: string) {
    const safeZone = DateTime.now().setZone(timezone).isValid ? timezone : 'UTC';
    const todayLocal = DateTime.now().setZone(safeZone).toFormat('yyyy-MM-dd');
    const nowMs = Date.now();
    const cutoff = nowMs - 30 * 24 * 60 * 60 * 1000;
    const rows = Array.from(this.appointments.values()).filter((a) => a.provider_id === providerId);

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
      if (startMs >= cutoff && startMs <= nowMs) {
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
    data: {
      target_type: ReportTargetType;
      target_provider_id?: string | null;
      target_user_id?: string | null;
      target_appointment_id?: string | null;
      reason_category: string;
      description: string;
    }
  ): Promise<ActivityReport> {
    if (data.target_type === 'appointment' && data.target_appointment_id) {
      const appt = this.appointments.get(data.target_appointment_id);
      if (!appt) {
        throw new AppError(404, 'NOT_FOUND', 'Target appointment not found.');
      }
      const prov = this.providers.get(appt.provider_id);
      if (appt.customer_id !== reporterId && prov?.user_id !== reporterId) {
        throw new AppError(
          403,
          'FORBIDDEN_RESOURCE',
          'You may only report appointments you participated in.'
        );
      }
    }

    const now = new Date().toISOString();
    const report: ActivityReport = {
      id: crypto.randomUUID(),
      reporter_id: reporterId,
      target_type: data.target_type,
      target_provider_id: data.target_provider_id ?? null,
      target_user_id: data.target_user_id ?? null,
      target_appointment_id: data.target_appointment_id ?? null,
      reason_category: data.reason_category,
      description: data.description,
      status: 'open',
      admin_notes: null,
      resolved_by: null,
      resolved_at: null,
      created_at: now,
      updated_at: now,
    };
    this.reports.set(report.id, report);
    return report;
  }

  async listMyReports(reporterId: string): Promise<ActivityReport[]> {
    return Array.from(this.reports.values())
      .filter((r) => r.reporter_id === reporterId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async getAdminOverview() {
    const users_by_role: Record<UserRole, number> = { customer: 0, provider: 0, admin: 0 };
    for (const p of this.profiles.values()) users_by_role[p.role]++;

    const providers_by_status: Record<ProviderApprovalStatus, number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      suspended: 0,
    };
    for (const sp of this.providers.values()) providers_by_status[sp.approval_status]++;

    const appointments_by_status: Record<AppointmentStatus, number> = {
      pending: 0,
      confirmed: 0,
      in_progress: 0,
      completed: 0,
      cancelled: 0,
      rejected: 0,
      no_show: 0,
    };
    for (const a of this.appointments.values()) appointments_by_status[a.status]++;

    const open_reports_count = Array.from(this.reports.values()).filter((r) =>
      ['open', 'under_review'].includes(r.status)
    ).length;

    return { users_by_role, providers_by_status, appointments_by_status, open_reports_count };
  }

  async listUsersAdmin(filters: {
    q?: string;
    role?: UserRole;
    isActive?: boolean;
    page: number;
    limit: number;
  }): Promise<{ items: Profile[]; total: number }> {
    let list = Array.from(this.profiles.values());
    if (filters.role) list = list.filter((p) => p.role === filters.role);
    if (filters.isActive !== undefined) list = list.filter((p) => p.is_active === filters.isActive);
    if (filters.q) {
      const q = filters.q.toLowerCase();
      list = list.filter(
        (p) => p.full_name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
      );
    }
    const total = list.length;
    const start = (filters.page - 1) * filters.limit;
    return { items: list.slice(start, start + filters.limit), total };
  }

  async updateUserActiveAdmin(userId: string, isActive: boolean): Promise<Profile> {
    const existing = this.profiles.get(userId);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'User not found.');
    const updated = { ...existing, is_active: isActive, updated_at: new Date().toISOString() };
    this.profiles.set(userId, updated);
    return updated;
  }

  async listProvidersAdmin(filters: {
    q?: string;
    approvalStatus?: ProviderApprovalStatus;
    category?: ProviderCategory;
    page: number;
    limit: number;
  }): Promise<{ items: AdminProviderItem[]; total: number }> {
    let list = Array.from(this.providers.values());
    if (filters.approvalStatus) list = list.filter((p) => p.approval_status === filters.approvalStatus);
    if (filters.category) list = list.filter((p) => p.category === filters.category);
    if (filters.q) {
      const q = filters.q.toLowerCase();
      list = list.filter(
        (p) => p.business_name.toLowerCase().includes(q) || (p.city ?? '').toLowerCase().includes(q)
      );
    }
    const total = list.length;
    const start = (filters.page - 1) * filters.limit;
    const items: AdminProviderItem[] = list.slice(start, start + filters.limit).map((p) => {
      const owner = this.profiles.get(p.user_id);
      return {
        ...p,
        owner: owner
          ? { email: owner.email, full_name: owner.full_name, is_active: owner.is_active }
          : undefined,
      };
    });
    return { items, total };
  }

  async updateProviderApprovalAdmin(
    providerId: string,
    adminId: string,
    approvalStatus: 'approved' | 'rejected' | 'suspended',
    statusReason?: string | null
  ): Promise<ServiceProvider> {
    const existing = this.providers.get(providerId);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Provider not found.');
    const now = new Date().toISOString();
    const updated: ServiceProvider = {
      ...existing,
      approval_status: approvalStatus,
      status_reason: statusReason ?? null,
      reviewed_by: adminId,
      reviewed_at: now,
      updated_at: now,
    };
    this.providers.set(providerId, updated);
    return updated;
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
    let list = Array.from(this.appointments.values());
    if (filters.providerId) list = list.filter((a) => a.provider_id === filters.providerId);
    if (filters.customerId) list = list.filter((a) => a.customer_id === filters.customerId);
    if (filters.status && filters.status.length > 0) {
      list = list.filter((a) => filters.status!.includes(a.status));
    }
    if (filters.dateFrom) list = list.filter((a) => a.appointment_date >= filters.dateFrom!);
    if (filters.dateTo) list = list.filter((a) => a.appointment_date <= filters.dateTo!);
    list.sort((a, b) => b.start_at.localeCompare(a.start_at));
    const total = list.length;
    const start = (filters.page - 1) * filters.limit;
    return {
      items: list.slice(start, start + filters.limit).map((a) => this.hydrateAppointment(a)),
      total,
    };
  }

  async listReportsAdmin(filters: {
    status?: ReportStatus;
    page: number;
    limit: number;
  }): Promise<{ items: ActivityReport[]; total: number }> {
    let list = Array.from(this.reports.values());
    if (filters.status) list = list.filter((r) => r.status === filters.status);
    list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const total = list.length;
    const start = (filters.page - 1) * filters.limit;
    return { items: list.slice(start, start + filters.limit), total };
  }

  async updateReportAdmin(
    reportId: string,
    adminId: string,
    data: { status: ReportStatus; admin_notes?: string | null }
  ): Promise<ActivityReport> {
    const existing = this.reports.get(reportId);
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Report not found.');
    const now = new Date().toISOString();
    const resolved = data.status === 'resolved' || data.status === 'dismissed';
    const updated: ActivityReport = {
      ...existing,
      status: data.status,
      admin_notes: data.admin_notes ?? existing.admin_notes,
      resolved_by: resolved ? adminId : null,
      resolved_at: resolved ? now : null,
      updated_at: now,
    };
    this.reports.set(reportId, updated);
    return updated;
  }
}
