import { useClockCountDown } from '@gfazioli/mantine-clock';
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useState } from 'react';

const code = `
import { useClockCountDown } from '@gfazioli/mantine-clock';
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { useState } from 'react';

const DAY = 24 * 60 * 60 * 1000;

function CountdownCard({
  countdown,
  title,
  emoji,
}: {
  countdown: ReturnType<typeof useClockCountDown>;
  title: string;
  emoji: string;
}) {
  return (
    <Paper p="md" withBorder style={{ textAlign: 'center' }}>
      <Title order={5} mb="xs">
        {emoji} {title}
      </Title>
      {countdown.isCompleted ? (
        <Text fw={700} size="lg" c="green">
          🎉 Event has arrived! 🎉
        </Text>
      ) : (
        <>
          <Text fw={700} size="lg" mb="xs">
            {countdown.formatted}
          </Text>
          <Text size="sm" c="dimmed">
            {countdown.days} days remaining
          </Text>
        </>
      )}
    </Paper>
  );
}

function Demo() {
  // Targets computed once, relative to now, so the demo never counts to a date already past
  const [inThreeDays] = useState(() => Date.now() + 3 * DAY);
  const [newYear] = useState(() => new Date(new Date().getFullYear() + 1, 0, 1));

  const threeDays = useClockCountDown({ targetDate: inThreeDays, format: 'D[d] HH:mm:ss' });
  const january = useClockCountDown({ targetDate: newYear, format: 'D[d] HH:mm:ss' });

  const allStopped = !threeDays.isRunning && !january.isRunning;
  const allCompleted = threeDays.isCompleted && january.isCompleted;

  return (
    <Stack gap="md">
      <Button
        onClick={() => {
          if (allStopped) {
            threeDays.start();
            january.start();
          } else {
            threeDays.pause();
            january.pause();
          }
        }}
        variant={allStopped ? 'filled' : 'outline'}
        disabled={allCompleted}
      >
        {allStopped ? 'Resume countdowns' : 'Pause countdowns'}
      </Button>

      <Group gap="md" grow>
        <CountdownCard countdown={threeDays} title="In 3 days" emoji="⏳" />
        <CountdownCard
          countdown={january}
          title={\`1 January \${newYear.getFullYear()}\`}
          emoji="🎊"
        />
      </Group>
    </Stack>
  );
}
`;

const DAY = 24 * 60 * 60 * 1000;

function CountdownCard({
  countdown,
  title,
  emoji,
}: {
  countdown: ReturnType<typeof useClockCountDown>;
  title: string;
  emoji: string;
}) {
  return (
    <Paper p="md" withBorder style={{ textAlign: 'center' }}>
      <Title order={5} mb="xs">
        {emoji} {title}
      </Title>
      {countdown.isCompleted ? (
        <Text fw={700} size="lg" c="green">
          🎉 Event has arrived! 🎉
        </Text>
      ) : (
        <>
          <Text fw={700} size="lg" mb="xs">
            {countdown.formatted}
          </Text>
          <Text size="sm" c="dimmed">
            {countdown.days} days remaining
          </Text>
        </>
      )}
    </Paper>
  );
}

function Demo() {
  // Targets computed once, relative to now, so the demo never counts to a date already past
  const [inThreeDays] = useState(() => Date.now() + 3 * DAY);
  const [newYear] = useState(() => new Date(new Date().getFullYear() + 1, 0, 1));

  const threeDays = useClockCountDown({ targetDate: inThreeDays, format: 'D[d] HH:mm:ss' });
  const january = useClockCountDown({ targetDate: newYear, format: 'D[d] HH:mm:ss' });

  const allStopped = !threeDays.isRunning && !january.isRunning;
  const allCompleted = threeDays.isCompleted && january.isCompleted;

  return (
    <Stack gap="md">
      <Button
        onClick={() => {
          if (allStopped) {
            threeDays.start();
            january.start();
          } else {
            threeDays.pause();
            january.pause();
          }
        }}
        variant={allStopped ? 'filled' : 'outline'}
        disabled={allCompleted}
      >
        {allStopped ? 'Resume countdowns' : 'Pause countdowns'}
      </Button>

      <Group gap="md" grow>
        <CountdownCard countdown={threeDays} title="In 3 days" emoji="⏳" />
        <CountdownCard
          countdown={january}
          title={`1 January ${newYear.getFullYear()}`}
          emoji="🎊"
        />
      </Group>
    </Stack>
  );
}

export const targetDates: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
