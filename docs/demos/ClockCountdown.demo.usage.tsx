import { Clock } from '@gfazioli/mantine-clock';
import { Button, Group, Paper, Stack, Text } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const code = `
import { Clock } from '@gfazioli/mantine-clock';
import { Button, Group, Paper, Stack, Text } from '@mantine/core';
import { useState } from 'react';

function Demo() {
  // Computed once: a target created on every render would be a new target each time
  const [newYear] = useState(() => new Date(new Date().getFullYear() + 1, 0, 1));
  const [run, setRun] = useState(0);

  return (
    <Stack align="center">
      <Group grow w="100%">
        <Paper p="md" withBorder ta="center">
          <Text size="sm" c="dimmed" mb="xs">Until 1 January</Text>
          <Clock.Countdown targetDate={newYear} format="D[d] HH:mm:ss" size="sm" />
        </Paper>
        <Paper p="md" withBorder ta="center">
          <Text size="sm" c="dimmed" mb="xs">90 seconds</Text>
          <Clock.Countdown key={run} seconds={90} format="mm:ss" size="sm" />
        </Paper>
        <Paper p="md" withBorder ta="center">
          <Text size="sm" c="dimmed" mb="xs">10 seconds, in hundredths</Text>
          <Clock.Countdown key={run} seconds={10} format="ss.SS" size="sm" color="red" />
        </Paper>
      </Group>
      {/* A new key mounts the two durations again */}
      <Button variant="default" onClick={() => setRun((current) => current + 1)}>
        Restart the durations
      </Button>
    </Stack>
  );
}
`;

function Demo() {
  // Computed once: a target created on every render would be a new target each time
  const [newYear] = useState(() => new Date(new Date().getFullYear() + 1, 0, 1));
  const [run, setRun] = useState(0);

  return (
    <Stack align="center">
      <Group grow w="100%">
        <Paper p="md" withBorder ta="center">
          <Text size="sm" c="dimmed" mb="xs">
            Until 1 January
          </Text>
          <Clock.Countdown targetDate={newYear} format="D[d] HH:mm:ss" size="sm" />
        </Paper>
        <Paper p="md" withBorder ta="center">
          <Text size="sm" c="dimmed" mb="xs">
            90 seconds
          </Text>
          <Clock.Countdown key={run} seconds={90} format="mm:ss" size="sm" />
        </Paper>
        <Paper p="md" withBorder ta="center">
          <Text size="sm" c="dimmed" mb="xs">
            10 seconds, in hundredths
          </Text>
          <Clock.Countdown key={run} seconds={10} format="ss.SS" size="sm" color="red" />
        </Paper>
      </Group>
      {/* A new key mounts the two durations again */}
      <Button variant="default" onClick={() => setRun((current) => current + 1)}>
        Restart the durations
      </Button>
    </Stack>
  );
}

export const countdownUsage: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
