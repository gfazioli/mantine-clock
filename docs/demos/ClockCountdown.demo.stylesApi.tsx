import { Clock } from '@gfazioli/mantine-clock';
import { MantineDemo } from '@mantinex/demo';
import { ClockCountdownStylesApi } from '../styles-api/ClockCountdown.styles-api';

const code = `
import { Clock } from '@gfazioli/mantine-clock';

function Demo() {
  return (
    <Clock.Countdown{{props}} minutes={5} size="xl" />
  );
}
`;

function Demo(props: any) {
  return <Clock.Countdown {...props} minutes={5} size="xl" />;
}

export const countdownStylesApi: MantineDemo = {
  type: 'styles-api',
  data: ClockCountdownStylesApi,
  component: Demo,
  code,
  centered: true,
};
