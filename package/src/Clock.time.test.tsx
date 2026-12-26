import { render } from '@mantine-tests/core';
import { act } from '@testing-library/react';
import React from 'react';
import { Clock } from './Clock';
import { createGeometry } from './geometry';

const nameOf = (container: HTMLElement) =>
  container.querySelector('.mantine-Clock-root')!.getAttribute('aria-label');
const angleOf = (container: HTMLElement, part: string) =>
  Number(
    /rotate\((.+)deg\)/.exec(
      container.querySelector<HTMLElement>(`.mantine-Clock-${part}`)!.style.transform
    )![1]
  );
const pathsOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.mantine-Clock-arcsLayer path')).map((element) =>
    element.getAttribute('d')
  );
const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

describe('Clock time', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-15T12:34:56.450Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('timezone', () => {
    it('shows the written time on the day the clocks of the reader change', () => {
      // New York skips 02:00-03:00 on this day, Rome does not
      jest.setSystemTime(new Date('2026-03-08T12:00:00.000Z'));
      const { container } = render(
        <Clock
          value="02:30"
          running={false}
          timezone="Europe/Rome"
          sectors={[{ from: '02:30', to: '03:30' }]}
        />
      );
      expect(nameOf(container)).toBe('Clock showing 02:30:00');
      expect(angleOf(container, 'hourHand')).toBe(75);
      const geometry = createGeometry(400);
      expect(pathsOf(container)).toEqual([
        geometry.sectorPath(75, 105, geometry.handLength(0.57), 'clockwise'),
      ]);
    });

    it('falls back to the time of the reader for an unknown timezone', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const unknown = render(
        <Clock timezone="Mars/Olympus" sectors={[{ from: '09:00', to: '10:00' }]} withHoursArc />
      );
      const own = render(<Clock sectors={[{ from: '09:00', to: '10:00' }]} withHoursArc />);
      expect(nameOf(unknown.container)).toBe(nameOf(own.container));
      expect(pathsOf(unknown.container)).toEqual(pathsOf(own.container));
      advance(5000);
      expect(nameOf(unknown.container)).toBe(nameOf(own.container));
      expect(warn).toHaveBeenCalledTimes(1);
    });
  });

  describe('invalid dates', () => {
    const invalid = new Date('x');

    it.each([undefined, 'Europe/Rome'])('leaves out what it cannot read (%p)', (timezone) => {
      const { container } = render(
        <Clock
          timezone={timezone}
          sectors={[
            { from: invalid as unknown as string, to: '10:00', color: 'red' },
            { from: '10:00', to: invalid as unknown as string, color: 'red' },
            { from: '09:00', to: '10:00', color: 'green' },
          ]}
          withHoursArc
          hoursArcFrom={invalid}
          withMinutesArc
          minutesArcFrom={invalid}
          withSecondsArc
          secondsArcFrom={invalid}
        />
      );
      const drawn = container.querySelectorAll('.mantine-Clock-arcsLayer path');
      expect(drawn).toHaveLength(1);
      expect(drawn[0]).toHaveAttribute('fill', 'green');
      expect(container.querySelector('.mantine-Clock-hourHand')).toBeInTheDocument();
      expect(container.querySelectorAll('.mantine-Clock-hourTick')).toHaveLength(12);
    });

    it('shows the present time for an invalid value', () => {
      const { container } = render(<Clock value={invalid} running={false} timezone="UTC" />);
      expect(nameOf(container)).toBe('Clock showing 12:34:56');
    });
  });
});
