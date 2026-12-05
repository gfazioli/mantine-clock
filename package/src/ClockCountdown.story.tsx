import { Button, Stack, Text } from '@mantine/core';
import type { Meta, StoryObj } from '@storybook/react';
import React, { useState } from 'react';
import { ClockCountdown } from './ClockCountdown';

const meta: Meta<typeof ClockCountdown> = {
  title: 'Clock.Countdown',
  component: ClockCountdown,
  parameters: {
    layout: 'centered',
  },
  args: {
    hours: 26,
    format: 'HH:mm:ss',
    size: 'md',
    roundUp: false,
    running: true,
  },
  argTypes: {
    format: {
      control: 'select',
      options: ['HH:mm:ss', 'D[d] HH:mm:ss', 'mm:ss', 'H[h] m[m] s[s]', 'ss.SS'],
    },
    size: { control: 'select', options: ['xs', 'sm', 'md', 'lg', 'xl'] },
  },
};

export default meta;
type Story = StoryObj<typeof ClockCountdown>;

export const Duration: Story = {};

function TargetDateCountdown() {
  const [targetDate] = useState(() => Date.now() + 3 * 24 * 3_600_000 + 5000);
  return (
    <Stack align="center">
      <Text size="sm" c="dimmed">
        Three days and five seconds from the first render
      </Text>
      <ClockCountdown targetDate={targetDate} format="D[d] HH:mm:ss" size="lg" />
    </Stack>
  );
}

export const TargetDate: Story = {
  render: () => <TargetDateCountdown />,
};

function FractionsCountdown() {
  const [run, setRun] = useState(0);
  return (
    <Stack align="center">
      <ClockCountdown key={run} seconds={10} format="ss.SS" size="xl" color="red" />
      <Button variant="default" onClick={() => setRun((current) => current + 1)}>
        Restart
      </Button>
    </Stack>
  );
}

export const Fractions: Story = {
  render: () => <FractionsCountdown />,
};
