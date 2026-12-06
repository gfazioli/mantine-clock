import { render } from '@mantine-tests/core';
import { MantineProvider } from '@mantine/core';
import { act, render as renderInProvider } from '@testing-library/react';
import React from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
// The Node build: the browser one needs MessageChannel, which jsdom lacks
import { renderToString } from 'react-dom/server.node';
import { Clock } from './Clock';
import { ClockCountdown } from './ClockCountdown';

const text = (container: HTMLElement) =>
  container.querySelector('.mantine-ClockCountdown-root')?.textContent;

// A stable wrapper: the rerender of @mantine-tests/core's render mounts the tree again
function Provider({ children }: { children: React.ReactNode }) {
  return <MantineProvider env="test">{children}</MantineProvider>;
}

const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

describe('ClockCountdown', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-06-15T12:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('counts down from a duration in HH:mm:ss by default', () => {
    const { container } = render(<ClockCountdown seconds={90} />);
    expect(text(container)).toBe('00:01:30');

    advance(1000);
    expect(text(container)).toBe('00:01:29');
  });

  it('counts down to a target date', () => {
    const targetDate = new Date(Date.now() + 26 * 3_600_000);
    const { container } = render(<ClockCountdown targetDate={targetDate} format="D[d] HH:mm:ss" />);
    expect(text(container)).toBe('1d 02:00:00');

    advance(1000);
    expect(text(container)).toBe('1d 01:59:59');
  });

  it('uses the format, rolling missing units into the next one shown', () => {
    const { container } = render(<ClockCountdown minutes={62} format="mm:ss" />);
    expect(text(container)).toBe('62:00');
  });

  it('updates about 30 times a second when the format shows fractions', () => {
    const { container } = render(<ClockCountdown seconds={2} format="ss.SS" />);
    expect(text(container)).toBe('02.00');

    advance(34);
    expect(text(container)).toBe('01.96');
  });

  it('pauses and resumes with running', () => {
    const { container, rerender } = renderInProvider(<ClockCountdown seconds={10} />, {
      wrapper: Provider,
    });
    advance(3000);
    rerender(<ClockCountdown seconds={10} running={false} />);
    advance(2000);
    expect(text(container)).toBe('00:00:07');

    rerender(<ClockCountdown seconds={10} />);
    advance(1000);
    expect(text(container)).toBe('00:00:06');
  });

  it('calls onTick and onCountDownCompleted', () => {
    const calls: Array<number | 'completed'> = [];
    render(
      <ClockCountdown
        seconds={2}
        onTick={(ms) => calls.push(ms)}
        onCountDownCompleted={() => calls.push('completed')}
      />
    );
    advance(1000);
    advance(1000);
    expect(calls).toEqual([1000, 0, 'completed']);
  });

  it('renders an estimate of the time left until a target on the server', () => {
    const targetDate = Date.now() + 3_600_000;
    const html = renderToString(
      <MantineProvider>
        <ClockCountdown targetDate={targetDate} />
      </MantineProvider>
    );
    expect(html).toContain('01:00:00');
  });

  it('hydrates a target rendered on the server a moment earlier, without a mismatch', () => {
    const targetDate = Date.now() + 3_600_000;
    const app = (
      <MantineProvider>
        <ClockCountdown targetDate={targetDate} />
      </MantineProvider>
    );
    const html = renderToString(app);

    // The client hydrates 1.5 s later, so its estimate differs from the server's
    jest.setSystemTime(Date.now() + 1500);
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const onRecoverableError = jest.fn();
    let root: Root | undefined;

    act(() => {
      root = hydrateRoot(container, app, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(text(container)).toBe('00:59:58');

    act(() => root?.unmount());
    container.remove();
    consoleError.mockRestore();
  });

  it('has role="timer"', () => {
    const { container } = render(<ClockCountdown seconds={5} />);
    expect(container.querySelector('.mantine-ClockCountdown-root')).toHaveAttribute(
      'role',
      'timer'
    );
  });

  it('takes the native props of its div', () => {
    const onClick = jest.fn();
    const { container } = render(<ClockCountdown seconds={5} id="launch" onClick={onClick} />);
    const root = container.querySelector('.mantine-ClockCountdown-root') as HTMLElement;
    expect(root).toHaveAttribute('id', 'launch');
    root.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('sets its CSS variables', () => {
    const { container } = render(<ClockCountdown seconds={5} color="red" fontFamily="serif" />);
    const root = container.querySelector('.mantine-ClockCountdown-root') as HTMLElement;
    expect(root.style.getPropertyValue('--clock-countdown-color')).toBe('#fa5252');
    expect(root.style.getPropertyValue('--clock-countdown-font-family')).toBe('serif');
  });

  it('passes the attributes prop to its element through the Styles API', () => {
    const { container } = render(
      <ClockCountdown seconds={5} attributes={{ root: { 'data-test': 'countdown' } }} />
    );
    const root = container.querySelector('.mantine-ClockCountdown-root');
    expect(root).toHaveAttribute('data-test', 'countdown');
    expect(root).not.toHaveAttribute('attributes');
  });

  it('is accessible as Clock.Countdown compound', () => {
    const { container } = render(<Clock.Countdown seconds={5} />);
    expect(text(container)).toBe('00:00:05');
  });

  it('forwards ref', () => {
    const ref = React.createRef<HTMLDivElement>();
    render(<ClockCountdown ref={ref} seconds={5} />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });
});
