import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';

// Extend dayjs with UTC support
dayjs.extend(utc);

// --- Constants ---
export const TICK_OFFSET_RATIO = 0.028;
export const CENTER_DOT_RATIO = 0.034;
export const COUNTERWEIGHT_MULTIPLIER = 3;

export const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Parse various time value formats into a Date object
 */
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

const wallClockMs = (date: string, time: string): number => {
  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes, seconds] = time.split(':').map(Number);
  return Date.UTC(year, month - 1, day, hours, minutes, seconds);
};

/** The wall-clock parts of an instant in a timezone, read through Intl only. */
const zoneParts = (instantMs: number, tz: string): Record<string, number> => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(new Date(instantMs))) {
    if (part.type !== 'literal') {
      parts[part.type] = Number(part.value);
    }
  }
  return parts;
};

const pad = (value: number, size = 2): string => String(value).padStart(size, '0');

const zoneDate = (instantMs: number, tz: string): string => {
  const parts = zoneParts(instantMs, tz);
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}`;
};

const zoneWallTime = (instantMs: number, tz: string): string => {
  const parts = zoneParts(instantMs, tz);
  return `${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
};

const zoneOffsetAt = (instantMs: number, tz: string): number => {
  const parts = zoneParts(instantMs, tz);
  const wallMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return (wallMs - instantMs) / 60000;
};

/**
 * Resolve a wall-clock date and time in the clock's timezone to an instant.
 * Offsets and wall-clock checks use Intl on the target zone only, never
 * dayjs/Date reader-local normalization (which can shift the time on the
 * reader's own DST change day).
 */
const resolveWallTime = (date: string, time: string, tz: string): Date => {
  const wallMs = wallClockMs(date, time);
  let instantMs = wallMs - zoneOffsetAt(wallMs, tz) * 60000;
  for (let i = 0; i < 2; i++) {
    const next = wallMs - zoneOffsetAt(instantMs, tz) * 60000;
    if (next === instantMs) {
      break;
    }
    instantMs = next;
  }
  return new Date(instantMs);
};

export const parseTimeValue = (
  value: string | Date | dayjs.Dayjs | undefined,
  timezone?: string
): Date | null => {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return value;
  }

  if (dayjs.isDayjs(value)) {
    return value.toDate();
  }

  if (typeof value === 'string') {
    // Handle time string formats like "10:30", "18:15:07", etc.
    const timeRegex = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/;
    const match = value.match(timeRegex);

    if (match) {
      const hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);
      const seconds = parseInt(match[3] || '0', 10);

      const wallTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

      if (timezone && timezone !== '') {
        // A wall-clock time string belongs to the clock's timezone, not the reader's:
        // combine it with the current date in the target zone and resolve its offset.
        const nowMs = Date.now();
        const date = zoneDate(nowMs, timezone);
        const resolved = resolveWallTime(date, wallTime, timezone);
        if (zoneWallTime(resolved.getTime(), timezone) === wallTime) {
          return resolved;
        }
        // A daylight-saving gap skips this wall-clock time in the clock's
        // timezone on today's date (e.g. 02:30 in Europe/Rome on 2026-03-29).
        // Anchor on the previous day, where the time exists, so the face still
        // points at the written time instead of the normalized instant (which
        // can reverse sector bounds).
        const previousDate = dayjs.utc(date).subtract(1, 'day').format('YYYY-MM-DD');
        return resolveWallTime(previousDate, wallTime, timezone);
      }

      const now = new Date();
      const date = new Date(now.getTime());
      date.setHours(hours, minutes, seconds, 0);
      if (
        hours < 24 &&
        (date.getHours() !== hours ||
          date.getMinutes() !== minutes ||
          date.getSeconds() !== seconds)
      ) {
        // Daylight-saving gap in the local zone: anchor on the previous day
        // from the original local date, not the normalized one (a gap can
        // cross midnight, e.g. America/Nuuk 2026-03-28 23:30).
        return new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - 1,
          hours,
          minutes,
          seconds,
          0
        );
      }
      return date;
    }

    // Try to parse as a full date string
    const parsed = new Date(value);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return null;
};
