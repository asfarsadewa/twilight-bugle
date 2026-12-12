import type { Master, Production } from '../../theatre/src/core/types.ts';
import audio from './song/master.mp3?url';
import timing from './song/master.json';
import { art, pieces } from './pieces.ts';
import { perform } from './choreography.ts';

const show: Production = {
  id: 'leve-me-a-casa',
  no: 18,
  title: { pt: 'Leve-me a Casa', en: 'Take Me Home', id: 'Antar Aku Pulang', zh: '请送我回家' },
  audio,
  master: timing as unknown as Master,
  poster: art('poster').url,
  lightPosterInk: true,
  pieces,
  curtain: { open: 'traveller', close: 'traveller' },
  preroll: 7,
  postroll: 8,
  bill: {
    about:
      'Lisbon, at the end of the working day. Rosa and Manuel fold the last sheet together. Fifty years later, outside their own blue door, she asks a stranger to walk her home.',
    cast: [
      ['Rosa', 'Mezzo · marionette'],
      ['Manuel', 'Baritone · marionette'],
    ],
    scenes: [
      'The last sheet',
      'The longest street',
      'Fifty years',
      'Number eighteen',
      'The shortest street',
      'The key',
      'The scarf',
    ],
  },
  voices: { rosa: { name: 'Rosa', color: '#f0ac92' }, manuel: { name: 'Manuel', color: '#b7d9e3' } },
  surtitles: { main: 'pt', second: 'id' },
  cues: perform,
};
export default show;
