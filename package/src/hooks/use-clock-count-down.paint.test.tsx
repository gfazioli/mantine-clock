import React from 'react';
import type * as ReactDOMClient from 'react-dom/client';
import type * as CountDown from './use-clock-count-down';

// React's mock scheduler runs the render and the commit, then stops where the browser would
// paint, so the test can tell a layout effect (before the paint) from a passive one (after it).
// react-dom and the hook are loaded after the mock, since the transform does not hoist jest.mock
jest.mock('scheduler', () => jest.requireActual('scheduler/unstable_mock'));

const Scheduler = jest.requireMock('scheduler') as {
  unstable_flushUntilNextPaint: () => void;
  unstable_flushAllWithoutAsserting: () => void;
};

describe('useClockCountDown first paint (#60)', () => {
  beforeEach(() => {
    // React schedules the render from a microtask, which fake timers would hold back
    jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });
    jest.setSystemTime(new Date('2024-06-15T12:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the time left until a target in the first painted frame', async () => {
    const { createRoot } = jest.requireActual<typeof ReactDOMClient>('react-dom/client');
    const { useClockCountDown } = jest.requireActual<typeof CountDown>('./use-clock-count-down');
    const targetDate = new Date(Date.now() + 30_000);

    function Probe() {
      const countdown = useClockCountDown({ targetDate });
      return <span>{`${countdown.totalMilliseconds} ${countdown.isRunning}`}</span>;
    }

    const container = document.createElement('div');
    const root = createRoot(container);
    root.render(<Probe />);
    await Promise.resolve();
    Scheduler.unstable_flushUntilNextPaint();
    expect(container.textContent).toBe('30000 true');

    root.unmount();
    Scheduler.unstable_flushAllWithoutAsserting();
  });
});
