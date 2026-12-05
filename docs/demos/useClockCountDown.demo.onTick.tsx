import { useClockCountDown } from '@gfazioli/mantine-clock';
import { Button, Group, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const code = `
import { useClockCountDown } from '@gfazioli/mantine-clock';
import { Button, Group, Stack, Text } from '@mantine/core';
import { useState } from 'react';

function Demo() {
  const [announcement, setAnnouncement] = useState('');

  const countdown = useClockCountDown({
    seconds: 30,
    enabled: false,
    padMinutes: true,
    padSeconds: true,
    // Ticks land on whole seconds, so every tenth one is exactly 20000, 10000…
    onTick: (totalMilliseconds) => {
      if (totalMilliseconds > 0 && totalMilliseconds % 10_000 === 0) {
        setAnnouncement(\`\${totalMilliseconds / 1000} seconds left\`);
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

  const countdown = useClockCountDown({
    seconds: 30,
    enabled: false,
    padMinutes: true,
    padSeconds: true,
    // Ticks land on whole seconds, so every tenth one is exactly 20000, 10000…
    onTick: (totalMilliseconds) => {
      if (totalMilliseconds > 0 && totalMilliseconds % 10_000 === 0) {
        setAnnouncement(`${totalMilliseconds / 1000} seconds left`);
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
