import { render } from '@mantine-tests/core';
import { MantineProvider } from '@mantine/core';
import { act } from '@testing-library/react';
import React from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
// Jest resolves the browser build, which needs a TextEncoder jsdom lacks
import { renderToString } from 'react-dom/server.node';
import { Clock } from './Clock';
import { ClockDigital } from './ClockDigital';

describe('ClockDigital', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-01-01T14:30:45.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders with default props', () => {
    const { container } = render(<ClockDigital />);
    const root = container.querySelector('.mantine-ClockDigital-root');
    expect(root).toBeInTheDocument();
  });

  it('renders hours, separator, and minutes', () => {
    const { container } = render(<ClockDigital />);
    expect(container.querySelector('.mantine-ClockDigital-hours')).toBeInTheDocument();
    expect(container.querySelector('.mantine-ClockDigital-separator')).toBeInTheDocument();
    expect(container.querySelector('.mantine-ClockDigital-minutes')).toBeInTheDocument();
  });

  it('renders seconds by default', () => {
    const { container } = render(<ClockDigital />);
    expect(container.querySelector('.mantine-ClockDigital-seconds')).toBeInTheDocument();
  });

  it('hides seconds when showSeconds is false', () => {
    const { container } = render(<ClockDigital showSeconds={false} />);
    expect(container.querySelector('.mantine-ClockDigital-seconds')).not.toBeInTheDocument();
  });

  it('shows AM/PM in 12-hour mode', () => {
    const { container } = render(<ClockDigital use24Hours={false} showAmPm />);

    act(() => {
      jest.advanceTimersByTime(1100);
    });

    const amPm = container.querySelector('.mantine-ClockDigital-amPm');
    expect(amPm).toBeInTheDocument();
  });

  it('shows date when showDate is true', () => {
    const { container } = render(<ClockDigital showDate />);

    act(() => {
      jest.advanceTimersByTime(1100);
    });

    expect(container.querySelector('.mantine-ClockDigital-date')).toBeInTheDocument();
  });

  it('uses custom separator', () => {
    const { container } = render(<ClockDigital separator="-" />);
    const separators = container.querySelectorAll('.mantine-ClockDigital-separator');
    expect(separators[0]?.textContent).toBe('-');
  });

  it('has role="timer"', () => {
    const { container } = render(<ClockDigital />);
    const root = container.querySelector('.mantine-ClockDigital-root');
    expect(root).toHaveAttribute('role', 'timer');
  });

  it('is accessible as Clock.Digital compound', () => {
    const { container } = render(<Clock.Digital />);
    expect(container.querySelector('.mantine-ClockDigital-root')).toBeInTheDocument();
  });

  it('forwards ref', () => {
    const ref = React.createRef<HTMLDivElement>();
    render(<ClockDigital ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });

  // --- Timezone ---

  const timeOf = (container: HTMLElement) =>
    container.querySelector('.mantine-ClockDigital-root')!.getAttribute('aria-label');

  it('shows the time of the reader without a timezone, as Clock does', () => {
    const digital = render(<ClockDigital />);
    const analog = render(<Clock />);
    const now = new Date();
    const local = [now.getHours(), now.getMinutes(), now.getSeconds()];
    const expected = local.map((value) => String(value).padStart(2, '0')).join(':');
    expect(timeOf(digital.container)).toBe(expected);
    expect(digital.container.querySelector('.mantine-ClockDigital-root')).toHaveTextContent(
      expected
    );
    expect(analog.container.querySelector('.mantine-Clock-root')).toHaveAttribute(
      'aria-label',
      `Clock showing ${expected}`
    );
  });

  it('shows UTC when asked to', () => {
    expect(timeOf(render(<ClockDigital timezone="UTC" />).container)).toBe('14:30:45');
  });

  it('shows the time of the reader for an unknown timezone', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const unknown = render(<ClockDigital timezone="Europe/Atlantis" />);
    expect(timeOf(unknown.container)).toBe(timeOf(render(<ClockDigital />).container));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  // --- Before it is mounted ---

  describe('on the server', () => {
    const serverRender = (props: React.ComponentProps<typeof ClockDigital>) => {
      const app = (
        <MantineProvider>
          <ClockDigital {...props} />
        </MantineProvider>
      );
      const container = document.createElement('div');
      container.innerHTML = renderToString(app);
      return { app, container, root: container.querySelector('.mantine-ClockDigital-root')! };
    };

    it('shows dashes and no time', () => {
      const { root } = serverRender({ use24Hours: false, showDate: true });
      expect(root).toHaveTextContent('--:--:------/--/----');
      expect(root).toHaveAttribute('aria-label', 'Clock');
      expect(root.textContent).not.toMatch(/\d/);
    });

    it('keeps the width of the text each part will hold', () => {
      const { root } = serverRender({ use24Hours: false, showDate: true });
      const placeholders = Array.from(root.querySelectorAll('[data-placeholder]'));
      expect(placeholders.map((element) => element.getAttribute('data-placeholder'))).toEqual([
        '00',
        '00',
        '00',
        'AM',
        '00/00/0000',
      ]);
    });

    it('hydrates without a warning, then shows the time', () => {
      const { app, container, root } = serverRender({ timezone: 'UTC' });
      const onRecoverableError = jest.fn();
      const error = jest.spyOn(console, 'error').mockImplementation(() => {});
      let react: Root;
      act(() => {
        react = hydrateRoot(container, app, { onRecoverableError });
      });
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
      expect(root).toHaveAttribute('aria-label', '14:30:45');
      expect(root).toHaveTextContent('14:30:45');
      expect(root.querySelector('[data-placeholder]')).toBeNull();
      act(() => react.unmount());
      error.mockRestore();
    });
  });
});
