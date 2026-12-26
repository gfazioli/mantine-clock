/** What a clock on the wall shows for an instant, in one timezone. Months are 1 to 12. */
export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}

// One formatter per timezone: building one costs far more than using it. `null` is an unknown zone
const formatters = new Map<string, Intl.DateTimeFormat | null>();

const formatterOf = (timezone: string): Intl.DateTimeFormat | null => {
  let formatter = formatters.get(timezone);
  if (formatter === undefined) {
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
    } catch {
      formatter = null;
      if (process.env.NODE_ENV !== 'production') {
        // eslint-disable-next-line no-console
        console.warn(
          `[Clock] Unknown timezone "${timezone}": the reader's own timezone is used instead`
        );
      }
    }
    formatters.set(timezone, formatter);
  }
  return formatter;
};

/**
 * Read an instant in a timezone, or in the reader's own without one or with one the browser does
 * not know. It never goes through dayjs's
 * `.tz()`, which builds the zone's time as a date of the reader and so loses the hour their own
 * clocks skip. An invalid date gives `NaN`.
 */
export const wallTime = (date: Date, timezone?: string): WallTime => {
  const formatter = timezone && !isNaN(date.getTime()) ? formatterOf(timezone) : null;
  if (!formatter) {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
      millisecond: date.getMilliseconds(),
    };
  }
  const parts: Record<string, number> = {};
  for (const { type, value } of formatter.formatToParts(date)) {
    parts[type] = Number(value);
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
    millisecond: date.getMilliseconds(),
  };
};
