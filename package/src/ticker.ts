// The longest delay a timer takes: a longer one overflows and fires at once
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Call `onTick` at every whole `interval` of the system clock (1000 is on the second), so every
 * clock on a page ticks together and none drifts. Returns the function that stops it.
 */
export const startTicker = (interval: number, onTick: () => void): (() => void) => {
  let timeoutId: ReturnType<typeof setTimeout>;

  const waitUntil = (line: number, delay: number) => {
    timeoutId = setTimeout(
      () => {
        const early = line - Date.now();
        // A timer can fire a little early: wait for the line. A bigger gap means the system clock
        // was set back, so the line is no longer the next one
        if (early > 0 && early <= interval) {
          waitUntil(line, early);
          return;
        }
        waitForNextLine();
        onTick();
      },
      Math.min(delay, MAX_DELAY)
    );
  };

  const waitForNextLine = () => {
    const now = Date.now();
    const line = (Math.floor(now / interval) + 1) * interval;
    waitUntil(line, line - now);
  };

  waitForNextLine();
  return () => clearTimeout(timeoutId);
};
