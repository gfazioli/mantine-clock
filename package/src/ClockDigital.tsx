import {
  Box,
  BoxProps,
  createVarsResolver,
  Factory,
  factory,
  MantineColor,
  MantineSize,
  parseThemeColor,
  StylesApiProps,
  useProps,
  useRandomClassName,
  useStyles,
  type StyleProp,
} from '@mantine/core';
import React from 'react';
import { Timezone } from './Clock';
import { pad } from './clock-utils';
import { ClockDigitalMediaVariables } from './ClockDigitalMediaVariables';
import { useClock } from './hooks/use-clock';
import classes from './ClockDigital.module.css';

export type ClockDigitalStylesNames =
  | 'root'
  | 'segment'
  | 'hours'
  | 'separator'
  | 'minutes'
  | 'seconds'
  | 'amPm'
  | 'date';

export type ClockDigitalCssVariables = {
  root:
    | '--clock-digital-size'
    | '--clock-digital-color'
    | '--clock-digital-font-family'
    | '--clock-digital-gap';
};

export interface ClockDigitalProps extends BoxProps, StylesApiProps<ClockDigitalFactory> {
  /** Size preset or pixel value. Supports responsive values via breakpoint objects (e.g., `{ base: "sm", md: "lg" }`) */
  size?: StyleProp<MantineSize | number | (string & {})>;
  /** Text color */
  color?: MantineColor;
  /** Font family (default: monospace) */
  fontFamily?: string;
  /** Gap between segments. Supports responsive values via breakpoint objects (e.g., `{ base: 4, md: 8 }`) */
  gap?: StyleProp<number | string>;
  /** Timezone. Without it, or with one the browser does not know, the reader's own, as in `Clock` */
  timezone?: Timezone;
  /** 24-hour format (default: true) */
  use24Hours?: boolean;
  /** Show seconds (default: true) */
  showSeconds?: boolean;
  /** Show date below time (default: false) */
  showDate?: boolean;
  /** Show AM/PM indicator when use24Hours is false */
  showAmPm?: boolean;
  /** Separator character (default: ":") */
  separator?: string;
  /** Whether the clock is running (default: true) */
  running?: boolean;
  /** Update frequency in ms (default: 1000) */
  updateFrequency?: number;
  /** Pad hours with leading zero */
  padHours?: boolean;
  /** Pad minutes with leading zero (default: true) */
  padMinutes?: boolean;
  /** Pad seconds with leading zero (default: true) */
  padSeconds?: boolean;
}

export type ClockDigitalFactory = Factory<{
  props: ClockDigitalProps;
  ref: HTMLDivElement;
  stylesNames: ClockDigitalStylesNames;
  vars: ClockDigitalCssVariables;
}>;

const defaultDigitalProps: Partial<ClockDigitalProps> = {
  size: 'md',
  use24Hours: true,
  showSeconds: true,
  showDate: false,
  showAmPm: true,
  separator: ':',
  running: true,
  updateFrequency: 1000,
  padHours: true,
  padMinutes: true,
  padSeconds: true,
};

const digitalVarsResolver = createVarsResolver<ClockDigitalFactory>(
  (theme, { color, fontFamily }) => ({
    root: {
      '--clock-digital-size': undefined as unknown as string,
      '--clock-digital-color': color ? parseThemeColor({ color, theme }).value : '',
      '--clock-digital-font-family': fontFamily || '',
      '--clock-digital-gap': undefined as unknown as string,
    },
  })
);

export const ClockDigital = factory<ClockDigitalFactory>((_props) => {
  const props = useProps('ClockDigital', defaultDigitalProps, _props);
  const {
    size,
    color,
    fontFamily,
    gap,
    timezone,
    use24Hours,
    showSeconds,
    showDate,
    showAmPm,
    separator,
    running,
    updateFrequency,
    padHours,
    padMinutes,
    padSeconds,
    classNames,
    style,
    styles,
    unstyled,
    vars,
    className,
    ...others
  } = props;

  const getStyles = useStyles<ClockDigitalFactory>({
    name: 'ClockDigital',
    props,
    classes,
    className,
    style,
    classNames,
    styles,
    unstyled,
    vars,
    varsResolver: digitalVarsResolver,
  });

  const responsiveClassName = useRandomClassName();

  const clock = useClock({
    enabled: running !== false,
    // The hook alone would read UTC
    timezone: timezone ?? '',
    use24Hours,
    updateFrequency,
    padHours,
    padMinutes,
    padSeconds,
  });

  // Before it is mounted there is no time to show. Each part draws dashes instead, in a box as wide
  // as the text it will hold, so that nothing moves when the time comes
  const ready = clock.year !== 0;
  const part = (text: string, room: string) =>
    ready ? { children: text } : { children: room.replace(/\w/g, '-'), 'data-placeholder': room };

  const time = [clock.formattedHours, clock.formattedMinutes];
  if (showSeconds) {
    time.push(clock.formattedSeconds);
  }

  return (
    <>
      <ClockDigitalMediaVariables size={size} gap={gap} selector={`.${responsiveClassName}`} />
      <Box
        {...getStyles('root', { className: responsiveClassName })}
        role="timer"
        aria-label={ready ? time.join(separator) : 'Clock'}
        {...others}
      >
        <Box
          component="span"
          {...getStyles('segment', { className: getStyles('hours').className })}
          {...part(clock.formattedHours, '00')}
        />
        <Box component="span" {...getStyles('separator')}>
          {separator}
        </Box>
        <Box
          component="span"
          {...getStyles('segment', { className: getStyles('minutes').className })}
          {...part(clock.formattedMinutes, '00')}
        />
        {showSeconds && (
          <>
            <Box component="span" {...getStyles('separator')}>
              {separator}
            </Box>
            <Box
              component="span"
              {...getStyles('segment', { className: getStyles('seconds').className })}
              {...part(clock.formattedSeconds, '00')}
            />
          </>
        )}
        {!use24Hours && showAmPm && clock.amPm && (
          <Box component="span" {...getStyles('amPm')} {...part(clock.amPm, 'AM')} />
        )}
        {showDate && (
          <Box
            component="span"
            {...getStyles('date')}
            {...part(`${pad(clock.day)}/${pad(clock.month)}/${clock.year}`, '00/00/0000')}
          />
        )}
      </Box>
    </>
  );
});

ClockDigital.classes = classes;
ClockDigital.displayName = 'ClockDigital';
