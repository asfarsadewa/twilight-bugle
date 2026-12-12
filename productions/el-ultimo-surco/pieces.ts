import type { Art, PartSpec, PieceSpec, Pt, PuppetChain, PuppetJoint, PuppetSpec } from '../../theatre/src/core/types.ts';
import atlas from './art/cut/index.json';

const textures = import.meta.glob('./art/cut/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const cuts = atlas as unknown as Record<string, Omit<Art, 'url'> & { file: string; normal: string; box: number[] }>;
export function art(name: string): Art {
  const row = cuts[name]!;
  return { ...row, url: textures[`./art/cut/${row.file}`]!, normalUrl: textures[`./art/cut/${row.normal}`] };
}

// The pins are measured on the source sheets, before cropping. Positive z brings the near limbs forward.
function uv(name: string, p: Pt): Pt {
  const [l, t, r, b] = cuts[name]!.box as [number, number, number, number];
  return [(p[0] - l) / (r - l), (p[1] - t) / (b - t)];
}

function card(name: string, h: number, pin?: Pt): PartSpec {
  const a = art(name);
  return { art: a, sheet: [a.aspect * h, h], pivot: pin ? uv(name, pin) : [.5, 1] };
}

type Actor = 'tomas' | 'ines' | 'child' | 'mora' | 'buyer';
type Target = PuppetChain['target'];
export const FLOOR = .15;
export const ACTOR_Z: Record<Actor, number> = { tomas: -1.04, ines: -.94, child: -.94, mora: -1.33, buyer: -1.17 };
const THICK = .018;

function human(which: 'tomas' | 'ines' | 'child') {
  const man = which === 'tomas';
  const sc = which === 'child' ? .68 : 1;
  const who = man ? 'tomas' : 'ines';
  const body = `${who}-body`;
  const head = which === 'child' ? 'ines-child' : `${who}-head`;
  const torso = (man ? .555 : .58) * sc;
  const seat = (man ? .578 : .40) * sc;
  const puppet: PuppetSpec = { height: torso, bodyOffset: seat, body: card(body, torso), faces: 'right', life: .22, chains: [] };
  const headPin: Pt = which === 'child' ? [.452, .842] : man ? [.195, .676] : [.242, .637];
  puppet.head = { ...card(head, which === 'child' ? .242 : man ? .32 : .285, headPin),
    attach: uv(body, man ? [.716, .08] : [.495, .068]), z: -.55,
    string: uv(head, which === 'child' ? [.48, .113] : man ? [.214, .203] : [.252, .302]) };

  const shoulders: Pt[] = man ? [[.552, .179], [.900, .164]] : [[.417, .092], [.575, .093]];
  const hips: Pt[] = man ? [[.633, .655], [.828, .659]] : [[.450, .365], [.547, .365]];
  const armPins: Pt[] = man ? [[.229, .073], [.76, .072]] : [[.252, .077], [.729, .077]];
  const elbows: Pt[] = man ? [[.181, .389], [.806, .388]] : [[.198, .372], [.819, .371]];
  const forePins: Pt[] = man ? [[.193, .533], [.798, .535]] : [[.186, .522], [.801, .526]];
  const palms: Pt[] = man ? [[.295, .862], [.692, .857]] : [[.295, .863], [.686, .867]];
  const hipPins: Pt[] = man ? [[.303, .046], [.659, .044]] : [[.289, .059], [.704, .063]];
  const knees: Pt[] = man ? [[.271, .426], [.660, .423]] : [[.292, .435], [.695, .431]];
  const shinPins: Pt[] = man ? [[.271, .536], [.661, .538]] : [[.285, .550], [.686, .547]];
  const soles: Pt[] = man ? [[.292, .971], [.708, .970]] : [[.318, .955], [.724, .953]];
  const mount = (joint: PuppetJoint, height: number, p: Pt, attach: Pt, z: number, parent?: PuppetJoint, tie?: Pt) => {
    const name = `${who}-${joint}`;
    puppet[joint] = { ...card(name, height * sc, p), parent,
      attach: uv(parent ? `${who}-${parent}` : body, attach), z, string: tie && uv(name, tie) };
  };
  for (const [i, side] of (['A', 'B'] as const).entries()) {
    const upper = `arm${side}` as const, fore = `fore${side}` as const;
    const thigh = `thigh${side}` as const, shin = `shin${side}` as const;
    mount(upper, .32, armPins[i]!, shoulders[i]!, i ? .9 : .68);
    mount(fore, .354, forePins[i]!, elbows[i]!, .32, upper, palms[i]);
    mount(thigh, man ? .405 : .425, hipPins[i]!, hips[i]!, -.75 + i * .24);
    mount(shin, .482, shinPins[i]!, knees[i]!, .4, thigh, shinPins[i]);
    puppet.chains!.push({ upper, lower: fore, target: `hand${side}`, end: uv(`${who}-${fore}`, palms[i]!), bend: 1 },
      { upper: thigh, lower: shin, target: `foot${side}`, end: uv(`${who}-${shin}`, soles[i]!), bend: -1 });
  }
  return puppet;
}

function mare(): PuppetSpec {
  const body = 'mora-body';
  const p: PuppetSpec = { height: .63, bodyOffset: .55, body: card(body, .63), faces: 'left', life: .10, chains: [] };
  p.head = { ...card('mora-head', .63, [.283, .642]), attach: uv(body, [.462, .445]),
    z: -.42, string: uv('mora-head', [.150, .192]) };
  const mounts: { upper: PuppetJoint; lower: PuppetJoint; a: number; b: number; hip: Pt; pin: Pt; joint: Pt; socket: Pt; hoof: Pt;
                   front: boolean; side: 'A' | 'B' }[] = [
    { upper: 'armA', lower: 'foreA', a: .555, b: .495, hip: [.442, .472], pin: [.395, .063], joint: [.301, .430], socket: [.317, .542], hoof: [.267, .968], front: true, side: 'A' },
    { upper: 'armB', lower: 'foreB', a: .554, b: .496, hip: [.483, .470], pin: [.783, .065], joint: [.693, .427], socket: [.699, .541], hoof: [.647, .969], front: true, side: 'B' },
    { upper: 'thighA', lower: 'shinA', a: .642, b: .438, hip: [.885, .449], pin: [.228, .066], joint: [.323, .443], socket: [.308, .573], hoof: [.267, .959], front: false, side: 'A' },
    { upper: 'thighB', lower: 'shinB', a: .641, b: .439, hip: [.849, .443], pin: [.650, .066], joint: [.719, .446], socket: [.692, .579], hoof: [.648, .962], front: false, side: 'B' },
  ];
  for (const m of mounts) {
    const upper = `mora-${m.upper}`, lower = `mora-${m.lower}`;
    p[m.upper] = { ...card(upper, m.a, m.pin), attach: uv(body, m.hip), z: m.side === 'A' ? .38 : -1.2 };
    p[m.lower] = { ...card(lower, m.b, m.socket), attach: uv(upper, m.joint), parent: m.upper,
      z: .28, string: m.side === 'A' ? uv(lower, m.socket) : undefined };
    p.chains!.push({ upper: m.upper, lower: m.lower, target: `${m.front ? 'hand' : 'foot'}${m.side}`,
      end: uv(lower, m.hoof), bend: m.front ? 1 : -1, grounded: true });
  }
  return p;
}

function dealer(): PuppetSpec {
  const body = 'buyer-body';
  return {
    body: card(body, 1.37), height: 1.37, faces: 'left', life: .12,
    armB: { ...card('buyer-armB', .37, [.291, .246]), attach: uv(body, [.521, .234]), z: .70 },
    foreB: { ...card('buyer-foreB', .39, [.258, .532]), attach: uv('buyer-armB', [.235, .452]), parent: 'armB', z: .35,
      string: uv('buyer-foreB', [.179, .714]) },
    chains: [{ upper: 'armB', lower: 'foreB', target: 'handB', end: uv('buyer-foreB', [.179, .714]), bend: -1 }],
  };
}

export const cast = { tomas: human('tomas'), ines: human('ines'), child: human('child'), mora: mare(), buyer: dealer() };
export const horseLead = uv('mora-head', [.077, .459]);
const shoulder = uv('mora-body', [.477, .427]);

export function surface(actor: Actor, target: Target) {
  const p = cast[actor];
  const c = p.chains?.find((s) => s.target === target);
  return c ? ((p[c.upper]?.z ?? 0) + (p[c.lower]?.z ?? 0)) * THICK * 2.2 + .016 : 0;
}

type Anchor = NonNullable<PieceSpec['tether']>['from'];
const paint = (piece: string, point: Pt): Anchor => ({ piece, part: 'body', point });
const hand = (who: Actor, side: 'A' | 'B'): Anchor => ({ piece: who, part: `fore${side}`,
  point: cast[who].chains!.find((c) => c.target === `hand${side}`)!.end });
const leadPoint: Anchor = { piece: 'mora', part: 'head', point: horseLead };
const held = (where: Anchor, pin: Pt, z = .027): PieceSpec['grip'] => ({ ...where, pin, z });

const cutsOnStage: PieceSpec[] = [];
function prop(id: string, name: string, width: number, y: number, z: number, more: Partial<PieceSpec> = {}) {
  cutsOnStage.push({ id, kind: 'prop', art: art(name), home: { x: 0, y, z }, width, anchor: 'center', route: 'right', ...more });
}
function scenery(id: string, name: string, width: number, x: number, y: number, z: number, route: PieceSpec['route'], startIn = false, height?: number) {
  prop(id, name, width, y, z, { kind: 'flat', anchor: 'bottom', home: { x, y, z }, route, startIn,
    height, strings: route === 'fly' ? [[.19, .04], [.81, .04]] : undefined, rod: route === 'trap' });
}
function tether(id: string, from: Anchor, to: Anchor, sag: number, width = .022) {
  cutsOnStage.push({ id, kind: 'ribbon', home: { x: 0, z: 0 }, route: 'fly',
    tether: { from, to, sag, width, color: 0x94704a } });
}

scenery('hill', 'hills-dusk', 6.8, 0, 0, -3.2, 'fly', true, 1.45);
scenery('tree', 'olive', 1.53, 1.91, FLOOR, -1.93, 'right');
scenery('wall', 'wall', 1.60, -1.43, FLOOR, -1.82, 'fly', false, 1.19);
scenery('roof', 'roof', 1.81, -1.43, 1.43, -1.76, 'fly', false, .43);
scenery('yardRail', 'market', 3.08, .50, FLOOR, -2.0, 'right');
scenery('penRail', 'market', 1.11, -.64, FLOOR, -1.70, 'left');
scenery('earth', 'ground', 6.18, 0, -.05, -.32, 'trap', true, .19);
scenery('field', 'ground', 4.6, -.08, FLOOR - .16, -1.61, 'trap', false, .29);
for (let i = 0; i < 5; i++) {
  prop(`furrow${i}`, 'ground', .64, FLOOR - .09, -.73,
    { kind: 'flat', home: { x: -.89 + .52 * i, y: FLOOR - .09, z: -.73 }, height: .14, route: 'trap', rod: true });
}

prop('beam', 'beam', 1.74, 0, -1.62, { strings: [[.18, .07], [.82, .08]], route: 'fly' });
prop('gate', 'gate', .92, 0, -1.34, { route: 'left' });
prop('table', 'table', .77, 0, -1.60, { route: 'left', anchor: 'bottom' });
prop('chair', 'chair', .35, 0, -1.54, { route: 'left', anchor: 'bottom' });
prop('plough', 'plough', 1.43, 0, -.79, { anchor: 'bottom', route: 'left', slide: 'left' });
prop('bucket', 'bucket', .147, 0, -1.26);
prop('childBucket', 'bucket', .147, 0, 0, { grip: held(hand('child', 'B'), [.51, .035]) });
prop('inesBucket', 'bucket', .147, 0, 0, { grip: held(hand('ines', 'B'), [.51, .035]) });
prop('hammer', 'hammer', .225, 0, 0, { grip: held(hand('tomas', 'B'), [.72, .52]), route: 'left' });
prop('wheat', 'wheat', .245, 0, 0, { grip: held(hand('tomas', 'B'), [.16, .88]) });
prop('purse', 'purse', .13, 0, 0, { grip: held(hand('tomas', 'A'), [.50, .19]) });
prop('key', 'key', .15, 0, 0, { grip: held(hand('tomas', 'B'), [.20, .17]) });
prop('collar', 'collar', .21, 0, 0, { grip: held(paint('mora', shoulder), [.49, .28], .091) });
prop('moraPad', 'padding', .109, 0, 0, { grip: held(paint('collar', [.20, .34]), [.50, .51], -.010) });
prop('childPad', 'padding', .109, 0, 0, { grip: held(hand('child', 'B'), [.35, .5]) });
prop('inesPad', 'padding', .109, 0, 0, { grip: held(hand('ines', 'A'), [.35, .5]) });
prop('carriedCollar', 'collar', .21, 0, 0, { grip: held(paint('cart', [.23, .29]), [.49, .28]) });
prop('tomasCollar', 'collar', .235, 0, 0, { grip: held(paint('tomas', uv('tomas-body', [.895, .195])), [.74, .20]) });
prop('tomasPad', 'padding', .109, 0, 0, { grip: held(paint('tomasCollar', [.72, .29]), [.38, .45], .016) });

prop('wagon', 'wagon-bed', 1.67, 0, -.84, { slide: 'right' });
prop('wheel', 'wheel', .54, 0, 0, { grip: held(paint('wagon', [.64, .89]), [.50, .46], .075) });
prop('ramp', 'ramp', .88, 0, -1.44, { strings: [[.13, .13], [.86, .13]], route: 'trap' });
prop('cart', 'handcart-bed', 1.30, 0, -.81, { route: 'left', slide: 'left' });
prop('cartWheel', 'wheel', .415, 0, 0, { grip: held(paint('cart', [.31, .83]), [.5, .47], .065) });
prop('cartSack', 'sack', .315, 0, 0, { grip: held(paint('cart', [.29, .28]), [.52, .81], -.025) });
prop('sack', 'sack', .315, 0, 0, { grip: held(hand('tomas', 'B'), [.56, .24]) });
prop('sackFloor', 'sack', .315, 0, -1.12, { anchor: 'bottom', route: 'left' });

const players: PieceSpec[] = (Object.entries(cast) as [Actor, PuppetSpec][]).map(([id, puppet]) => ({
  id, kind: 'puppet', puppet, thick: THICK, home: { x: 0, y: FLOOR, z: ACTOR_Z[id] },
  route: id === 'mora' || id === 'buyer' ? 'right' : 'left',
  startIn: id === 'tomas' || id === 'child' || id === 'mora',
}));

// The props that receive a grip from another prop must resolve it after that first attachment.
const position = new Map(cutsOnStage.map((p) => [p.id, p]));
const articulated = ['moraPad', 'tomasPad'];
const props = [...cutsOnStage.filter((p) => !articulated.includes(p.id)), ...articulated.map((id) => position.get(id)!)];
tether('haulLine', paint('mora', [.73, .55]), paint('beam', [.89, .6]), .13, .021);
tether('childLead', leadPoint, hand('child', 'B'), .14, .018);
tether('daughterLead', leadPoint, hand('ines', 'B'), .14, .018);
tether('fatherLead', leadPoint, hand('tomas', 'B'), .12, .018);
tether('buyerLead', leadPoint, hand('buyer', 'B'), .10, .018);
tether('teamTrace', paint('plough', [.96, .33]), paint('collar', [.23, .50]), .06);
tether('humanTrace', paint('plough', [.96, .33]), paint('tomasCollar', [.31, .53]), .045);

export const pieces = [...players, ...props, ...cutsOnStage.filter((p) => p.kind === 'ribbon')];
export function specOf(id: string) {
  return position.get(id)!;
}
