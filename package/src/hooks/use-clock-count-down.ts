import { useIsomorphicEffect } from '@mantine/hooks';
import dayjs from 'dayjs';
import duration from 'dayjs/plugin/duration.js';
import { useCallback, useEffect, useInsertionEffect, useRef, useState } from 'react';
import { formatCountDown } from './format-count-down';

dayjs.extend(duration);

/**
 * Options for configuring the `useClockCountDown` hook.
 */
export interface UseClockCountDownOptions {
  /**
   * Whether the countdown runs. At mount, `true` starts it at once and `false` waits for
   * `start()`; after mount, changing it pauses and resumes the countdown, which keeps its place.
   */
  enabled?: boolean;
  /**
   * @deprecated Has no effect: a target is the same instant and a duration the same length in
   * every timezone. A date string without an offset is read in the runtime's local timezone.
   */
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
  /**
   * Target date for the countdown: a `Date`, a date string or a timestamp in milliseconds.
   * An invalid date gives zero values, and the countdown neither runs nor completes until it
   * becomes valid.
   */
  targetDate?: Date | string | number;
  /** Number of hours to count down from current time. */
  hours?: number;
  /** Number of minutes to count down from current time. */
  minutes?: number;
  /** Number of seconds to count down from current time. */
  seconds?: number;
  /** Callback function called when countdown reaches zero. */
  onCountDownCompleted?: () => void;
  /**
   * Called on every tick with the time left in milliseconds, the value returned as
   * `totalMilliseconds`. The tick that reaches zero calls it with `0` before
   * `onCountDownCompleted`; a `reset()` called there starts a new run, and the run it replaces
   * does not complete. Not called on mount, while paused or after completion.
   */
  onTick?: (totalMilliseconds: number) => void;
  /**
   * Round `days`, `hours`, `minutes`, `seconds` and the `formatted*` strings up to the next
   * whole second, so the display starts at the full duration and shows zero only on completion.
   * `totalMilliseconds` and `milliseconds` stay exact. Rounds down when `false`.
   */
  roundUp?: boolean;
  /**
   * With `true`, `start()` on a finished duration countdown runs it again from the configured
   * duration, and its completion callback fires again at the new end. `resume()` still does
   * nothing once finished, and a target already past stays finished.
   */
  restartOnStart?: boolean;
  /**
   * Format of `formatted`, with dayjs-style tokens: `D`, `H`, `m` and `s` for days, hours,
   * minutes and seconds, `S`, `SS` and `SSS` for tenths, hundredths and milliseconds, and text in
   * square brackets kept as written. The number of letters sets the zero padding, and a unit
   * missing from the format rolls into the next smaller one shown, so `mm:ss` shows 62 minutes
   * as `62:00`. Defaults to `'HH:mm:ss'`.
   */
  format?: string;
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
  /**
   * The time left in `format`, rounded as the other fields are (down, or up with `roundUp`);
   * exact when the format shows fractions of a second.
   */
  formatted: string;
  /** Pause/stop the countdown */
  pause: () => void;
  /** Resume the countdown from current position */
  resume: () => void;
  /**
   * Start the countdown, or resume it from where it stopped. With `restartOnStart`, run a finished
   * duration countdown again from the configured duration
   */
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
 * The configured duration in whole milliseconds, one hour when none is set. A duration needs no
 * clock reading, so `seconds: 5` starts at exactly 5000 ms; whole milliseconds, so `hours: 1.1`
 * does not leave a fraction that roundUp turns into a second
 */
function getDurationMs(hours: number, minutes: number, seconds: number) {
  // A value that is not a finite number counts as zero
  const h = Number.isFinite(hours) ? Math.max(0, hours) : 0;
  const m = Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
  const s = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return h === 0 && m === 0 && s === 0
    ? 3_600_000
    : Math.round(h * 3_600_000 + m * 60_000 + s * 1000);
}

/**
 * `useClockCountDown` is a React hook that provides real-time countdown data.
 *
 * This hook allows you to create a countdown timer to a specific date or time duration.
 * You can specify either a target date or a duration (hours, minutes, seconds) from the current time.
 * The hook returns an object containing detailed countdown information and supports update
 * frequency and rounding options.
 *
 * @param {UseClockCountDownOptions} options - Configuration options for the countdown.
 * @returns {ClockCountDownData} An object containing the current countdown data.
 *
 * @example
 * // Countdown to next 1 January, computed once so the target is never in the past
 * const [newYear] = useState(() => new Date(new Date().getFullYear() + 1, 0, 1));
 * const { days, hours, minutes, seconds, isCompleted } = useClockCountDown({
 *   targetDate: newYear,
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
  onTick,
  roundUp = false,
  restartOnStart = false,
  format = 'HH:mm:ss',
}: UseClockCountDownOptions): ClockCountDownData {
  // Clamp updateFrequency to minimum 16ms, fallback to 1000ms for non-finite values
  const interval = Number.isFinite(updateFrequency) ? Math.max(16, updateFrequency) : 1000;

  // What the countdown counts: the target as a timestamp (NaN when invalid), so a new Date for
  // the same instant changes nothing, or the duration. A change of either starts a new run
  const targetTime =
    targetDate !== undefined && targetDate !== null ? dayjs(targetDate).valueOf() : null;
  const durationMs = getDurationMs(hours, minutes, seconds);
  const runKey = String(targetTime ?? `${durationMs}ms`);

  // A duration needs no clock, so the server and the first client render already show it; the
  // time left until a target is set before the first paint, by the effect below
  const initialValue = targetTime !== null ? 0 : durationMs;
  const [remainingTime, setRemainingTime] = useState(initialValue);
  const [isRunning, setIsRunning] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  // Bumped by every (re)start, so the timer re-aligns its grid even when isRunning stays true
  const [runId, setRunId] = useState(0);

  // The run, kept in refs so the controls and the timer always read its current state
  const remainingRef = useRef(initialValue);
  const runningRef = useRef(false);
  const completedRef = useRef(false); // The run has ended and its callback has fired
  const endRef = useRef(0); // End of the run while running
  // Grid origin while running: the target in target mode, the (re)start in duration mode
  const originRef = useRef(0);
  const runKeyRef = useRef<string | null>(null); // The key of the current run
  // Bumped by every start and reset, so a tick can tell that its run has been replaced
  const runRef = useRef(0);
  const enabledRef = useRef(enabled); // The enabled value last applied
  // The latest options and callbacks: a new function on every render never restarts the timer
  const latest = {
    targetTime,
    durationMs,
    enabled,
    restartOnStart,
    onCountDownCompleted,
    onTick,
  };
  const latestRef = useRef(latest);
  // Updated on commit, not during render: a render that never commits (a transition that
  // suspends) must not hand its callbacks to the running timer. An insertion effect, since React
  // runs every insertion effect of a commit before any layout effect, descendants' included, so
  // a control called from any layout effect reads the options being committed. It does not run
  // on the server, where the initial value of the ref serves the first render
  useInsertionEffect(() => {
    latestRef.current = latest;
  });

  // The functions below read and write the run through refs and state setters, so the version
  // created by any render behaves the same
  const show = (value: number) => {
    remainingRef.current = value;
    setRemainingTime(value);
  };

  const setRunning = (value: boolean) => {
    runningRef.current = value;
    setIsRunning(value);
  };

  const setCompleted = (value: boolean) => {
    completedRef.current = value;
    setIsCompleted(value);
  };

  // End the run at zero and tell the consumer, once per run: the callback may call pause()
  // before React commits, and must not complete the run again
  const finish = () => {
    if (completedRef.current) {
      return;
    }
    setRunning(false);
    show(0);
    setCompleted(true);
    latestRef.current.onCountDownCompleted?.();
  };

  // Run from the current position: against the target, or for the time shown in duration mode.
  // The end is read from the system clock, so a throttled tab does not drift
  const begin = () => {
    const now = Date.now();
    const { targetTime: target } = latestRef.current;
    if (target !== null) {
      if (Number.isNaN(target)) {
        // An invalid target never runs
        return;
      }
      if (target <= now) {
        finish();
        return;
      }
      endRef.current = target;
      originRef.current = target;
      show(target - now);
    } else {
      endRef.current = now + remainingRef.current;
      originRef.current = now;
    }
    runRef.current += 1;
    setRunning(true);
    setRunId((id) => id + 1);
  };

  // Back to the start of the run: the full duration or the time left until the target, running
  // when enabled. A target already in the past completes at once
  const initialise = () => {
    const { targetTime: target, durationMs: duration, enabled: run } = latestRef.current;
    runRef.current += 1;
    setRunning(false);
    if (Number.isNaN(target)) {
      // An invalid target shows zero, and neither runs nor completes until it becomes valid
      setCompleted(false);
      show(0);
      return;
    }
    const startValue = target !== null ? target - Date.now() : duration;
    if (startValue <= 0) {
      finish();
      return;
    }
    setCompleted(false);
    show(startValue);
    if (run) {
      begin();
    }
  };

  // A new run on mount and when the target or the duration changes, before the browser paints.
  // The key outlives React Activity hiding and showing the component, so a run shown again keeps
  // its place
  useIsomorphicEffect(() => {
    if (runKeyRef.current === runKey) {
      return;
    }
    runKeyRef.current = runKey;
    completedRef.current = false;
    initialise();
  }, [runKey]);

  // Timer logic: one setTimeout per tick, on a grid of whole intervals. Target mode counts whole
  // intervals before the target; duration mode whole intervals from the (re)start
  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }

    const end = endRef.current;
    const origin = originRef.current;
    const run = runRef.current;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    // Paused, restarted or reset since this timer started, by a control or by a callback
    const replaced = () => !runningRef.current || runRef.current !== run;

    function tick() {
      if (replaced()) {
        return;
      }
      const now = Date.now();
      const line = nearestGridLine(now, end, origin, interval);
      const remaining = end - line;
      if (remaining > 0) {
        show(remaining);
        // The grid line after the one just reported, clamped to the end
        timeoutId = setTimeout(tick, Math.max(1, Math.min(end, line + interval) - now));
      }
      try {
        latestRef.current.onTick?.(remaining);
      } finally {
        // The tick that completes stops the timer, even when onTick throws, unless onTick has
        // already replaced the run: a reset() there starts a new run, which this tick must not end
        if (remaining <= 0 && !replaced()) {
          finish();
        }
      }
    }

    // A run shown again by React Activity has missed its ticks: report where it is at once.
    // Otherwise the first tick goes to the first grid line after now
    const now = Date.now();
    const lastLine = origin + Math.floor((now - origin) / interval) * interval;
    if (end - lastLine < remainingRef.current) {
      tick();
    } else {
      timeoutId = setTimeout(tick, Math.max(0, Math.min(end, lastLine + interval) - now));
    }

    return () => clearTimeout(timeoutId);
  }, [isRunning, interval, runId]);

  // Control functions: stable, they read the run from refs
  const pause = useCallback(() => {
    if (!runningRef.current) {
      return;
    }
    // Show the exact time left, and keep it so a duration countdown resumes from it
    const remaining = endRef.current - Date.now();
    if (remaining <= 0) {
      // The end has passed and its tick has not run yet (a throttled tab): complete now
      finish();
      return;
    }
    setRunning(false);
    show(remaining);
  }, []);

  const resume = useCallback(() => {
    if (runningRef.current || completedRef.current) {
      return;
    }
    begin();
  }, []);

  const start = useCallback(() => {
    const { restartOnStart: restart, targetTime: target, durationMs: duration } = latestRef.current;
    if (restart && completedRef.current && target === null) {
      // A new run of a finished duration countdown, which may be asked for by its own callback
      setCompleted(false);
      show(duration);
    }
    resume();
  }, []);

  // Back to the start, running when enabled is true now
  const reset = useCallback(() => initialise(), []);

  // After mount, enabled pauses and resumes the run, which keeps its place
  useIsomorphicEffect(() => {
    if (enabledRef.current === enabled) {
      return;
    }
    enabledRef.current = enabled;
    if (enabled) {
      resume();
    } else {
      pause();
    }
  }, [enabled]);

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
    isCompleted,
    isRunning,
    formattedDays,
    formattedHours,
    formattedMinutes,
    formattedSeconds,
    formatted: formatCountDown(remainingTime, format, roundUp),
    pause,
    resume,
    start,
    reset,
  };
}
