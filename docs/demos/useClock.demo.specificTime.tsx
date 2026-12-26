import { Clock, useClock } from '@gfazioli/mantine-clock';
import { Button, Group, NumberInput, Paper, Stack, Text, Title } from '@mantine/core';
import { MantineDemo } from '@mantinex/demo';
import { useEffect, useRef, useState } from 'react';

const code = `
import { useEffect, useRef, useState } from 'react';
import { Clock, useClock } from '@gfazioli/mantine-clock';
import { Button, Group, NumberInput, Paper, Stack, Text, Title } from '@mantine/core';

function Demo() {
  // Inputs to set a specific starting time
  const [hours, setHours] = useState(10);
  const [minutes, setMinutes] = useState(15);
  const [seconds, setSeconds] = useState(0);
  const start = hours * 3600 + minutes * 60 + seconds;

  // Displayed time, in seconds: the inputs set it, the ticks move it on
  const [time, setTime] = useState(start);
  useEffect(() => setTime(start), [start]);

  // Use useClock purely as a ticker/controls (does not dictate displayed time)
  const clock = useClock({ enabled: false, updateFrequency: 1000 });

  // At each tick, add the seconds that have passed since the last one
  const last = useRef<number | null>(null);
  useEffect(() => {
    const second = Math.floor(Date.now() / 1000);
    const passed = Math.max(0, second - (last.current ?? second));
    last.current = clock.isRunning ? second : null;
    if (clock.isRunning) {
      setTime((current) => (current + passed) % 86400);
    }
  }, [clock.isRunning, clock.seconds]);

  const value = [Math.floor(time / 3600), Math.floor(time / 60) % 60, time % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');

  return (
    <Paper p="md" withBorder>
      <Group align="flex-start" gap="xl">
        {/* Analog clock showing the set/running time */}
        <Stack align="center" gap="md">
          <Clock value={value} running={false} size={300} />
          <Text size="sm" c="dimmed" ta="center">
            Set a specific time, then Start/Pause/Resume
          </Text>
        </Stack>

        {/* Controls */}
        <Stack gap="md" flex={1}>
          <Title order={4}>Specific Time</Title>

          <Group gap="md">
            <NumberInput
              label="Hours"
              value={hours}
              onChange={(next) => setHours(Number(next) || 0)}
              min={0}
              max={23}
              w={80}
            />
            <NumberInput
              label="Minutes"
              value={minutes}
              onChange={(next) => setMinutes(Number(next) || 0)}
              min={0}
              max={59}
              w={80}
            />
            <NumberInput
              label="Seconds"
              value={seconds}
              onChange={(next) => setSeconds(Number(next) || 0)}
              min={0}
              max={59}
              w={80}
            />
          </Group>

          <Text fw={700} size="lg" ta="center">
            {value}
          </Text>

          <Text size="sm" c="dimmed" ta="center">
            Status: {clock.isRunning ? 'Running' : 'Paused'}
          </Text>

          <Group justify="center" gap="sm">
            <Button onClick={clock.resume} disabled={clock.isRunning} variant="filled">
              Start
            </Button>
            <Button onClick={clock.pause} disabled={!clock.isRunning} variant="outline">
              Pause
            </Button>
            <Button onClick={clock.resume} disabled={clock.isRunning} variant="outline">
              Resume
            </Button>
            <Button
              onClick={() => {
                clock.reset();
                setTime(start);
              }}
              variant="light"
            >
              Reset
            </Button>
          </Group>
        </Stack>
      </Group>
    </Paper>
  );
}
`;

function Demo() {
  // Inputs to set a specific starting time
  const [hours, setHours] = useState(10);
  const [minutes, setMinutes] = useState(15);
  const [seconds, setSeconds] = useState(0);
  const start = hours * 3600 + minutes * 60 + seconds;

  // Displayed time, in seconds: the inputs set it, the ticks move it on
  const [time, setTime] = useState(start);
  useEffect(() => setTime(start), [start]);

  // Use useClock purely as a ticker/controls (does not dictate displayed time)
  const clock = useClock({ enabled: false, updateFrequency: 1000 });

  // At each tick, add the seconds that have passed since the last one
  const last = useRef<number | null>(null);
  useEffect(() => {
    const second = Math.floor(Date.now() / 1000);
    const passed = Math.max(0, second - (last.current ?? second));
    last.current = clock.isRunning ? second : null;
    if (clock.isRunning) {
      setTime((current) => (current + passed) % 86400);
    }
  }, [clock.isRunning, clock.seconds]);

  const value = [Math.floor(time / 3600), Math.floor(time / 60) % 60, time % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');

  return (
    <Paper p="md" withBorder>
      <Group align="flex-start" gap="xl">
        {/* Analog clock showing the set/running time */}
        <Stack align="center" gap="md">
          <Clock value={value} running={false} size={300} />
          <Text size="sm" c="dimmed" ta="center">
            Set a specific time, then Start/Pause/Resume
          </Text>
        </Stack>

        {/* Controls */}
        <Stack gap="md" flex={1}>
          <Title order={4}>Specific Time</Title>

          <Group gap="md">
            <NumberInput
              label="Hours"
              value={hours}
              onChange={(next) => setHours(Number(next) || 0)}
              min={0}
              max={23}
              w={80}
            />
            <NumberInput
              label="Minutes"
              value={minutes}
              onChange={(next) => setMinutes(Number(next) || 0)}
              min={0}
              max={59}
              w={80}
            />
            <NumberInput
              label="Seconds"
              value={seconds}
              onChange={(next) => setSeconds(Number(next) || 0)}
              min={0}
              max={59}
              w={80}
            />
          </Group>

          <Text fw={700} size="lg" ta="center">
            {value}
          </Text>

          <Text size="sm" c="dimmed" ta="center">
            Status: {clock.isRunning ? 'Running' : 'Paused'}
          </Text>

          <Group justify="center" gap="sm">
            <Button onClick={clock.resume} disabled={clock.isRunning} variant="filled">
              Start
            </Button>
            <Button onClick={clock.pause} disabled={!clock.isRunning} variant="outline">
              Pause
            </Button>
            <Button onClick={clock.resume} disabled={clock.isRunning} variant="outline">
              Resume
            </Button>
            <Button
              onClick={() => {
                clock.reset();
                setTime(start);
              }}
              variant="light"
            >
              Reset
            </Button>
          </Group>
        </Stack>
      </Group>
    </Paper>
  );
}

export const specificTime: MantineDemo = {
  type: 'code',
  component: Demo,
  code,
  defaultExpanded: false,
};
