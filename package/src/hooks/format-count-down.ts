const UNITS: Array<[token: string, milliseconds: number]> = [
  ['D', 86_400_000],
  ['H', 3_600_000],
  ['m', 60_000],
  ['s', 1000],
];

// Text in square brackets is kept as written
const LITERAL = /\[[^\]]*\]/g;

/** Whether a countdown format shows fractions of a second (`S`, `SS` or `SSS`). */
export function hasFractionToken(format: string) {
  return format.replace(LITERAL, '').includes('S');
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
  const literals: string[] = [];
  let result = format.replace(LITERAL, (literal) => {
    literals.push(literal.slice(1, -1));
    return '[]';
  });
  const withFractions = hasFractionToken(format);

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
    const fraction = Math.floor(left) % 1000;
    result = result.replace(/S+/g, (run) => {
      const digits = Math.min(run.length, 3);
      return String(Math.floor(fraction / 10 ** (3 - digits))).padStart(run.length, '0');
    });
  }

  return result.replace(/\[\]/g, () => literals.shift() ?? '');
}
