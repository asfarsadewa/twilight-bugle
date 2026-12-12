import type { Art, PartSpec, PieceSpec, Pt, PuppetSpec } from '../../theatre/src/core/types.ts';
import atlas from './art/cut/index.json';

const urls = import.meta.glob('./art/cut/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<
  string,
  string
>;
type Cut = Omit<Art, 'url'> & { box: [number, number, number, number] };
const cuts = atlas as unknown as Record<string, Cut>;
export function art(name: string): Art {
  return {
    ...cuts[name]!,
    url: urls['./art/cut/' + name + '.webp']!,
    normalUrl: urls['./art/cut/' + name + '-n.webp'],
  };
}

// Both blocking and the original paper patterns use 215 design units per metre.
// Attachment marks stay in the drawing's coordinates after trimming.
export const U = 1 / 215,
  F = 0.144,
  PERIOD = 1280;
export const pieces: PieceSpec[] = [];
export const actors = ['rosa', 'manuel', 'rosaOld', 'manuelOld'] as const;
export type Actor = (typeof actors)[number];
export const stageZ = (id: Actor) => (id.startsWith('rosa') ? -0.89 : -1.02);
function uv(name: string, x: number, y: number): Pt {
  const [l, t, r, b] = cuts[name]!.box;
  return [(x - l) / (r - l), (y - t) / (b - t)];
}
function part(name: string, x: number, y: number): PartSpec {
  const [l, t, r, b] = cuts[name]!.box;
  return { art: art(name), sheet: [r - l, b - t], pivot: uv(name, x, y) };
}
function puppet(id: Actor) {
  const girl = id.startsWith('rosa'),
    name = girl ? 'rosa' : 'manuel';
  const body = id + 'Body',
    face = id + 'Face';
  const [, top, , bottom] = cuts[body]!.box;
  const p: PuppetSpec = {
    body: part(body, 0, bottom),
    height: (bottom - top) * U,
    bodyOffset: -bottom * U,
    head: { ...part(face, -3, 35), attach: uv(body, -2, -106), string: uv(face, -9, -32), z: -0.59 },
    expressions: ['Blink', 'Word', 'Note', 'Sigh'].map((suffix) => art(face + suffix).url),
    faces: 'right',
    life: 0,
    chains: [],
  };
  for (const side of ['A', 'B'] as const) {
    const near = side === 'A',
      base = name + (near ? 'Near' : 'Far');
    const sleeve = base + 'Upper',
      fore = base + 'Lower',
      leg = base + 'Thigh',
      shin = base + 'Shin';
    p[`arm${side}`] = { ...part(sleeve, 0, 0), attach: uv(body, near ? -7 : 12, -87), z: near ? 1 : -1.25 };
    p[`fore${side}`] = {
      ...part(fore, 0, 0),
      parent: `arm${side}`,
      attach: uv(sleeve, 0, girl ? 52 : 55),
      z: near ? 0.58 : -0.54,
      string: uv(fore, 0, girl ? 48 : 52),
    };
    p[`thigh${side}`] = { ...part(leg, 0, 0), attach: uv(body, near ? 10 : -10, 0), z: near ? -0.56 : -1.74 };
    p[`shin${side}`] = { ...part(shin, 0, 0), parent: `thigh${side}`, attach: uv(leg, 0, 68), z: -0.48 };
    p.chains!.push(
      { upper: `arm${side}`, lower: `fore${side}`, end: uv(fore, 0, girl ? 59 : 63), target: `hand${side}`, bend: 1 },
      { upper: `thigh${side}`, lower: `shin${side}`, end: uv(shin, 0, 68), target: `foot${side}`, bend: -1 },
    );
  }
  pieces.push({
    id,
    kind: 'puppet',
    puppet: p,
    home: { x: 0, y: F, z: stageZ(id) },
    route: 'fly',
    thick: 0.012,
    startIn: !id.endsWith('Old'),
  });
}
function flat(
  id: string,
  name: string,
  x: number,
  y: number,
  z: number,
  w: number,
  route: PieceSpec['route'],
  opts: Partial<PieceSpec> = {},
) {
  pieces.push({
    id,
    kind: 'flat',
    art: art(name),
    width: w * U,
    home: { x: x * U, y: F + y * U, z },
    route,
    thick: 0.011,
    ...opts,
  });
}
const inPlace = { startIn: true };
const slideL = { slide: 'left' as const },
  slideR = { slide: 'right' as const };
for (const key of ['day', 'night'])
  flat(key, key, 0, -40, -3.35, 1780, 'fly', {
    kind: 'drop',
    height: 4.42,
    shadow: false,
    glow: 0.52,
    startIn: key === 'day',
  });
flat('boat', 'boat', 0, 23, -3.08, 98, 'left', { ...inPlace, rod: true });
for (let i = -1; i <= 1; i++) {
  flat('rail' + i, 'rail', i * 535, -9, -2.16, 542, 'trap', { ...inPlace, height: 0.49 });
}
flat('tram', 'tram', 0, 7, -2.32, 454, 'right', { ...slideR, glow: 0.22 });
for (let i = 0; i < 3; i++) {
  flat('home' + i, 'flat', 0, 0, -1.71, 505, 'right', { ...inPlace, ...slideR, glow: 0.14 });
  flat('door' + i, 'door', 0, 4, -1.67, 178, 'right', { ...inPlace, glow: 0.1 });
  flat('shop' + i, 'bakery', 0, 0, -1.78, 364, 'left', { ...inPlace, ...slideL, glow: 0.14 });
  flat('lamp' + i, 'lamp', 0, 0, -1.51, 49, 'trap', { ...inPlace, glow: 0.37 });
}
for (let i = 0; i < 8; i++)
  flat('stone' + i, 'paving', 0, -32, -0.61, 322, 'trap', { ...inPlace, height: 32 * U, shadow: false });
for (const id of actors) puppet(id);

type Grip = NonNullable<PieceSpec['grip']>;
function held(id: Actor, side: 'A' | 'B', name: string, px: number, py: number): Grip {
  const girl = id.startsWith('rosa');
  return {
    piece: id,
    part: 'fore' + side,
    point: uv((girl ? 'rosa' : 'manuel') + (side === 'A' ? 'Near' : 'Far') + 'Lower', 0, girl ? 59 : 63),
    pin: uv(name, px, py),
    z: 0.013,
  };
}
for (const id of ['manuel', 'manuelOld'] as const) {
  flat(id + 'Hat', 'hat', 0, 0, -0.77, 104, 'fly', {
    kind: 'prop',
    anchor: 'center',
    startIn: id === 'manuel',
    grip: { piece: id, part: 'head', point: uv(id + 'Face', -1, -20), pin: uv('hat', 0, 0), z: 0.018 },
  });
}
flat('doff', 'hat', 0, 0, -0.74, 104, 'fly', {
  kind: 'prop',
  anchor: 'center',
  grip: held('manuelOld', 'A', 'hat', 35, 0),
});
flat('key', 'key', 0, 0, -0.74, 34, 'fly', {
  kind: 'prop',
  anchor: 'center',
  grip: held('manuelOld', 'A', 'key', 0, 0),
});
for (const [id, owner, side] of [
  ['give', 'rosaOld', 'A'],
  ['take', 'manuelOld', 'A'],
] as const)
  flat(id, 'scarf', 0, 0, -0.73, 68, 'fly', {
    kind: 'prop',
    anchor: 'center',
    grip: held(owner, side, 'scarf', 0, 0),
    glow: 0.18,
  });

flat('hook', 'scarf', 297, 12, -1.69, 68, 'fly', { glow: 0.13 });
flat('pocket', 'pocket', 0, 0, -0.81, 35, 'fly', {
  kind: 'prop',
  anchor: 'center',
  grip: { piece: 'rosaOld', part: 'body', point: uv('rosaOldBody', 5, 7), pin: uv('pocket', 0, 0), z: 0.072 },
});
flat('basket', 'basket', 0, 0, -0.68, 144, 'left', { ...slideL, ...inPlace });
for (const [l, x, player] of [
  ['L', -309, 'rosa'],
  ['R', 309, 'manuel'],
] as const) {
  flat('pole' + l, 'post', x, 0, -1.24, 29, 'trap', { ...inPlace });
  flat('clip' + l, 'peg', 0, 0, -0.84, 11, 'fly', {
    ...inPlace,
    kind: 'prop',
    anchor: 'center',
    grip: held(player, 'A', 'peg', 6.5, 20),
  });
}
function tie(piece: string, point: Pt = [0.5, 0.5]) {
  return { piece, part: 'body', point };
}
pieces.push({
  id: 'line',
  kind: 'ribbon',
  home: { x: 0, z: -1.19 },
  route: 'fly',
  startIn: true,
  tether: { from: tie('poleL', [0.5, 0.04]), to: tie('poleR', [0.5, 0.04]), sag: 0.027, width: 0.009, color: 0x542f21 },
});
pieces.push({
  id: 'linen',
  kind: 'ribbon',
  home: { x: 0, z: -0.76 },
  route: 'fly',
  art: art('wash'),
  startIn: true,
  tether: { from: tie('clipL'), to: tie('clipR'), sag: 0.06, width: 0.9, color: 0xffebc4 },
});
for (let i = 0; i < 5; i++) {
  flat('veil' + i, 'wash', 0, 0, -0.46 + i * 0.02, 355, 'left', {
    height: 1.97,
    strings: [
      [0.06, 0.015],
      [0.94, 0.015],
    ],
    shadow: false,
  });
  flat('pin' + i, 'peg', 0, 0, -0.43 + i * 0.02, 18, 'left', { shadow: false });
}
