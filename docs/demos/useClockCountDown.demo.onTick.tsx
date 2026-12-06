import { useClockCountDown } from '@gfazioli/mantine-clock';
import { Button, Group, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useRef, useState } from 'react';

const code = `
import { useClockCountDown } from '@gfazioli/mantine-clock';
import { Button, Group, Stack, Text } from '@mantine/core';
import { useRef, useState } from 'react';

function Demo() {
  const [announcement, setAnnouncement] = useState('');
  // The next ten-second mark to announce. A tick that runs late, or a run resumed mid-second,
  // can pass a mark without landing on it, so announce the mark once the time left reaches it
  const nextMark = useRef(20_000);

  const countdown = useClockCountDown({
    seconds: 30,
    enabled: false,
    padMinutes: true,
    padSeconds: true,
    onTick: (totalMilliseconds) => {
      if (totalMilliseconds > 0 && totalMilliseconds <= nextMark.current) {
        setAnnouncement(\`\${Math.ceil(totalMilliseconds / 1000)} seconds left\`);
        nextMark.current = Math.ceil(totalMilliseconds / 10_000) * 10_000 - 10_000;
      }
    },
    onCountDownCompleted: () => setAnnouncement("Time's up"),
  });

  return (
    <Stack align="center">
      <Text fz={40} fw={700} ff="monospace">
        {countdown.formattedMinutes}:{countdown.formattedSeconds}
      </Text>
      {/* Screen readers read each announcement once, not every tick */}
      <Text aria-live="polite" c="dimmed">
        {announcement || 'Every ten seconds is announced here'}
      </Text>
      <Group>
        <Button onClick={countdown.start} disabled={countdown.isRunning || countdown.isCompleted}>
          Start
        </Button>
        <Button
          variant="default"
          onClick={() => {
            setAnnouncement('');
            nextMark.current = 20_000;
            countdown.reset();
          }}
        >
          Reset
        </Button>
      </Group>
    </Stack>
  );
}
`;

function Demo() {
  const [announcement, setAnnouncement] = useState('');
  // The next ten-second mark to announce. A tick that runs late, or a run resumed mid-second,
  // can pass a mark without landing on it, so announce the mark once the time left reaches it
  const nextMark = useRef(20_000);

  const countdown = useClockCountDown({
    seconds: 30,
    enabled: false,
    padMinutes: true,
    padSeconds: true,
    onTick: (totalMilliseconds) => {
      if (totalMilliseconds > 0 && totalMilliseconds <= nextMark.current) {
        setAnnouncement(`${Math.ceil(totalMilliseconds / 1000)} seconds left`);
        nextMark.current = Math.ceil(totalMilliseconds / 10_000) * 10_000 - 10_000;
      }
    },
    onCountDownCompleted: () => setAnnouncement("Time's up"),
  });

  return (
    <Stack align="center">
      <Text fz={40} fw={700} ff="monospace">
        {countdown.formattedMinutes}:{countdown.formattedSeconds}
      </Text>
      {/* Screen readers read each announcement once, not every tick */}
      <Text aria-live="polite" c="dimmed">
        {announcement || 'Every ten seconds is announced here'}
      </Text>
      <Group>
        <Button onClick={countdown.start} disabled={countdown.isRunning || countdown.isCompleted}>
          Start
        </Button>
        <Button
          variant="default"
          onClick={() => {
            setAnnouncement('');
            nextMark.current = 20_000;
            countdown.reset();
          }}
        >
          Reset
        </Button>
      </Group>
    </Stack>
  );
}

export const onTick: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
