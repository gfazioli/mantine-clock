import { Box, GetStylesApi } from '@mantine/core';
import React, { useEffect, useState } from 'react';
import type { ClockArcsProps, ClockBaseProps, ClockFactory } from './Clock';
import {
  CENTER_DOT_RATIO,
  COUNTERWEIGHT_MULTIPLIER,
  defaultClockProps as defaultProps,
  parseTimeValue,
  round2,
  tickStep,
} from './clock-utils';
import { ClockFaceStatic } from './ClockFaceStatic';
import {
  hourAngleFromDate,
  hourSweep,
  minuteAngleFromDate,
  secondAngleFromDate,
  type ClockGeometry,
} from './geometry';
import { wallTime } from './wall-time';

interface RealClockProps extends ClockBaseProps, ClockArcsProps {
  time: Date;
  getStyles: GetStylesApi<ClockFactory>;
  effectiveSize: number;
  geometry: ClockGeometry;
}

export const RealClock = React.memo((props: RealClockProps) => {
  const {
    time,
    timezone: tz,
    getStyles,
    effectiveSize,
    geometry,
    hourHandSize,
    minuteHandSize,
    secondHandSize,
    hourHandLength,
    minuteHandLength,
    secondHandLength,
    secondHandBehavior,
    secondHandOpacity,
    minuteHandOpacity,
    hourHandOpacity,
    hourTicksOpacity,
    minuteTicksOpacity,
    primaryNumbersOpacity,
    secondaryNumbersOpacity,
    hourNumbersDistance = 0.75, // Default distance for hour numbers
    primaryNumbersProps,
    secondaryNumbersProps,
    withSecondsArc,
    secondsArcFrom,
    secondsArcDirection = 'clockwise',
    withMinutesArc,
    minutesArcFrom,
    minutesArcDirection = 'clockwise',
    withHoursArc,
    hoursArcFrom,
    hoursArcDirection = 'clockwise',
    secondsArcOpacity,
    minutesArcOpacity,
    hoursArcOpacity,
    renderHourHand,
    renderMinuteHand,
    renderSecondHand,
    sectors,
    faceContent,
    animateOnMount,
    animateOnMountDuration,
  } = props;

  // Calculate angles for clock hands (12 o'clock = 0 degrees)
  const hourAngle = hourAngleFromDate(time, tz);
  const minuteAngle = minuteAngleFromDate(time, tz);
  const { second: seconds, millisecond: milliseconds } = wallTime(time, tz);

  // A smooth second hand follows the milliseconds, the others move by whole steps
  const step = tickStep(secondHandBehavior);
  const secondAngle =
    secondHandBehavior === 'smooth'
      ? secondAngleFromDate(time, tz)
      : (seconds + (Math.floor(milliseconds / step) * step) / 1000) * 6;

  // --- Mount animation (Phase 6) ---
  const [mountPhase, setMountPhase] = useState<'initial' | 'animating' | 'done'>(
    animateOnMount ? 'initial' : 'done'
  );

  useEffect(() => {
    if (mountPhase === 'initial') {
      // After first render at 0deg, trigger animation to real angles
      const rafId = requestAnimationFrame(() => {
        setMountPhase('animating');
      });
      return () => cancelAnimationFrame(rafId);
    } else if (mountPhase === 'animating') {
      const timer = setTimeout(
        () => {
          setMountPhase('done');
        },
        (animateOnMountDuration ?? 1000) + 50
      );
      return () => clearTimeout(timer);
    }
  }, [mountPhase, animateOnMountDuration]);

  const showTransition = mountPhase === 'animating';
  const handAngles =
    mountPhase === 'initial'
      ? { hour: 0, minute: 0, second: 0 }
      : { hour: round2(hourAngle), minute: round2(minuteAngle), second: round2(secondAngle) };

  const transitionStyle = showTransition
    ? {
        transition: `transform ${animateOnMountDuration ?? 1000}ms cubic-bezier(0.34, 1.56, 0.64, 1)`,
      }
    : undefined;

  // Use effective size for all calculations to maintain proportions
  const size = effectiveSize;
  const { centerX, centerY } = geometry;
  const calculatedHourHandLength = geometry.handLength(
    hourHandLength ?? defaultProps.hourHandLength!
  );
  const calculatedMinuteHandLength = geometry.handLength(
    minuteHandLength ?? defaultProps.minuteHandLength!
  );
  const calculatedSecondHandLength = geometry.handLength(
    secondHandLength ?? defaultProps.secondHandLength!
  );

  // Where an arc starts: `null` is 12 o'clock, `undefined` leaves the arc out, as a start that is
  // not a time does
  const arcStart = (enabled?: boolean, opacity = 1, from?: string | Date) => {
    if (!enabled || opacity === 0) {
      return undefined;
    }
    return from ? (parseTimeValue(from, tz) ?? undefined) : null;
  };
  const secondsStart = arcStart(withSecondsArc, secondsArcOpacity, secondsArcFrom);
  const minutesStart = arcStart(withMinutesArc, minutesArcOpacity, minutesArcFrom);
  const hoursStart = arcStart(withHoursArc, hoursArcOpacity, hoursArcFrom);
  const hasArcs = [secondsStart, minutesStart, hoursStart].some((start) => start !== undefined);

  const rawHourHandWidth = size * (hourHandSize ?? defaultProps.hourHandSize!);
  const rawMinuteHandWidth = size * (minuteHandSize ?? defaultProps.minuteHandSize!);
  const rawSecondHandWidth = size * (secondHandSize ?? defaultProps.secondHandSize!);
  const secondOpacity = round2(secondHandOpacity ?? defaultProps.secondHandOpacity!);
  const showSecondHand = secondOpacity !== 0;

  // The hands, the counterweight and the center dot turn around one pivot. A browser paints a box on
  // whole pixels, so everything has whole widths, and the thin second hand decides where the pivot
  // is: in the middle of a pixel when its width is odd, on the line between two when it is even
  const wholePixels = (width: number) => Math.max(width > 0 ? 1 : 0, Math.round(width));
  const secondHandWidth = wholePixels(rawSecondHandWidth);
  const odd = showSecondHand && !renderSecondHand ? secondHandWidth % 2 : 0;
  const pivotX = centerX + odd / 2;
  const pivotY = centerY + odd / 2;
  /** The whole width nearest to `width` that has its middle on the pivot */
  const aroundPivot = (width: number) =>
    width > 0 ? Math.max(1, 2 * Math.round((width - odd) / 2) + odd) : 0;
  const counterweightWidth = aroundPivot(rawSecondHandWidth * COUNTERWEIGHT_MULTIPLIER);
  const centerSize = aroundPivot(size * CENTER_DOT_RATIO);

  /** Where a hand sits. The box is on whole pixels, `translate` adds the half a pixel to the pivot */
  const handPosition = (width: number, length: number): React.CSSProperties => {
    const left = pivotX - width / 2;
    return {
      width,
      height: length,
      top: centerY - length,
      left: Math.floor(left),
      translate: `${left - Math.floor(left)}px ${odd / 2}px`,
    };
  };

  return (
    <Box
      {...getStyles('clockContainer', {
        style: {
          width: geometry.width,
          height: geometry.height,
        },
      })}
    >
      {/* Glass wrapper with shadow */}
      <Box
        {...getStyles('glassWrapper', {
          style: { width: geometry.width, height: geometry.height },
        })}
      >
        {/* Clock face */}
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
          {/* Arcs layer (rendered above face, below hands) */}
          {(hasArcs || (sectors && sectors.length > 0)) && (
            <svg
              {...getStyles('arcsLayer', {
                style: { width: geometry.width, height: geometry.height },
              })}
              viewBox={`0 0 ${geometry.width} ${geometry.height}`}
            >
              {/* Sectors (rendered below arcs) */}
              {sectors &&
                sectors.length > 0 &&
                sectors.map((sector, idx) => {
                  const fromDate = parseTimeValue(sector.from, tz);
                  const toDate = parseTimeValue(sector.to, tz);
                  if (!fromDate || !toDate) {
                    return null;
                  }

                  const startAngle = hourAngleFromDate(fromDate, tz);
                  const endAngle = startAngle + hourSweep(fromDate, toDate, tz);
                  const sectorRadius = calculatedMinuteHandLength;

                  return (
                    <path
                      key={`sector-${idx}`}
                      d={geometry.sectorPath(startAngle, endAngle, sectorRadius, 'clockwise')}
                      fill={sector.color || 'var(--clock-second-hand-color-resolved)'}
                      fillOpacity={round2(sector.opacity ?? 0.2)}
                      // The layers around it let the pointer through
                      style={
                        sector.interactive
                          ? { cursor: 'pointer', pointerEvents: 'auto' }
                          : undefined
                      }
                      role={sector.interactive ? 'button' : undefined}
                      tabIndex={sector.interactive ? 0 : undefined}
                      aria-label={sector.interactive ? sector.label : undefined}
                      onClick={
                        sector.interactive && sector.onClick
                          ? () => sector.onClick!(sector)
                          : undefined
                      }
                      onKeyDown={
                        sector.interactive && sector.onClick
                          ? (e: React.KeyboardEvent) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                sector.onClick!(sector);
                              }
                            }
                          : undefined
                      }
                      onMouseEnter={
                        sector.interactive && sector.onHover
                          ? () => sector.onHover!(sector, true)
                          : undefined
                      }
                      onMouseLeave={
                        sector.interactive && sector.onHover
                          ? () => sector.onHover!(sector, false)
                          : undefined
                      }
                    >
                      {sector.label && <title>{sector.label}</title>}
                    </path>
                  );
                })}
              {hoursStart !== undefined && (
                <path
                  d={geometry.sectorPath(
                    hourAngleFromDate(hoursStart, tz),
                    hourAngle,
                    calculatedHourHandLength,
                    hoursArcDirection
                  )}
                  fill="var(--clock-hours-arc-color-resolved)"
                  fillOpacity={round2(hoursArcOpacity ?? 1)}
                />
              )}
              {minutesStart !== undefined && (
                <path
                  d={geometry.sectorPath(
                    minuteAngleFromDate(minutesStart, tz),
                    minuteAngle,
                    calculatedMinuteHandLength,
                    minutesArcDirection
                  )}
                  fill="var(--clock-minutes-arc-color-resolved)"
                  fillOpacity={round2(minutesArcOpacity ?? 1)}
                />
              )}
              {secondsStart !== undefined && (
                <path
                  d={geometry.sectorPath(
                    secondAngleFromDate(secondsStart, tz),
                    secondAngle,
                    calculatedSecondHandLength,
                    secondsArcDirection
                  )}
                  fill="var(--clock-seconds-arc-color-resolved)"
                  fillOpacity={round2(secondsArcOpacity ?? 1)}
                />
              )}
            </svg>
          )}
          {/* Hour marks container — shared ClockFaceStatic */}
          <ClockFaceStatic
            getStyles={getStyles}
            effectiveSize={size}
            geometry={geometry}
            hourTicksOpacity={hourTicksOpacity}
            minuteTicksOpacity={minuteTicksOpacity}
            primaryNumbersOpacity={primaryNumbersOpacity}
            secondaryNumbersOpacity={secondaryNumbersOpacity}
            hourNumbersDistance={hourNumbersDistance}
            primaryNumbersProps={primaryNumbersProps}
            secondaryNumbersProps={secondaryNumbersProps}
          />

          {/* Hour hand */}
          {(hourHandOpacity ?? defaultProps.hourHandOpacity!) !== 0 &&
            (renderHourHand ? (
              renderHourHand({
                angle: handAngles.hour,
                length: calculatedHourHandLength,
                width: round2(rawHourHandWidth),
                centerX: pivotX,
                centerY: pivotY,
                clockSize: size,
              })
            ) : (
              <Box
                {...getStyles('hand', {
                  className: getStyles('hourHand').className,
                  style: {
                    ...handPosition(wholePixels(rawHourHandWidth), calculatedHourHandLength),
                    opacity: round2(hourHandOpacity ?? defaultProps.hourHandOpacity!),
                    borderRadius: `${round2(rawHourHandWidth)}px`,
                    transform: `rotate(${handAngles.hour}deg)`,
                    ...transitionStyle,
                  },
                })}
              />
            ))}

          {/* Minute hand */}
          {(minuteHandOpacity ?? defaultProps.minuteHandOpacity!) !== 0 &&
            (renderMinuteHand ? (
              renderMinuteHand({
                angle: handAngles.minute,
                length: calculatedMinuteHandLength,
                width: round2(rawMinuteHandWidth),
                centerX: pivotX,
                centerY: pivotY,
                clockSize: size,
              })
            ) : (
              <Box
                {...getStyles('hand', {
                  className: getStyles('minuteHand').className,
                  style: {
                    ...handPosition(wholePixels(rawMinuteHandWidth), calculatedMinuteHandLength),
                    opacity: round2(minuteHandOpacity ?? defaultProps.minuteHandOpacity!),
                    borderRadius: `${round2(rawMinuteHandWidth)}px`,
                    transform: `rotate(${handAngles.minute}deg)`,
                    ...transitionStyle,
                  },
                })}
              />
            ))}

          {/* Second hand container */}
          {showSecondHand &&
            (renderSecondHand ? (
              renderSecondHand({
                angle: handAngles.second,
                length: calculatedSecondHandLength,
                width: round2(rawSecondHandWidth),
                centerX: pivotX,
                centerY: pivotY,
                clockSize: size,
              })
            ) : (
              <Box
                {...getStyles('secondHandContainer', {
                  style: {
                    ...handPosition(secondHandWidth, calculatedSecondHandLength),
                    transform: `rotate(${handAngles.second}deg)`,
                    ...transitionStyle,
                  },
                })}
              >
                {/* Second hand */}
                <Box
                  {...getStyles('secondHand', {
                    style: {
                      width: secondHandWidth,
                      height: calculatedSecondHandLength,
                      opacity: secondOpacity,
                    },
                  })}
                />

                {/* Second hand counterweight (B3) */}
                <Box
                  {...getStyles('secondHandCounterweight', {
                    style: {
                      width: counterweightWidth,
                      opacity: secondOpacity,
                      left: (secondHandWidth - counterweightWidth) / 2,
                    },
                  })}
                />
              </Box>
            ))}

          {/* Center blur */}
          <Box {...getStyles('centerBlur')} />

          {/* Center dot */}
          <Box
            {...getStyles('centerDot', {
              style: {
                width: centerSize,
                height: centerSize,
                // The other hands still turn around it when the second hand is hidden
                opacity: showSecondHand ? secondOpacity : 1,
                top: centerY - Math.floor(centerSize / 2),
                left: centerX - Math.floor(centerSize / 2),
              },
            })}
          />
        </Box>
      </Box>
    </Box>
  );
});
RealClock.displayName = 'RealClock';
