import { useClockCountDown } from '@gfazioli/mantine-clock';
import { Button, Group, Paper, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const code = `
import { useClockCountDown } from '@gfazioli/mantine-clock';
import { Button, Group, Paper, Stack, Text } from '@mantine/core';
import { useState } from 'react';

function Display({ title, countdown }: { title: string; countdown: ReturnType<typeof useClockCountDown> }) {
  return (
    <Paper p="md" withBorder ta="center">
      <Text size="sm" c="dimmed">{title}</Text>
      <Text fz={40} fw={700}>{countdown.seconds}</Text>
      <Text size="xs" c="dimmed">{countdown.isRunning ? 'running' : 'completed'}</Text>
    </Paper>
  );
}

function Countdowns() {
  // Four updates a second, so the time left is often between whole seconds
  const roundedDown = useClockCountDown({ seconds: 5, updateFrequency: 250 });
  const roundedUp = useClockCountDown({ seconds: 5, updateFrequency: 250, roundUp: true });

  return (
    <Group grow>
      <Display title="Default" countdown={roundedDown} />
      <Display title="roundUp" countdown={roundedUp} />
    </Group>
  );
}

function Demo() {
  const [run, setRun] = useState(0);

  return (
    <Stack>
      {/* A new key mounts both countdowns again, from 5 seconds */}
      <Countdowns key={run} />
      <Button onClick={() => setRun((current) => current + 1)}>Restart both</Button>
    </Stack>
  );
}
`;

function Display({
  title,
  countdown,
}: {
  title: string;
  countdown: ReturnType<typeof useClockCountDown>;
}) {
  return (
    <Paper p="md" withBorder ta="center">
      <Text size="sm" c="dimmed">
        {title}
      </Text>
      <Text fz={40} fw={700}>
        {countdown.seconds}
      </Text>
      <Text size="xs" c="dimmed">
        {countdown.isRunning ? 'running' : 'completed'}
      </Text>
    </Paper>
  );
}

function Countdowns() {
  // Four updates a second, so the time left is often between whole seconds
  const roundedDown = useClockCountDown({ seconds: 5, updateFrequency: 250 });
  const roundedUp = useClockCountDown({ seconds: 5, updateFrequency: 250, roundUp: true });

  return (
    <Group grow>
      <Display title="Default" countdown={roundedDown} />
      <Display title="roundUp" countdown={roundedUp} />
    </Group>
  );
}

function Demo() {
  const [run, setRun] = useState(0);

  return (
    <Stack>
      {/* A new key mounts both countdowns again, from 5 seconds */}
      <Countdowns key={run} />
      <Button onClick={() => setRun((current) => current + 1)}>Restart both</Button>
    </Stack>
  );
}

export const roundUp: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
