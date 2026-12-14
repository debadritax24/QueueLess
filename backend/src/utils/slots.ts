import { DateTime } from 'luxon';
import {
  Appointment,
  AvailabilityException,
  AvailabilityWindow,
  AvailableSlot,
} from '../types/domain';

export interface SlotGenerationInput {
  date: string; // YYYY-MM-DD in provider timezone
  timezone: string;
  durationMinutes: number;
  bufferMinutes: number;
  weeklyWindows: AvailabilityWindow[];
  exception?: AvailabilityException | null;
  existingAppointments: Pick<Appointment, 'start_at' | 'blocked_until' | 'status'>[];
  now?: Date;
}

const BLOCKING_STATUSES = new Set(['pending', 'confirmed', 'in_progress']);

function parseTimeParts(timeStr: string): { hour: number; minute: number; second: number } {
  const parts = timeStr.split(':').map((p) => Number(p));
  return {
    hour: parts[0] ?? 0,
    minute: parts[1] ?? 0,
    second: parts[2] ?? 0,
  };
}

export function toSeconds(timeStr: string): number {
  const { hour, minute, second } = parseTimeParts(timeStr);
  return hour * 3600 + minute * 60 + second;
}

export function isValidIanaTimezone(tz: string): boolean {
  const trimmed = tz.trim();
  if (!trimmed) return false;
  if (trimmed === 'UTC') return true;
  if (!DateTime.now().setZone(trimmed).isValid) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates that availability shifts on the same day_of_week do not overlap
 * and that no duplicate shift slots exist.
 */
export function hasOverlappingAvailabilityWindows(
  windows: Array<{ day_of_week: number; start_time: string; end_time: string; is_available: boolean }>
): boolean {
  const byDay = new Map<number, Array<{ start: number; end: number }>>();
  const seenKeys = new Set<string>();

  for (const w of windows) {
    const start = toSeconds(w.start_time);
    const end = toSeconds(w.end_time);
    if (end <= start) {
      return true;
    }

    const uniqueKey = `${w.day_of_week}:${start}:${end}`;
    if (seenKeys.has(uniqueKey)) {
      return true;
    }
    seenKeys.add(uniqueKey);

    if (!w.is_available) continue;
    const list = byDay.get(w.day_of_week) ?? [];
    list.push({ start, end });
    byDay.set(w.day_of_week, list);
  }

  for (const list of byDay.values()) {
    list.sort((a, b) => a.start - b.start);
    for (let i = 1; i < list.length; i++) {
      if (list[i].start < list[i - 1].end) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Computes real-time available booking slots for a provider on a specific calendar date.
 */
export function generateAvailableSlots(input: SlotGenerationInput): AvailableSlot[] {
  const {
    date,
    timezone,
    durationMinutes,
    bufferMinutes,
    weeklyWindows,
    exception,
    existingAppointments,
    now = new Date(),
  } = input;

  const dayStartLocal = DateTime.fromISO(date, { zone: timezone });
  if (!dayStartLocal.isValid) {
    return [];
  }

  const nowDt = DateTime.fromJSDate(now).setZone(timezone);
  const todayLocal = nowDt.startOf('day');
  if (dayStartLocal.startOf('day') < todayLocal) {
    return [];
  }

  // Determine active time windows for this date
  let activeRanges: Array<{ start_time: string; end_time: string }> = [];

  if (exception) {
    if (exception.is_closed || !exception.start_time || !exception.end_time) {
      return [];
    }
    activeRanges = [{ start_time: exception.start_time, end_time: exception.end_time }];
  } else {
    // Luxon weekday: 1=Mon..7=Sun -> PostgreSQL DOW: 0=Sun..6=Sat
    const dow = dayStartLocal.weekday % 7;
    activeRanges = weeklyWindows
      .filter((w) => w.is_available && w.day_of_week === dow)
      .sort((a, b) => toSeconds(a.start_time) - toSeconds(b.start_time))
      .map((w) => ({ start_time: w.start_time, end_time: w.end_time }));
  }

  if (activeRanges.length === 0) {
    return [];
  }

  const blockingIntervals = existingAppointments
    .filter((appt) => BLOCKING_STATUSES.has(appt.status))
    .map((appt) => ({
      startMs: new Date(appt.start_at).getTime(),
      blockedEndMs: new Date(appt.blocked_until).getTime(),
    }));

  const slots: AvailableSlot[] = [];
  const nowMs = now.getTime();
  const stepMinutes = durationMinutes;

  for (const range of activeRanges) {
    const startParts = parseTimeParts(range.start_time);
    const endParts = parseTimeParts(range.end_time);

    const windowStart = dayStartLocal.set({
      hour: startParts.hour,
      minute: startParts.minute,
      second: startParts.second,
      millisecond: 0,
    });
    const windowEnd = dayStartLocal.set({
      hour: endParts.hour,
      minute: endParts.minute,
      second: endParts.second,
      millisecond: 0,
    });

    let cursor = windowStart;
    while (cursor.plus({ minutes: durationMinutes }) <= windowEnd) {
      const slotEnd = cursor.plus({ minutes: durationMinutes });
      const slotBlockedEnd = slotEnd.plus({ minutes: bufferMinutes });

      const slotStartMs = cursor.toMillis();
      const slotBlockedEndMs = slotBlockedEnd.toMillis();

      const isFuture = slotStartMs > nowMs;
      const overlapsExisting = blockingIntervals.some(
        (b) => slotStartMs < b.blockedEndMs && slotBlockedEndMs > b.startMs
      );

      if (isFuture && !overlapsExisting) {
        slots.push({
          start_at: cursor.toUTC().toISO() ?? '',
          end_at: slotEnd.toUTC().toISO() ?? '',
          local_start: cursor.toFormat('HH:mm'),
          local_end: slotEnd.toFormat('HH:mm'),
        });
      }

      cursor = cursor.plus({ minutes: stepMinutes });
    }
  }

  return slots;
}

/**
 * Checks whether an exact [startAt, endAt] timestamp falls inside provider working windows.
 */
export function isSlotWithinWorkingHours(params: {
  startAtIso: string;
  durationMinutes: number;
  timezone: string;
  weeklyWindows: AvailabilityWindow[];
  exception?: AvailabilityException | null;
}): { valid: boolean; appointmentDate: string; reason?: string } {
  const { startAtIso, durationMinutes, timezone, weeklyWindows, exception } = params;
  const localStart = DateTime.fromISO(startAtIso, { zone: 'utc' }).setZone(timezone);
  if (!localStart.isValid) {
    return { valid: false, appointmentDate: '', reason: 'Invalid start timestamp or timezone' };
  }

  const localEnd = localStart.plus({ minutes: durationMinutes });
  const appointmentDate = localStart.toFormat('yyyy-MM-dd');

  if (localEnd.toFormat('yyyy-MM-dd') !== appointmentDate) {
    return { valid: false, appointmentDate, reason: 'Appointment cannot cross midnight boundary' };
  }

  const startTimeSec = localStart.hour * 3600 + localStart.minute * 60 + localStart.second;
  const endTimeSec = localEnd.hour * 3600 + localEnd.minute * 60 + localEnd.second;

  if (exception) {
    if (exception.is_closed || !exception.start_time || !exception.end_time) {
      return { valid: false, appointmentDate, reason: `Provider is closed on ${appointmentDate}` };
    }
    const ok =
      startTimeSec >= toSeconds(exception.start_time) &&
      endTimeSec <= toSeconds(exception.end_time);
    return ok
      ? { valid: true, appointmentDate }
      : { valid: false, appointmentDate, reason: `Requested time is outside custom hours on ${appointmentDate}` };
  }

  const dow = localStart.weekday % 7;
  const matching = weeklyWindows.some(
    (w) =>
      w.is_available &&
      w.day_of_week === dow &&
      startTimeSec >= toSeconds(w.start_time) &&
      endTimeSec <= toSeconds(w.end_time)
  );

  return matching
    ? { valid: true, appointmentDate }
    : { valid: false, appointmentDate, reason: 'Requested time is outside provider working hours' };
}
