import dayjs from 'dayjs';
import { wallTime } from './wall-time';

// --- Constants ---
export const TICK_OFFSET_RATIO = 0.028;
export const CENTER_DOT_RATIO = 0.034;
export const COUNTERWEIGHT_MULTIPLIER = 3;

export const round2 = (n: number): number => Math.round(n * 100) / 100;

export const pad = (value: number, size = 2): string => String(value).padStart(size, '0');

/** How often a second hand that ticks moves, in milliseconds */
export const tickStep = (behavior?: string): number =>
  behavior === 'tick-half' ? 500 : behavior === 'tick-high-freq' ? 125 : 1000;

export const defaultClockProps = {
  size: 400,
  hourHandSize: 0.017,
  minuteHandSize: 0.011,
  secondHandSize: 0.006,
  hourHandLength: 0.4,
  minuteHandLength: 0.57,
  secondHandLength: 0.68,
  secondHandOpacity: 1,
  minuteHandOpacity: 1,
  hourHandOpacity: 1,
  secondHandBehavior: 'tick' as const,
  running: true,
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** The offset of a timezone from UTC at an instant, in milliseconds */
const offsetAt = (instant: number, timezone?: string): number => {
  const wall = wallTime(new Date(instant), timezone);
  return (
    Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second) - instant
  );
};

/**
 * The instant at which a timezone shows a wall-clock time, given as if it were UTC. `null` when the
 * zone never shows it, because its clocks skip that hour.
 */
const instantOf = (wall: number, timezone?: string): number | null => {
  let instant = wall - offsetAt(wall, timezone);
  for (let i = 0; i < 2; i++) {
    const next = wall - offsetAt(instant, timezone);
    if (next === instant) {
      return instant;
    }
    instant = next;
  }
  return null;
};

/** The date, or `null` when it is not a valid one */
const validDate = (date: Date): Date | null => (isNaN(date.getTime()) ? null : date);

/** A time with no date: "10:30", "18:15:07" */
export const TIME_OF_DAY = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/;

/**
 * Parse various time value formats into a Date object, `null` when it is not a time
 */
export const parseTimeValue = (
  value: string | Date | dayjs.Dayjs | undefined,
  timezone?: string
): Date | null => {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return validDate(value);
  }

  if (dayjs.isDayjs(value)) {
    return validDate(value.toDate());
  }

  if (typeof value === 'string') {
    const match = value.match(TIME_OF_DAY);

    if (match) {
      const hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);
      const seconds = parseInt(match[3] || '0', 10);

      // A wall-clock time string belongs to the clock's timezone, not the reader's:
      // combine it with the current date in that timezone and resolve its offset.
      const today = wallTime(new Date(), timezone);
      const wall = Date.UTC(today.year, today.month - 1, today.day, hours, minutes, seconds);
      // A daylight-saving gap skips this wall-clock time in the clock's
      // timezone on today's date (e.g. 02:30 in Europe/Rome on 2026-03-29).
      // Anchor on the previous day, where the time exists, so the face still
      // points at the written time instead of the normalized instant (which
      // can reverse sector bounds).
      const instant = instantOf(wall, timezone) ?? instantOf(wall - DAY_MS, timezone);
      return instant === null ? null : new Date(instant);
    }

    // Try to parse as a full date string
    return validDate(new Date(value));
  }

  return null;
};
