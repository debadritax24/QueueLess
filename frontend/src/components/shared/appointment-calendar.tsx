'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn, getTodayIsoInTimezone } from '@/lib/utils';

interface AppointmentCalendarProps {
  selectedDate: string;
  onSelectDate: (dateIso: string) => void;
  highlightedDates?: Record<string, number>;
  disablePast?: boolean;
  timeZone?: string;
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function parseSafeDate(isoDate?: string): Date {
  if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

export function AppointmentCalendar({
  selectedDate,
  onSelectDate,
  highlightedDates = {},
  disablePast = false,
  timeZone = 'Asia/Kolkata',
}: AppointmentCalendarProps) {
  const [cursor, setCursor] = useState(() => {
    const initial = parseSafeDate(selectedDate);
    return {
      year: initial.getFullYear(),
      month: initial.getMonth(),
    };
  });

  useEffect(() => {
    if (!selectedDate || !/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) return;
    const parsed = parseSafeDate(selectedDate);
    setCursor((prev) => {
      const nextYear = parsed.getFullYear();
      const nextMonth = parsed.getMonth();
      if (prev.year === nextYear && prev.month === nextMonth) return prev;
      return { year: nextYear, month: nextMonth };
    });
  }, [selectedDate]);

  const todayIso = useMemo(() => getTodayIsoInTimezone(timeZone), [timeZone]);

  const cells = useMemo(() => {
    const firstDay = new Date(cursor.year, cursor.month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();

    const list: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < startWeekday; i++) list.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({ iso: toIsoDate(cursor.year, cursor.month, d), day: d });
    }
    return list;
  }, [cursor]);

  const monthLabel = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(cursor.year, cursor.month, 1));

  const shiftMonth = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-calm">
      <div className="mb-3 flex items-center justify-between">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Previous month"
          onClick={() => shiftMonth(-1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-semibold">{monthLabel}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Next month"
          onClick={() => shiftMonth(1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground mb-1">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} />;
          const isPast = disablePast && cell.iso < todayIso;
          const isSelected = cell.iso === selectedDate;
          const count = highlightedDates[cell.iso] ?? 0;

          return (
            <button
              key={cell.iso}
              type="button"
              disabled={isPast}
              onClick={() => onSelectDate(cell.iso)}
              className={cn(
                'relative flex h-9 flex-col items-center justify-center rounded-lg text-xs font-medium transition-colors',
                isSelected
                  ? 'bg-primary text-primary-foreground font-semibold'
                  : isPast
                  ? 'text-muted-foreground/35 cursor-not-allowed'
                  : 'hover:bg-secondary text-foreground',
                cell.iso === todayIso && !isSelected && 'border border-accent/50'
              )}
            >
              <span>{cell.day}</span>
              {count > 0 && (
                <span
                  className={cn(
                    'mt-0.5 h-1 w-1 rounded-full',
                    isSelected ? 'bg-primary-foreground' : 'bg-accent'
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
