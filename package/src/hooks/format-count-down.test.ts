import { formatCountDown, hasFractionToken } from './format-count-down';

const HOUR = 3_600_000;
const MINUTE = 60_000;

describe('formatCountDown', () => {
  it('rolls a unit missing from the format into the next smaller one shown', () => {
    expect(formatCountDown(62 * MINUTE, 'mm:ss')).toBe('62:00');
    expect(formatCountDown(HOUR + 2 * MINUTE + 3000, 'HH:ss')).toBe('01:123');
  });

  it('shows days and keeps text in square brackets as written', () => {
    expect(formatCountDown(26 * HOUR, 'D[d] HH:mm:ss')).toBe('1d 02:00:00');
    expect(formatCountDown(2 * 24 * HOUR, '[D] D [HH:mm] HH')).toBe('D 2 HH:mm 00');
  });

  it('pads each unit to the number of its letters', () => {
    expect(formatCountDown(5 * HOUR + 7 * MINUTE + 9000, 'H:m:s')).toBe('5:7:9');
    expect(formatCountDown(5 * HOUR + 7 * MINUTE + 9000, 'HH:mm:ss')).toBe('05:07:09');
    expect(formatCountDown(5 * MINUTE, 'mmm')).toBe('005');
  });

  it('shows tenths, hundredths and milliseconds', () => {
    expect(formatCountDown(1234, 'ss.SS')).toBe('01.23');
    expect(formatCountDown(1234, 'ss.S')).toBe('01.2');
    expect(formatCountDown(1234, 'ss.SSS')).toBe('01.234');
  });

  it('rolls the seconds into the fractions when the format leaves them out', () => {
    expect(formatCountDown(1234, 'SSS')).toBe('1234');
    expect(formatCountDown(1234, 'SS')).toBe('123');
    expect(formatCountDown(62_340, 'mm:SS')).toBe('01:234');
  });

  it('rounds whole units down, or up to the next whole second with roundUp', () => {
    expect(formatCountDown(3400, 'ss')).toBe('03');
    expect(formatCountDown(3400, 'ss', true)).toBe('04');
    expect(formatCountDown(59_500, 'mm:ss', true)).toBe('01:00');
  });

  it('shows the exact time when the format has fractions, even with roundUp', () => {
    expect(formatCountDown(3400, 'ss.S', true)).toBe('03.4');
  });

  it('shows zero for a negative or non-finite time', () => {
    expect(formatCountDown(-500, 'HH:mm:ss')).toBe('00:00:00');
    expect(formatCountDown(Number.NaN, 'HH:mm:ss')).toBe('00:00:00');
  });

  it('keeps brackets that do not close, and nested opening brackets, as written', () => {
    expect(formatCountDown(5000, '[ss ss')).toBe('[05 05');
    expect(formatCountDown(5000, '[[ss] ss]')).toBe('[ss 05]');
    expect(formatCountDown(5000, '[] ss')).toBe(' 05');
  });

  it('formats many unclosed brackets in linear time', () => {
    // A regular expression for the literals backtracked from every bracket: quadratic time
    const format = `${'['.repeat(200_000)}ss`;
    expect(formatCountDown(5000, format)).toBe(`${'['.repeat(200_000)}05`);
    expect(hasFractionToken(format)).toBe(false);
  });
});

describe('hasFractionToken', () => {
  it('finds S outside square brackets only', () => {
    expect(hasFractionToken('ss.SS')).toBe(true);
    expect(hasFractionToken('HH:mm:ss')).toBe(false);
    expect(hasFractionToken('ss [SEC]')).toBe(false);
  });
});
