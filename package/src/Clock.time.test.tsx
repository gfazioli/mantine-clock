import { render } from '@mantine-tests/core';
import { MantineProvider } from '@mantine/core';
import { act, render as renderBare } from '@testing-library/react';
import dayjs from 'dayjs';
import React from 'react';
import { Clock, type ClockProps } from './Clock';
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

  describe('ticks', () => {
    it('changes on the second, together with a clock mounted at another moment', () => {
      const first = render(<Clock timezone="UTC" />);
      advance(300);
      const second = render(<Clock timezone="UTC" />);

      advance(249);
      expect(nameOf(first.container)).toBe('Clock showing 12:34:56');
      expect(nameOf(second.container)).toBe('Clock showing 12:34:56');
      advance(1);
      expect(nameOf(first.container)).toBe('Clock showing 12:34:57');
      expect(nameOf(second.container)).toBe('Clock showing 12:34:57');
      advance(60_000);
      expect(nameOf(first.container)).toBe('Clock showing 12:35:57');
      expect(nameOf(second.container)).toBe('Clock showing 12:35:57');
    });

    it('is right again after the tab was in the background', () => {
      const { container } = render(<Clock timezone="UTC" />);
      advance(550);
      jest.setSystemTime(new Date('2026-01-15T13:00:00.200Z'));
      advance(1000);
      expect(nameOf(container)).toMatch(/^Clock showing 13:00:0[01]$/);
    });

    it('starts a running value on its own second, and ticks with the others', () => {
      const { container } = render(<Clock value="10:30" timezone="UTC" />);
      expect(nameOf(container)).toBe('Clock showing 10:30:00');
      advance(549);
      expect(nameOf(container)).toBe('Clock showing 10:30:00');
      advance(1);
      expect(nameOf(container)).toBe('Clock showing 10:30:01');
      advance(59_000);
      expect(nameOf(container)).toBe('Clock showing 10:31:00');
    });

    it('starts a running value with milliseconds on its own second', () => {
      const { container } = render(
        <Clock value={new Date('2026-01-15T08:46:18.900Z')} timezone="UTC" />
      );
      expect(nameOf(container)).toBe('Clock showing 08:46:18');
      advance(550);
      expect(nameOf(container)).toBe('Clock showing 08:46:19');
    });

    it('does not start a running value again when its second hand changes', () => {
      const clock = (props: ClockProps) => (
        <MantineProvider>
          <Clock timezone="UTC" {...props} />
        </MantineProvider>
      );
      const { container, rerender } = renderBare(
        clock({ value: '10:30', secondHandBehavior: 'smooth' })
      );
      advance(4000);
      rerender(clock({ value: '10:30', secondHandBehavior: 'tick' }));
      expect(nameOf(container)).toBe('Clock showing 10:30:04');
      advance(550);
      expect(nameOf(container)).toBe('Clock showing 10:30:05');
      rerender(clock({ value: '11:00', secondHandBehavior: 'tick' }));
      expect(nameOf(container)).toBe('Clock showing 11:00:00');
    });

    describe('with a date written inline', () => {
      const Page = ({ date, ...props }: ClockProps & { date: string }) => {
        const [time, setTime] = React.useState<object>();
        renders += 1;
        if (renders > 50) {
          throw new Error('It renders without end');
        }
        return (
          <MantineProvider>
            <Clock value={new Date(date)} onTimeChange={setTime} {...props} />
            <output>{JSON.stringify(time)}</output>
          </MantineProvider>
        );
      };
      let renders = 0;
      beforeEach(() => {
        renders = 0;
      });

      it('goes on when its parent renders, and does not loop with onTimeChange', () => {
        const date = '2026-01-15T09:00:00.700Z';
        const { container, rerender } = renderBare(<Page date={date} timezone="UTC" />);
        advance(3000);
        expect(nameOf(container)).toBe('Clock showing 09:00:03');
        expect(container.querySelector('output')).toHaveTextContent('"seconds":3');
        expect(renders).toBeLessThan(10);

        rerender(<Page date={date} timezone="UTC" color="red" />);
        expect(nameOf(container)).toBe('Clock showing 09:00:03');
        rerender(<Page date="2026-01-15T09:00:10.000Z" timezone="UTC" />);
        expect(nameOf(container)).toBe('Clock showing 09:00:10');
      });

      it('does the same with dayjs', () => {
        const { container, rerender } = renderBare(
          <Page date="" value={dayjs('2026-01-15T09:00:00.000Z')} timezone="UTC" />
        );
        advance(3000);
        rerender(<Page date="" value={dayjs('2026-01-15T09:00:00.000Z')} timezone="UTC" />);
        expect(nameOf(container)).toBe('Clock showing 09:00:03');
        expect(renders).toBeLessThan(10);
      });

      it('goes on in another timezone, where a written time starts again', () => {
        const date = '2026-01-15T09:00:00.000Z';
        const { container, rerender } = renderBare(<Page date={date} timezone="UTC" />);
        advance(3000);
        rerender(<Page date={date} timezone="Europe/Rome" />);
        expect(nameOf(container)).toBe('Clock showing 10:00:03');

        rerender(<Page date={date} value="2026-01-15T09:00:20.000Z" timezone="Europe/Rome" />);
        advance(3000);
        rerender(<Page date={date} value="2026-01-15T09:00:20.000Z" timezone="UTC" />);
        expect(nameOf(container)).toBe('Clock showing 09:00:23');

        rerender(<Page date={date} value="10:30" timezone="Europe/Rome" />);
        advance(3000);
        rerender(<Page date={date} value="10:30" timezone="UTC" />);
        expect(nameOf(container)).toBe('Clock showing 10:30:00');
      });

      it('shows the present time for a date that is not one', () => {
        const { container } = renderBare(<Page date="not a date" timezone="UTC" />);
        advance(1000);
        expect(nameOf(container)).toBe('Clock showing 12:34:57');
        expect(renders).toBeLessThan(10);
      });
    });

    it('shows the present time for a value that is null, as untyped code may pass', () => {
      const { container } = render(<Clock value={null as unknown as undefined} timezone="UTC" />);
      expect(nameOf(container)).toBe('Clock showing 12:34:56');
    });

    it('does not move a running value that is the present time', () => {
      const { container } = render(<Clock value={new Date()} timezone="UTC" />);
      advance(550);
      expect(nameOf(container)).toBe('Clock showing 12:34:57');
    });
  });

  describe('onTimeChange', () => {
    const last = (callback: jest.Mock) => {
      const { hours, minutes, seconds } = callback.mock.calls.at(-1)![0];
      const text = [hours, minutes, seconds].map((part) => String(part).padStart(2, '0'));
      return `Clock showing ${text.join(':')}`;
    };

    it.each(['tick', 'tick-half', 'tick-high-freq', 'smooth'] as const)(
      'gives the time of a running value (%s)',
      (secondHandBehavior) => {
        const onTimeChange = jest.fn();
        const { container } = render(
          <Clock
            value="10:30"
            timezone="Europe/Rome"
            secondHandBehavior={secondHandBehavior}
            onTimeChange={onTimeChange}
          />
        );
        expect(last(onTimeChange)).toBe('Clock showing 10:30:00');
        advance(2600);
        expect(nameOf(container)).toBe('Clock showing 10:30:03');
        expect(last(onTimeChange)).toBe(nameOf(container));
      }
    );

    it('still gives the present time without a value', () => {
      const onTimeChange = jest.fn();
      render(<Clock timezone="Asia/Tokyo" onTimeChange={onTimeChange} />);
      advance(550);
      expect(onTimeChange).toHaveBeenLastCalledWith({
        hours: 21,
        minutes: 34,
        seconds: 57,
        milliseconds: 0,
      });
    });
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

    it('gives onTimeChange the written time on that day', () => {
      jest.setSystemTime(new Date('2026-03-08T12:00:00.000Z'));
      const onTimeChange = jest.fn();
      render(<Clock value="02:30" timezone="Europe/Rome" onTimeChange={onTimeChange} />);
      expect(onTimeChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ hours: 2, minutes: 30 })
      );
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
