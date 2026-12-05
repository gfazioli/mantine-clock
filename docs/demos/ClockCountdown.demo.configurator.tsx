import { Clock, type ClockCountdownProps } from '@gfazioli/mantine-clock';
import { MantineDemo } from '@mantinex/demo';

function Demo(props: ClockCountdownProps) {
  return <Clock.Countdown hours={26} {...props} />;
}

const code = `
import { Clock } from '@gfazioli/mantine-clock';

function Demo() {
  return (
    <Clock.Countdown hours={26}{{props}} />
  );
}
`;

export const countdownConfigurator: MantineDemo = {
  type: 'configurator',
  component: Demo,
  code,
  centered: true,
  controls: [
    {
      type: 'select',
      prop: 'format',
      initialValue: 'HH:mm:ss',
      libraryValue: 'HH:mm:ss',
      data: ['HH:mm:ss', 'D[d] HH:mm:ss', 'mm:ss', 'H[h] m[m] s[s]', 'ss.SS'],
    },
    { type: 'size', prop: 'size', initialValue: 'md', libraryValue: 'md' },
    { type: 'color', prop: 'color', initialValue: '', libraryValue: '' },
    { type: 'string', prop: 'fontFamily', initialValue: '', libraryValue: '' },
    { type: 'boolean', prop: 'roundUp', initialValue: false, libraryValue: false },
    { type: 'boolean', prop: 'running', initialValue: true, libraryValue: true },
  ],
};
