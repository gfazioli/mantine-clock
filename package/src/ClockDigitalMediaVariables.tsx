import {
  filterProps,
  getBaseValue,
  getSortedBreakpoints,
  InlineStyles,
  keys,
  useMantineTheme,
  type MantineBreakpoint,
  type MantineSize,
  type StyleProp,
} from '@mantine/core';
import React from 'react';

const defaultDigitalSizes: Record<string, number> = {
  xs: 14,
  sm: 20,
  md: 32,
  lg: 48,
  xl: 64,
};

function toSizePx(value: MantineSize | number | string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'number') {
    return `${value}px`;
  }
  if (typeof value === 'string' && value in defaultDigitalSizes) {
    return `${defaultDigitalSizes[value]}px`;
  }
  return typeof value === 'string' ? value : undefined;
}

function toGapValue(value: number | string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return typeof value === 'number' ? `${value}px` : value;
}

interface ClockDigitalMediaVariablesProps {
  size?: StyleProp<MantineSize | number | (string & {})>;
  gap?: StyleProp<number | string>;
  selector: string;
  /** Prefix of the CSS variables: `--clock-digital` for Clock.Digital, `--clock-countdown` for Clock.Countdown */
  prefix?: string;
}

// Memoised: its props stay the same while the countdown or the clock ticks, so a tick does not
// rebuild the same style tag
export const ClockDigitalMediaVariables = React.memo(function ClockDigitalMediaVariables({
  size,
  gap,
  selector,
  prefix = '--clock-digital',
}: ClockDigitalMediaVariablesProps) {
  const theme = useMantineTheme();

  const baseStyles: Record<string, string | undefined> = filterProps({
    [`${prefix}-size`]: toSizePx(getBaseValue(size) as MantineSize | number | string),
    [`${prefix}-gap`]: toGapValue(getBaseValue(gap) as number | string),
  });

  const queries = keys(theme.breakpoints).reduce<Record<string, Record<string, string>>>(
    (acc, breakpoint) => {
      if (!acc[breakpoint]) {
        acc[breakpoint] = {};
      }

      if (
        typeof size === 'object' &&
        size !== null &&
        (size as Record<string, unknown>)[breakpoint] !== undefined
      ) {
        const val = toSizePx(
          (size as Record<string, unknown>)[breakpoint] as MantineSize | number | string
        );
        if (val) {
          acc[breakpoint][`${prefix}-size`] = val;
        }
      }

      if (
        typeof gap === 'object' &&
        gap !== null &&
        (gap as Record<string, unknown>)[breakpoint] !== undefined
      ) {
        const val = toGapValue((gap as Record<string, unknown>)[breakpoint] as number | string);
        if (val) {
          acc[breakpoint][`${prefix}-gap`] = val;
        }
      }

      return acc;
    },
    {}
  );

  const sortedBreakpoints = getSortedBreakpoints(keys(queries), theme.breakpoints).filter(
    (breakpoint) => keys(queries[breakpoint.value]).length > 0
  );

  const media = sortedBreakpoints.map((breakpoint) => ({
    query: `(min-width: ${theme.breakpoints[breakpoint.value as MantineBreakpoint]})`,
    styles: queries[breakpoint.value],
  }));

  return <InlineStyles styles={baseStyles} media={media} selector={selector} />;
});
