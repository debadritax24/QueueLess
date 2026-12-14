import { AppointmentStatus, UserRole } from '../types/domain';

const PROVIDER_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending: ['confirmed', 'rejected'],
  confirmed: ['in_progress', 'completed', 'no_show', 'cancelled'],
  in_progress: ['completed'],
  completed: [],
  cancelled: [],
  rejected: [],
  no_show: [],
};

const CUSTOMER_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending: ['cancelled'],
  confirmed: ['cancelled'],
  in_progress: [],
  completed: [],
  cancelled: [],
  rejected: [],
  no_show: [],
};

const ADMIN_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending: ['cancelled'],
  confirmed: ['cancelled'],
  in_progress: ['cancelled'],
  completed: [],
  cancelled: [],
  rejected: [],
  no_show: [],
};

export function validateStatusTransition(params: {
  role: UserRole;
  currentStatus: AppointmentStatus;
  nextStatus: AppointmentStatus;
  startAt: string;
  now?: Date;
}): { allowed: boolean; reason?: string } {
  const { role, currentStatus, nextStatus, startAt, now = new Date() } = params;

  const matrix =
    role === 'provider'
      ? PROVIDER_TRANSITIONS
      : role === 'customer'
      ? CUSTOMER_TRANSITIONS
      : ADMIN_TRANSITIONS;

  const allowedTargets = matrix[currentStatus] ?? [];
  if (!allowedTargets.includes(nextStatus)) {
    return {
      allowed: false,
      reason: `Transition from '${currentStatus}' to '${nextStatus}' is not permitted for role '${role}'.`,
    };
  }

  const startMs = new Date(startAt).getTime();
  const nowMs = now.getTime();

  if (role === 'customer' && nextStatus === 'cancelled' && startMs <= nowMs) {
    return {
      allowed: false,
      reason: 'Past or already-started appointments cannot be cancelled by customer.',
    };
  }

  if (role === 'provider' && nextStatus === 'no_show' && nowMs < startMs) {
    return {
      allowed: false,
      reason: 'Cannot mark an appointment as no_show before its scheduled start time.',
    };
  }

  return { allowed: true };
}
