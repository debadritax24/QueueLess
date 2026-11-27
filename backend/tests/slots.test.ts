import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import {
  generateAvailableSlots,
  hasOverlappingAvailabilityWindows,
  isSlotWithinWorkingHours,
} from '../src/utils/slots';
import { validateStatusTransition } from '../src/utils/stateMachine';

describe('Slot Engine & Schedule Validation', () => {
  const providerId = '11111111-1111-1111-1111-111111111111';
  const mondayWindows = [
    {
      id: 'w1',
      provider_id: providerId,
      day_of_week: 1, // Monday
      start_time: '09:00:00',
      end_time: '12:00:00',
      is_available: true,
    },
  ];

  it('detects overlapping availability shifts on the same day', () => {
    expect(
      hasOverlappingAvailabilityWindows([
        { day_of_week: 1, start_time: '09:00', end_time: '13:00', is_available: true },
        { day_of_week: 1, start_time: '12:30', end_time: '17:00', is_available: true },
      ])
    ).toBe(true);

    expect(
      hasOverlappingAvailabilityWindows([
        { day_of_week: 1, start_time: '09:00', end_time: '12:00', is_available: true },
        { day_of_week: 1, start_time: '12:00', end_time: '17:00', is_available: true },
      ])
    ).toBe(false);
  });

  it('excludes past slots and respects service duration + buffer gaps', () => {
    const monday = '2027-01-04'; // Monday
    const tz = 'America/New_York';
    // Simulate current time at 09:40 local on that Monday
    const now = DateTime.fromISO(`${monday}T09:40:00`, { zone: tz }).toJSDate();

    // Existing booking 10:30 - 11:00 with 15m buffer -> blocked_until 11:15
    const bookedStart = DateTime.fromISO(`${monday}T10:30:00`, { zone: tz }).toUTC().toISO()!;
    const bookedBlockedEnd = DateTime.fromISO(`${monday}T11:15:00`, { zone: tz }).toUTC().toISO()!;

    const slots = generateAvailableSlots({
      date: monday,
      timezone: tz,
      durationMinutes: 30,
      bufferMinutes: 15,
      weeklyWindows: mondayWindows,
      existingAppointments: [
        { start_at: bookedStart, blocked_until: bookedBlockedEnd, status: 'confirmed' },
      ],
      now,
    });

    // 09:00 & 09:30 are in the past; 10:00-10:45 (with 15m buffer) overlaps 10:30 booking;
    // 10:30 overlaps; 11:00 overlaps blocked_until 11:15; 11:30-12:00 fits!
    expect(slots.map((s) => s.local_start)).toEqual(['11:30']);
  });

  it('honors closed and custom availability date exceptions', () => {
    const monday = '2027-01-04';
    const tz = 'UTC';
    const now = DateTime.fromISO('2027-01-01T08:00:00', { zone: tz }).toJSDate();

    const closedSlots = generateAvailableSlots({
      date: monday,
      timezone: tz,
      durationMinutes: 60,
      bufferMinutes: 0,
      weeklyWindows: mondayWindows,
      exception: {
        id: 'e1',
        provider_id: providerId,
        exception_date: monday,
        is_closed: true,
        start_time: null,
        end_time: null,
        reason: 'Holiday',
        created_at: now.toISOString(),
      },
      existingAppointments: [],
      now,
    });
    expect(closedSlots).toEqual([]);

    const customSlots = generateAvailableSlots({
      date: monday,
      timezone: tz,
      durationMinutes: 60,
      bufferMinutes: 0,
      weeklyWindows: mondayWindows,
      exception: {
        id: 'e2',
        provider_id: providerId,
        exception_date: monday,
        is_closed: false,
        start_time: '14:00:00',
        end_time: '16:00:00',
        reason: 'Afternoon only',
        created_at: now.toISOString(),
      },
      existingAppointments: [],
      now,
    });
    expect(customSlots.map((s) => s.local_start)).toEqual(['14:00', '15:00']);
  });

  it('validates working hours boundaries accurately', () => {
    const valid = isSlotWithinWorkingHours({
      startAtIso: '2027-01-04T11:30:00.000Z',
      durationMinutes: 30,
      timezone: 'UTC',
      weeklyWindows: mondayWindows,
    });
    expect(valid.valid).toBe(true);

    const invalid = isSlotWithinWorkingHours({
      startAtIso: '2027-01-04T11:45:00.000Z',
      durationMinutes: 30,
      timezone: 'UTC',
      weeklyWindows: mondayWindows,
    });
    expect(invalid.valid).toBe(false);
  });

  it('enforces state machine rules across roles', () => {
    const future = new Date(Date.now() + 3600_000).toISOString();
    const past = new Date(Date.now() - 3600_000).toISOString();

    expect(
      validateStatusTransition({
        role: 'provider',
        currentStatus: 'pending',
        nextStatus: 'confirmed',
        startAt: future,
      }).allowed
    ).toBe(true);

    expect(
      validateStatusTransition({
        role: 'provider',
        currentStatus: 'completed',
        nextStatus: 'confirmed',
        startAt: past,
      }).allowed
    ).toBe(false);

    expect(
      validateStatusTransition({
        role: 'provider',
        currentStatus: 'confirmed',
        nextStatus: 'no_show',
        startAt: future,
      }).allowed
    ).toBe(false);

    expect(
      validateStatusTransition({
        role: 'customer',
        currentStatus: 'confirmed',
        nextStatus: 'cancelled',
        startAt: future,
      }).allowed
    ).toBe(true);
  });
});
