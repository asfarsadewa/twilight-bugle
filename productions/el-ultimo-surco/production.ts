import type { Master, Production } from '../../theatre/src/core/types.ts';
import audio from './song/master.mp3?url';
import timing from './song/master.json';
import { art, pieces } from './pieces.ts';
import { perform } from './choreography.ts';

const production: Production = {
  id: 'el-ultimo-surco',
  no: 17,
  title: { es: 'El último surco', en: 'The Last Furrow', id: 'Alur Bajak Terakhir', zh: '最后一道犁沟' },
  poster: art('poster').url,
  audio,
  master: timing as unknown as Master,
  pieces,
  curtain: { open: 'traveller', close: 'traveller' },
  preroll: 7,
  postroll: 9,
  bill: {
    about: 'A failed harvest forces a tenant farmer to sell the mare who helped raise his home. His daughter sees where the buyer is taking her. At dawn the old harness has to fit another shoulder.',
    cast: [['Tomás', 'Baritone · marionette'], ['Inés', 'Mezzo · marionette'], ['Mora', 'Mare · marionette'], ['El comprador', 'The buyer · rod and strings']],
    scenes: ['The beam', 'The place for the bucket', 'Different years', 'Half the rent', 'The buyer’s ramp', 'The empty stall', 'The last furrow'],
  },
  voices: { tomas: { name: 'Tomás', color: '#dab08e' }, ines: { name: 'Inés', color: '#a8bacd' },
    both: { name: 'Inés y Tomás', color: '#d8c6a1' } },
  surtitles: { main: 'es', second: 'id' },
  cues: perform,
};

export default production;
