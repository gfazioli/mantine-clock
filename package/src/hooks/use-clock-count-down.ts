import { useMounted } from '@mantine/hooks';
import dayjs from 'dayjs';
import duration from 'dayjs/plugin/duration';
import timezonePlugin from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { useCallback, useEffect, useRef, useState } from 'react';

dayjs.extend(utc);
dayjs.extend(timezonePlugin);
dayjs.extend(duration);

/**
 * Options for configuring the `useClockCountDown` hook.
 */
export interface UseClockCountDownOptions {
  /** Whether the countdown is active and updating. */
  enabled?: boolean;
  /** The timezone to use for the countdown calculations. */
  timezone?: string;
  /** The frequency (in milliseconds) at which the countdown updates. Minimum 16ms. */
  updateFrequency?: number;
  /** Whether to pad single-digit seconds with a leading zero. */
  padSeconds?: boolean;
  /** Whether to pad single-digit minutes with a leading zero. */
  padMinutes?: boolean;
  /** Whether to pad single-digit hours with a leading zero. */
  padHours?: boolean;
  /** Whether to pad single-digit days with a leading zero. */
  padDays?: boolean;
  /** Target date for the countdown (Date object or ISO string). */
  targetDate?: Date | string;
  /** Number of hours to count down from current time. */
  hours?: number;
  /** Number of minutes to count down from current time. */
  minutes?: number;
  /** Number of seconds to count down from current time. */
  seconds?: number;
  /** Callback function called when countdown reaches zero. */
  onCountDownCompleted?: () => void;
  /**
   * Round `days`, `hours`, `minutes`, `seconds` and the `formatted*` strings up to the next
   * whole second, so the display starts at the full duration and shows zero only on completion.
   * `totalMilliseconds` and `milliseconds` stay exact. Rounds down when `false`.
   */
  roundUp?: boolean;
}

/**
 * Data returned by the `useClockCountDown` hook.
 */
export interface ClockCountDownData {
  /** The remaining days. */
  days: number;
  /** The remaining hours. */
  hours: number;
  /** The remaining minutes. */
  minutes: number;
  /** The remaining seconds. */
  seconds: number;
  /** The remaining milliseconds. */
  milliseconds: number;
  /** Total remaining time in milliseconds. */
  totalMilliseconds: number;
  /** Whether the countdown has completed (reached zero). */
  isCompleted: boolean;
  /** Whether the countdown is currently running. */
  isRunning: boolean;
  /** The formatted days string (with padding if enabled). */
  formattedDays: string;
  /** The formatted hours string (with padding if enabled). */
  formattedHours: string;
  /** The formatted minutes string (with padding if enabled). */
  formattedMinutes: string;
  /** The formatted seconds string (with padding if enabled). */
  formattedSeconds: string;
  /** Pause/stop the countdown */
  pause: () => void;
  /** Resume the countdown from current position */
  resume: () => void;
  /** Start the countdown (alias for resume) */
  start: () => void;
  /** Reset the countdown to initial values */
  reset: () => void;
}

/**
 * The interval grid line nearest to `now`, as a timestamp. The grid is anchored to the end in
 * target mode and to the start of the run in duration mode, so a tick that fires a few
 * milliseconds late still reports a whole number of intervals. Before the end, a late tick
 * never rounds onto it: completion waits for the end itself.
 */
function nearestGridLine(now: number, end: number, origin: number, interval: number) {
  if (now >= end) {
    return end;
  }
  const line = origin + Math.round((now - origin) / interval) * interval;
  return line >= end ? line - interval : line;
}

/**
 * `useClockCountDown` is a React hook that provides real-time countdown data.
 *
 * This hook allows you to create a countdown timer to a specific date or time duration.
 * You can specify either a target date or a duration (hours, minutes, seconds) from the current time.
 * The hook returns an object containing detailed countdown information and supports timezone
 * and update frequency options.
 *
 * @param {UseClockCountDownOptions} options - Configuration options for the countdown.
 * @returns {ClockCountDownData} An object containing the current countdown data.
 *
 * @example
 * // Countdown to a specific date
 * const { hours, minutes, seconds, isCompleted } = useClockCountDown({
 *   targetDate: '2024-12-31T23:59:59Z',
 *   timezone: 'America/New_York',
 *   onCountDownCompleted: () => console.log('Happy New Year!'),
 * });
 *
 * @example
 * // Countdown for 12 hours from now
 * const { hours, minutes, seconds } = useClockCountDown({
 *   hours: 12,
 *   updateFrequency: 1000,
 * });
 *
 * @example
 * // Countdown for 30 minutes and 45 seconds
 * const countdown = useClockCountDown({
 *   minutes: 30,
 *   seconds: 45,
 *   padHours: true,
 *   padMinutes: true,
 *   padSeconds: true,
 * });
 */
export function useClockCountDown({
  enabled = true,
  timezone = 'UTC',
  updateFrequency = 1000,
  padSeconds = false,
  padMinutes = false,
  padHours = false,
  padDays = false,
  targetDate,
  hours = 0,
  minutes = 0,
  seconds = 0,
  onCountDownCompleted,
  roundUp = false,
}: UseClockCountDownOptions): ClockCountDownData {
  const mounted = useMounted();

  // Clamp updateFrequency to minimum 16ms, fallback to 1000ms for non-finite values
  const effectiveUpdateFrequency = Number.isFinite(updateFrequency)
    ? Math.max(16, updateFrequency)
    : 1000;

  // State
  const [remainingTime, setRemainingTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  // Bumped by resume and reset, so the timer re-aligns its grid even when isRunning
  // stays true (reset while running)
  const [runId, setRunId] = useState(0);

  // The target as a timestamp: a new Date for the same instant changes nothing
  const targetTime = targetDate ? dayjs(targetDate).tz(timezone).valueOf() : null;

  // Refs
  const initialDurationRef = useRef(0);
  const wallClockStartRef = useRef<number>(0);
  const completedCallbackRef = useRef(onCountDownCompleted);
  const initialEnabledRef = useRef(enabled); // Store initial enabled state - set once
  const finishedRef = useRef(false); // The current run has completed

  // Update callback ref when it changes
  useEffect(() => {
    completedCallbackRef.current = onCountDownCompleted;
  }, [onCountDownCompleted]);

  // Calculate initial duration
  const calculateInitialDuration = useCallback(() => {
    if (!mounted) {
      return 0;
    }

    if (targetTime !== null) {
      return Math.max(0, targetTime - Date.now());
    }

    const h = Math.max(0, hours);
    const m = Math.max(0, minutes);
    const s = Math.max(0, seconds);

    // Default to 1 hour if no duration specified. A duration needs no clock reading,
    // so `seconds: 5` starts at exactly 5000 ms
    // Whole milliseconds: `hours: 1.1` must not leave a fraction that roundUp turns into a second
    return h === 0 && m === 0 && s === 0
      ? 3_600_000
      : Math.round(h * 3_600_000 + m * 60_000 + s * 1000);
  }, [targetTime, hours, minutes, seconds, mounted]);

  // End the current run at zero and tell the consumer, once: the callback may call pause()
  // before React commits isRunning=false, and must not complete the run again
  const finishRun = useCallback(() => {
    if (finishedRef.current) {
      return;
    }
    finishedRef.current = true;
    setRemainingTime(0);
    setIsCompleted(true);
    setIsRunning(false);
    completedCallbackRef.current?.();
  }, []);

  // Restart a run from the current position (resume, reset)
  const startRun = useCallback(() => {
    finishedRef.current = false;
    wallClockStartRef.current = Date.now();
    setRunId((id) => id + 1);
    setIsRunning(true);
  }, []);

  // Initialize duration when parameters change
  useEffect(() => {
    if (!mounted) {
      return;
    }

    const dur = calculateInitialDuration();
    initialDurationRef.current = dur;
    setRemainingTime(dur);
    finishedRef.current = false;

    if (dur <= 0) {
      // A target already in the past completes at once (A8)
      finishRun();
    } else if (enabled) {
      setIsCompleted(false);
      wallClockStartRef.current = Date.now();
      setIsRunning(true);
    } else {
      setIsCompleted(false);
      setIsRunning(false);
    }
  }, [mounted, calculateInitialDuration, enabled, finishRun]);

  // End of the current run: the target in target mode, the (re)start time plus the
  // time left in duration mode. Read from the system clock, so a throttled tab does not drift
  const getRunEnd = useCallback(
    () => targetTime ?? wallClockStartRef.current + initialDurationRef.current,
    [targetTime]
  );

  // Timer logic: one setTimeout per tick, on a grid of whole intervals
  useEffect(() => {
    if (!mounted || !isRunning || isCompleted) {
      return;
    }

    const interval = effectiveUpdateFrequency;
    const end = getRunEnd();
    // Target mode counts whole intervals before the target; duration mode whole
    // intervals from the (re)start
    const origin = targetTime !== null ? end : wallClockStartRef.current;

    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const schedule = (delay: number) => {
      // An invalid targetDate gives NaN: keep ticking at the interval instead of in a loop
      timeoutId = setTimeout(tick, Number.isFinite(delay) ? delay : interval);
    };

    function tick() {
      const now = Date.now();
      const line = nearestGridLine(now, end, origin, interval);
      const remaining = Math.max(0, end - line);
      if (remaining <= 0) {
        finishRun();
        return;
      }
      setRemainingTime(remaining);

      // The grid line after the one just reported, clamped to the end
      schedule(Math.max(1, Math.min(end, line + interval) - now));
    }

    // The first tick goes to the first grid line after now
    const now = Date.now();
    const firstLine = origin + (Math.floor((now - origin) / interval) + 1) * interval;
    schedule(Math.max(0, Math.min(end, firstLine) - now));

    return () => clearTimeout(timeoutId);
    // calculateInitialDuration and enabled: the initialisation effect restarts a running
    // countdown with new options without bumping runId (a bump there would re-render forever
    // with a target created during render, as in new Date(Date.now() + 60_000))
  }, [
    mounted,
    isRunning,
    isCompleted,
    effectiveUpdateFrequency,
    runId,
    calculateInitialDuration,
    enabled,
    getRunEnd,
    targetTime,
    finishRun,
  ]);

  // Control functions
  const pause = useCallback(() => {
    if (!isRunning) {
      return;
    }
    // Show the exact time left, and keep it so a duration countdown resumes from it
    const remaining = Math.max(0, getRunEnd() - Date.now());
    if (remaining <= 0) {
      // The end has passed and its tick has not run yet (a throttled tab): complete now
      finishRun();
      return;
    }
    setIsRunning(false);
    if (targetTime === null) {
      initialDurationRef.current = remaining;
    }
    setRemainingTime(remaining);
  }, [isRunning, getRunEnd, targetTime, finishRun]);

  const resume = useCallback(() => {
    if (!mounted || isCompleted || remainingTime <= 0) {
      return;
    }
    startRun();
  }, [mounted, isCompleted, remainingTime, startRun]);

  const reset = useCallback(() => {
    finishedRef.current = false;
    setIsRunning(false);
    setIsCompleted(false);
    const dur = calculateInitialDuration();
    initialDurationRef.current = dur;
    setRemainingTime(dur);
    wallClockStartRef.current = Date.now();

    // Restore initial enabled state
    if (initialEnabledRef.current && dur > 0) {
      startRun();
    }
  }, [calculateInitialDuration, startRun]);

  // Helper to build zeroed return value
  const buildZeroResult = (completed: boolean, running: boolean): ClockCountDownData => ({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    milliseconds: 0,
    totalMilliseconds: 0,
    isCompleted: completed,
    isRunning: running,
    formattedDays: padDays ? '00' : '0',
    formattedHours: padHours ? '00' : '0',
    formattedMinutes: padMinutes ? '00' : '0',
    formattedSeconds: padSeconds ? '00' : '0',
    pause: completed ? () => {} : pause,
    resume: completed ? () => {} : resume,
    start: completed ? () => {} : resume,
    reset,
  });

  // Return static values during SSR
  if (!mounted) {
    return buildZeroResult(false, false);
  }

  // Handle completed state
  if (isCompleted || remainingTime <= 0) {
    return buildZeroResult(true, false);
  }

  // Calculate time components from remaining time, rounded up to a whole second with roundUp
  const dur = dayjs.duration(roundUp ? Math.ceil(remainingTime / 1000) * 1000 : remainingTime);
  const remainingDays = Math.floor(dur.asDays());
  const remainingHours = Math.floor(dur.asHours()) % 24;
  const remainingMinutes = dur.minutes();
  const remainingSecondsCount = dur.seconds();
  const remainingMilliseconds = Math.floor(remainingTime % 1000);

  const formattedDays = padDays
    ? remainingDays.toString().padStart(2, '0')
    : remainingDays.toString();
  const formattedHours = padHours
    ? remainingHours.toString().padStart(2, '0')
    : remainingHours.toString();
  const formattedMinutes = padMinutes
    ? remainingMinutes.toString().padStart(2, '0')
    : remainingMinutes.toString();
  const formattedSeconds = padSeconds
    ? remainingSecondsCount.toString().padStart(2, '0')
    : remainingSecondsCount.toString();

  return {
    days: remainingDays,
    hours: remainingHours,
    minutes: remainingMinutes,
    seconds: remainingSecondsCount,
    milliseconds: remainingMilliseconds,
    totalMilliseconds: remainingTime,
    isCompleted: false,
    isRunning,
    formattedDays,
    formattedHours,
    formattedMinutes,
    formattedSeconds,
    pause,
    resume,
    start: resume,
    reset,
  };
}
