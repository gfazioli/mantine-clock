# Mantine Clock Component

<img alt="Mantine Clock" src="https://mantine-extensions.vercel.app/images/mantine-clock.jpeg" />

<div align="center">
  
  [![NPM version](https://img.shields.io/npm/v/%40gfazioli%2Fmantine-clock?style=for-the-badge)](https://www.npmjs.com/package/@gfazioli/mantine-clock)
  [![NPM Downloads](https://img.shields.io/npm/dm/%40gfazioli%2Fmantine-clock?style=for-the-badge)](https://www.npmjs.com/package/@gfazioli/mantine-clock)
  [![NPM Downloads](https://img.shields.io/npm/dy/%40gfazioli%2Fmantine-clock?style=for-the-badge&label=%20&color=f90)](https://www.npmjs.com/package/@gfazioli/mantine-clock)
  ![NPM License](https://img.shields.io/npm/l/%40gfazioli%2Fmantine-clock?style=for-the-badge)


---

[<kbd> <br/> ❤️ If this component has been useful to you or your team, please consider becoming a sponsor <br/> </kbd>](https://github.com/sponsors/gfazioli?o=esc)

</div>

<div align="center">
  <p><img src="https://raw.githubusercontent.com/gfazioli/gfazioli/master/glancecard/mantine-clock.svg" width="880" alt="mantine-clock at a glance, refreshed daily: commits, releases, stars, issues and pull requests, a year of commit activity, the weekly rhythm, languages, latest commits and releases, contributors" /><br>
  <sub>Made with <a href="https://github.com/gfazioli/glancecard">glancecard</a> · refreshed daily</sub></p>
</div>

## Overview

This component is created on top of the [Mantine](https://mantine.dev/) library.
It requires **Mantine 9.x** and **React 19**.

[Mantine Clock](https://gfazioli.github.io/mantine-clock/) delivers both an analog Clock component and time-management hooks tailored for React applications. 

The Clock supports live ticking or static display via a value prop, multiple second-hand behaviors (smooth, tick, half‑tick), and rich styling through classNames and the Styles API—including control over ticks, numbers, hands, center dot, and themed appearances like a “Neon Cyber Clock.” It further enables visual sector arcs that dynamically align to current seconds, minutes, and hours hand positions, with precise start rules, direction, colors, and opacity.

> [!note]
>
> → [Demo and Documentation](https://gfazioli.github.io/mantine-clock/) → [More Mantine Components](https://mantine-extensions.vercel.app/)


## Video tutorial

[![Add an analog clock to your page | Mantine Extensions Tutorial 26](https://i.ytimg.com/vi/xk06G44ULBY/maxresdefault.jpg)](https://www.youtube.com/watch?v=xk06G44ULBY)

**Add an analog clock to your page** (2:18): install Clock, hang it on the wall of a kitchen in Rome, give it that time zone with timezone, turn it into a kitchen clock with a cream face and thick hands, write the hour beside it with onTimeChange, name it for screen readers with ariaLabel, and let the page go dark while the person you want to call is asleep. More in the [Mantine Extensions Tutorials](https://www.youtube.com/playlist?list=PLdYqZHmBU1Bk) playlist.

## Installation

```sh
npm install @gfazioli/mantine-clock dayjs
```
or 

```sh
yarn add @gfazioli/mantine-clock dayjs
```

`dayjs` is a peer dependency: the clocks read and convert the time with it (its `utc` and `timezone` plugins), so install it alongside if your app does not have it yet.

After installation import package styles at the root of your application:

```tsx
import '@gfazioli/mantine-clock/styles.css';
```

## Usage

The Mantine Clock library provides powerful components and hooks for time management and visualization in React applications using Mantine.

### Clock Component

Create analog clocks with real-time updates or static time display:

```tsx
import { Clock } from '@gfazioli/mantine-clock';

// Real-time clock
function LiveClock() {
  return <Clock />;
}

// Static clock showing specific time
function StaticClock() {
  return <Clock value={new Date('2023-12-25T15:30:00')} running={false} />;
}

// Customized clock with timezone
function WorldClock() {
  return (
    <Clock 
      timezone="America/New_York"
      size={200}
      hourHandColor="blue"
      minuteHandColor="cyan"
      secondHandColor="red"
    />
  );
}
```

### useClock Hook

Get real-time time data with flexible formatting:

```tsx
import { useClock } from '@gfazioli/mantine-clock';

function DigitalClock() {
  const { hours, minutes, seconds, amPm, isRunning } = useClock({
    timezone: 'UTC',
    use24Hours: false,
    padHours: true,
    padMinutes: true,
    padSeconds: true
  });

  return (
    <div>
      {hours}:{minutes}:{seconds} {amPm}
    </div>
  );
}
```

### useClockCountDown Hook

Create countdown timers with target dates or durations:

```tsx
import { useState } from 'react';
import { Clock, useClockCountDown } from '@gfazioli/mantine-clock';

// Countdown to a date, computed once so it is never in the past
function EventCountdown() {
  const [newYear] = useState(() => new Date(new Date().getFullYear() + 1, 0, 1));
  const { days, formattedHours, formattedMinutes, formattedSeconds } = useClockCountDown({
    targetDate: newYear,
    onCountDownCompleted: () => console.log('Happy New Year!'),
  });

  return (
    <div>
      Time remaining: {days}d {formattedHours}:{formattedMinutes}:{formattedSeconds}
    </div>
  );
}

// Countdown from a duration, as text in a format of your choice
function TimerCountdown() {
  const { formatted } = useClockCountDown({
    minutes: 25, // 25-minute Pomodoro timer
    format: 'mm:ss',
    onCountDownCompleted: () => console.log('Break time!'),
  });

  return <div>Pomodoro: {formatted}</div>;
}

// A ready-made display: Clock.Countdown runs the hook and shows the formatted time left
function LaunchCountdown() {
  return <Clock.Countdown hours={2} format="H[h] mm[m] ss[s]" size="xl" />;
}
```

`targetDate` takes a `Date`, a date string or a timestamp in milliseconds. Ticks land on whole intervals of `updateFrequency` (1 second by default), so a 5 second countdown reads 5, 4, 3, 2, 1 and reaches 0 when it completes. When the time left falls between whole seconds, the units round down; pass `roundUp: true` to round them up instead, so the display shows 0 only on completion. `onTick` receives the time left in milliseconds on every tick, and `restartOnStart: true` lets `start()` run a finished duration again.

### Styling and Theming

The library integrates seamlessly with Mantine's theming system:

```tsx
import '@gfazioli/mantine-clock/styles.css';
// or with CSS layers
import '@gfazioli/mantine-clock/styles.layer.css';

// Custom styled clock with available CSS variables
function ThemedClock() {
  return (
    <Clock 
      style={{
        '--clock-color': 'var(--mantine-color-blue-1)',
        '--clock-hour-ticks-color': 'var(--mantine-color-blue-6)',
        '--clock-minute-ticks-color': 'var(--mantine-color-blue-4)',
        '--clock-primary-numbers-color': 'var(--mantine-color-blue-9)',
        '--clock-secondary-numbers-color': 'var(--mantine-color-blue-7)',
        '--clock-hour-hand-color': 'var(--mantine-color-blue-8)',
        '--clock-minute-hand-color': 'var(--mantine-color-blue-6)',
        '--clock-second-hand-color': 'var(--mantine-color-red-6)'
      }}
      className="my-custom-clock"
    />
  );
}
```

### Advanced Examples

```tsx
// Multi-timezone dashboard
function WorldClockDashboard() {
  const timezones = [
    { name: 'New York', tz: 'America/New_York' },
    { name: 'London', tz: 'Europe/London' },
    { name: 'Tokyo', tz: 'Asia/Tokyo' }
  ];

  return (
    <div style={{ display: 'flex', gap: '2rem' }}>
      {timezones.map(({ name, tz }) => (
        <div key={tz}>
          <h3>{name}</h3>
          <Clock timezone={tz} size={150} />
        </div>
      ))}
    </div>
  );
}

// Clock with custom number visibility and styling
function CustomNumbersClock() {
  return (
    <Clock 
      primaryNumbersOpacity={1}
      secondaryNumbersOpacity={0.5}
      primaryNumbersColor="blue"
      secondaryNumbersColor="gray"
      size={200}
    />
  );
}

// Countdown with controls
function ControllableCountdown() {
  const countdown = useClockCountDown({
    minutes: 10,
    enabled: false
  });

  return (
    <div>
      <div>{countdown.minutes}:{countdown.seconds}</div>
      <button onClick={countdown.start}>Start</button>
      <button onClick={countdown.pause}>Pause</button>
      <button onClick={countdown.resume}>Resume</button>
      <button onClick={countdown.reset}>Reset</button>
    </div>
  );
}
```

## Features

- **Real-time Updates**: Automatic time synchronization with configurable frequency
- **Timezone Support**: Global timezone compatibility with IANA timezone database
- **Clock.Digital**: Compound component for digital clock display with AM/PM, date, and custom separators
- **Responsive Size**: Breakpoint-based responsive sizing (`{ base: "sm", md: "lg" }`) using Mantine's native CSS media queries
- **Clock Shapes**: Circle and rounded-rectangle (Apple Watch style) with configurable aspect ratio
- **Sector Arcs**: Visual arcs aligned to seconds, minutes, and hours hands
- **Custom Hand Rendering**: Full control via render props for hour, minute, and second hands
- **Mount Animation**: Entrance animation from 12:00 to current time
- **Countdown Timer**: `useClockCountDown` hook with target dates, durations, a format string, tick and completion callbacks, and start/pause/resume/reset controls
- **Clock.Countdown**: Compound component that shows a countdown as text, in any format, with a server-rendered estimate for target dates
- **Customizable Styling**: Full control over appearance via Styles API and CSS variables
- **TypeScript Support**: Complete type definitions for better developer experience
- **Accessibility**: Built with WCAG compliance and screen reader support

## Sponsor

<div align="center">

[<kbd> <br/> ❤️ If this component has been useful to you or your team, please consider becoming a sponsor <br/> </kbd>](https://github.com/sponsors/gfazioli?o=esc)

</div>

Your support helps me:

- Keep the project actively maintained with timely bug fixes and security updates	
- Add new features, improve performance, and refine the developer experience	
- Expand test coverage and documentation for smoother adoption	
- Ensure long‑term sustainability without relying on ad hoc free time	
- Prioritize community requests and roadmap items that matter most

Open source thrives when those who benefit can give back—even a small monthly contribution makes a real difference. Sponsorships help cover maintenance time, infrastructure, and the countless invisible tasks that keep a project healthy.

Your help truly matters.

💚 [Become a sponsor](https://github.com/sponsors/gfazioli?o=esc) today and help me keep this project reliable, up‑to‑date, and growing for everyone.
