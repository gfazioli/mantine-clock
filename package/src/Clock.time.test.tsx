import { render } from '@mantine-tests/core';
import { createTheme, MantineProvider } from '@mantine/core';
import { act, render as renderBare } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import dayjs from 'dayjs';
import React from 'react';
import { Clock, type ClockProps, type ClockSector } from './Clock';
import { createGeometry } from './geometry';
import { readFileSync } from 'node:fs';
import path from 'node:path';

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

describe('Clock sectors', () => {
  const geometry = createGeometry(400);
  const sector = (from: number, to: number) =>
    geometry.sectorPath(from, to, geometry.handLength(0.57), 'clockwise');
  const wholeFace = sector(0, 360);

  it.each([
    ['11 hours', '08:00', '19:00', sector(240, 210)],
    ['11 hours and 59 minutes', '08:00', '19:59', sector(240, 239.5)],
    ['12 hours', '08:00', '20:00', wholeFace],
    ['14 hours', '08:00', '22:00', wholeFace],
    ['across noon', '11:00', '13:00', sector(330, 30)],
    ['across midnight', '22:00', '06:00', sector(300, 180)],
    ['13 hours across midnight', '20:00', '09:00', wholeFace],
    ['a whole day', '00:00', '24:00', wholeFace],
    ['two hours up to midnight', '22:00', '24:00', sector(300, 0)],
    ['nothing between two equal times', '09:00', '09:00', sector(270, 270)],
    ['nothing within a minute', '09:00:10', '09:00:50', sector(270, 270)],
  ])('draws %s', (_name, from, to, expected) => {
    for (const timezone of [undefined, 'Europe/Rome']) {
      const { container, unmount } = render(<Clock timezone={timezone} sectors={[{ from, to }]} />);
      expect(pathsOf(container)).toEqual([expected]);
      unmount();
    }
  });

  describe('with a pointer', () => {
    // The stylesheet is not loaded in Jest: take the layers it closes to the pointer from the file,
    // so that user-event meets them as a browser does
    const css = readFileSync(path.join(process.cwd(), 'package/src/Clock.module.css'), 'utf8');
    const closed = Array.from(
      css.matchAll(/^\.(\w+) \{[^}]*pointer-events: none/gm),
      ([, name]) => name
    );
    let style: HTMLStyleElement;

    beforeEach(() => {
      style = document.createElement('style');
      style.textContent = closed.map((name) => `.${name} { pointer-events: none; }`).join('\n');
      document.head.append(style);
    });
    afterEach(() => style.remove());

    const setup = (props: Partial<ClockSector>, clockProps?: ClockProps) => {
      const onClick = jest.fn();
      const onHover = jest.fn();
      const { container } = render(
        <Clock
          {...clockProps}
          sectors={[{ from: '09:00', to: '10:30', onClick, onHover, ...props }]}
        />
      );
      return { onClick, onHover, target: container.querySelector('.arcsLayer path')! };
    };

    it('reads the closed layers from the stylesheet', () => {
      expect(closed).toEqual(expect.arrayContaining(['glassWrapper', 'arcsLayer']));
    });

    it.each(['circle', 'rounded-rect'] as const)(
      'clicks an interactive sector (%s)',
      async (shape) => {
        const { onClick, onHover, target } = setup({ interactive: true }, { shape });
        await userEvent.click(target);
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(onHover).toHaveBeenLastCalledWith(expect.anything(), true);
        await userEvent.unhover(target);
        expect(onHover).toHaveBeenLastCalledWith(expect.anything(), false);
      }
    );

    it('lets the pointer through a sector that is not interactive', async () => {
      const { target } = setup({});
      await expect(userEvent.click(target)).rejects.toThrow('pointer-events: none');
    });
  });
});

describe('Clock hands', () => {
  const styleOf = (container: HTMLElement, part: string) =>
    container.querySelector<HTMLElement>(`.mantine-Clock-${part}`)!.style;
  const px = (value: string) => parseFloat(value);

  /** The middle of the bottom edge of a hand, which it turns around */
  const pivotOf = (container: HTMLElement, part: string) => {
    const style = styleOf(container, part);
    const [x, y = 0] = style.translate.split(' ').map(px);
    expect([style.left, style.top, style.width, style.height].map(px).every(Number.isInteger)).toBe(
      true
    );
    return [px(style.left) + px(style.width) / 2 + x, px(style.top) + px(style.height) + y];
  };

  it.each(Array.from({ length: 21 }, (_, i) => 100 + i * 15).concat([190, 204, 400]))(
    'turns every hand around the middle of the center dot (size %i)',
    (size) => {
      for (const props of [{}, { shape: 'rounded-rect', aspectRatio: 1.21 }] as const) {
        const { container, unmount } = render(<Clock size={size} {...props} />);
        const dot = styleOf(container, 'centerDot');
        const middle = [px(dot.left) + px(dot.width) / 2, px(dot.top) + px(dot.height) / 2];
        for (const hand of ['hourHand', 'minuteHand', 'secondHandContainer']) {
          expect(pivotOf(container, hand)).toEqual(middle);
        }
        const weight = styleOf(container, 'secondHandCounterweight');
        const second = styleOf(container, 'secondHandContainer');
        expect(px(weight.left) + px(weight.width) / 2).toBe(px(second.width) / 2);
        unmount();
      }
    }
  );

  it('gives the pivot to the hands an app draws', () => {
    const hand = jest.fn(() => null);
    const { container } = render(
      <Clock size={200} renderHourHand={hand} renderMinuteHand={hand} />
    );
    const [centerX, centerY] = pivotOf(container, 'secondHandContainer');
    expect([centerX, centerY]).toEqual([100.5, 100.5]);
    expect(hand).toHaveBeenCalled();
    for (const [params] of hand.mock.calls as unknown as [object][]) {
      expect(params).toMatchObject({ centerX, centerY });
    }
  });

  it('turns around the exact center when the second hand is not its own', () => {
    for (const props of [{ secondHandOpacity: 0 }, { renderSecondHand: () => null }]) {
      const { container, unmount } = render(<Clock size={204} {...props} />);
      const dot = styleOf(container, 'centerDot');
      expect([px(dot.left) + px(dot.width) / 2, px(dot.top) + px(dot.height) / 2]).toEqual([
        102, 102,
      ]);
      expect(pivotOf(container, 'hourHand')).toEqual([102, 102]);
      unmount();
    }
  });

  it('keeps the center dot when the second hand is hidden', () => {
    const hidden = render(<Clock secondHandOpacity={0} />);
    expect(hidden.container.querySelector('.mantine-Clock-secondHand')).not.toBeInTheDocument();
    expect(styleOf(hidden.container, 'centerDot').opacity).toBe('1');

    const faded = render(<Clock secondHandOpacity={0.4} />);
    expect(styleOf(faded.container, 'centerDot').opacity).toBe('0.4');
    expect(styleOf(faded.container, 'secondHand').opacity).toBe('0.4');
  });
});

describe('Clock with reduced motion', () => {
  const original = window.matchMedia;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-15T12:34:56.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
    window.matchMedia = original;
  });

  const setup = (reader: boolean, theme: boolean, props: ClockProps) => {
    window.matchMedia = ((query: string) => ({
      ...original(query),
      matches: reader && query.includes('prefers-reduced-motion'),
    })) as typeof window.matchMedia;
    return render(
      <MantineProvider theme={createTheme({ respectReducedMotion: theme })}>
        <Clock timezone="UTC" {...props} />
      </MantineProvider>
    ).container;
  };

  /** How many positions the second hand takes in two seconds */
  const positions = (container: HTMLElement) => {
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      advance(50);
      seen.add(angleOf(container, 'secondHandContainer'));
    }
    return Array.from(seen);
  };

  it('ticks once a second instead of moving at every frame', () => {
    const container = setup(true, true, { secondHandBehavior: 'smooth' });
    expect(positions(container)).toEqual([336, 342, 348]);
  });

  it.each([
    [true, false],
    [false, true],
  ])('stays smooth unless reader and theme both ask (%p, %p)', (reader, theme) => {
    const container = setup(reader, theme, { secondHandBehavior: 'smooth' });
    expect(positions(container).length).toBeGreaterThan(30);
  });

  it('shows the hands in place at once instead of swinging them', () => {
    const still = setup(true, true, { animateOnMount: true });
    expect(angleOf(still, 'secondHandContainer')).toBe(336);

    const moving = setup(true, false, { animateOnMount: true });
    expect(angleOf(moving, 'secondHandContainer')).toBe(0);
  });
});
