const UNITS: Array<[token: string, milliseconds: number]> = [
  ['D', 86_400_000],
  ['H', 3_600_000],
  ['m', 60_000],
  ['s', 1000],
];

/**
 * Splits out the text in square brackets, kept as written: the pattern has `[]` in its place.
 * A scan with indexOf rather than a regular expression, so a format of many unclosed brackets
 * takes linear time
 */
function parseFormat(format: string) {
  const literals: string[] = [];
  let pattern = '';
  let index = 0;
  while (index < format.length) {
    const open = format.indexOf('[', index);
    const close = open === -1 ? -1 : format.indexOf(']', open + 1);
    if (close === -1) {
      // No bracket closes after this point, so the rest is plain text
      pattern += format.slice(index);
      break;
    }
    pattern += `${format.slice(index, open)}[]`;
    literals.push(format.slice(open + 1, close));
    index = close + 1;
  }
  return { pattern, literals };
}

/** Whether a countdown format shows fractions of a second (`S`, `SS` or `SSS`). */
export function hasFractionToken(format: string) {
  return parseFormat(format).pattern.includes('S');
}

/**
 * Formats a time left in milliseconds with dayjs-style tokens: `D`, `H`, `m` and `s` for days,
 * hours, minutes and seconds, `S`, `SS` and `SSS` for tenths, hundredths and milliseconds, and
 * text in square brackets kept as written. The number of letters sets the zero padding (`HH`
 * gives `05`), and a unit missing from the format rolls into the next smaller one shown, so
 * `mm:ss` shows 62 minutes as `62:00`. Whole units round down, or up to the next whole second
 * with `roundUp`, as the hook's other fields do; a format with fractions shows the exact time.
 */
export function formatCountDown(milliseconds: number, format: string, roundUp = false) {
  let left = Number.isFinite(milliseconds) ? Math.max(0, milliseconds) : 0;
  const { pattern, literals } = parseFormat(format);
  let result = pattern;
  const withFractions = pattern.includes('S');

  if (roundUp && !withFractions) {
    left = Math.ceil(left / 1000) * 1000;
  }

  for (const [token, unit] of UNITS) {
    if (result.includes(token)) {
      const value = Math.floor(left / unit);
      left -= value * unit;
      result = result.replace(new RegExp(`${token}+`, 'g'), (run) =>
        String(value).padStart(run.length, '0')
      );
    }
  }

  if (withFractions) {
    // Less than a second when the format shows seconds; otherwise the units left out roll in
    const fraction = Math.floor(left);
    result = result.replace(/S+/g, (run) => {
      const digits = Math.min(run.length, 3);
      return String(Math.floor(fraction / 10 ** (3 - digits))).padStart(run.length, '0');
    });
  }

  return result.replace(/\[\]/g, () => literals.shift() ?? '');
}
