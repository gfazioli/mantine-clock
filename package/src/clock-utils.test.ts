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

    expect(from?.toISOString()).toBe('2026-03-28T01:30:00.000Z');
    expect(hourAngleFromDate(from, 'Europe/Rome')).toBe(75);
    expect(hourAngleFromDate(to, 'Europe/Rome')).toBe(90);
  });

  it('keeps the written time when a local daylight saving gap crosses midnight', () => {
    // America/Nuuk skips 23:00-23:59 on 2026-03-28 (23:00 local becomes
    // 2026-03-29 00:00). The suite is also run with TZ=America/Nuuk; in the
    // other reader zones the written time exists on the same date.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-03-28T12:00:00.000Z'));

    const parsed = parseTimeValue('23:30');

    expect(parsed).not.toBeNull();
    expect(parsed?.getHours()).toBe(23);
    expect(parsed?.getMinutes()).toBe(30);
    expect(hourAngleFromDate(parsed)).toBe(345);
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

describe('parseTimeValue with the reader timezone set before Jest starts', () => {
  // Jest gives each test file its own copy of process.env, so setting
  // process.env.TZ inside a test does not move the reader's dates. The whole
  // suite is run once per reader zone instead, with TZ set before Jest starts
  // (UTC, America/New_York and America/Nuuk); see scripts/test-timezones.ts.
  afterEach(() => {
    jest.useRealTimers();
  });

  it('ignores the reader zone on its own daylight saving change day', () => {
    // America/New_York switches to EDT on 2026-03-08 (02:00 local jumps to
    // 03:00); that is the reader zone when the suite runs with
    // TZ=America/New_York.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-03-08T12:00:00.000Z'));

    const rome = parseTimeValue('10:30', 'Europe/Rome');

    expect(rome?.toISOString()).toBe('2026-03-08T09:30:00.000Z');
    expect(hourAngleFromDate(rome, 'Europe/Rome')).toBe(315);
    expect(parseTimeValue('10:30')?.getHours()).toBe(10);
  });

  it('keeps the clock zone date when the reader zone skips the written time', () => {
    // 2026-03-08 is the reader's DST change day under TZ=America/New_York
    // (02:00 becomes 03:00), while Europe/Rome has no gap at 02:30 that day
    // (its change is 2026-03-29). The instant must stay on March 8 in Rome.
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-03-08T12:00:00.000Z'));

    const rome = parseTimeValue('02:30', 'Europe/Rome');

    expect(rome?.toISOString()).toBe('2026-03-08T01:30:00.000Z');
    expect(hourAngleFromDate(rome, 'Europe/Rome')).toBe(75);
  });
});
