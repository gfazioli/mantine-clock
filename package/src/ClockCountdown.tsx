import {
  Box,
  BoxProps,
  createVarsResolver,
  ElementProps,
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
import { useMounted } from '@mantine/hooks';
import dayjs from 'dayjs';
import React from 'react';
import { ClockDigitalMediaVariables } from './ClockDigitalMediaVariables';
import { formatCountDown, hasFractionToken } from './hooks/format-count-down';
import { useClockCountDown, type UseClockCountDownOptions } from './hooks/use-clock-count-down';
import classes from './ClockCountdown.module.css';

export type ClockCountdownStylesNames = 'root';

export type ClockCountdownCssVariables = {
  root: '--clock-countdown-size' | '--clock-countdown-color' | '--clock-countdown-font-family';
};

export interface ClockCountdownProps
  extends
    BoxProps,
    StylesApiProps<ClockCountdownFactory>,
    ElementProps<'div', 'color'>,
    Pick<
      UseClockCountDownOptions,
      | 'targetDate'
      | 'hours'
      | 'minutes'
      | 'seconds'
      | 'format'
      | 'roundUp'
      | 'onCountDownCompleted'
      | 'onTick'
    > {
  /** Size preset or pixel value. Supports responsive values via breakpoint objects (e.g., `{ base: "sm", md: "lg" }`) */
  size?: StyleProp<MantineSize | number | (string & {})>;
  /** Text color */
  color?: MantineColor;
  /** Font family (default: monospace) */
  fontFamily?: string;
  /** Whether the countdown runs (default: true). Changing it pauses and resumes the countdown */
  running?: boolean;
  /** Update frequency in ms (default: 1000, or 34 when the format shows fractions of a second) */
  updateFrequency?: number;
}

export type ClockCountdownFactory = Factory<{
  props: ClockCountdownProps;
  ref: HTMLDivElement;
  stylesNames: ClockCountdownStylesNames;
  vars: ClockCountdownCssVariables;
}>;

const defaultCountdownProps: Partial<ClockCountdownProps> = {
  size: 'md',
  format: 'HH:mm:ss',
  running: true,
};

const countdownVarsResolver = createVarsResolver<ClockCountdownFactory>(
  (theme, { color, fontFamily }) => ({
    root: {
      '--clock-countdown-size': undefined as unknown as string,
      '--clock-countdown-color': color ? parseThemeColor({ color, theme }).value : '',
      '--clock-countdown-font-family': fontFamily || '',
    },
  })
);

export const ClockCountdown = factory<ClockCountdownFactory>((_props) => {
  const props = useProps('ClockCountdown', defaultCountdownProps, _props);
  const {
    size,
    color,
    fontFamily,
    running,
    updateFrequency,
    targetDate,
    hours,
    minutes,
    seconds,
    format,
    roundUp,
    onCountDownCompleted,
    onTick,
    classNames,
    style,
    styles,
    unstyled,
    vars,
    attributes,
    className,
    role,
    ...others
  } = props;

  const getStyles = useStyles<ClockCountdownFactory>({
    name: 'ClockCountdown',
    props,
    classes,
    className,
    style,
    classNames,
    styles,
    unstyled,
    vars,
    attributes,
    varsResolver: countdownVarsResolver,
  });

  const responsiveClassName = useRandomClassName();
  const mounted = useMounted();
  const countdownFormat = format ?? 'HH:mm:ss';

  const countdown = useClockCountDown({
    enabled: running !== false,
    targetDate,
    hours,
    minutes,
    seconds,
    format: countdownFormat,
    roundUp,
    // About 30 updates a second when the format shows fractions of a second
    updateFrequency: updateFrequency ?? (hasFractionToken(countdownFormat) ? 34 : 1000),
    onCountDownCompleted,
    onTick,
  });

  // The hook has no time left for a target until it mounts, since the server cannot know the
  // client's clock: until then show an estimate, then swap in the live value (as Stat.Countdown)
  const text =
    mounted || targetDate === undefined || targetDate === null
      ? countdown.formatted
      : formatCountDown(dayjs(targetDate).valueOf() - Date.now(), countdownFormat, roundUp);

  return (
    <>
      <ClockDigitalMediaVariables
        prefix="--clock-countdown"
        size={size}
        selector={`.${responsiveClassName}`}
      />
      <Box
        {...getStyles('root', { className: responsiveClassName })}
        role={role ?? 'timer'}
        {...others}
      >
        <span key={mounted ? 'live' : 'estimate'} suppressHydrationWarning={!mounted}>
          {text}
        </span>
      </Box>
    </>
  );
});

ClockCountdown.classes = classes;
ClockCountdown.displayName = 'ClockCountdown';
