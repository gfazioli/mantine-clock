import {
  Box,
  BoxProps,
  createVarsResolver,
  Factory,
  factory,
  getSize,
  MantineColor,
  MantineSize,
  parseThemeColor,
  px,
  StylesApiProps,
  TextProps,
  useMantineTheme,
  useMatches,
  useProps,
  useStyles,
  type StyleProp,
} from '@mantine/core';
import { useCallbackRef, useMergedRef, useReducedMotion } from '@mantine/hooks';
import type { Dayjs } from 'dayjs';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  defaultClockProps,
  pad,
  parseTimeValue,
  round2,
  tickStep,
  TIME_OF_DAY,
} from './clock-utils';
import { ClockCountdown } from './ClockCountdown';
import { ClockDigital } from './ClockDigital';
import { ClockFaceStatic } from './ClockFaceStatic';
import { createGeometry } from './geometry';
import { RealClock } from './RealClock';
import { startTicker } from './ticker';
import { wallTime } from './wall-time';
import classes from './Clock.module.css';

// Common timezone strings for better IntelliSense
export type Timezone =
  | 'UTC'
  | 'America/New_York'
  | 'America/Los_Angeles'
  | 'America/Chicago'
  | 'America/Denver'
  | 'America/Toronto'
  | 'America/Vancouver'
  | 'America/Sao_Paulo'
  | 'America/Mexico_City'
  | 'Europe/London'
  | 'Europe/Berlin'
  | 'Europe/Paris'
  | 'Europe/Rome'
  | 'Europe/Madrid'
  | 'Europe/Amsterdam'
  | 'Europe/Stockholm'
  | 'Europe/Moscow'
  | 'Asia/Tokyo'
  | 'Asia/Shanghai'
  | 'Asia/Singapore'
  | 'Asia/Hong_Kong'
  | 'Asia/Seoul'
  | 'Asia/Kolkata'
  | 'Asia/Dubai'
  | 'Australia/Sydney'
  | 'Australia/Melbourne'
  | 'Pacific/Auckland'
  | string; // Allow any timezone string

export type ClockStylesNames =
  | 'root'
  | 'clockContainer'
  | 'glassWrapper'
  | 'clockFace'
  | 'faceContent'
  | 'hourMarks'
  | 'hourTick'
  | 'minuteTick'
  | 'number'
  | 'primaryNumber'
  | 'secondaryNumber'
  | 'arcsLayer'
  | 'hand'
  | 'hourHand'
  | 'minuteHand'
  | 'secondHandContainer'
  | 'secondHand'
  | 'secondHandCounterweight'
  | 'centerBlur'
  | 'centerDot';

export type ClockCssVariables = {
  root:
    | '--clock-size'
    | '--clock-color'
    | '--clock-hour-ticks-color'
    | '--clock-hour-ticks-opacity'
    | '--clock-minute-ticks-color'
    | '--clock-minute-ticks-opacity'
    | '--clock-second-hand-color'
    | '--clock-minute-hand-color'
    | '--clock-hour-hand-color'
    | '--clock-seconds-arc-color'
    | '--clock-minutes-arc-color'
    | '--clock-hours-arc-color'
    | '--clock-primary-numbers-color'
    | '--clock-primary-numbers-opacity'
    | '--clock-secondary-numbers-color'
    | '--clock-secondary-numbers-opacity';
};

export interface ClockBaseProps {
  /** Color of the clock face (MantineColor or CSS color) */
  color?: MantineColor;

  /** Mantine color for the hour ticks */
  hourTicksColor?: MantineColor;

  /** Opacity for the hour ticks (0 = hidden, 1 = fully visible) */
  hourTicksOpacity?: number;

  /** Mantine color for the minute ticks */
  minuteTicksColor?: MantineColor;

  /** Opacity for the minute ticks (0 = hidden, 1 = fully visible) */
  minuteTicksOpacity?: number;

  /** Mantine color for the primary hour numbers (12, 3, 6, 9) */
  primaryNumbersColor?: MantineColor;

  /** Opacity for the primary hour numbers (0 = hidden, 1 = fully visible) */
  primaryNumbersOpacity?: number;

  /** Mantine color for the secondary hour numbers (1, 2, 4, 5, 7, 8, 10, 11) */
  secondaryNumbersColor?: MantineColor;

  /** Opacity for the secondary hour numbers (0 = hidden, 1 = fully visible) */
  secondaryNumbersOpacity?: number;

  /** Second hand movement behavior. With reduced motion (the theme's `respectReducedMotion` and the reader's setting) `smooth` ticks once a second */
  secondHandBehavior?: 'tick' | 'smooth' | 'tick-half' | 'tick-high-freq';

  /** Mantine color for the seconds hand */
  secondHandColor?: MantineColor;

  /** Opacity for the seconds hand (0 = hidden, 1 = fully visible) */
  secondHandOpacity?: number;

  /** Length of the second hand as a percentage of clock radius (0.2 to 0.8) */
  secondHandLength?: number;

  /** Thickness of the second hand as a percentage of clock size (0.005 to 0.05) */
  secondHandSize?: number;

  /** Mantine color for the minutes hand */
  minuteHandColor?: MantineColor;

  /** Opacity for the minutes hand (0 = hidden, 1 = fully visible) */
  minuteHandOpacity?: number;

  /** Thickness of the minute hand as a percentage of clock size (0.01 to 0.1) */
  minuteHandSize?: number;

  /** Length of the minute hand as a percentage of clock radius (0.2 to 0.8) */
  minuteHandLength?: number;

  /** Size of the clock in pixels (default: 400px). Supports responsive values via breakpoint objects (e.g., `{ base: 200, md: 400 }`) */
  size?: StyleProp<MantineSize | number | (string & {})>;

  /** Thickness of the hour hand as a percentage of clock size (0.01 to 0.1) */
  hourHandSize?: number;

  /** Length of the hour hand as a percentage of clock radius (0.2 to 0.8) */
  hourHandLength?: number;

  /** Mantine color for the hours hand */
  hourHandColor?: MantineColor;

  /** Opacity for the hours hand (0 = hidden, 1 = fully visible) */
  hourHandOpacity?: number;

  /** Distance of the hour numbers from the center as a percentage of the radius (0.5 = 50%, 0.83 = default) */
  hourNumbersDistance?: number;

  /** Props for primary hour numbers (12, 3, 6, 9) Text component */
  primaryNumbersProps?: TextProps;

  /** Props for secondary hour numbers (1, 2, 4, 5, 7, 8, 10, 11) Text component */
  secondaryNumbersProps?: TextProps;

  /** Timezone for displaying time in different countries (e.g., 'America/New_York', 'Europe/London', 'Asia/Tokyo'). Without it, or with one the browser does not know, the reader's own */
  timezone?: Timezone;

  /** Whether the clock should update in real time (default: `true`) */
  running?: boolean;

  /** Time value to display. Can be a string ("10:30", "18:15:07"), Date, or dayjs object. When running=true, this sets the starting time. When running=false and no value is provided, displays the current time. */
  value?: string | Date | Dayjs;

  /** Custom aria-label for the clock. If not provided, a default label with the current time will be used. */
  ariaLabel?: string;

  /** Shape of the clock face (default: 'circle') */
  shape?: 'circle' | 'rounded-rect';

  /** Aspect ratio for rounded-rect shape (default: 1, range: 0.6-1.5). Values > 1 = taller, < 1 = wider */
  aspectRatio?: number;

  /** Border radius in pixels for rounded-rect shape. Default: 20% of shorter side */
  borderRadius?: number;

  /** Callback fired on each time update with the time the clock shows */
  onTimeChange?: (time: {
    hours: number;
    minutes: number;
    seconds: number;
    milliseconds: number;
  }) => void;

  /** Custom render function for the hour hand */
  renderHourHand?: (props: HandRenderProps) => React.ReactNode;

  /** Custom render function for the minute hand */
  renderMinuteHand?: (props: HandRenderProps) => React.ReactNode;

  /** Custom render function for the second hand (including counterweight) */
  renderSecondHand?: (props: HandRenderProps) => React.ReactNode;

  /** Array of time sectors to display on the clock face */
  sectors?: ClockSector[];

  /** Custom content rendered on the clock face, between the background and ticks/hands */
  faceContent?: React.ReactNode;

  /** Animate hands from 12:00 to current time on mount (default: false). Skipped with reduced motion (the theme's `respectReducedMotion` and the reader's setting) */
  animateOnMount?: boolean;

  /** Duration of mount animation in ms (default: 1000) */
  animateOnMountDuration?: number;
}

export interface HandRenderProps {
  /** Rotation angle in degrees (0 = 12 o'clock) */
  angle: number;
  /** Hand length in pixels */
  length: number;
  /** Hand width/thickness in pixels */
  width: number;
  /** Center X coordinate */
  centerX: number;
  /** Center Y coordinate */
  centerY: number;
  /** Total clock size in pixels */
  clockSize: number;
}

export interface ClockSector {
  /** Start time (e.g., "09:00" or "09:00:00") */
  from: string;
  /** End time (e.g., "10:30"). Twelve hours or more after `from`, the sector covers the whole face */
  to: string;
  /** Sector color (CSS color string, e.g., "#ff0000", "rgb(255,0,0)") */
  color?: string;
  /** Sector opacity (0-1) */
  opacity?: number;
  /** Label for tooltip/accessibility */
  label?: string;
  /** Enable click/hover interactivity */
  interactive?: boolean;
  /** Click handler */
  onClick?: (sector: ClockSector) => void;
  /** Hover handler */
  onHover?: (sector: ClockSector, entering: boolean) => void;
}

export interface ClockArcsProps {
  /** Toggle seconds arc visibility (preferred) */
  withSecondsArc?: boolean;
  /** Start time for seconds arc (e.g., "12:00:00") */
  secondsArcFrom?: string | Date;
  /** Direction for seconds arc */
  secondsArcDirection?: 'clockwise' | 'counterClockwise';
  /** Color for seconds arc */
  secondsArcColor?: MantineColor;
  /** Opacity for seconds arc (0 = hidden, 1 = fully visible) */
  secondsArcOpacity?: number;

  /** Toggle minutes arc visibility (preferred) */
  withMinutesArc?: boolean;
  /** Start time for minutes arc (e.g., "12:00") */
  minutesArcFrom?: string | Date;
  /** Direction for minutes arc */
  minutesArcDirection?: 'clockwise' | 'counterClockwise';
  /** Color for minutes arc */
  minutesArcColor?: MantineColor;
  /** Opacity for minutes arc (0 = hidden, 1 = fully visible) */
  minutesArcOpacity?: number;

  /** Toggle hours arc visibility (preferred) */
  withHoursArc?: boolean;
  /** Start time for hours arc (e.g., "12:00") */
  hoursArcFrom?: string | Date;
  /** Direction for hours arc */
  hoursArcDirection?: 'clockwise' | 'counterClockwise';
  /** Color for hours arc */
  hoursArcColor?: MantineColor;
  /** Opacity for hours arc (0 = hidden, 1 = fully visible) */
  hoursArcOpacity?: number;
}

export interface ClockProps
  extends BoxProps, ClockBaseProps, ClockArcsProps, StylesApiProps<ClockFactory> {}

export type ClockFactory = Factory<{
  props: ClockProps;
  ref: HTMLDivElement;
  stylesNames: ClockStylesNames;
  vars: ClockCssVariables;
  staticComponents: {
    Digital: typeof ClockDigital;
    Countdown: typeof ClockCountdown;
  };
}>;

export const defaultProps: Partial<ClockProps> = defaultClockProps;

const defaultClockSizes = {
  xs: 100,
  sm: 200,
  md: 400,
  lg: 480,
  xl: 512,
};

const varsResolver = createVarsResolver<ClockFactory>((theme, props) => {
  const c = (color: string) => parseThemeColor({ color, theme }).value;
  return {
    root: {
      '--clock-size': undefined as unknown as string,
      '--clock-color': c(props.color || ''),
      '--clock-hour-ticks-color': c(props.hourTicksColor || ''),
      '--clock-hour-ticks-opacity': round2(props.hourTicksOpacity ?? 1).toString(),
      '--clock-minute-ticks-color': c(props.minuteTicksColor || ''),
      '--clock-minute-ticks-opacity': round2(props.minuteTicksOpacity ?? 1).toString(),
      '--clock-primary-numbers-color': c(props.primaryNumbersColor || ''),
      '--clock-primary-numbers-opacity': round2(props.primaryNumbersOpacity ?? 1).toString(),
      '--clock-secondary-numbers-color': c(props.secondaryNumbersColor || ''),
      '--clock-secondary-numbers-opacity': round2(props.secondaryNumbersOpacity ?? 1).toString(),
      '--clock-second-hand-color': c(props.secondHandColor || ''),
      '--clock-minute-hand-color': c(props.minuteHandColor || ''),
      '--clock-hour-hand-color': c(props.hourHandColor || ''),
      '--clock-seconds-arc-color': c(props.secondsArcColor || props.secondHandColor || ''),
      '--clock-minutes-arc-color': c(props.minutesArcColor || props.minuteHandColor || ''),
      '--clock-hours-arc-color': c(props.hoursArcColor || props.hourHandColor || ''),
    },
  };
});

export const Clock = factory<ClockFactory>((_props) => {
  const { ref, ...restProps } = _props as typeof _props & { ref?: React.Ref<HTMLDivElement> };
  const props = useProps('Clock', defaultProps, restProps);
  const [now, setNow] = useState(() => {
    const present = Date.now();
    return { present, shown: present };
  });
  const [hasMounted, setHasMounted] = useState(false);
  // How far a running clock is ahead of the present time, in milliseconds: 0 without a `value`
  const ahead = useRef(0);
  const theme = useMantineTheme();
  const reduceMotion = useReducedMotion() && theme.respectReducedMotion;
  const onTimeChange = useCallbackRef(_props.onTimeChange);
  const containerRef = useRef<HTMLDivElement>(null);
  const [measuredSize, setMeasuredSize] = useState<number | null>(null);
  const mergedRef = useMergedRef(ref, containerRef);

  const {
    // Clock-specific props that should not be passed to DOM
    size,
    color,
    hourTicksColor,
    hourTicksOpacity,
    minuteTicksColor,
    minuteTicksOpacity,
    primaryNumbersColor,
    primaryNumbersOpacity,
    secondaryNumbersColor,
    secondaryNumbersOpacity,
    secondHandBehavior,
    secondHandColor,
    secondHandOpacity,
    secondHandLength,
    secondHandSize,
    minuteHandColor,
    minuteHandOpacity,
    minuteHandSize,
    minuteHandLength,
    hourHandColor,
    hourHandOpacity,
    hourHandSize,
    hourHandLength,
    hourNumbersDistance,
    primaryNumbersProps,
    secondaryNumbersProps,
    timezone,
    running,
    value,
    ariaLabel,
    withSecondsArc,
    secondsArcFrom,
    secondsArcDirection,
    secondsArcColor,
    secondsArcOpacity,
    withMinutesArc,
    minutesArcFrom,
    minutesArcDirection,
    minutesArcColor,
    minutesArcOpacity,
    withHoursArc,
    hoursArcFrom,
    hoursArcDirection,
    hoursArcColor,
    hoursArcOpacity,
    sectors,
    faceContent,
    animateOnMount,
    animateOnMountDuration,
    shape,
    aspectRatio,
    borderRadius,
    onTimeChange: _onTimeChange,
    renderHourHand,
    renderMinuteHand,
    renderSecondHand,
    // Styles API props
    classNames,
    style,
    styles,
    unstyled,
    vars,
    className,
    ...others
  } = props;

  const behavior = reduceMotion && secondHandBehavior === 'smooth' ? 'tick' : secondHandBehavior;

  const getStyles = useStyles<ClockFactory>({
    name: 'Clock',
    props,
    classes,
    className,
    style,
    classNames,
    styles,
    unstyled,
    vars,
    varsResolver,
  });

  // Resolve responsive size to scalar value via useMatches
  const resolvedSize = useMatches(
    typeof size === 'object' && size !== null && !Array.isArray(size)
      ? (size as Record<string, unknown>)
      : { base: size ?? defaultProps.size }
  ) as MantineSize | number | string | undefined;

  const isAutoSize = resolvedSize === 'auto';

  const effectiveSize = isAutoSize
    ? (measuredSize ?? 400)
    : Math.round(
        px(
          getSize(
            typeof resolvedSize === 'string' && resolvedSize in defaultClockSizes
              ? defaultClockSizes[resolvedSize as keyof typeof defaultClockSizes]
              : resolvedSize || defaultProps.size!,
            'clock-size'
          )
        ) as number
      );

  const geometry = useMemo(
    () => createGeometry(effectiveSize, shape, { aspectRatio, borderRadius }),
    [effectiveSize, shape, aspectRatio, borderRadius]
  );

  useEffect(() => {
    setHasMounted(true);
  }, []);

  // ResizeObserver for auto sizing
  useEffect(() => {
    if (!isAutoSize || !hasMounted) {
      return;
    }

    const element = containerRef.current;
    if (!element || typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        const { width, height } = entry.contentRect;
        const newSize = Math.round(Math.min(width, height));
        if (newSize > 0) {
          setMeasuredSize(newSize);
        }
      }
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [isAutoSize, hasMounted]);

  // What a running clock starts from. A `Date` written inline is a new object at every render, so
  // it counts for its second. A time of day is another moment in another timezone
  const moment = value && typeof value !== 'string' ? Math.floor(value.valueOf() / 1000) : value;
  const startKey =
    typeof moment === 'string' && TIME_OF_DAY.test(moment) ? `${moment} ${timezone}` : moment;

  // A running `value` starts here, on its own second. It is ahead by whole seconds, so that it
  // changes second together with every other clock
  useEffect(() => {
    if (running) {
      const start = parseTimeValue(value, timezone);
      const second = (time: number) => Math.floor(time / 1000);
      ahead.current = start ? (second(start.getTime()) - second(Date.now())) * 1000 : 0;
    }
  }, [running, startKey]);

  useEffect(() => {
    if (!running) {
      return undefined;
    }

    const update = () => {
      const present = Date.now();
      const shown = present + ahead.current;
      setNow({ present, shown });
      const { hour, minute, second, millisecond } = wallTime(new Date(shown), timezone);
      onTimeChange({ hours: hour, minutes: minute, seconds: second, milliseconds: millisecond });
    };

    update();

    if (behavior === 'smooth') {
      let frame = requestAnimationFrame(function animate() {
        frame = requestAnimationFrame(animate);
        update();
      });
      return () => cancelAnimationFrame(frame);
    }

    return startTicker(tickStep(behavior), update);
  }, [running, startKey, behavior, timezone]);

  // Prevent hydration mismatch by not rendering dynamic content during SSR
  if (!hasMounted) {
    return (
      <Box
        {...getStyles('root', {
          style: {
            ...({ '--clock-size': `${effectiveSize}px` } as React.CSSProperties),
            ...(isAutoSize
              ? { width: '100%', height: '100%' }
              : { width: geometry.width, height: geometry.height }),
          },
        })}
        ref={mergedRef}
        role="img"
        aria-label={ariaLabel || 'Clock'}
        {...others}
      >
        {/* Render static clock structure during SSR */}
        <Box
          {...getStyles('clockContainer', {
            style: {
              width: geometry.width,
              height: geometry.height,
            },
          })}
        >
          <Box
            {...getStyles('glassWrapper', {
              style: { width: geometry.width, height: geometry.height },
            })}
          >
            <Box
              {...getStyles('clockFace', {
                style: {
                  width: geometry.width,
                  height: geometry.height,
                  borderRadius: geometry.borderRadius(),
                  clipPath: geometry.clipPath(),
                },
              })}
            >
              {/* Custom face content */}
              {faceContent && <Box {...getStyles('faceContent')}>{faceContent}</Box>}
              {/* Static hour marks and numbers only — shared ClockFaceStatic */}
              <ClockFaceStatic
                getStyles={getStyles}
                effectiveSize={effectiveSize}
                geometry={geometry}
                hourTicksOpacity={hourTicksOpacity}
                minuteTicksOpacity={minuteTicksOpacity}
                primaryNumbersOpacity={primaryNumbersOpacity}
                secondaryNumbersOpacity={secondaryNumbersOpacity}
                hourNumbersDistance={hourNumbersDistance}
                primaryNumbersProps={primaryNumbersProps}
                secondaryNumbersProps={secondaryNumbersProps}
              />
            </Box>
          </Box>
        </Box>
      </Box>
    );
  }

  // Stopped, the clock shows its `value`, or the present time without one
  const effectiveTime = running
    ? new Date(now.shown)
    : (parseTimeValue(value, timezone) ?? new Date(now.present));

  // Build aria-label from the effective time
  const shown = wallTime(effectiveTime, timezone);
  const computedAriaLabel =
    ariaLabel || `Clock showing ${pad(shown.hour)}:${pad(shown.minute)}:${pad(shown.second)}`;

  return (
    <Box
      {...getStyles('root', {
        style: {
          ...({ '--clock-size': `${effectiveSize}px` } as React.CSSProperties),
          ...(isAutoSize
            ? { width: '100%', height: '100%' }
            : { width: geometry.width, height: geometry.height }),
        },
      })}
      ref={mergedRef}
      role="img"
      aria-label={computedAriaLabel}
      {...others}
    >
      <RealClock
        time={effectiveTime}
        getStyles={getStyles}
        effectiveSize={effectiveSize}
        geometry={geometry}
        timezone={timezone}
        hourHandSize={hourHandSize}
        minuteHandSize={minuteHandSize}
        secondHandSize={secondHandSize}
        hourHandLength={hourHandLength}
        minuteHandLength={minuteHandLength}
        secondHandLength={secondHandLength}
        secondHandBehavior={behavior}
        secondHandOpacity={secondHandOpacity}
        minuteHandOpacity={minuteHandOpacity}
        hourHandOpacity={hourHandOpacity}
        hourTicksOpacity={hourTicksOpacity}
        minuteTicksOpacity={minuteTicksOpacity}
        primaryNumbersOpacity={primaryNumbersOpacity}
        secondaryNumbersOpacity={secondaryNumbersOpacity}
        hourNumbersDistance={hourNumbersDistance}
        primaryNumbersProps={primaryNumbersProps}
        secondaryNumbersProps={secondaryNumbersProps}
        withSecondsArc={withSecondsArc}
        secondsArcFrom={secondsArcFrom}
        secondsArcDirection={secondsArcDirection}
        secondsArcOpacity={secondsArcOpacity}
        withMinutesArc={withMinutesArc}
        minutesArcFrom={minutesArcFrom}
        minutesArcDirection={minutesArcDirection}
        minutesArcOpacity={minutesArcOpacity}
        withHoursArc={withHoursArc}
        hoursArcFrom={hoursArcFrom}
        hoursArcDirection={hoursArcDirection}
        hoursArcOpacity={hoursArcOpacity}
        sectors={sectors}
        faceContent={faceContent}
        animateOnMount={animateOnMount && !reduceMotion}
        animateOnMountDuration={animateOnMountDuration}
        renderHourHand={renderHourHand}
        renderMinuteHand={renderMinuteHand}
        renderSecondHand={renderSecondHand}
      />
    </Box>
  );
});

Clock.Digital = ClockDigital;
Clock.Countdown = ClockCountdown;
Clock.classes = classes;
Clock.displayName = 'Clock';
