import { wallTime } from './wall-time';

describe('wallTime', () => {
  const instant = new Date('2026-07-01T22:05:09.123Z');

  it('reads an instant in a timezone', () => {
    expect(wallTime(instant, 'Asia/Tokyo')).toEqual({
      year: 2026,
      month: 7,
      day: 2,
      hour: 7,
      minute: 5,
      second: 9,
      millisecond: 123,
    });
  });

  it('writes midnight as hour 0', () => {
    expect(wallTime(new Date('2026-07-01T22:00:00Z'), 'Europe/Rome').hour).toBe(0);
  });

  it.each([undefined, ''])('reads the reader timezone without one (%p)', (timezone) => {
    const wall = wallTime(instant, timezone);
    expect(wall.day).toBe(instant.getDate());
    expect(wall.hour).toBe(instant.getHours());
  });

  it('gives NaN for an invalid date, with and without a timezone', () => {
    expect(wallTime(new Date('x'), 'Europe/Rome').hour).toBeNaN();
    expect(wallTime(new Date('x')).hour).toBeNaN();
  });

  it('builds one formatter per timezone', () => {
    const formatter = jest.spyOn(Intl, 'DateTimeFormat');
    for (let i = 0; i < 20; i++) {
      wallTime(instant, 'Pacific/Chatham');
    }
    expect(formatter).toHaveBeenCalledTimes(1);
    formatter.mockRestore();
  });

  it('reads the reader timezone for an unknown one, and says so once', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(wallTime(instant, 'Europe/Naples').hour).toBe(instant.getHours());
    expect(wallTime(instant, 'Europe/Naples').hour).toBe(instant.getHours());
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('"Europe/Naples"');
    warn.mockRestore();
  });
});
