import { startTicker } from './ticker';

describe('startTicker', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-15T10:00:00.450Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  /** The milliseconds past the second at which each tick came */
  const ticks = (interval: number) => {
    const seen: number[] = [];
    const stop = startTicker(interval, () => seen.push(Date.now()));
    return { seen, stop };
  };

  it('ticks on the whole second, whenever it started', () => {
    const { seen, stop } = ticks(1000);
    jest.advanceTimersByTime(549);
    expect(seen).toHaveLength(0);
    jest.advanceTimersByTime(1);
    expect(seen).toEqual([Date.parse('2026-01-15T10:00:01.000Z')]);
    jest.advanceTimersByTime(60_000);
    expect(seen).toHaveLength(61);
    expect(seen.every((at) => at % 1000 === 0)).toBe(true);
    stop();
  });

  it('ticks on the whole multiples of a shorter interval', () => {
    const { seen, stop } = ticks(125);
    jest.advanceTimersByTime(300);
    expect(seen.map((at) => at % 1000)).toEqual([500, 625, 750]);
    stop();
  });

  it('does not drift when a tick comes late', () => {
    const { seen, stop } = ticks(1000);
    jest.advanceTimersByTime(550);
    // The tab was in the background: 90 seconds go by with no timer
    jest.setSystemTime(new Date('2026-01-15T10:01:31.300Z'));
    jest.advanceTimersByTime(1000);
    const late = seen[1];
    expect(late).toBeGreaterThanOrEqual(Date.parse('2026-01-15T10:01:31.300Z'));
    jest.advanceTimersByTime(1000);
    expect(seen[2] % 1000).toBe(0);
    stop();
  });

  it('waits for the line when the timer fires early', () => {
    const { seen, stop } = ticks(1000);
    // The timer has 550 ms to go; the system clock says 552
    jest.setSystemTime(new Date('2026-01-15T10:00:00.448Z'));
    jest.advanceTimersByTime(550);
    expect(seen).toHaveLength(0);
    jest.advanceTimersByTime(2);
    expect(seen).toEqual([Date.parse('2026-01-15T10:00:01.000Z')]);
    stop();
  });

  it('keeps ticking when the system clock is set back', () => {
    const { seen, stop } = ticks(1000);
    jest.setSystemTime(new Date('2026-01-15T09:00:00.450Z'));
    jest.advanceTimersByTime(5000);
    expect(seen.length).toBeGreaterThanOrEqual(5);
    stop();
  });

  it('does not spin on an interval longer than a timer can take', () => {
    const { seen, stop } = ticks(Number.MAX_SAFE_INTEGER);
    jest.advanceTimersByTime(10_000);
    expect(seen).toHaveLength(0);
    expect(jest.getTimerCount()).toBe(1);
    stop();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('can be stopped from inside a tick', () => {
    let count = 0;
    const stop = startTicker(1000, () => {
      count += 1;
      stop();
    });
    jest.advanceTimersByTime(5000);
    expect(count).toBe(1);
  });
});
