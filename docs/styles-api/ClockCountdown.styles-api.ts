import type { ClockCountdownFactory } from '../../package/src/ClockCountdown';
import type { StylesApiData } from '../components/styles-api.types';

export const ClockCountdownStylesApi: StylesApiData<ClockCountdownFactory> = {
  selectors: {
    root: 'Root element, holding the formatted time left',
  },

  vars: {
    root: {
      '--clock-countdown-size': 'Font size of the countdown',
      '--clock-countdown-color': 'Text color of the countdown',
      '--clock-countdown-font-family': 'Font family',
    },
  },

  modifiers: [],
};
