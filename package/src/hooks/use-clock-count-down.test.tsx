import { act, render, renderHook } from '@testing-library/react';
import React, {
  Activity,
  startTransition,
  Suspense,
  use,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
// The Node build: the browser one needs MessageChannel, which jsdom lacks
import { renderToString } from 'react-dom/server.node';
import { useClockCountDown, type UseClockCountDownOptions } from './use-clock-count-down';

type Countdown = ReturnType<typeof useClockCountDown>;

// Renders the hook inside React's Activity, which keeps a hidden subtree's state but cleans up
// its effects, and runs them again when the subtree is shown
function renderInActivity(options: UseClockCountDownOptions) {
  const result = { current: null as unknown as Countdown };

  function Probe() {
    result.current = useClockCountDown(options);
    return null;
  }

  const view = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <Probe />
    </Activity>
  );
  const utils = render(view('visible'));

  return {
    result,
    setMode: (mode: 'visible' | 'hidden') => act(() => utils.rerender(view(mode))),
  };
}

describe('useClockCountDown', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-06-15T12:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // Helper: advance timers to trigger mount effect and state updates
  const advanceToMounted = () => {
    act(() => {
      jest.advanceTimersByTime(100);
    });
  };

  // --- Basic duration-based ---

  it('initializes with duration-based countdown', () => {
    const { result } = renderHook(() => useClockCountDown({ hours: 2, minutes: 30, seconds: 15 }));
    advanceToMounted();

    expect(result.current.isRunning).toBe(true);
    expect(result.current.isCompleted).toBe(false);
    expect(result.current.totalMilliseconds).toBeGreaterThan(0);
  });

  it('defaults to 1 hour when no duration specified', () => {
    const { result } = renderHook(() => useClockCountDown({}));
    advanceToMounted();

    // Default is 1 hour = 3600000ms (approximately, accounting for timer ticks)
    expect(result.current.isRunning).toBe(true);
    expect(result.current.isCompleted).toBe(false);
    expect(result.current.hours).toBeLessThanOrEqual(1);
    expect(result.current.totalMilliseconds).toBeGreaterThan(0);
    expect(result.current.totalMilliseconds).toBeLessThanOrEqual(3600000);
  });

  // --- Target date ---

  it('initializes with targetDate countdown', () => {
    // Target 1 hour from now
    const target = new Date('2024-06-15T13:00:00.000Z');
    const { result } = renderHook(() => useClockCountDown({ targetDate: target }));
    advanceToMounted();

    expect(result.current.isRunning).toBe(true);
    expect(result.current.isCompleted).toBe(false);
    expect(result.current.totalMilliseconds).toBeGreaterThan(0);
  });

  it('fires onCountDownCompleted immediately for past targetDate', () => {
    const onCompleted = jest.fn();
    const pastDate = new Date('2024-06-14T12:00:00.000Z'); // yesterday

    renderHook(() =>
      useClockCountDown({
        targetDate: pastDate,
        onCountDownCompleted: onCompleted,
      })
    );
    advanceToMounted();

    expect(onCompleted).toHaveBeenCalled();
  });

  // --- Return type ---

  it('returns days, hours, minutes, seconds as numbers', () => {
    const { result } = renderHook(() => useClockCountDown({ hours: 1 }));
    advanceToMounted();

    expect(typeof result.current.days).toBe('number');
    expect(typeof result.current.hours).toBe('number');
    expect(typeof result.current.minutes).toBe('number');
    expect(typeof result.current.seconds).toBe('number');
    expect(typeof result.current.milliseconds).toBe('number');
    expect(typeof result.current.totalMilliseconds).toBe('number');
  });

  it('returns formatted strings with padding', () => {
    const { result } = renderHook(() =>
      useClockCountDown({
        hours: 1,
        padDays: true,
        padHours: true,
        padMinutes: true,
        padSeconds: true,
      })
    );
    advanceToMounted();

    expect(typeof result.current.formattedDays).toBe('string');
    expect(typeof result.current.formattedHours).toBe('string');
    expect(typeof result.current.formattedMinutes).toBe('string');
    expect(typeof result.current.formattedSeconds).toBe('string');
  });

  it('does not return amPm, isLeap, week, year, month', () => {
    const { result } = renderHook(() => useClockCountDown({ hours: 1 }));
    advanceToMounted();

    expect((result.current as any).amPm).toBeUndefined();
    expect((result.current as any).isLeap).toBeUndefined();
    expect((result.current as any).week).toBeUndefined();
    expect((result.current as any).year).toBeUndefined();
    expect((result.current as any).month).toBeUndefined();
  });

  it('returns the control functions', () => {
    const { result } = renderHook(() => useClockCountDown({ hours: 1 }));
    advanceToMounted();

    expect(typeof result.current.start).toBe('function');
    expect(typeof result.current.pause).toBe('function');
    expect(typeof result.current.resume).toBe('function');
    expect(typeof result.current.reset).toBe('function');
  });

  // --- Lifecycle ---

  it('auto-starts when enabled is true', () => {
    const { result } = renderHook(() => useClockCountDown({ enabled: true, hours: 1 }));
    advanceToMounted();

    expect(result.current.isRunning).toBe(true);
    expect(result.current.isCompleted).toBe(false);
  });

  it('stays paused when enabled is false', () => {
    const { result } = renderHook(() => useClockCountDown({ enabled: false, hours: 1 }));
    advanceToMounted();

    expect(result.current.isRunning).toBe(false);
    expect(result.current.isCompleted).toBe(false);
    expect(result.current.totalMilliseconds).toBeGreaterThan(0);
  });

  it('can pause, resume, and reset', () => {
    const { result } = renderHook(() => useClockCountDown({ enabled: true, hours: 1 }));
    advanceToMounted();

    expect(result.current.isRunning).toBe(true);

    // Pause
    act(() => {
      result.current.pause();
    });
    expect(result.current.isRunning).toBe(false);

    // Resume
    act(() => {
      result.current.resume();
    });
    expect(result.current.isRunning).toBe(true);

    // Pause again then reset
    act(() => {
      result.current.pause();
    });
    act(() => {
      result.current.reset();
    });
    // Reset restores initial enabled state (true), so it should restart
    expect(result.current.isRunning).toBe(true);
    expect(result.current.isCompleted).toBe(false);
  });

  // --- Completion ---

  it('sets isCompleted when countdown reaches zero', () => {
    // Use a short countdown: 1 second
    const { result } = renderHook(() => useClockCountDown({ seconds: 1, updateFrequency: 100 }));
    advanceToMounted();

    expect(result.current.isCompleted).toBe(false);

    // Advance past the countdown duration
    act(() => {
      jest.advanceTimersByTime(1500);
    });

    expect(result.current.isCompleted).toBe(true);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.totalMilliseconds).toBe(0);
  });

  it('calls onCountDownCompleted callback', () => {
    const onCompleted = jest.fn();

    const { result } = renderHook(() =>
      useClockCountDown({
        seconds: 1,
        updateFrequency: 100,
        onCountDownCompleted: onCompleted,
      })
    );
    advanceToMounted();

    // Advance past countdown
    act(() => {
      jest.advanceTimersByTime(1500);
    });

    expect(onCompleted).toHaveBeenCalled();
    expect(result.current.isCompleted).toBe(true);
  });

  // --- SSR / initial state ---

  it('returns zeroed values when completed', () => {
    // Use a past target date so countdown completes immediately
    const pastDate = new Date('2024-06-14T00:00:00.000Z');
    const { result } = renderHook(() => useClockCountDown({ targetDate: pastDate }));
    advanceToMounted();

    // Completed countdown should return all zeros
    expect(result.current.days).toBe(0);
    expect(result.current.hours).toBe(0);
    expect(result.current.minutes).toBe(0);
    expect(result.current.seconds).toBe(0);
    expect(result.current.milliseconds).toBe(0);
    expect(result.current.totalMilliseconds).toBe(0);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.isCompleted).toBe(true);
  });

  // --- Drift ---

  it('uses wall-clock calculation for duration mode', () => {
    const { result } = renderHook(() => useClockCountDown({ minutes: 10, updateFrequency: 1000 }));
    advanceToMounted();

    const initialMs = result.current.totalMilliseconds;
    expect(initialMs).toBeGreaterThan(0);

    // Advance by 5 seconds
    act(() => {
      jest.advanceTimersByTime(5000);
    });

    // Remaining time should have decreased by approximately 5 seconds
    const afterMs = result.current.totalMilliseconds;
    // Allow some tolerance since wall clock is used
    expect(afterMs).toBeLessThan(initialMs);
    expect(initialMs - afterMs).toBeGreaterThanOrEqual(4000);
    expect(initialMs - afterMs).toBeLessThanOrEqual(6000);
  });

  // --- updateFrequency validation ---

  it('clamps updateFrequency to minimum 16ms', () => {
    const { result } = renderHook(() => useClockCountDown({ hours: 1, updateFrequency: 5 }));
    advanceToMounted();

    // Should still function correctly
    expect(result.current.isRunning).toBe(true);
    expect(result.current.totalMilliseconds).toBeGreaterThan(0);
  });

  // --- Cleanup ---

  it('leaves no timer behind on unmount', () => {
    const { unmount } = renderHook(() => useClockCountDown({ hours: 1 }));
    advanceToMounted();
    expect(jest.getTimerCount()).toBeGreaterThan(0);

    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  // --- Ticks on a grid of whole intervals (#56) ---

  // Renders the hook and records each new value it shows while running
  const record = (
    options: Parameters<typeof useClockCountDown>[0],
    pick: (countdown: Countdown) => number = (countdown) => countdown.seconds
  ) => {
    const shown: number[] = [];
    const hook = renderHook(() => {
      const countdown = useClockCountDown(options);
      if (countdown.isRunning && shown[shown.length - 1] !== pick(countdown)) {
        shown.push(pick(countdown));
      }
      return countdown;
    });
    return { shown, ...hook };
  };

  const advance = (ms: number) =>
    act(() => {
      jest.advanceTimersByTime(ms);
    });

  // One act per step: React renders the updates of one act together, so a single long
  // act would show only its last value
  const advanceInSteps = (step: number, total: number) => {
    for (let elapsed = 0; elapsed < total; elapsed += step) {
      advance(step);
    }
  };

  it('starts a duration at its full length, from a single clock reading', () => {
    const realNow = Date.now;
    let calls = 0;
    const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => realNow() + ++calls);

    const { result } = renderHook(() => useClockCountDown({ seconds: 5 }));
    expect(result.current.isRunning).toBe(true);
    expect(result.current.totalMilliseconds).toBe(5000);
    expect(result.current.seconds).toBe(5);
    nowSpy.mockRestore();
  });

  it('shows every second when each tick runs a few milliseconds late', () => {
    const onCompleted = jest.fn();
    const { shown, result } = record({ seconds: 5, onCountDownCompleted: onCompleted });

    // Every timer from here on sees the clock 3 ms past its due time
    jest.setSystemTime(Date.now() + 3);
    advanceInSteps(1000, 6000);

    expect(shown).toEqual([5, 4, 3, 2, 1]);
    expect(result.current.seconds).toBe(0);
    expect(result.current.isCompleted).toBe(true);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('aligns target-mode ticks to whole seconds before the target', () => {
    const onCompleted = jest.fn();
    const { shown, result } = record(
      { targetDate: new Date(Date.now() + 3400), onCountDownCompleted: onCompleted },
      (countdown) => countdown.totalMilliseconds
    );

    expect(result.current.totalMilliseconds).toBe(3400);
    expect(result.current.seconds).toBe(3);

    const at = (ms: number) => {
      advance(ms);
      return result.current.totalMilliseconds;
    };

    expect(at(399)).toBe(3400);
    expect(at(1)).toBe(3000); // +400
    expect(at(1000)).toBe(2000); // +1400
    expect(at(1000)).toBe(1000); // +2400
    expect(at(999)).toBe(1000); // +3399
    expect(onCompleted).not.toHaveBeenCalled();
    expect(at(1)).toBe(0); // +3400
    expect(onCompleted).toHaveBeenCalledTimes(1);
    expect(result.current.isCompleted).toBe(true);
    expect(shown).toEqual([3400, 3000, 2000, 1000]);
  });

  it('reports the next grid value after a tick more than half an interval late, never one twice', () => {
    const { shown } = record({ seconds: 5 }, (countdown) => countdown.totalMilliseconds);

    // The first tick runs 600 ms late
    jest.setSystemTime(Date.now() + 600);
    advance(1000);
    expect(shown).toEqual([5000, 3000]);

    advanceInSteps(1000, 5000);
    expect(shown).toEqual([5000, 3000, 2000, 1000]);
  });

  it('does not complete early when the last tick before the end runs late', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({ seconds: 2, onCountDownCompleted: onCompleted })
    );

    // The tick due at +1000 runs at +1600, 400 ms before the end
    jest.setSystemTime(Date.now() + 600);
    advance(1000);
    expect(result.current.totalMilliseconds).toBe(1000);
    expect(onCompleted).not.toHaveBeenCalled();

    advance(400);
    expect(result.current.isCompleted).toBe(true);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('calls onCountDownCompleted once when one step jumps past the end', () => {
    const onCompleted = jest.fn();
    renderHook(() => useClockCountDown({ seconds: 2, onCountDownCompleted: onCompleted }));

    advance(5000);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('shows the exact time left while paused and resumes on its own grid (#65)', () => {
    const { result } = renderHook(() => useClockCountDown({ seconds: 10 }));

    advance(2500);
    act(() => {
      result.current.pause();
    });
    expect(result.current.isRunning).toBe(false);
    expect(result.current.totalMilliseconds).toBe(7500);
    expect(result.current.seconds).toBe(7);

    advance(3000);
    expect(result.current.totalMilliseconds).toBe(7500);

    act(() => {
      result.current.resume();
    });
    advance(1000);
    expect(result.current.totalMilliseconds).toBe(6500);
    expect(result.current.seconds).toBe(6);
  });

  it('completes when paused after the end, before the late tick runs', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({ seconds: 2, onCountDownCompleted: onCompleted })
    );

    // The clock passes the end while the tick is still waiting (a throttled tab)
    jest.setSystemTime(Date.now() + 2100);
    act(() => {
      result.current.pause();
    });
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.totalMilliseconds).toBe(0);
    expect(onCompleted).toHaveBeenCalledTimes(1);

    advance(5000);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('completes once when the completion callback pauses the countdown', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({ seconds: 2, onCountDownCompleted: () => onCompleted() })
    );
    // The callback stops the countdown, as a group of timers would
    onCompleted.mockImplementation(() => result.current.pause());

    advance(2000);
    expect(onCompleted).toHaveBeenCalledTimes(1);
    expect(result.current.isCompleted).toBe(true);

    jest.setSystemTime(Date.now() + 2100);
    act(() => {
      result.current.pause();
    });
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('completes once when a late pause runs the callback, which pauses again', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({ seconds: 2, onCountDownCompleted: () => onCompleted() })
    );
    onCompleted.mockImplementation(() => result.current.pause());

    jest.setSystemTime(Date.now() + 2100);
    act(() => {
      result.current.pause();
    });
    expect(onCompleted).toHaveBeenCalledTimes(1);
    expect(result.current.isCompleted).toBe(true);
  });

  it('completes again after a reset', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({ seconds: 1, onCountDownCompleted: onCompleted })
    );
    advance(1000);
    expect(onCompleted).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.reset();
    });
    advance(1000);
    expect(onCompleted).toHaveBeenCalledTimes(2);
  });

  it('keeps fractional durations to whole milliseconds', () => {
    const { result } = renderHook(() => useClockCountDown({ hours: 1.1, roundUp: true }));
    expect(result.current.totalMilliseconds).toBe(3_960_000);
    expect([result.current.hours, result.current.minutes, result.current.seconds]).toEqual([
      1, 6, 0,
    ]);
  });

  it('ignores pause while not running', () => {
    const { result } = renderHook(() => useClockCountDown({ enabled: false, seconds: 10 }));
    advance(3000);
    act(() => {
      result.current.pause();
    });
    act(() => {
      result.current.start();
    });
    expect(result.current.totalMilliseconds).toBe(10000);

    advance(1000);
    expect(result.current.isRunning).toBe(true);
    expect(result.current.totalMilliseconds).toBe(9000);
  });

  it('re-aligns its grid when reset while running', () => {
    const { result } = renderHook(() => useClockCountDown({ seconds: 5 }));

    advance(1500);
    act(() => {
      result.current.reset();
    });
    expect(result.current.isRunning).toBe(true);
    expect(result.current.totalMilliseconds).toBe(5000);

    advance(500);
    expect(result.current.totalMilliseconds).toBe(5000);
    advance(500);
    expect(result.current.totalMilliseconds).toBe(4000);
  });

  // --- roundUp ---

  it('rounds down by default', () => {
    const { result } = renderHook(() =>
      useClockCountDown({ targetDate: new Date(Date.now() + 3400) })
    );
    expect(result.current.seconds).toBe(3);
    expect(result.current.formattedSeconds).toBe('3');
  });

  it('rounds the display up to the next whole second with roundUp', () => {
    const { result } = renderHook(() =>
      useClockCountDown({
        targetDate: new Date(Date.now() + 3400),
        roundUp: true,
        padSeconds: true,
      })
    );
    expect(result.current.seconds).toBe(4);
    expect(result.current.formattedSeconds).toBe('04');
    expect(result.current.totalMilliseconds).toBe(3400);
    expect(result.current.milliseconds).toBe(400);
  });

  it('carries a rounded-up second into the minutes', () => {
    const { result } = renderHook(() =>
      useClockCountDown({ targetDate: new Date(Date.now() + 59_500), roundUp: true })
    );
    expect(result.current.minutes).toBe(1);
    expect(result.current.seconds).toBe(0);
  });

  it('never shows 0 while running with roundUp and sub-second updates', () => {
    const { shown, result } = record({ seconds: 5, updateFrequency: 250, roundUp: true });

    advanceInSteps(250, 6000);

    expect(shown).toEqual([5, 4, 3, 2, 1]);
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.seconds).toBe(0);
  });

  it('shows 0 for the last second with sub-second updates by default', () => {
    const { shown } = record({ seconds: 2, updateFrequency: 250 });

    advanceInSteps(250, 3000);

    expect(shown).toEqual([2, 1, 0]);
  });

  // --- One run model (#67): edge cases ported from Mantine 9.9's useCountdown ---

  it('ignores repeated start calls while running', () => {
    const { result } = renderHook(() => useClockCountDown({ seconds: 5, enabled: false }));

    act(() => result.current.start());
    advance(2000);
    expect(result.current.totalMilliseconds).toBe(3000);

    act(() => result.current.start());
    advance(1000);
    expect(result.current.totalMilliseconds).toBe(2000);
  });

  it('completes at once when the target moves into the past while running', () => {
    const onCompleted = jest.fn();
    const { result, rerender } = renderHook(
      ({ targetDate }: { targetDate: Date }) =>
        useClockCountDown({ targetDate, onCountDownCompleted: onCompleted }),
      { initialProps: { targetDate: new Date(Date.now() + 5000) } }
    );
    expect(result.current.isRunning).toBe(true);

    act(() => rerender({ targetDate: new Date(Date.now() - 1000) }));
    expect(result.current.totalMilliseconds).toBe(0);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.isCompleted).toBe(true);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('reports a single snapped tick after a large clock jump', () => {
    const onCompleted = jest.fn();
    const { shown } = record(
      { targetDate: Date.now() + 10_000, onCountDownCompleted: onCompleted },
      (countdown) => countdown.totalMilliseconds
    );

    const realNow = Date.now.bind(Date);
    const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => realNow() + 6004);

    advance(1000);
    expect(shown).toEqual([10_000, 3000]);

    advanceInSteps(1000, 3000);
    expect(shown).toEqual([10_000, 3000, 2000, 1000]);
    expect(onCompleted).toHaveBeenCalledTimes(1);
    nowSpy.mockRestore();
  });

  it('clamps the last tick to the end of the countdown', () => {
    const onCompleted = jest.fn();
    const { shown, result } = record(
      { seconds: 2.5, onCountDownCompleted: onCompleted },
      (countdown) => countdown.totalMilliseconds
    );

    advanceInSteps(1000, 2000);
    expect(result.current.totalMilliseconds).toBe(500);
    expect(onCompleted).not.toHaveBeenCalled();

    advance(500);
    expect(result.current.totalMilliseconds).toBe(0);
    expect(onCompleted).toHaveBeenCalledTimes(1);
    expect(shown).toEqual([2500, 1500, 500]);
  });

  it('stops ticking and never completes after unmount', () => {
    const onCompleted = jest.fn();
    const { unmount } = renderHook(() =>
      useClockCountDown({ seconds: 2, onCountDownCompleted: onCompleted })
    );
    advance(1000);

    unmount();
    advance(3000);
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it('keeps the same pause, resume, start and reset functions across ticks', () => {
    const { result } = renderHook(() => useClockCountDown({ seconds: 5 }));
    const first = result.current;

    advance(2000);
    expect(result.current.pause).toBe(first.pause);
    expect(result.current.resume).toBe(first.resume);
    expect(result.current.start).toBe(first.start);
    expect(result.current.reset).toBe(first.reset);
  });

  // --- A Date created during render (#62) ---

  it('pauses and starts a target created during render', () => {
    const target = Date.now() + 10_000;
    const { result } = renderHook(() => useClockCountDown({ targetDate: new Date(target) }));

    advance(1000);
    act(() => result.current.pause());
    expect(result.current.isRunning).toBe(false);
    expect(result.current.totalMilliseconds).toBe(9000);

    advance(2000);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.totalMilliseconds).toBe(9000);
  });

  it('starts a disabled target created during render', () => {
    const target = Date.now() + 10_000;
    const { result } = renderHook(() =>
      useClockCountDown({ targetDate: new Date(target), enabled: false })
    );

    advance(3000);
    act(() => result.current.start());
    expect(result.current.isRunning).toBe(true);
    expect(result.current.totalMilliseconds).toBe(7000);

    advance(1000);
    expect(result.current.totalMilliseconds).toBe(6000);
  });

  it('creates its timer and renders as often with a Date created during render as with a stable one', () => {
    const target = Date.now() + 10_000;
    const stable = new Date(target);

    const measure = (getTarget: () => Date) => {
      jest.setSystemTime(new Date('2024-06-15T12:00:00.000Z'));
      const timeoutSpy = jest.spyOn(global, 'setTimeout');
      const clearSpy = jest.spyOn(global, 'clearTimeout');
      let renders = 0;
      const { unmount } = renderHook(() => {
        renders += 1;
        return useClockCountDown({ targetDate: getTarget() });
      });
      advanceInSteps(1000, 3000);
      const counts = {
        renders,
        timeouts: timeoutSpy.mock.calls.length,
        clears: clearSpy.mock.calls.length,
      };
      unmount();
      timeoutSpy.mockRestore();
      clearSpy.mockRestore();
      return counts;
    };

    const inline = measure(() => new Date(target));
    const memoised = measure(() => stable);
    expect(inline).toEqual(memoised);
    expect(inline.clears).toBe(0);
  });

  it('calls the completion callback once for a past target created during render', () => {
    const onCompleted = jest.fn();
    const target = Date.now() - 1000;
    const { rerender } = renderHook(() =>
      useClockCountDown({ targetDate: new Date(target), onCountDownCompleted: onCompleted })
    );
    expect(onCompleted).toHaveBeenCalledTimes(1);

    rerender();
    rerender();
    rerender();
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('starts a new run when the target changes to another instant', () => {
    const { result, rerender } = renderHook(
      ({ targetDate }: { targetDate: Date }) => useClockCountDown({ targetDate }),
      { initialProps: { targetDate: new Date(Date.now() + 10_000) } }
    );
    advance(2000);
    act(() => result.current.pause());
    expect(result.current.totalMilliseconds).toBe(8000);

    rerender({ targetDate: new Date(Date.now() + 30_000) });
    expect(result.current.isRunning).toBe(true);
    expect(result.current.totalMilliseconds).toBe(30_000);
  });

  // --- React Activity (#61) ---

  it('keeps the end of a running countdown when Activity shows it again', () => {
    const view = renderInActivity({ seconds: 10 });

    advance(2000);
    view.setMode('hidden');
    advance(2000);
    view.setMode('visible');
    expect(view.result.current.isRunning).toBe(true);

    advance(1000);
    expect(view.result.current.totalMilliseconds).toBe(5000);
    expect(view.result.current.isRunning).toBe(true);
  });

  it('shows where a running countdown is as soon as Activity shows it again', () => {
    const view = renderInActivity({ seconds: 10 });

    advance(2000);
    view.setMode('hidden');
    advance(2000);
    view.setMode('visible');
    expect(view.result.current.totalMilliseconds).toBe(6000);
  });

  it('keeps a paused countdown paused when Activity shows it again', () => {
    const view = renderInActivity({ seconds: 5 });

    advance(2000);
    act(() => view.result.current.pause());
    expect(view.result.current.totalMilliseconds).toBe(3000);

    view.setMode('hidden');
    view.setMode('visible');
    expect(view.result.current.isRunning).toBe(false);
    expect(view.result.current.totalMilliseconds).toBe(3000);
  });

  it('keeps a finished countdown finished when Activity shows it again', () => {
    const onCompleted = jest.fn();
    const view = renderInActivity({ seconds: 2, onCountDownCompleted: onCompleted });

    advance(2000);
    expect(onCompleted).toHaveBeenCalledTimes(1);

    view.setMode('hidden');
    view.setMode('visible');
    advance(3000);
    expect(view.result.current.totalMilliseconds).toBe(0);
    expect(view.result.current.isRunning).toBe(false);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('calls the callback of a finished target once when Activity shows it again', () => {
    const onCompleted = jest.fn();
    const view = renderInActivity({
      targetDate: new Date(Date.now() + 2000),
      onCountDownCompleted: onCompleted,
    });

    advance(2000);
    expect(onCompleted).toHaveBeenCalledTimes(1);

    view.setMode('hidden');
    view.setMode('visible');
    advance(1000);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('completes once when its end passes while Activity hides it', () => {
    const onCompleted = jest.fn();
    const view = renderInActivity({ seconds: 2, onCountDownCompleted: onCompleted });

    advance(1000);
    view.setMode('hidden');
    advance(3000);
    view.setMode('visible');
    expect(view.result.current.isCompleted).toBe(true);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  // --- First paint (#60) ---

  it.each([true, false])(
    'never reports isCompleted before the run has ended (enabled: %s)',
    (enabled) => {
      const renders: Array<[number, boolean]> = [];
      const completedEffect: boolean[] = [];
      renderHook(() => {
        const countdown = useClockCountDown({ seconds: 30, enabled });
        renders.push([countdown.totalMilliseconds, countdown.isCompleted]);
        // A consumer effect keyed on isCompleted, as a "time's up" sound would be
        useEffect(() => {
          completedEffect.push(countdown.isCompleted);
        }, [countdown.isCompleted]);
        return countdown;
      });

      expect(renders[0]).toEqual([30_000, false]);
      expect(renders.every(([, completed]) => !completed)).toBe(true);
      expect(completedEffect).toEqual([false]);
    }
  );

  it('renders a duration on the server and hydrates it without a mismatch', () => {
    function Probe() {
      const countdown = useClockCountDown({ seconds: 30 });
      return <span>{`${countdown.totalMilliseconds} ${countdown.isCompleted}`}</span>;
    }

    const html = renderToString(<Probe />);
    expect(html).toBe('<span>30000 false</span>');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const onRecoverableError = jest.fn();
    let root: Root | undefined;

    act(() => {
      root = hydrateRoot(container, <Probe />, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(container.textContent).toBe('30000 false');

    act(() => root?.unmount());
    container.remove();
    consoleError.mockRestore();
  });

  it('renders zero for a target on the server, then the time left once mounted', () => {
    const targetDate = new Date(Date.now() + 30_000);
    function Probe() {
      const countdown = useClockCountDown({ targetDate });
      return <span>{`${countdown.totalMilliseconds} ${countdown.isCompleted}`}</span>;
    }
    expect(renderToString(<Probe />)).toBe('<span>0 false</span>');

    const renders: number[] = [];
    renderHook(() => {
      const countdown = useClockCountDown({ targetDate });
      renders.push(countdown.totalMilliseconds);
      return countdown;
    });
    expect(renders.slice(0, 2)).toEqual([0, 30_000]);
  });

  // --- Timestamp targets and invalid dates (#58) ---

  it('counts down to a timestamp and completes', () => {
    const onCompleted = jest.fn();
    const targetDate = Date.now() + 5000;
    const { result } = renderHook(() =>
      useClockCountDown({ targetDate, onCountDownCompleted: onCompleted })
    );
    expect(result.current.totalMilliseconds).toBe(5000);
    expect(result.current.isRunning).toBe(true);

    advanceInSteps(1000, 5000);
    expect(result.current.isCompleted).toBe(true);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('gives zero values for an invalid date, and neither runs nor completes', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({
        targetDate: 'not a date',
        padDays: true,
        padHours: true,
        onCountDownCompleted: onCompleted,
      })
    );
    const zeros = (countdown: Countdown) => ({
      numbers: [
        countdown.days,
        countdown.hours,
        countdown.minutes,
        countdown.seconds,
        countdown.milliseconds,
        countdown.totalMilliseconds,
      ],
      strings: [
        countdown.formattedDays,
        countdown.formattedHours,
        countdown.formattedMinutes,
        countdown.formattedSeconds,
      ],
      isRunning: countdown.isRunning,
      isCompleted: countdown.isCompleted,
    });
    const expected = {
      numbers: [0, 0, 0, 0, 0, 0],
      strings: ['00', '00', '0', '0'],
      isRunning: false,
      isCompleted: false,
    };
    expect(zeros(result.current)).toEqual(expected);

    act(() => result.current.start());
    act(() => result.current.resume());
    advance(10_000);
    expect(zeros(result.current)).toEqual(expected);
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it('starts when an invalid date becomes valid', () => {
    const onCompleted = jest.fn();
    const { result, rerender } = renderHook(
      ({ targetDate }: { targetDate: Date | string }) =>
        useClockCountDown({ targetDate, onCountDownCompleted: onCompleted }),
      { initialProps: { targetDate: 'not a date' } as { targetDate: Date | string } }
    );
    expect(result.current.isRunning).toBe(false);

    rerender({ targetDate: new Date(Date.now() + 5000) });
    expect(result.current.isRunning).toBe(true);
    expect(result.current.totalMilliseconds).toBe(5000);

    advance(1000);
    expect(result.current.totalMilliseconds).toBe(4000);
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it('stops without completing when a running target becomes invalid', () => {
    const onCompleted = jest.fn();
    const { result, rerender } = renderHook(
      ({ targetDate }: { targetDate: Date | string }) =>
        useClockCountDown({ targetDate, onCountDownCompleted: onCompleted }),
      { initialProps: { targetDate: new Date(Date.now() + 5000) } as { targetDate: Date | string } }
    );
    advance(1000);

    rerender({ targetDate: 'not a date' });
    expect(result.current.totalMilliseconds).toBe(0);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.isCompleted).toBe(false);

    advance(10_000);
    expect(onCompleted).not.toHaveBeenCalled();
  });

  it('counts a duration that is not a finite number as zero', () => {
    const { result } = renderHook(() => useClockCountDown({ hours: Number.NaN, seconds: 5 }));
    expect(result.current.totalMilliseconds).toBe(5000);

    advance(1000);
    expect(result.current.totalMilliseconds).toBe(4000);
    expect(jest.getTimerCount()).toBe(1);
  });

  // --- enabled pauses and resumes (#63) ---

  it('pauses when enabled turns false and resumes when it turns true', () => {
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useClockCountDown({ seconds: 10, enabled }),
      { initialProps: { enabled: true } }
    );
    advance(3000);
    expect(result.current.totalMilliseconds).toBe(7000);

    rerender({ enabled: false });
    expect(result.current.totalMilliseconds).toBe(7000);
    expect(result.current.isRunning).toBe(false);

    advance(2000);
    expect(result.current.totalMilliseconds).toBe(7000);

    rerender({ enabled: true });
    expect(result.current.isRunning).toBe(true);
    advance(1000);
    expect(result.current.totalMilliseconds).toBe(6000);
  });

  it('starts when enabled turns true after a mount with enabled false', () => {
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useClockCountDown({ seconds: 10, enabled }),
      { initialProps: { enabled: false } }
    );
    advance(2000);
    expect(result.current.totalMilliseconds).toBe(10_000);

    rerender({ enabled: true });
    advance(1000);
    expect(result.current.totalMilliseconds).toBe(9000);
  });

  it('resets to a stopped countdown when enabled is false now', () => {
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useClockCountDown({ seconds: 10, enabled }),
      { initialProps: { enabled: true } }
    );
    advance(3000);
    rerender({ enabled: false });

    act(() => result.current.reset());
    expect(result.current.totalMilliseconds).toBe(10_000);
    expect(result.current.isRunning).toBe(false);
  });

  it('resets to a running countdown when enabled is true now', () => {
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useClockCountDown({ seconds: 10, enabled }),
      { initialProps: { enabled: false } }
    );
    rerender({ enabled: true });
    advance(3000);

    act(() => result.current.reset());
    expect(result.current.totalMilliseconds).toBe(10_000);
    expect(result.current.isRunning).toBe(true);
  });

  it('stops and resumes updates against the same target when enabled toggles', () => {
    const targetDate = new Date(Date.now() + 10_000);
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useClockCountDown({ targetDate, enabled }),
      { initialProps: { enabled: true } }
    );
    advance(2000);
    rerender({ enabled: false });
    expect(result.current.isRunning).toBe(false);
    expect(result.current.totalMilliseconds).toBe(8000);

    advance(3000);
    expect(result.current.totalMilliseconds).toBe(8000);

    rerender({ enabled: true });
    expect(result.current.isRunning).toBe(true);
    expect(result.current.totalMilliseconds).toBe(5000);
    advance(1000);
    expect(result.current.totalMilliseconds).toBe(4000);
  });

  // --- timezone has no effect (#64) ---

  it('ignores timezone, even an unknown one', () => {
    const targetDate = '2024-06-15T13:00:00Z';
    const values = ['UTC', 'Asia/Tokyo', 'America/New_York', 'Not/AZone'].map((timezone) => {
      const { result, unmount } = renderHook(() => useClockCountDown({ targetDate, timezone }));
      const value = result.current.totalMilliseconds;
      unmount();
      return value;
    });
    expect(values).toEqual([3_600_000, 3_600_000, 3_600_000, 3_600_000]);
  });

  // --- onTick (#55) ---

  it('calls onTick on every tick with the time left, and with 0 before completing', () => {
    const calls: Array<number | 'completed'> = [];
    renderHook(() =>
      useClockCountDown({
        seconds: 3,
        onTick: (totalMilliseconds) => calls.push(totalMilliseconds),
        onCountDownCompleted: () => calls.push('completed'),
      })
    );
    expect(calls).toEqual([]);

    advanceInSteps(1000, 3000);
    expect(calls).toEqual([2000, 1000, 0, 'completed']);
  });

  it('passes onTick the value it returns as totalMilliseconds', () => {
    const ticks: number[] = [];
    const { shown } = record(
      { seconds: 3, updateFrequency: 250, onTick: (ms) => ticks.push(ms) },
      (countdown) => countdown.totalMilliseconds
    );
    advanceInSteps(250, 2750);
    expect(ticks).toEqual(shown.slice(1));
  });

  it('does not call onTick while paused', () => {
    const onTick = jest.fn();
    const { result } = renderHook(() => useClockCountDown({ seconds: 5, onTick }));

    advance(1000);
    act(() => result.current.pause());
    advance(3000);
    expect(onTick).toHaveBeenCalledTimes(1);
  });

  it('gives the same ticks with a new onTick on every render, without restarting the timer', () => {
    const measure = (stable: boolean) => {
      jest.setSystemTime(new Date('2024-06-15T12:00:00.000Z'));
      const ticks: number[] = [];
      const handler = (ms: number) => ticks.push(ms);
      const timeoutSpy = jest.spyOn(global, 'setTimeout');
      const { unmount } = renderHook(() =>
        useClockCountDown({ seconds: 3, onTick: stable ? handler : (ms) => handler(ms) })
      );
      advanceInSteps(1000, 3000);
      const timeouts = timeoutSpy.mock.calls.length;
      unmount();
      timeoutSpy.mockRestore();
      return { ticks, timeouts };
    };

    expect(measure(false)).toEqual(measure(true));
  });

  it.each([true, false])(
    'keeps the new run when onTick(0) calls reset, with enabled %s',
    (enabled) => {
      const calls: Array<number | 'completed'> = [];
      const controls: { reset?: () => void } = {};
      const { result } = renderHook(() =>
        useClockCountDown({
          seconds: 3,
          enabled,
          onTick: (ms) => {
            calls.push(ms);
            if (ms === 0) {
              // A loop: the tick that reaches zero starts the countdown over
              controls.reset?.();
            }
          },
          onCountDownCompleted: () => calls.push('completed'),
        })
      );
      controls.reset = result.current.reset;
      if (!enabled) {
        act(() => result.current.start());
      }

      advanceInSteps(1000, 3000);
      // The reset replaced the run that reached zero, so that run does not complete
      expect(calls).toEqual([2000, 1000, 0]);
      expect(result.current.totalMilliseconds).toBe(3000);
      expect(result.current.isCompleted).toBe(false);
      expect(result.current.isRunning).toBe(enabled);

      advance(1000);
      expect(result.current.totalMilliseconds).toBe(enabled ? 2000 : 3000);
    }
  );

  it('calls the callbacks of the committed render, not those of a transition that suspended', async () => {
    // React schedules the transition from a microtask, which fake timers would hold back
    jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });
    jest.setSystemTime(new Date('2024-06-15T12:00:00.000Z'));
    const calls: string[] = [];
    const never = new Promise<never>(() => {});
    let update: (suspend: boolean) => void = () => {};

    function Suspender({ suspend }: { suspend: boolean }) {
      if (suspend) {
        use(never);
      }
      return null;
    }

    // The render with suspend: true runs the hook, then suspends below it, so it never commits
    function Probe({ suspend }: { suspend: boolean }) {
      const from = suspend ? 'uncommitted' : 'committed';
      useClockCountDown({
        seconds: 3,
        onTick: (ms) => calls.push(`${from} ${ms}`),
        onCountDownCompleted: () => calls.push(`${from} completed`),
      });
      return <Suspender suspend={suspend} />;
    }

    function Harness() {
      const [suspend, setSuspend] = useState(false);
      update = setSuspend;
      return (
        <Suspense fallback={<span>loading</span>}>
          <Probe suspend={suspend} />
        </Suspense>
      );
    }

    const view = render(<Harness />);
    await act(async () => {
      startTransition(() => update(true));
    });
    // Awaited, since each render tries the suspended transition again
    for (let elapsed = 0; elapsed < 3000; elapsed += 1000) {
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
    }

    expect(calls).toEqual([
      'committed 2000',
      'committed 1000',
      'committed 0',
      'committed completed',
    ]);
    // The transition is still suspended: the committed UI stays, without the fallback
    expect(view.container.textContent).toBe('');
    view.unmount();
  });

  it('completes once when onTick(0) calls pause', () => {
    const onCompleted = jest.fn();
    const controls: { pause?: () => void } = {};
    const { result } = renderHook(() =>
      useClockCountDown({
        seconds: 2,
        onTick: (ms) => {
          if (ms === 0) {
            controls.pause?.();
          }
        },
        onCountDownCompleted: onCompleted,
      })
    );
    controls.pause = result.current.pause;

    advanceInSteps(1000, 2000);
    expect(onCompleted).toHaveBeenCalledTimes(1);
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.totalMilliseconds).toBe(0);
  });

  it('completes when onTick(0) throws, and lets the error through', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({
        seconds: 2,
        onTick: (ms) => {
          if (ms === 0) {
            throw new Error('onTick failed');
          }
        },
        onCountDownCompleted: onCompleted,
      })
    );

    advance(1000);
    expect(() => advance(1000)).toThrow('onTick failed');
    // The throw left act before React rendered the updates
    act(() => {});
    expect(onCompleted).toHaveBeenCalledTimes(1);
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.totalMilliseconds).toBe(0);
  });

  // --- start() runs a finished duration countdown again (#59) ---

  it('runs again on start from a child layout effect in the commit that sets restartOnStart', () => {
    // A child's layout effect runs before its parent's: start() there must already read the
    // options of the render being committed
    function Starter({ restart, start }: { restart: boolean; start: () => void }) {
      useLayoutEffect(() => {
        if (restart) {
          start();
        }
      }, [restart, start]);
      return null;
    }

    let countdown: Countdown | undefined;
    function Probe({ restart }: { restart: boolean }) {
      countdown = useClockCountDown({ seconds: 1, restartOnStart: restart });
      return <Starter restart={restart} start={countdown.start} />;
    }

    const { rerender } = render(<Probe restart={false} />);
    advance(1000);
    expect(countdown?.isCompleted).toBe(true);

    rerender(<Probe restart />);
    expect(countdown?.isCompleted).toBe(false);
    expect(countdown?.isRunning).toBe(true);
    expect(countdown?.totalMilliseconds).toBe(1000);
  });

  it('runs a finished duration countdown again on start with restartOnStart', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({ seconds: 2, restartOnStart: true, onCountDownCompleted: onCompleted })
    );
    advance(2000);
    expect(result.current.isCompleted).toBe(true);

    act(() => result.current.start());
    expect(result.current.isRunning).toBe(true);
    expect(result.current.isCompleted).toBe(false);
    expect(result.current.totalMilliseconds).toBe(2000);

    advance(1000);
    expect(result.current.totalMilliseconds).toBe(1000);
    advance(1000);
    expect(result.current.isCompleted).toBe(true);
    expect(onCompleted).toHaveBeenCalledTimes(2);
  });

  it('keeps resume a no-op after completion with restartOnStart', () => {
    const { result } = renderHook(() => useClockCountDown({ seconds: 2, restartOnStart: true }));
    advance(2000);

    act(() => result.current.resume());
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.totalMilliseconds).toBe(0);
  });

  it('keeps an expired target finished on start with restartOnStart', () => {
    const onCompleted = jest.fn();
    const targetDate = new Date(Date.now() - 1000);
    const { result } = renderHook(() =>
      useClockCountDown({ targetDate, restartOnStart: true, onCountDownCompleted: onCompleted })
    );

    act(() => result.current.start());
    act(() => result.current.start());
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.isRunning).toBe(false);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('does nothing on start after completion without restartOnStart', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({ seconds: 2, onCountDownCompleted: onCompleted })
    );
    advance(2000);

    act(() => result.current.start());
    advance(3000);
    expect(result.current.isCompleted).toBe(true);
    expect(result.current.isRunning).toBe(false);
    expect(result.current.totalMilliseconds).toBe(0);
    expect(onCompleted).toHaveBeenCalledTimes(1);
  });

  it('loops when the completion callback calls start with restartOnStart', () => {
    const onCompleted = jest.fn();
    const { result } = renderHook(() =>
      useClockCountDown({
        seconds: 2,
        restartOnStart: true,
        onCountDownCompleted: () => onCompleted(),
      })
    );
    onCompleted.mockImplementation(() => result.current.start());

    advanceInSteps(1000, 5000);
    expect(onCompleted).toHaveBeenCalledTimes(2);
    expect(result.current.isRunning).toBe(true);
    expect(result.current.totalMilliseconds).toBe(1000);
  });

  // --- format and formatted (#57) ---

  it('updates formatted on every tick, in step with the formatted fields', () => {
    const pairs: Array<[string, string]> = [];
    renderHook(() => {
      const countdown = useClockCountDown({
        hours: 1,
        seconds: 2,
        updateFrequency: 500,
        padHours: true,
        padMinutes: true,
        padSeconds: true,
      });
      pairs.push([
        countdown.formatted,
        `${countdown.formattedHours}:${countdown.formattedMinutes}:${countdown.formattedSeconds}`,
      ]);
      return countdown;
    });
    advanceInSteps(500, 3000);

    expect(pairs.map(([formatted]) => formatted)).toEqual(
      expect.arrayContaining(['01:00:02', '01:00:01', '01:00:00', '00:59:59'])
    );
    pairs.forEach(([formatted, fields]) => expect(formatted).toBe(fields));
  });

  it('formats with a custom format, rolling hours into minutes', () => {
    const { result } = renderHook(() => useClockCountDown({ minutes: 62, format: 'mm:ss' }));
    expect(result.current.formatted).toBe('62:00');

    advance(1000);
    expect(result.current.formatted).toBe('61:59');
  });

  it('rounds formatted up with roundUp, as formattedSeconds', () => {
    const { result } = renderHook(() =>
      useClockCountDown({
        targetDate: new Date(Date.now() + 3400),
        roundUp: true,
        padSeconds: true,
        format: 'ss',
      })
    );
    expect(result.current.formatted).toBe('04');
    expect(result.current.formattedSeconds).toBe('04');
  });

  it('formats zero for an invalid date and after completion', () => {
    const invalid = renderHook(() => useClockCountDown({ targetDate: 'not a date' }));
    expect(invalid.result.current.formatted).toBe('00:00:00');

    const { result } = renderHook(() => useClockCountDown({ seconds: 1 }));
    advance(1000);
    expect(result.current.formatted).toBe('00:00:00');
  });
});
