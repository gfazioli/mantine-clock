import dayjs from 'dayjs';
import isLeapYear from 'dayjs/plugin/isLeapYear.js';
import timezonePlugin from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';
import weekOfYear from 'dayjs/plugin/weekOfYear.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { startTicker } from '../ticker';
import { wallTime } from '../wall-time';

dayjs.extend(utc);
// Not used here any more, but an app that calls `dayjs.tz` may count on this package loading it
dayjs.extend(timezonePlugin);
dayjs.extend(weekOfYear);
dayjs.extend(isLeapYear);

/**
 * Options for configuring the `useClock` hook.
 */
export interface UseClockOptions {
  /** Whether the clock is active and updating. */
  enabled?: boolean;
  /** The timezone to use for the clock, `'UTC'` by default. An empty string, or a timezone the browser does not know, is the reader's own. */
  timezone?: string;
  /** The frequency (in milliseconds) at which the clock updates, on the whole multiples of it: 1000 changes on the second. Minimum 16ms. */
  updateFrequency?: number;
  /** Whether to use 24-hour format or 12-hour format. */
  use24Hours?: boolean;
  /** Whether to pad single-digit seconds with a leading zero. */
  padSeconds?: boolean;
  /** Whether to pad single-digit minutes with a leading zero. */
  padMinutes?: boolean;
  /** Whether to pad single-digit hours with a leading zero. */
  padHours?: boolean;
}

/**
 * Data returned by the `useClock` hook.
 *
 * On the server, and until the first effect in the browser, there is no time yet: `year` is `0`,
 * every other number is `0` or `1` and the formatted strings are zeros. Check `year` to show
 * something else than midnight, as `Clock.Digital` does.
 */
export interface ClockData {
  /** The current year, `0` before the component is mounted. */
  year: number;
  /** The current month (1-12). */
  month: number;
  /** The current day of the month. */
  day: number;
  /** The current week of the year. */
  week: number;
  /** Whether the current year is a leap year. */
  isLeap: boolean;
  /** The current hour (always a number). */
  hours: number;
  /** The current minute (always a number). */
  minutes: number;
  /** The current second (always a number). */
  seconds: number;
  /** The current millisecond. */
  milliseconds: number;
  /** The formatted hour string (with padding if enabled). */
  formattedHours: string;
  /** The formatted minute string (with padding if enabled). */
  formattedMinutes: string;
  /** The formatted second string (with padding if enabled). */
  formattedSeconds: string;
  /** Whether the time is AM or PM (only relevant if use24Hours is false). */
  amPm?: 'AM' | 'PM';
  /** Whether the clock is currently running and updating. */
  isRunning: boolean;
  /** Function to pause the clock. */
  pause: () => void;
  /** Function to resume the clock. */
  resume: () => void;
  /** Function to reset the clock to its initial state. */
  reset: () => void;
}

/**
 * `useClock` is a React hook that provides real-time clock data.
 *
 * This hook allows you to track the current time with options for timezone,
 * update frequency, and 12/24-hour format. It returns an object containing
 * detailed time information such as year, month, day, week, and more.
 *
 * Before the component is mounted there is no time to report, and `year` is `0`.
 *
 * @param {UseClockOptions} options - Configuration options for the clock.
 * @returns {ClockData} An object containing the current time data.
 *
 * @example
 * const { year, month, day, hours, minutes, seconds, formattedHours } = useClock({
 *   timezone: 'America/New_York',
 *   updateFrequency: 1000,
 *   use24Hours: false,
 * });
 */
export function useClock({
  enabled = true,
  timezone = 'UTC',
  updateFrequency = 1000,
  use24Hours = true,
  padSeconds = false,
  padMinutes = false,
  padHours = false,
}: UseClockOptions): ClockData {
  const [now, setNow] = useState<number | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  // Clamp updateFrequency to minimum 16ms, fallback to 1000ms for non-finite values
  const effectiveUpdateFrequency = Number.isFinite(updateFrequency)
    ? Math.max(16, updateFrequency)
    : 1000;

  // Refs
  const initialEnabledRef = useRef(enabled); // Store initial enabled state - set once

  // The time is there from the first effect, running or not
  useEffect(() => {
    setNow(Date.now());
    setIsRunning(enabled);
  }, [enabled]);

  // Clock update logic
  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }

    const updateClock = () => setNow(Date.now());

    updateClock();
    return startTicker(effectiveUpdateFrequency, updateClock);
  }, [isRunning, effectiveUpdateFrequency]);

  // Control functions
  const pause = useCallback(() => {
    setIsRunning(false);
  }, []);

  const resume = useCallback(() => {
    // Update time immediately when resuming
    setNow(Date.now());
    setIsRunning(true);
  }, []);

  const reset = useCallback(() => {
    // Back to the current time and the initial enabled state
    setNow(Date.now());
    setIsRunning(initialEnabledRef.current);
  }, []);

  // Nothing to read yet, on the server and until the first effect
  if (now === null) {
    return {
      year: 0,
      month: 1,
      day: 1,
      week: 1,
      isLeap: false,
      hours: 0,
      minutes: 0,
      seconds: 0,
      milliseconds: 0,
      formattedHours: padHours ? '00' : '0',
      formattedMinutes: padMinutes ? '00' : '0',
      formattedSeconds: padSeconds ? '00' : '0',
      amPm: use24Hours ? undefined : 'AM',
      isRunning: false,
      pause: () => {},
      resume: () => {},
      reset: () => {},
    };
  }

  const {
    year,
    month,
    day,
    hour: rawHours,
    minute: rawMinutes,
    second: rawSeconds,
    millisecond: milliseconds,
  } = wallTime(new Date(now), timezone);
  // Read as UTC, where every date has every hour
  const date = dayjs.utc(Date.UTC(year, month - 1, day));
  const week = date.week();
  const isLeap = date.isLeapYear();

  let displayHours = rawHours;
  let amPm: 'AM' | 'PM' | undefined;
  if (!use24Hours) {
    amPm = rawHours >= 12 ? 'PM' : 'AM';
    displayHours = rawHours % 12 || 12; // Convert to 12-hour format
  }

  const formattedHours = padHours
    ? displayHours.toString().padStart(2, '0')
    : displayHours.toString();
  const formattedMinutes = padMinutes
    ? rawMinutes.toString().padStart(2, '0')
    : rawMinutes.toString();
  const formattedSeconds = padSeconds
    ? rawSeconds.toString().padStart(2, '0')
    : rawSeconds.toString();

  return {
    year,
    month,
    day,
    week,
    isLeap,
    hours: displayHours,
    minutes: rawMinutes,
    seconds: rawSeconds,
    milliseconds,
    formattedHours,
    formattedMinutes,
    formattedSeconds,
    amPm,
    isRunning,
    pause,
    resume,
    reset,
  };
}
