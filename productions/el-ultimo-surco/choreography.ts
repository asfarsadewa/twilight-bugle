import { Timeline, type Ease } from '../../theatre/src/core/timeline.ts';
import type { CueContext, Pt, PuppetChain } from '../../theatre/src/core/types.ts';
import { cueKit } from '../../theatre/src/core/cuekit.ts';
import { curtainStyleIndex } from '../../theatre/src/house/curtain.ts';
import { ACTOR_Z, cast, FLOOR, specOf, surface } from './pieces.ts';

type ActorId = keyof typeof cast;
type Target = PuppetChain['target'];
type Contact = Pt | ((t: number) => Pt);
type Reach = { target: Target; from: number; to: number; point: Contact; fade: number };
type StepOptions = { count?: number; rise?: number; floor?: (x: number) => number; bodyFloor?: (x: number) => number };
const smooth = (x: number) => { const p = Math.max(0, Math.min(1, x)); return p * p * (3 - 2 * p); };
const mix = (a: number, b: number, q: number) => a + (b - a) * q;

// Step arcs join planted positions on the actual floor. Pose tracks hold independently of the feet.
class Actor {
  private readonly cues = new Timeline();
  private readonly reaches: Reach[] = [];
  private readonly walks: { from: number; to: number; n: number; dir: number }[] = [];
  private readonly feet: Target[];

  constructor(readonly id: ActorId, x: number, facingRight: boolean, readonly stance: Record<Target, number>) {
    this.feet = id === 'mora' ? ['footA', 'handA', 'footB', 'handB'] : id === 'buyer' ? [] : ['footA', 'footB'];
    this.cues.base('x', x).base('turn', Number((cast[id].faces === 'right') !== facingRight));
    for (const toe of this.feet) this.cues.base(`${toe}x`, x + this.footOffset(toe, 0));
  }

  value(ch: string, t: number) { return this.cues.value(ch, t); }
  private footOffset(target: Target, t: number) {
    return this.stance[target] * (this.value('turn', t) < .5 ? 1 : -1);
  }

  set(t: number, pose: Record<string, number>) {
    for (const [ch, v] of Object.entries(pose)) this.cues.set(ch, v, t);
  }
  pose(t: number, duration: number, pose: Record<string, number>, ease: Ease = 'inOut') {
    for (const [ch, v] of Object.entries(pose)) this.cues.to(ch, v, t, duration, ease);
  }
  face(t: number, duration: number, right: boolean) {
    const turn = Number((cast[this.id].faces === 'right') !== right);
    if (this.value('turn', t) === turn) return;
    this.pose(t, duration, { turn });
    const x = this.value('x', t);
    for (const foot of this.feet) {
      this.cues.to(`${foot}x`, x + this.stance[foot] * (turn ? -1 : 1), t, duration, 'sine');
    }
  }
  reach(target: Target, from: number, to: number, point: Contact, fade = .60) {
    this.reaches.push({ target, from, to, point, fade });
  }
  reset(t: number, x: number, y = 0) {
    this.set(t, { x, y });
    for (const foot of this.feet) this.set(t, { [`${foot}x`]: x + this.footOffset(foot, t), [`${foot}y`]: y });
  }

  step(foot: Target, t: number, duration: number, x: number, y: number, rise = .055) {
    const oldY = this.value(`${foot}y`, t);
    this.cues.to(`${foot}x`, x, t, duration, 'sine');
    this.cues.to(`${foot}y`, Math.max(y, oldY) + rise, t, duration * .44, 'out');
    this.cues.to(`${foot}y`, y, t + duration * .44, duration * .56, 'in');
  }

  ride(t: number, duration: number, distance: number) {
    this.pose(t, duration, { x: this.value('x', t) + distance }, 'sine');
    for (const foot of this.feet) this.cues.to(`${foot}x`, this.value(`${foot}x`, t) + distance, t, duration, 'sine');
  }

  walk(from: number, to: number, x: number, o: StepOptions = {}) {
    const start = this.value('x', from);
    const d = x - start;
    const cycle = this.feet.length || 1;
    const count = o.count ?? Math.max(cycle, Math.ceil(Math.abs(d) / .29 / cycle) * cycle);
    const floor = o.floor ?? (() => 0);
    const dir = d >= 0 ? 1 : -1;
    const dt = (to - from) / Math.max(1, count);
    this.pose(from, to - from, { x }, 'sine');
    if (!this.feet.length) return;
    this.walks.push({ from, to, n: count, dir });
    for (let i = 0; i < count; i++) {
      const foot = this.feet[(i + (dir < 0 ? 1 : 0)) % this.feet.length]!;
      const t = from + dt * i;
      const lead = Math.min(1, (i + 1 + (this.feet.length - 1) * .42) / count);
      const aim = start + d * (.5 - .5 * Math.cos(Math.PI * lead)) + this.footOffset(foot, t + dt * .5);
      this.step(foot, t + dt * .07, dt * .87, aim, floor(aim), o.rise ?? (this.id === 'mora' ? .086 : .063));
    }
    if (o.floor) {
      for (let i = 0; i < count; i++) {
        const t = from + dt * i;
        // The barrel rises after the front feet find the ramp. Hind feet still reach the floor behind it.
        this.pose(t, dt, { y: (o.bodyFloor ?? floor)(this.value('x', t + dt)) }, 'linear');
      }
    }
  }

  bake(tl: Timeline, duration: number) {
    const fps = 60;
    const buffers = new Map<string, Float32Array>();
    const length = Math.ceil((duration + 9) * fps) + 1;
    const put = (n: number, ch: string, v: number) => {
      let b = buffers.get(ch);
      if (!b) buffers.set(ch, b = new Float32Array(length));
      b[n] = v;
    };
    for (let i = 0; i < length; i++) {
      const t = i / fps;
      const x = this.value('x', t), y = this.value('y', t), turn = this.value('turn', t);
      const gait = this.walks.find((w) => w.from <= t && t < w.to);
      const phase = gait ? Math.PI * gait.n * (t - gait.from) / (gait.to - gait.from) : 0;
      const swing = gait ? Math.sin(phase) * .085 * gait.dir : 0;
      const stride = gait && Math.sin(Math.PI * (t - gait.from) / (gait.to - gait.from)) ** .6;
      put(i, 'x', x); put(i, 'y', y); put(i, 'z', this.value('z', t));
      put(i, 'turn', turn); put(i, 'rx', this.value('rx', t));
      put(i, 'rz', this.value('lean', t) + (stride ? 1.1 * Math.sin(phase) * stride : 0));
      put(i, 'lift', this.value('lift', t) + (stride ? -.016 * Math.abs(Math.sin(phase)) * stride : 0));
      put(i, 'head', this.value('head', t) + .55 * Math.sin(t * 1.3));
      put(i, 'headPitch', this.value('nod', t));
      for (const chain of cast[this.id].chains ?? []) {
        const target = chain.target;
        const front = target.endsWith('B');
        const planted = this.feet.includes(target);
        const phi = Math.PI * (turn < .5 ? turn : turn - 1);
        const depth = surface(this.id, target);
        const cos = Math.cos(Math.PI * turn);
        let tx = planted ? this.value(`${target}x`, t) : x + (this.stance[target] + (front ? swing : -swing)) * cos;
        let ty = planted ? this.value(`${target}y`, t) : y + (this.id === 'child' ? .39 : .59) + this.value('lift', t) * .63;
        if (!planted) ty += .014 * Math.sin(t * 2.3 + Number(front));
        tx += depth * Math.sin(phi);
        for (const r of this.reaches) {
          if (r.target !== target || t < r.from || t > r.to) continue;
          const weight = Math.min(smooth((t - r.from) / r.fade), smooth((r.to - t) / r.fade));
          const pt = typeof r.point === 'function' ? r.point(t) : r.point;
          tx = mix(tx, pt[0], weight);
          ty = mix(ty, pt[1] - FLOOR, weight);
        }
        put(i, target, 1);
        put(i, `${target}x`, tx);
        put(i, `${target}y`, FLOOR + ty);
        put(i, `${target}z`, ACTOR_Z[this.id] + this.value('z', t) - (tx - x) * Math.sin(phi) + depth * Math.cos(phi));
      }
    }
    for (const [ch, values] of buffers) tl.signal(`${this.id}.${ch}`, fps, values, true);
  }
}

/** Blocking follows the recorded words. Walks and grip changes run during the sung lines, gaps and full outro. */
export function perform(ctx: CueContext) {
  const { tl, master, line } = ctx;
  const k = cueKit(tl, master);
  const L = (i: number) => line(i).start;
  const end = master.duration;
  const T = new Actor('tomas', -1.58, true, { handA: -.22, handB: .24, footA: -.105, footB: .122 });
  const C = new Actor('child', -.42, true, { handA: -.15, handB: .15, footA: -.069, footB: .080 });
  const I = new Actor('ines', -1.65, true, { handA: -.17, handB: .21, footA: -.085, footB: .094 });
  const M = new Actor('mora', .54, true, { handA: -.34, handB: -.26, footA: .36, footB: .29 });
  const B = new Actor('buyer', 1.48, false, { handA: .23, handB: -.21, footA: 0, footB: 0 });

  const at = (id: string, t: number, x: number, y: number, rz = 0) => {
    tl.set(`${id}.x`, x, t).set(`${id}.y`, y, t).set(`${id}.rz`, rz, t);
  };
  const move = (id: string, t: number, d: number, x: number, y: number, rz = 0, ease: Ease = 'sine') => {
    tl.to(`${id}.x`, x, t, d, ease).to(`${id}.y`, y, t, d, ease).to(`${id}.rz`, rz, t, d, ease);
  };
  // Convert a mark on a hinged piece to a stage target. At the handle, the prop and the palm use the same position.
  const pin = (id: string, p: Pt) => (t: number): Pt => {
    const s = specOf(id), w = s.width!, h = s.height ?? w / s.art!.aspect;
    const a = tl.value(`${id}.rz`, t) * Math.PI / 180;
    const u = (p[0] - .5) * w * Math.cos(tl.value(`${id}.turn`, t) * Math.PI);
    const v = ((s.anchor === 'center' ? .5 : 1) - p[1]) * h;
    return [s.home.x + tl.value(`${id}.x`, t) + u * Math.cos(a) - v * Math.sin(a),
      (s.home.y ?? 0) + tl.value(`${id}.y`, t) + u * Math.sin(a) + v * Math.cos(a)];
  };
  const swap = (t: number, off: string, on: string) => { k.pop(off, false, t); k.pop(on, true, t); };
  const knobs = (who: Actor, from: number, to: number) => {
    who.reach('handA', from, to, pin('plough', [.106, .062]));
    who.reach('handB', from, to, pin('plough', [.177, .095]));
  };
  for (const id of ['childBucket', 'inesBucket', 'hammer', 'wheat', 'purse', 'key', 'collar', 'moraPad', 'childPad', 'inesPad',
    'carriedCollar', 'tomasCollar', 'tomasPad', 'wheel', 'cartWheel', 'cartSack', 'sack']) tl.base(`${id}.held`, 1);
  tl.set('curtain.style', curtainStyleIndex('traveller'), -7);
  k.cam(-7, .01, { x: 0, y: 1.00, z: 8.02, lx: 0, ly: .91, lz: -1.44, fov: 26 });
  k.look(-7, 3, { fohL: [.56, 0xead2ab], fohR: [.41, 0xdcd6bd], foot: [.52, 0xe5b485], ambient: .25,
    left: [.32, 0xffcd9a], right: [.30, 0xc4cdd3], back: [.38, 0xc8a284], cycTop: [.18, 0x2e333d], cycHz: [.29, 0x746157], cycBot: [.28, 0x4f4539] });
  tl.to('curtain.open', 1, -5.4, 4.6, 'sine');

  // The stall starts as one wall and a timber at their feet. Mora pulls while the fly lines help with the lift.
  k.enter('wall', 2.8, 5); k.enter('tree', 5, 6);
  at('beam', 0, -1.91, FLOOR + .20, -9); k.enter('beam', 1.2, 3.8);
  k.pop('collar', true, 0); k.pop('haulLine', true, 5.6);
  T.pose(3, 2.0, { lift: -.22, lean: -9, head: -10 });
  T.reach('handB', 4.8, 17.2, pin('beam', [.68, .39]));
  T.reach('handA', 5.2, 16.7, pin('beam', [.57, .49]));
  T.walk(7.8, 16.5, -1.21, { count: 4, rise: .045 });
  C.walk(2.8, 8.1, -.82);
  C.reach('handA', 8.1, 20.4, (t) => [C.value('x', t) + .10, .77]);
  C.reach('handB', 9.0, 19.7, (t) => [C.value('x', t) + .22, .72]);
  M.pose(4.2, 3.3, { head: 15, lean: -2, lift: -.035 });
  M.walk(7.1, 18.7, 1.18, { count: 8, rise: .080 });
  move('beam', 7.1, 11.6, -1.48, FLOOR + .46, 1);
  T.pose(17.0, 5.4, { lift: -.036, lean: -3, head: 9 });
  T.reach('handB', 17.6, 29.8, pin('beam', [.77, .63]), 1.0);
  T.reach('handA', 18.1, 27.5, pin('beam', [.60, .63]), 1.2);
  M.walk(L(0), L(1) + .8, 1.38, { count: 4, rise: .062 });
  move('beam', L(0) - .3, L(1) - L(0) + .65, -1.43, 1.43);
  k.enter('roof', L(1) - 2.35, 3.3);
  k.pop('haulLine', false, L(1) + .9); M.pose(L(1), 2.0, { head: 4, lean: 0 });
  at('gate', 0, -1.69, .55); k.enter('gate', 24.0, 7.2);
  C.reach('handA', 26.7, 31.2, [-1.04, .80]);
  C.walk(23.8, 29.2, -1.04);

  // The bucket has one peg throughout the whole show. The child has to reach for it.
  const peg: Pt = [-1.02, .865];
  const bucketHeight = specOf('bucket').width! / specOf('bucket').art!.aspect;
  const bucketOnPeg = peg[1] - (.5 - .035) * bucketHeight;
  at('bucket', 0, peg[0], bucketOnPeg);
  C.pose(L(4) - 1.5, 1.6, { lift: .045, head: 12, lean: -3 });
  C.reach('handB', L(2) - .8, L(5) + 2.6, peg);
  C.reach('handA', L(4) - .6, L(5) + 1.0, [-1.17, .77]);
  k.pop('childBucket', true, L(2) + .30);
  tl.set('hammer.rz', -26, 0); k.pop('hammer', true, L(3) - .20);
  for (const t of [L(5) + .3, L(5) + 1.1, L(5) + 1.85]) {
    T.reach('handB', t - .20, t + .31, [peg[0] - .11, peg[1] + .028], .20);
  }
  k.pop('hammer', false, L(6) - .28);
  swap(L(5) + 2.40, 'childBucket', 'bucket');
  C.pose(L(5) + 1.5, 2, { lift: 0, lean: 0, head: -5 });
  M.face(30.4, 2.4, false); M.walk(33, 46.4, .33, { count: 8 });
  M.pose(L(6) - 1.2, 3, { head: 26, lift: -.015 });
  C.walk(46.9, 50.70, -.265, { count: 4 });
  C.reach('handA', L(6) - .7, L(8) + .6, [-.134, .83]);
  C.reach('handB', L(7), L(9) + 1.0, (t) => [mix(-.23, .047, smooth((t - L(8)) / 2.7)), 1.024]);
  C.pose(L(6), 2, { head: 10, lean: -4 });
  k.pop('childPad', true, L(8)); swap(L(9) + .3, 'childPad', 'moraPad');
  T.walk(36.4, 43.2, -1.405, { count: 4 });
  T.face(49.4, 1.0, false); T.walk(50.45, 55.3, -1.98, { count: 4 });
  T.pose(51.0, 3.4, { lean: -7, lift: -.12, head: -11 });
  T.face(59.5, 1.05, true);

  // First furrow. The plough and the actors travel the same distance, with distinct footfalls.
  at('plough', 0, -.91, FLOOR); k.enter('plough', 55.0, 5.4);
  k.enter('field', 60.2, 3.8);
  M.face(61.4, 2.1, true); M.pose(62, 3.0, { head: 10, lean: -7 });
  C.face(61.4, 1.4, false); C.walk(62.9, 66.6, -1.59, { count: 4 }); C.face(66.6, 1.15, true);
  T.pose(61.1, 3.7, { lift: -.035, head: 5, lean: -6 }); T.walk(62.2, 67.7, -.82);
  T.reach('handA', 66.2, 76.1, (t) => [T.value('x', t) + .30, .92]);
  knobs(C, 67.7, 78.6); k.pop('teamTrace', true, 68.0);
  const earlyFrom = L(10) + 2.9, earlyTo = L(13) + 2.1;
  M.pose(earlyFrom - .6, 1.0, { lift: -.105, lean: -3 });
  M.walk(earlyFrom, earlyTo, 1.55, { count: 12 });
  C.walk(earlyFrom, earlyTo, -.37, { count: 6 }); T.walk(earlyFrom, earlyTo, .40, { count: 6 });
  move('plough', earlyFrom, earlyTo - earlyFrom, .31, FLOOR);
  for (let i = 0; i < 5; i++) k.enter(`furrow${i}`, earlyFrom + 1.7 + i * 1.65, .84);

  // A passage of years in the same working yard. The child carries the bucket behind the barn.
  k.pop('teamTrace', false, 80.1); T.face(80.0, 1.4, false);
  T.walk(81.6, 87.4, -1.82, { count: 8 });
  T.reach('handA', 80.8, 88.1, pin('plough', [.865, .332]));
  move('plough', 81.6, 5.8, -2.04, FLOOR, -8);
  k.leave('plough', 88.2, 3); k.leave('field', 87.8, 4.9);
  for (let i = 0; i < 5; i++) k.leave(`furrow${i}`, 85.3 + i * .89, 1.4);
  C.face(79.6, 1.1, false); C.walk(81.2, 86.8, -.92, { count: 4 });
  C.reach('handB', 86.7, 90.4, peg); swap(88.1, 'bucket', 'childBucket');
  C.walk(89.2, 94.7, -2.75, { count: 8 }); k.leave('child', 94.6, 2.6);
  at('table', 0, -1.48, FLOOR); at('chair', 0, -1.86, FLOOR);
  k.enter('table', 93.4, 4.0); k.enter('chair', 95.0, 3.1);
  T.face(90.6, 1.1, true); T.walk(92.25, 96.2, -1.58, { count: 4 });
  T.reach('handB', 96.1, 99.6, pin('table', [.76, .13]));
  T.pose(93, 2, { lift: -.13, lean: -6 }); T.pose(98.5, 2.0, { lift: -.03, lean: 0, head: -4 });
  M.face(82.8, 2.8, false); M.walk(87.0, 97.0, .60, { count: 8 });
  M.pose(97.3, 3.0, { head: 26, lift: -.05, lean: 1 });
  k.look(89.0, 10, { fohL: [.42, 0xd9c2a4], fohR: [.42, 0xc2c6c2], back: [.42, 0xaf9c88],
    cycTop: [.23, 0x3b4247], cycHz: [.39, 0x907b67], cycBot: [.27, 0x544c42] });
  I.reset(96, -2.27); k.pop('ines', true, 96.6); swap(96.6, 'childBucket', 'inesBucket');
  I.walk(97.1, 102.8, -1.10, { count: 6 });
  I.reach('handB', 101.6, 109.8, peg);
  swap(102.8, 'inesBucket', 'bucket'); swap(L(15) + .3, 'bucket', 'inesBucket');

  // The old mare waits for the bucket. Inés notices the distance, and brings it to her.
  I.walk(109.9, 114.25, -.21, { count: 4 });
  I.reach('handB', L(16) - .5, 117.48, (t) => [I.value('x', t) + .22,
    mix(mix(.82, .62, smooth((t - 111) / 2.8)), FLOOR + bucketHeight * .965, smooth((t - 115.27) / 1.74))], .34);
  I.reach('handA', L(17) - .3, 117.0, (t) => [I.value('x', t) + .32, .74]);
  M.pose(L(16), 4.0, { head: 35, lean: 3 });
  M.step('handA', 112.2, 1.5, .02, 0, .034);
  I.pose(113.8, 1.6, { lift: -.075, lean: -5, head: -8 });
  I.pose(115.27, 1.72, { lift: -.215, lean: -10, head: -14 });
  I.pose(117.14, 1.35, { lift: -.037, lean: -3, head: -9 });
  at('bucket', 117.1, .01, FLOOR + bucketHeight * .5); swap(117.1, 'inesBucket', 'bucket');
  M.face(116.8, 2.0, true); M.pose(118.6, 1.4, { head: 23, lean: -8 });
  at('plough', 116.0, -.65, FLOOR); k.enter('plough', 116.1, 1.6);
  I.face(117.0, .8, false); I.walk(117.6, 119.7, -1.37); I.face(119.7, .72, true);
  knobs(I, 120.25, 125.8); I.pose(120.2, 1.1, { lean: -11, lift: -.035 });
  k.pop('teamTrace', true, 120.3);
  M.walk(120.5, 122.4, .79, { count: 4, rise: .052 });
  I.walk(120.5, 122.4, -1.18); move('plough', 120.5, 1.9, -.46, FLOOR, -6);
  k.enter('furrow0', 121.1, .9); M.pose(122.3, 1.5, { head: 41, lean: 3, lift: -.063 });
  I.pose(122.6, 1.4, { lift: -.16, head: -13, lean: -9 });
  k.pop('teamTrace', false, 124.5);

  // The half rent is measured in things the audience has seen them use. The key comes out last.
  T.walk(114.7, 123.7, -1.62); T.pose(124.3, 1.6, { lift: -.064, head: -9, lean: -4 });
  T.reach('handB', L(20) - .45, L(22) -.15, [-1.32, 1.00]);
  T.reach('handA', L(20) - .05, L(21) + 1.2, [-1.33, .966]);
  k.pop('wheat', true, L(20) - .1); tl.to('wheat.rz', -51, L(21), 1.0); k.leave('wheat', L(21) + 1.8, .9);
  T.reach('handB', L(22) - .5, L(22) + 3.1, pin('table', [.54, .13]));
  T.reach('handA', L(22) - .8, L(22) + 2.7, pin('chair', [.89, .44]));
  move('table', L(22) + .3, 2.7, -2.17, FLOOR, -8); move('chair', L(22) + .45, 2.4, -2.44, FLOOR, -7);
  T.face(L(22) - 1.7, .8, false); T.walk(L(22) + .1, L(22) + 3.2, -2.12, { count: 4 });
  k.leave('table', L(22) + 2.9, 1.9); k.leave('chair', L(22) + 2.7, 1.9);
  T.face(L(23) + .4, 1.1, true); T.walk(L(23) + 1.5, L(25) -.25, -1.12);
  k.pop('purse', true, L(23) + .55); k.pop('key', true, L(25) - .4);
  T.reach('handA', L(23) + .05, L(25) + 1.8, (t) => [T.value('x', t) - .02, .92]);
  T.reach('handB', L(25) - .85, L(25) + 2.2, [-.82, 1.03]);
  I.walk(125.8, 129.2, -.43); I.pose(127.0, 2.2, { lift: -.08, lean: -3, head: -7 });
  I.face(132, 1.1, false); I.walk(136.2, 142.2, -.66, { count: 4 });
  I.reach('handA', L(25) -.7, L(25) + 1.6, [-.86, .996]);
  I.pose(L(25) + 1.2, 2.0, { head: -10, lift: -.018 });
  k.pop('key', false, 147.3); k.pop('purse', false, 147.5);
  k.leave('plough', 144, 4.6); k.leave('furrow0', 146, 3); k.leave('field', 157.8, 3.9);
  at('bucket', 145.3, peg[0], bucketOnPeg); k.leave('bucket', 158.0, 3.1);

  // The refrain now follows the old mare's pace. She keeps moving as the gate is taken away.
  M.face(145.5, 2.0, false); M.pose(148.0, 2.8, { lean: 1, lift: -.04, head: 19 });
  I.face(145.8, 1.0, true); I.walk(146.8, 150.1, .01, { count: 4 });
  I.reach('handB', 148.4, 162.2, (t) => [I.value('x', t) + .24, .87]); k.pop('daughterLead', true, 149.2);
  M.walk(150.1, 158.0, .20, { count: 8, rise: .051 }); I.walk(150.1, 158.0, -.45, { count: 4 });
  T.walk(150.0, 157.7, -.86); T.reach('handB', 152.4, 160.6, (t) => [T.value('x', t) + .30, .85]);
  k.leave('gate', 156.5, 4.8); k.leave('roof', 159.3, 4.4); k.leave('beam', 160.6, 3.6); k.leave('wall', 161.0, 4.3); k.leave('tree', 162.1, 4.2);
  k.enter('penRail', 160.0, 4.8); k.enter('yardRail', 161.05, 5.0);
  k.look(159, 6.7, { fohL: [.46, 0xd2b99a], fohR: [.48, 0xeee1c6], foot: [.38, 0xdcb98e],
    left: [.23, 0xc5a68f], right: [.43, 0xced8e0], cycTop: [.20, 0x26374a], cycHz: [.29, 0x647080] });
  k.cam(161.9, 5.5, { x: .12, lx: .23, z: 7.68, ly: .96, fov: 26.5 });
  at('wagon', 0, 2.12, .69); k.enter('wagon', 162.0, 5.1); k.enter('wheel', 162.0, 5.1);
  tl.set('wheel.rz', -155, 161.9).to('wheel.rz', 19, 162, 5.1, 'out');
  B.reset(161.8, 1.45); B.set(161.8, { z: .25 }); k.enter('buyer', 163.0, 4.6);
  at('ramp', 0, 1.025, .425, 67); k.enter('ramp', 165.8, 1.5);
  move('ramp', 166.43, 3.32, 1.022, .312, 22.4);
  B.reach('handB', 166.4, 168.3, pin('ramp', [.81, .12])); B.pose(166.55, 1.9, { lean: 9 }); B.pose(169.1, 1.4, { lean: 0 });

  // Inés unpicks the tether at the rail. Tomás catches the lead and puts it in the buyer's hand.
  k.pop('daughterLead', false, 161.65);
  M.face(161.9, 2.1, true); M.walk(164.35, 168.4, .438, { count: 4 });
  M.pose(167.9, 2.1, { head: 10, lean: -1, lift: -.040 });
  I.face(162.2, 1, true); I.walk(163.5, 170.6, .43, { count: 6 });
  I.pose(L(30) - .7, 1.4, { lean: -8, head: 11 });
  I.reach('handB', L(30) -.5, L(31) + 1.6, [.93, .966]);
  T.walk(162.6, 170.7, -.34, { count: 4 }); T.pose(L(31) -.55, 1.9, { head: -12, lean: -4 });
  I.reach('handA', L(32) - .45, L(32) + 1.7, [.84, .939]);
  I.reach('handB', L(32) - .65, L(34) + .60, (t) => [I.value('x', t) + .32, .929]);
  k.pop('daughterLead', true, L(32) + .68); k.pop('collar', false, L(32) + 1.2); k.pop('moraPad', false, L(32) + 1.2);
  I.walk(179.62, 182.8, .03, { count: 4 }); I.pose(L(33), 1.6, { lean: 10, lift: -.067, head: -4 });
  M.pose(L(33) -.40, 1.5, { turn: .80, head: 23, lean: 3 });
  T.walk(179.9, 184.1, .425, { count: 4 });
  T.reach('handA', 180.9, 184.35, (t) => [T.value('x', t) - .28, .91]);
  T.reach('handB', 182.6, 187.5, [.886, .985]);
  B.reach('handB', 183.4, 193.8, [.900, .985]);
  swap(183.78, 'daughterLead', 'fatherLead'); swap(L(34) + .92, 'fatherLead', 'buyerLead');
  k.cam(174.1, 9.2, { lx: .43, z: 7.22, ly: .92, fov: 25.4 });
  k.aim('follow', .86, 1.04, -.92, 179.6, 2.5);
  k.look(181.4, 2.25, { follow: [.43, 0xffe4c1] });
  M.pose(183.2, 1.1, { turn: 1, lean: 0, head: 14, z: -.20 });
  I.pose(183.5, 2.2, { lean: -4, head: -12, lift: -.11 });
  I.reach('handA', 185.8, 191.9, (t) => [I.value('x', t) + .32, .95]);
  I.walk(186.7, 192.6, -.40, { count: 4, rise: .051 });
  const rampFloor = (x: number) => Math.max(0, Math.min(.305, (x - .64) * .37));
  const tapX = .94;
  M.step('handA', L(35) - .4, 1.12, tapX, rampFloor(tapX), .076);
  M.pose(L(35) - .55, 1.3, { head: 36, lean: -7 });
  M.step('handA', L(35) + 1.33, 1.32, .755, 0, .043);
  M.pose(L(36) -.5, 2.05, { head: -15, nod: 11, lean: 2.5, z: -.09 });
  T.pose(L(36) - .3, 1.25, { head: 13, lean: -5, lift: -.016 });
  T.reach('handB', L(36) -.3, L(38) + 2.45, [.83, 1.135]);
  T.reach('handA', L(37), L(38) + .7, [.51, .823]);
  B.reach('handB', 192.1, 201.2, [1.05, 1.10]);
  M.pose(L(38) - .30, 1.8, { head: 8, nod: 0, lean: -4 });
  M.walk(201.60, 207.2, 1.73, { count: 16, floor: rampFloor, bodyFloor: (x) => rampFloor(x - .24), rise: .067 });
  M.pose(201.82, 1.15, { lean: 12 }); M.pose(205.85, 1.45, { lean: 2.0 });
  M.pose(202.7, 2.55, { z: -.26 });
  B.reach('handB', 200.0, 211.9, (t) => [B.value('x', t) - .32, 1.19]);
  B.walk(199.9, 207.2, 2.06, { count: 4 }); B.pose(202.0, 3, { z: -.16 });
  k.aim('follow', 1.37, 1.07, -1.31, 198.3, 6.7);
  k.look(205.7, 4.2, { follow: 0 });
  k.cam(201.8, 7.2, { lx: .24, z: 8.06, ly: .91, fov: 26.0 });
  T.pose(202.0, 2.1, { head: -12, lift: -.11, lean: -2 });
  I.reach('handB', 201.9, 207.0, [-.15, .998]);
  move('ramp', 207.15, 1.65, 1.225, .459, 73);
  k.leave('ramp', 208.6, 1.5);
  M.ride(207.4, 4.85, 2.30);
  M.pose(207.35, 2.1, { head: -12, lean: 3, nod: 8 });
  M.pose(209.5, 1.2, { head: 12, lean: 0, nod: 1 });
  B.walk(207.4, 212.25, 3.78, { count: 5 });
  move('wagon', 207.4, 4.85, 4.42, .69);
  tl.to('wheel.rz', -345, 207.4, 4.85, 'sine');
  for (const id of ['wagon', 'wheel', 'mora', 'buyer', 'buyerLead']) k.pop(id, false, 212.27);
  k.leave('penRail', 209.2, 3.4); k.leave('yardRail', 210.0, 4.2);

  // What the sale bought appears on the handcart. Both people have to pull it.
  const cartStart = L(39) - .6, cartEnd = L(41) + 2.5;
  at('cart', 0, -1.79, .38);
  for (const id of ['cart', 'cartWheel', 'cartSack', 'carriedCollar']) k.enter(id, 209.05, cartStart - 209.05);
  T.face(206.25, .95, false); T.walk(207.25, 211.1, -1.03, { count: 6 });
  T.pose(206.8, 4.1, { z: .09, lift: -.047 });
  I.face(206.2, .8, false); I.walk(207.2, 211.25, -.94, { count: 4 });
  T.face(211.2, .9, true); I.face(211.3, .9, true);
  T.pose(cartStart, 1.2, { lean: -10, lift: -.118, head: 1 });
  I.pose(cartStart, 1.2, { lean: -8, lift: -.12, head: 3 });
  move('cart', cartStart, cartEnd - cartStart, -1.01, .38);
  tl.set('cartWheel.rz', 6, cartStart).to('cartWheel.rz', -389, cartStart, cartEnd - cartStart, 'sine');
  T.walk(cartStart, cartEnd, -.165, { count: 6, rise: .062 });
  I.walk(cartStart, L(41) -.4, -.64, { count: 4, rise: .053 });
  T.reach('handA', cartStart -.3, cartEnd + .56, pin('cart', [.968, .18]));
  I.reach('handA', cartStart -.3, L(41) + .20, pin('cart', [.94, .18]));
  k.enter('wall', 213, 5.1); k.enter('roof', 214.1, 5.25); k.enter('beam', 215.1, 3.1); k.enter('tree', 215.0, 5.2);
  at('gate', 217.0, -.86, .58); k.enter('gate', 217.1, 3.7);
  I.face(L(41) -.7, 1.0, false);
  I.reach('handA', L(41) -.9, L(41) + 2.05, pin('gate', [.92, .42]));
  I.walk(L(41) + .23, L(41) + 2.44, -.725, { count: 2 });
  tl.to('gate.turn', .43, L(41) + .15, 2.3, 'sine'); move('gate', L(41) + .15, 2.3, -1.22, .58);
  k.enter('bucket', 222.6, 3.3);
  T.face(cartEnd + .15, .90, false);
  T.walk(cartEnd + 1.08, L(42) + 2.7, -.84, { count: 4, rise: .044 });
  T.pose(L(42) -.30, 2.1, { lean: 13, lift: -.17, head: 10 });
  T.reach('handA', L(42) -.22, L(42) + 2.8, (t) => [T.value('x', t) - .28, .75]);
  T.reach('handB', L(42) -.65, L(42) + 2.9, (t) => [T.value('x', t) - .36, .81]);
  I.walk(L(41) + 2.5, L(43) + .2, -.81, { count: 6 });
  I.reach('handB', L(43) -.6, L(44) + 2.7, (t) => [peg[0] - .05 * Math.sin(Math.PI * smooth((t - L(43)) / 5)),
    peg[1] - .255 * Math.sin(Math.PI * smooth((t - L(43)) / 5))]);
  swap(L(43) + .5, 'bucket', 'inesBucket'); swap(L(44) + 1.2, 'inesBucket', 'bucket');
  I.pose(L(43) -.15, 2, { lift: -.064, head: -12, lean: 6 });
  I.pose(L(45) -.35, 1.9, { head: -17, lean: -2, lift: -.033 });
  I.face(L(45) + 1.1, .9, true); I.walk(L(45) + 2.2, 244.1, -.27, { count: 4 });
  T.walk(231.6, 235.5, -.74, { count: 2 });
  const load = pin('cart', [.29, .28]);
  const sackHeight = specOf('sack').width! / specOf('sack').art!.aspect;
  T.reach('handB', 233.0, 240.8, (t) => {
    const [x, y] = load(t);
    return [x + .04 * .315, y + .57 * sackHeight + .11 * smooth((t - 239.7) / .8)];
  });
  T.reach('handA', 234.8, 240.8, (t) => [T.value('x', t) - .28, .64]);
  T.pose(237.8, 2.4, { lift: -.24, lean: 11, head: -9 });
  swap(239.7, 'cartSack', 'sack'); T.face(240.7, 1.3, true);
  T.walk(242.1, 246.8, -1.10, { count: 6, rise: .055 });
  T.reach('handB', 240.5, 248.9, (t) => [T.value('x', t) + .16, mix(.83, .46, smooth((t - 247) / 1.8))]);
  T.reach('handA', 240.5, 248.9, (t) => [T.value('x', t) + .08, .60]);
  T.pose(241.9, 1.8, { lift: -.04, lean: 5, head: 0 }); T.pose(247.0, 2.1, { lift: -.26, lean: 9, head: -8 });
  at('sackFloor', 248.7, -.91, FLOOR); swap(248.7, 'sack', 'sackFloor');
  k.look(239.6, 8.6, { fohL: [.40, 0xe4c9a4], fohR: [.28, 0xb8c6db], foot: [.36, 0xf0c092],
    back: [.55, 0xacbed1], cycTop: [.22, 0x223b58], cycHz: [.29, 0x596875], cycBot: [.20, 0x43464c] });

  // He takes the bell and the strap. Her old piece of sleeve still fits between the leather and his shoulder.
  at('plough', 253.5, -.76, FLOOR, -13); k.enter('plough', 253.65, 3.7);
  T.pose(249.5, 2.4, { lift: -.04, lean: -2, head: 4 });
  T.walk(251.95, 256.7, -.36, { count: 4 });
  T.reach('handB', L(46) - .7, L(46) + 2.0, pin('plough', [.81, .35]));
  move('plough', L(46) -.44, 3.4, -.43, FLOOR, -4);
  T.reach('handA', L(47) - 1.07, L(47) + 1.1, [-.38, 1.20]);
  T.reach('handB', L(47) -.42, L(48) + 2.0, [-.20, 1.045]);
  T.pose(L(47) + .28, 2.0, { lean: -9, lift: -.065, head: -6 });
  swap(L(47) + .62, 'carriedCollar', 'tomasCollar');
  tl.set('tomasCollar.rz', -25, 0); k.pop('humanTrace', true, L(47) + 1.0);
  I.face(254.1, 1.1, false); I.walk(256.5, 261.2, -.045, { count: 4 });
  I.reach('handB', L(48) -.7, L(51) + 1.8, [-.29, 1.050]);
  I.pose(L(48) -.8, 2.0, { lift: -.048, lean: 7, head: 7 });
  I.reach('handA', L(50) -.6, L(51) + .8, (t) => [mix(-.08, -.34, smooth((t - L(50)) / 2.0)), 1.112]);
  k.pop('inesPad', true, L(50) + .12); swap(L(51) + .42, 'inesPad', 'tomasPad');
  T.reach('handB', L(50) + .3, L(51) + 1.8, [-.30, 1.065]);
  T.pose(L(51) - .2, 2.0, { head: 6, lean: -5 });
  I.walk(274.4, 278.4, -1.23, { count: 6 }); I.face(278.1, 1.0, true);
  T.walk(274.7, 278.2, .38, { count: 4, rise: .052 });
  k.leave('cart', 267, 4.1); k.leave('cartWheel', 267, 4.1); k.leave('gate', 271, 4.6);
  k.enter('field', 273.7, 4.9);
  k.look(253, 12, { fohL: [.50, 0xe2d1b2], fohR: [.35, 0xced5dc], foot: [.45, 0xdcb996],
    right: [.39, 0xa6b7cc], back: [.49, 0xc5bdac], cycTop: [.27, 0x283d53], cycHz: [.44, 0x958479], cycBot: [.31, 0x6c5448] });

  // Three attempts at the same furrow. The first effort scarcely moves it. Neither performer loses contact with the work.
  knobs(I, 278.1, 321.90);
  for (const [a, b, dx, tip] of [[279.10, 284.7, .27, -8], [286.5, 291.4, .19, -3], [297.3, 304.1, .26, -5], [309.0, 319.6, .42, -2]] as const) {
    T.pose(a, .84, { lean: -19, lift: -.135, head: -5 });
    I.pose(a + .11, 1.08, { lean: -12, lift: -.080, head: 4 });
    T.walk(a + .5, b, T.value('x', a) + dx, { count: b - a > 7 ? 4 : 2, rise: .034 });
    I.walk(a + .5, b, I.value('x', a) + dx, { count: b - a > 7 ? 4 : 2, rise: .039 });
    move('plough', a + .5, b - a - .5, tl.value('plough.x', a) + dx, FLOOR, tip);
    T.pose(b, 1.25, { lean: -7, lift: -.062, head: -10 });
    I.pose(b, 1.30, { lean: -7, lift: -.068, head: -8 });
    tl.to('tomasCollar.rz', -32, a, 1.1).to('tomasCollar.rz', -22, b - .45, 1.36, 'sine');
  }
  T.pose(293.2, 1.7, { head: -13, lean: -2, lift: -.142 });
  I.pose(293.4, 1.5, { head: -15, lift: -.20, lean: -15 });
  T.reach('handB', 293.0, 298.2, (t) => [T.value('x', t) + .18, .870]);
  for (let i = 0; i < 3; i++) k.enter(`furrow${i}`, [283.3, 302.5, 317.8][i]!, 1.15);
  k.cam(278.7, 11.6, { lx: .15, z: 7.57, ly: .89, fov: 25.9 });
  k.cam(301, 17.5, { lx: 0, z: 8.09, ly: .89 });
  tl.to('curtain.open', 0, end -.2, 5.9, 'sine');
  k.look(end + 2.8, 4.0, { fohL: .14, fohR: .10, foot: .11, house: .28 });

  for (const [actor, voice] of [[T, 'tomas'], [C, 'ines'], [I, 'ines']] as const) {
    const envelope = master.vox?.[voice];
    if (envelope) tl.signal(`${actor.id}.sing`, master.vox!.fps, envelope);
  }
  for (const actor of [T, C, I, M, B]) actor.bake(tl, end);
}
