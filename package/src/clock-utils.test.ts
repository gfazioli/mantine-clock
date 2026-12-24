import dayjs from 'dayjs';
import { parseTimeValue } from './clock-utils';
import { hourAngleFromDate, minuteAngleFromDate, secondAngleFromDate } from './geometry';

describe('parseTimeValue timezone-aware wall-clock parsing', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('reads HH:mm strings in the clock timezone, not the reader timezone', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-15T12:00:00.000Z'));

    const rome = parseTimeValue('10:30', 'Europe/Rome');
    const tokyo = parseTimeValue('10:30', 'Asia/Tokyo');

    expect(rome?.toISOString()).toBe('2026-01-15T09:30:00.000Z');
    expect(tokyo?.toISOString()).toBe('2026-01-15T01:30:00.000Z');
    expect(hourAngleFromDate(rome, 'Europe/Rome')).toBe(315);
    expect(hourAngleFromDate(tokyo, 'Asia/Tokyo')).toBe(315);
    expect(minuteAngleFromDate(rome, 'Europe/Rome')).toBe(180);
  });

  it('keeps seconds and uses the target zone date to pick the day', () => {
    // 23:30 UTC on the 15th is already 08:30 on the 16th in Tokyo.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-15T23:30:00.000Z'));

    const parsed = parseTimeValue('09:05:07', 'Asia/Tokyo');

    expect(parsed?.toISOString()).toBe('2026-01-16T00:05:07.000Z');
    expect(hourAngleFromDate(parsed, 'Asia/Tokyo')).toBe(272.5);
    expect(minuteAngleFromDate(parsed, 'Asia/Tokyo')).toBe(30);
    expect(secondAngleFromDate(parsed, 'Asia/Tokyo')).toBe(42);
  });

  it('uses the target zone offset on daylight saving change days', () => {
    // Europe/Rome switches to CEST on 2026-03-29 (02:00 local jumps to 03:00).
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-03-29T12:00:00.000Z'));

    const rome = parseTimeValue('10:30', 'Europe/Rome');
    expect(rome?.toISOString()).toBe('2026-03-29T08:30:00.000Z');
    expect(hourAngleFromDate(rome, 'Europe/Rome')).toBe(315);

    // America/Toronto switches to EDT on 2026-03-08 (02:00 local jumps to 03:00).
    jest.setSystemTime(new Date('2026-03-08T12:00:00.000Z'));

    const toronto = parseTimeValue('10:30', 'America/Toronto');
    expect(toronto?.toISOString()).toBe('2026-03-08T14:30:00.000Z');
    expect(hourAngleFromDate(toronto, 'America/Toronto')).toBe(315);
  });

  it('treats Date, dayjs values and full ISO strings as instants', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-15T12:00:00.000Z'));

    const instant = new Date('2026-01-15T10:30:00.000Z');
    expect(parseTimeValue(instant, 'Asia/Tokyo')).toBe(instant);
    expect(parseTimeValue(dayjs(instant), 'Asia/Tokyo')?.toISOString()).toBe(instant.toISOString());

    const iso = parseTimeValue('2026-01-15T10:30:00.000Z', 'Asia/Tokyo');
    expect(iso?.toISOString()).toBe('2026-01-15T10:30:00.000Z');
    // 19:30 in Tokyo.
    expect(hourAngleFromDate(iso, 'Asia/Tokyo')).toBe(225);
  });

  it('keeps wall-clock strings at their written position across a DST gap', () => {
    // Europe/Rome skips 02:00-03:00 on 2026-03-29.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-03-29T12:00:00.000Z'));

    const from = parseTimeValue('02:30', 'Europe/Rome');
    const to = parseTimeValue('03:00', 'Europe/Rome');

    expect(hourAngleFromDate(from, 'Europe/Rome')).toBe(75);
    expect(hourAngleFromDate(to, 'Europe/Rome')).toBe(90);
  });

  it('parses HH:mm in the local zone when no timezone is given', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-15T12:00:00.000Z'));

    const parsed = parseTimeValue('10:30');
    expect(parsed).not.toBeNull();
    expect(parsed?.getHours()).toBe(10);
    expect(parsed?.getMinutes()).toBe(30);
  });
});

describe('parseTimeValue under different reader timezones', () => {
  const originalTz = process.env.TZ;
  const readerZones = ['UTC', 'Europe/Rome', 'America/New_York', 'Asia/Tokyo'];

  afterEach(() => {
    jest.useRealTimers();
    if (originalTz === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTz;
    }
  });

  it.each(readerZones)(
    'keeps wall-clock values and sectors at their written position for a %s reader',
    (readerZone) => {
      process.env.TZ = readerZone;
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-01-15T12:00:00.000Z'));

      const rome = parseTimeValue('10:30', 'Europe/Rome');
      const tokyo = parseTimeValue('10:30', 'Asia/Tokyo');

      expect(hourAngleFromDate(rome, 'Europe/Rome')).toBe(315);
      expect(minuteAngleFromDate(rome, 'Europe/Rome')).toBe(180);
      expect(hourAngleFromDate(tokyo, 'Asia/Tokyo')).toBe(315);
    }
  );

  it.each(readerZones)(
    'keeps the written position when a DST gap skips 02:30 for a %s reader',
    (readerZone) => {
      process.env.TZ = readerZone;
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-03-29T12:00:00.000Z'));

      const from = parseTimeValue('02:30', 'Europe/Rome');
      const to = parseTimeValue('03:00', 'Europe/Rome');

      expect(hourAngleFromDate(from, 'Europe/Rome')).toBe(75);
      expect(hourAngleFromDate(to, 'Europe/Rome')).toBe(90);
    }
  );

  it('ignores the reader zone on its own daylight saving change day', () => {
    // America/New_York switches to EDT on 2026-03-08 (02:00 local jumps to 03:00).
    process.env.TZ = 'America/New_York';
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-03-08T12:00:00.000Z'));

    const rome = parseTimeValue('10:30', 'Europe/Rome');

    expect(rome?.toISOString()).toBe('2026-03-08T09:30:00.000Z');
    expect(hourAngleFromDate(rome, 'Europe/Rome')).toBe(315);
    expect(parseTimeValue('10:30')?.getHours()).toBe(10);
  });
});
