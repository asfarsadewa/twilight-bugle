import type { CueContext, Pt } from '../../theatre/src/core/types.ts';

import { cueKit } from '../../theatre/src/core/cuekit.ts';
import { actors, type Actor, U, F, PERIOD, stageZ } from './pieces.ts';

const tau = 2 * Math.PI,
  sin = Math.sin,
  cos = Math.cos;
const limit = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const u = limit(x);
  return u * u * (3 - 2 * u);
};
const progress = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
const mix = (x: number, y: number, p: number) => x + (y - x) * p;
const blend = (a: Pt, b: Pt, p: number): Pt => [mix(a[0], b[0], p), mix(a[1], b[1], p)];
const offset = (a: Pt, x: number, y: number): Pt => [a[0] + x, a[1] + y];
type Key = [number, number];
type Hands = [number, number, number];
function sample(keys: Key[], t: number) {
  let prev = keys[0]!;
  for (const k of keys) {
    if (t < k[0]) return k === prev ? k[1] : mix(prev[1], k[1], progress(t, prev[0], k[0]));
    prev = k;
  }
  return prev[1];
}
function point(keys: Hands[], t: number): Pt {
  let a = keys[0]!;
  for (const b of keys) {
    if (t < b[0]) return a === b ? [a[1], a[2]] : blend([a[1], a[2]], [b[1], b[2]], progress(t, a[0], b[0]));
    a = b;
  }
  return [a[1], a[2]];
}
// Linear travel with a short rounded start and stop. The pavement and foot
// plants use one distance, including on the third walk as the curtain closes.
function roll(t: number, from: number, to: number) {
  const k = limit((t - from) / (to - from)),
    r = 0.09;
  if (k < r) return (k * k) / (2 * r * (1 - r));
  if (k > 1 - r) return 1 - ((1 - k) * (1 - k)) / (2 * r * (1 - r));
  return (k - r / 2) / (1 - r);
}
const AGE = 70.5;
const kiss = (t: number) =>
  Math.max(
    progress(t, 23, 24.2) * (1 - progress(t, 25.84, 26.49)),
    progress(t, 32, 32.9) * (1 - progress(t, 33.51, 34)),
  );
const travel = (t: number) => 1410 * roll(t, 48.7, 62.7) + PERIOD * roll(t, 130.7, 139.9) - 850 * roll(t, 173.2, 183.5);
const showX = (t: number) => 372 - travel(t);
const femaleX: Key[] = [
  [0, -356],
  [4.1, -249],
  [5.4, -249],
  [7.6, -183],
  [10.7, -244],
  [13.9, -244],
  [16.9, -166],
  [18.4, -166],
  [20.6, -106],
  [21.9, -106],
  [24, -53],
  [25.9, -53],
  [28.7, -122],
  [30.7, -122],
  [32.8, -53],
  [33.7, -53],
  [35.5, -101],
  [38.1, -101],
  [40.3, -84],
  [44.6, -84],
  [47.7, -67],
  [62.7, -67],
  [66, -92],
  [69, -92],
  [73, -125],
  [77, -83],
  [81, -83],
  [87.3, -54],
  [89.4, -54],
  [92.9, -86],
  [96.1, -86],
  [98, -125],
  [103.7, -125],
  [106, -98],
  [110, -98],
  [112.6, -152],
  [115, -152],
  [117.6, -113],
  [120, -113],
  [124.6, -85],
  [128.8, -85],
  [130.8, -55],
  [138.4, -55],
  [140.3, 2],
  [142.8, 2],
  [145.2, 26],
  [147.8, 26],
  [151.6, 234],
  [154.2, 234],
  [156, 271],
  [157.1, 271],
  [160.4, 221],
  [163.6, 221],
  [166.5, 186],
  [169.2, 186],
  [171.8, 202],
  [172.9, 178],
  [174.7, 155],
  [181, 65],
];
const maleX: Key[] = [
  [0, 426],
  [4.7, 246],
  [5.6, 246],
  [7.85, 337],
  [8.48, 337],
  [11.4, 244],
  [13.9, 244],
  [16.9, 166],
  [18.4, 166],
  [20.6, 106],
  [21.9, 106],
  [24, 53],
  [25.9, 53],
  [28.7, 122],
  [30.7, 122],
  [32.8, 53],
  [33.7, 53],
  [35.5, 101],
  [38.1, 101],
  [40.3, 84],
  [44.6, 84],
  [47.7, 56],
  [62.7, 56],
  [66, 31],
  [69, 31],
  [73, -2],
  [77, 40],
  [80.8, 40],
  [87.3, 69],
  [89.4, 69],
  [92.9, 82],
  [96.1, 82],
  [98, 65],
  [105.4, 65],
  [107.1, 86],
  [109.3, 86],
  [112.6, 51],
  [114.5, 51],
  [117.6, 79],
  [123.7, 79],
  [127, 76],
  [128.9, 76],
  [130.8, 68],
  [138.4, 68],
  [140.3, 125],
  [142.8, 125],
  [144.6, 151],
  [147.8, 151],
  [150.5, 69],
  [154, 69],
  [156.2, 30],
  [160.5, 30],
  [163.5, 30],
  [166.5, 41],
  [169.2, 41],
  [172.9, 53],
  [174.7, 32],
  [181, -58],
];
const steps: [number, number, number][] = [
  [0, 4.7, 6],
  [5.4, 7.9, 4],
  [8.48, 11.4, 4],
  [13.9, 16.9, 4],
  [18.4, 20.6, 2],
  [21.9, 24, 2],
  [25.9, 28.7, 2],
  [30.7, 32.8, 2],
  [33.7, 35.5, 2],
  [38.1, 40.3, 2],
  [44.6, 47.7, 2],
  [48.7, 62.7, 30],
  [62.7, 66, 2],
  [69, 73, 2],
  [73, 77, 2],
  [80.8, 87.3, 4],
  [89.4, 92.9, 2],
  [96.1, 98, 2],
  [103.7, 107.1, 2],
  [109.3, 112.6, 2],
  [114.5, 117.6, 2],
  [120, 124.6, 2],
  [128.8, 130.7, 2],
  [130.7, 139.9, 24],
  [139.9, 140.4, 2],
  [142.8, 145.2, 2],
  [147.8, 151.6, 6],
  [154, 157.1, 2],
  [157.1, 160.5, 2],
  [163.5, 166.5, 2],
  [169.2, 172.9, 2],
  [173.2, 183.5, 18],
];
const tiltR: Key[] = [
  [0, -3],
  [3.6, 4],
  [6.8, 13],
  [9, -7],
  [11.6, 0],
  [13, 7],
  [15, -4],
  [17, 10],
  [19, -1],
  [20.9, 6],
  [22, 0],
  [24, 10],
  [25.8, 10],
  [28.5, -8],
  [30, 5],
  [31, -6],
  [32.8, 10],
  [34, 1],
  [35.5, 16],
  [37, -4],
  [39.6, 4],
  [42, 8],
  [45, -3],
  [47, 4],
  [51, 1],
  [55, 6],
  [58, 1],
  [64, 7],
  [70, 1],
  [75, 7],
  [80, 10],
  [84, 4],
  [88, 8],
  [93, 4],
  [96, 2],
  [98, -8],
  [100, 4],
  [103, 10],
  [107, 4],
  [111, 12],
  [113, 4],
  [116, 0],
  [119, 8],
  [123, 12],
  [126, 6],
  [129, 3],
  [131, 9],
  [134, 6],
  [140, 11],
  [142, 4],
  [145, 12],
  [147, -4],
  [151, 9],
  [154, 16],
  [156.2, 8],
  [158, 10],
  [160, 6],
  [162, 13],
  [165, 4],
  [168, 9],
  [172, 6],
  [177, 11],
];
const tiltM: Key[] = [
  [0, 5],
  [3, 1],
  [6, 9],
  [8, 16],
  [11, 2],
  [13, -4],
  [14, 4],
  [15, -3],
  [17, 7],
  [19, -5],
  [21, 6],
  [22, 1],
  [24, 10],
  [25.9, 10],
  [28, 0],
  [30, -6],
  [32.8, 10],
  [34, 0],
  [35.6, 17],
  [37, 2],
  [39, -2],
  [42, 8],
  [45, 2],
  [50, 3],
  [60, 4],
  [70, 5],
  [76, 10],
  [81, 4],
  [86, 10],
  [90, 3],
  [93, 4],
  [95, 7],
  [98, 10],
  [102, 3],
  [107, 6],
  [113, 9],
  [117, 2],
  [122, 6],
  [125, 0],
  [126, 7],
  [127.8, 19],
  [129, 4],
  [131, 7],
  [137, 4],
  [141, 10],
  [143, 15],
  [145, 6],
  [147, 2],
  [150, 6],
  [153, 12],
  [156, 7],
  [160, 4],
  [163, 12],
  [166, 6],
  [168, 10],
  [170, 1],
  [171.65, 15],
  [173, 6],
  [180, 9],
];

function pose(t: number, g: boolean, v: number) {
  const X = g ? femaleX : maleX,
    old = t >= AGE;
  const turn = sample(
    g
      ? [
          [0, 0],
          [154.9, 0],
          [155.65, 1],
        ]
      : [
          [0, 1],
          [46.1, 1],
          [47.1, 0],
          [88.6, 0],
          [89.45, 1],
          [129.5, 1],
          [130.22, 0],
          [144.1, 0],
          [144.94, 1],
          [148.4, 1],
          [149.2, 0],
          [171.9, 0],
          [172.72, 1],
        ],
    t,
  );
  const f = cos(Math.PI * turn);
  const x = sample(X, t) + (g ? 1 : -1) * 7.4 * kiss(t);
  let stride = 0,
    up = 0;
  const walk = steps.find(([a, b]) => t >= a && t < b);
  const foot = (near: boolean): Pt => {
    const side = near ? 1 : -1;
    const rest = (g ? 17 : 19) * side * f;
    if (!walk) return [x + rest, 0];
    const [a, b, n] = walk;
    const cyclic = a === 48.7 || a === 130.7 || a === 173.2;
    const time = Math.max(a, t - (g && cyclic ? 0.074 : 0));
    const dt = (b - a) / n;
    const step = Math.min(n - 1, Math.floor((time - a) / dt));
    const phase = (time - a) / dt - step;
    const swing = (step % 2 === 0) === near;
    const distance = (p: number) => sample(X, p) + travel(p);
    const mark = (j: number) => (j < 0 ? distance(a) : j >= n - 2 ? distance(b) : distance(a + dt * (j + 1.5)));
    const planted = mark(step - 1);
    const s = sin(Math.PI * phase);
    const dx = distance(b) - distance(a);
    const weight = Math.min(1, Math.abs(dx) / (n * 24));
    const width = mix(rest, side * 8, smooth(Math.min((time - a) / dt, (b - time) / dt)) * weight);
    const landing = swing ? mix(mark(step - 2), mark(step), smooth(phase)) : planted;
    up = s * s * weight;
    stride =
      (step % 2 === 0 ? 1 : -1) * sin(Math.PI * (phase - 0.5)) * weight * Math.min(1, (time - a) / dt, (b - time) / dt);
    return [x + width + f * f * (landing - distance(time)), swing ? up * (old ? 13 : 20) : 0];
  };
  const left = foot(true),
    right = foot(false);
  const lean = mix(sample(g ? tiltR : tiltM, t) + 0.77 * sin(t * 2.35 + (g ? 1 : 0)) - 0.9 * v, 10, kiss(t));
  const bow = sample(
    [
      [0, 0],
      [34.3, 0],
      [35.6, 18],
      [36.94, 0],
      [126.1, 0],
      [127.86, 10],
      [129.35, 0],
      [153, 0],
      [154.3, g ? 14 : 0],
      [156, 0],
    ],
    t,
  );
  const hip = (g ? 132 : 136) - (old ? 4 : 0) - bow + 2.8 * up + v * 1.1 + 0.7 * sin(3.3 * t);
  const neck =
    sample(
      g
        ? [
            [0, 9],
            [5, -9],
            [8, 6],
            [11, -3],
            [16, 13],
            [19, 7],
            [22, 4],
            [24, -13],
            [26, -11],
            [29, -6],
            [33, -13],
            [36, 12],
            [39, -7],
            [44, -10],
            [49, 0],
            [53, -8],
            [58, -3],
            [63, 7],
            [70, 3],
            [76, 10],
            [82, -2],
            [87, 7],
            [92, 3],
            [96, 8],
            [98, 16],
            [102, -5],
            [105, -9],
            [108, 3],
            [112, -5],
            [117, -4],
            [121, 2],
            [125, -6],
            [129, 11],
            [132, 5],
            [139, 8],
            [141, 6],
            [145, -10],
            [149, 5],
            [154, 11],
            [157, 4],
            [160, 11],
            [164, -6],
            [168, -8],
            [172, 9],
            [176, 6],
          ]
        : [
            [0, -4],
            [5, 6],
            [9, 9],
            [12, -5],
            [17, 8],
            [22, 3],
            [24, -2],
            [26, 0],
            [28, 12],
            [30, -2],
            [33, 0],
            [36, 12],
            [39, 1],
            [43, 4],
            [47, 9],
            [52, -2],
            [59, -5],
            [66, 4],
            [75, 11],
            [81, -4],
            [85, 5],
            [88, -4],
            [91, 6],
            [95, 10],
            [99, 14],
            [103, 3],
            [106, 10],
            [110, -4],
            [114, 12],
            [120, 0],
            [123, 10],
            [126, -2],
            [128, 8],
            [130, -3],
            [134, 6],
            [138, -3],
            [142, 9],
            [147, 8],
            [152, -1],
            [156, 9],
            [160, 11],
            [163, 14],
            [166, 3],
            [169, 12],
            [171, 1],
            [174, 7],
          ],
      t,
    ) +
    1.6 * sin(t * 2.57) -
    v * 5;
  const r = (lean * Math.PI) / 180;
  const local = (dx: number, dy: number): Pt => [x + dx * f, hip + dy];
  const shoulder = local(-7 * cos(r) + 87 * sin(r), 7 * sin(r) + 87 * cos(r));
  const neckPin = local(-2 * cos(r) + 106 * sin(r), 2 * sin(r) + 106 * cos(r));
  const h = ((lean + neck) * Math.PI) / 180;
  const brim = offset(neckPin, f * (37 * cos(h) + 55 * sin(h)), 55 * cos(h) - 37 * sin(h));
  return {
    x,
    hip,
    turn,
    f,
    lean,
    neck: mix(neck, g ? -14 : 1, kiss(t)),
    shoulder,
    brim,
    left,
    right,
    local,
    near: local(19 - 26 * stride, -13 + Math.abs(stride) * 11 + 4 * sin(2.2 * t)),
    far: local(1 + 31 * stride, -13 + Math.abs(stride) * 13 + 4 * cos(1.72 * t)),
  };
}

// The two upper corners of the sheet. Pegs follow the washing until their
// strings are caught by the players. The fold unwinds once for the second kiss.
const clothL: Hands[] = [
  [0, -185, 294],
  [4.7, -185, 294],
  [6.2, -174, 277],
  [7.8, -112, 237],
  [9.1, -145, 211],
  [11.54, -171, 249],
  [12.8, -166, 207],
  [14.7, -164, 248],
  [15.5, -136, 267],
  [17, -85, 190],
  [18.8, -86, 223],
  [19.7, -63, 262],
  [20.72, -41, 197],
  [22, -40, 236],
  [23.85, -18, 178],
  [25.9, -18, 179],
  [27, -38, 236],
  [28.7, -64, 188],
  [30.6, -63, 204],
  [31.65, -45, 240],
  [32.9, -15, 174],
  [33.75, -15, 176],
  [35.45, -30, 131],
  [36.15, -26, 50],
];
const clothR: Hands[] = [
  [0, 185, 294],
  [5.3, 185, 294],
  [6.7, 280, 287],
  [7.9, 291, 182],
  [9, 224, 210],
  [11.54, 167, 251],
  [12.8, 168, 267],
  [14.6, 162, 246],
  [15.6, 137, 252],
  [17, 83, 197],
  [18.65, 86, 212],
  [19.5, 60, 264],
  [20.72, 47, 200],
  [22.05, 40, 232],
  [23.85, 17, 180],
  [25.9, 17, 180],
  [27.2, 28, 217],
  [28.72, 66, 192],
  [30.6, 64, 214],
  [31.63, 40, 243],
  [32.9, 17, 177],
  [33.75, 17, 179],
  [35.45, 35, 133],
  [36.15, 29, 50],
];
type Pose = ReturnType<typeof pose>;
function hands(t: number, r: Pose, m: Pose) {
  let R = r.near,
    M = m.near,
    B = r.far,
    D = m.far;
  const weigh = (a: number, b: number, c: number, d: number) => progress(t, a, b) * (1 - progress(t, c, d));
  const at = (p: Pt, q: Pt, a: number, b: number, c: number, d: number) => blend(p, q, weigh(a, b, c, d));
  R = at(R, point(clothL, t), 2, 4.65, 35.46, 36.95);
  M = at(M, point(clothR, t), 3, 5.2, 35.46, 36.95);
  // The second hands gather up the lower edge. Pull back from the basket.
  if (t < 37.1) {
    const flap = sample(
      [
        [0, 0],
        [11, 0],
        [14, 44],
        [16, 6],
        [18, 41],
        [19.8, 9],
        [22, 44],
        [24, 4],
        [27.5, 50],
        [29, 25],
        [32, 13],
        [35, 6],
      ],
      t,
    );
    B = at(B, r.local(64 - 29 * kiss(t), flap + 13), 4.4, 6.4, 34.82, 36.8);
    D = at(D, m.local(65 - 29 * kiss(t), flap + 11), 6.2, 7.6, 34.82, 36.8);
  }
  // Young and old have exactly the same invitation. Only the first is accepted.
  const clasp = point(
    [
      [37, 0, 159],
      [40.25, 0, 182],
      [42, 0, 236],
      [43.4, 0, 225],
      [45.2, 0, 184],
      [46.3, 0, 157],
    ],
    t,
  );
  R = at(R, clasp, 37.6, 40.27, 45.33, 46.68);
  M = at(M, clasp, 37.15, 40, 45.36, 46.55);
  // He points out the tram as it rattles past. When she repeats the gesture
  // on the other side of the laundry, the street is empty.
  D = at(D, m.local(102, 102), 54.25, 56.36, 57.72, 59.14);
  D = at(D, m.local(56, 141 + 9 * sin(4.3 * t)), 58.82, 60.4, 61.49, 63.84);
  B = at(B, r.local(76, 120), 63.3, 64.85, 66.38, 68);
  B = at(B, r.local(77, 117), 73.65, 75.65, 77.5, 79.78);
  D = at(D, m.local(32, 65), 76, 78.12, 79.22, 81.66);
  R = at(R, r.local(25, 81), 81, 83.3, 85.3, 87.2);
  M = at(M, m.local(82, 123), 83.7, 86.25, 87, 88.45);
  const offer = point(
    [
      [90, 0, 161],
      [93.4, 0, 182],
      [95, 0, 211],
      [97, 0, 194],
      [100, -5, 181],
      [102.5, 2, 167],
    ],
    t,
  );
  M = at(M, offer, 90.3, 93.25, 99, 104);
  R = at(
    R,
    point(
      [
        [92, -35, 181],
        [95.36, -26, 195],
        [96, -26, 194],
        [97.15, -88, 211],
        [98.85, -120, 121],
        [102, -120, 121],
      ],
      t,
    ),
    91.4,
    94.48,
    99,
    101.9,
  );
  R = at(R, r.local(5, -10), 97.5, 99.45, 102.14, 103.4);
  R = at(R, r.local(27, 78), 102.16, 104.2, 106.23, 108.5);
  R = at(R, r.local(100, 112), 107.8, 110.5, 111.23, 113.4);
  M = at(M, m.local(30, 77), 104.4, 107.2, 109.65, 113.4);
  M = at(M, m.local(84, 31), 114, 116, 117, 119.25);
  R = at(R, r.local(63, 44), 113, 115.35, 116.98, 118.56);
  R = at(R, r.local(34, 95), 118.12, 120.4, 122.12, 124.18);
  B = at(B, r.local(59, 55), 118.75, 120.82, 123.6, 125.55);
  R = at(R, r.local(40, 38), 123.21, 125.3, 128.2, 129.77);
  // The cap lifts, clears the face, and returns to the same pin.
  const doff = point(
    [
      [124.52, m.brim[0], m.brim[1]],
      [125.32, 1, 301],
      [126.25, -23, 271],
      [127.55, -12, 155],
      [127.95, -12, 155],
      [128.65, -17, 246],
      [129.13, m.brim[0], m.brim[1]],
    ],
    t,
  );
  M = at(M, doff, 122.33, 124.52, 129.13, 130.39);
  const lock = point(
    [
      [139.98, 151, 116],
      [140.89, 184, 193],
      [141.57, 189, 206],
      [142.98, 137, 125],
      [143.53, 137, 125],
      [144.45, 158, 158],
      [145.9, 99, 196],
      [147.2, 108, 181],
      [148.76, 101, 128],
    ],
    t,
  );
  M = at(M, lock, 139.1, 139.98, 148.5, 149.6);
  R = at(R, r.local(36, 68), 140, 141.95, 143.86, 145.3);
  R = at(R, [107, 189], 144.5, 145.8, 147.2, 148.75);
  // She fetches the scarf while he turns aside to give her room.
  R = at(
    R,
    point(
      [
        [150.5, 234, 170],
        [151.8, 292, 182],
        [153.15, 300, 142],
        [154.43, 294, 163],
        [155.67, 223, 191],
        [157, 196, 223],
        [159.3, 163, 200],
        [161, 156, 171],
        [163, 175, 213],
        [164.25, 176, 208],
        [166, 129, 185],
        [168.7, 110, 211],
        [169.84, 114, 188],
      ],
      t,
    ),
    149.1,
    151,
    169.86,
    171.46,
  );
  B = at(B, r.local(55, 18), 155.8, 157.3, 164.12, 165.38);
  M = at(M, m.local(23, 83), 155.33, 157.7, 158.85, 161.62);
  M = at(M, [118, 184], 164.66, 166.32, 167.04, 167.82);
  M = at(M, R, 166.25, 167.34, 169.89, 171.28);
  // The same formal elbow offered three times. Use the bent arm's actual
  // lengths, so her hand stays put through a shortened stride and his bow.
  const link = Math.max(
    weigh(47.06, 48.44, 87.92, 88.65),
    weigh(130.15, 130.89, 139.16, 140.49),
    weigh(170.5, 172.1, 185, 186),
  );
  if (link > 0) {
    const hand = m.local(t > 170 ? 29 : 12, t > 170 ? 49 : 24);
    M = blend(M, hand, link);
    const dx = hand[0] - m.shoulder[0],
      dy = hand[1] - m.shoulder[1];
    const dist = Math.hypot(dx, dy);
    const along = (55 * 55 - 63 * 63 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, 55 * 55 - along * along)) * Math.sign(m.f);
    const elbow = offset(m.shoulder, (dx * along + dy * h) / dist, (dy * along - dx * h) / dist);
    const arm = t > 170 ? progress(t, 172.28, 173.6) : 1;
    R = blend(R, offset(elbow, -m.f * 4, 3), arm * link);
  }
  return { R, M, B, D };
}

function animate(ctx: CueContext) {
  const { tl, master } = ctx;
  const fps = 30,
    frames = Math.ceil((master.duration + 8) * fps) + 1;
  const signals = new Map<string, Float32Array>();
  const lastPaint = new Map<Actor, number>();
  let i = 0;
  const put = (ch: string, val: number) => {
    let values = signals.get(ch);
    if (!values) {
      values = new Float32Array(frames);
      signals.set(ch, values);
    }
    values[i] = val;
  };
  const place = (name: string, x: number, y: number) => {
    put(name + '.x', x * U);
    put(name + '.y', y * U);
  };
  const actor = (id: Actor, p: Pose, a: Pt, b: Pt) => {
    place(id, p.x, p.hip);
    put(id + '.rz', -p.lean * p.f);
    put(id + '.head', -p.neck);
    put(id + '.turn', p.turn);
    // The elbow plane is offset from the paper torso. Rotate that offset
    // through each half-turn before solving the joint targets.
    const spin = sin(Math.PI * (p.turn < 0.5 ? p.turn : p.turn - 1));
    for (const [joint, pt, z] of [
      ['handA', a, 1.58],
      ['handB', b, -1.79],
      ['footA', p.left, -1.04],
      ['footB', p.right, -2.22],
    ] as const) {
      const name = id + '.' + joint;
      const depth = z * 0.012 * 2.2 + 0.016;
      put(name + 'x', pt[0] * U + depth * spin);
      put(name + 'y', F + pt[1] * U);
      put(name + 'z', stageZ(id) + depth * Math.abs(p.f));
    }
  };
  for (const id of actors) for (const joint of ['handA', 'handB', 'footA', 'footB']) tl.base(id + '.' + joint, 1);
  for (; i < frames; i++) {
    const t = i / fps;
    const r = pose(t, true, master.vox?.rosa?.[i] ?? 0),
      m = pose(t, false, master.vox?.manuel?.[i] ?? 0);
    const { R, M, B, D } = hands(t, r, m);
    const girl = t < AGE ? 'rosa' : 'rosaOld',
      boy = t < AGE ? 'manuel' : 'manuelOld';
    actor(girl, r, R, B);
    actor(boy, m, M, D);
    // Change paper faces on a discrete cue. A backward seek must land on
    // the same syllable or closed eyelids as the uninterrupted performance.
    for (const [id, voice] of [
      [girl, 'rosa'],
      [boy, 'manuel'],
    ] as const) {
      const v = master.vox?.[voice]?.[i] ?? 0;
      const blink = sin(t * 1.29 + (voice === 'rosa' ? 0 : 2) + 0.38 * cos(2.13 * t)) > 0.995;
      const closed =
        blink || kiss(t) > 0.68 || (voice === 'manuel' && ((t > 98.52 && t < 99.4) || (t > 169.95 && t < 170.8)));
      const paint = kiss(t) > 0.68 ? 1 : closed ? (v > 0.31 ? 4 : 1) : v > 0.45 ? 3 : v > 0.105 ? 2 : 0;
      if (paint !== lastPaint.get(id)) {
        tl.set(id + '.expression', paint, t);
        lastPaint.set(id, paint);
      }
    }
    put('pocket.rz', -r.lean * r.f);
    put('pocket.turn', r.turn);
    put(boy + 'Hat.turn', m.turn);
    put(boy + 'Hat.rz', -(m.lean + m.neck) * m.f);
    put(
      'doff.rz',
      sample(
        [
          [124.52, m.lean + m.neck],
          [125.5, 22],
          [126.55, -32],
          [127.48, -77],
          [127.9, -77],
          [128.65, -22],
          [129.13, m.lean + m.neck],
        ],
        t,
      ),
    );
    put(
      'key.rz',
      sample(
        [
          [140, -7],
          [141, 14],
          [142.6, 58],
          [143.23, 92],
          [143.72, 64],
          [145.6, -6],
          [146.8, 11],
          [148.4, -16],
        ],
        t,
      ),
    );
    put('give.rz', -6 + 7 * sin(3.8 * t));
    put(
      'take.rz',
      sample(
        [
          [169.86, -6 + 7 * sin(3.8 * 169.86)],
          [170.8, 9],
          [172, -4],
        ],
        t,
      ) +
        3 * sin(3.8 * t),
    );
    if (t <= 36.6) {
      for (const [name, track] of [
        ['clipL', clothL],
        ['clipR', clothR],
      ] as const)
        place(name, ...point(track, t));
      put(
        'linen.wind',
        U *
          (10 * sin(3 * t) +
            sample(
              [
                [0, 12],
                [3, -32],
                [5, 72],
                [6.55, 153],
                [7.75, -15],
                [9.3, -46],
                [11.8, 2],
                [13, 0],
              ],
              t,
            )) *
          (1 - progress(t, 12, 27)),
      );
      put(
        'linen.drop',
        U *
          sample(
            [
              [0, 203],
              [6, 203],
              [8, 152],
              [11, 173],
              [14, 163],
              [17, 115],
              [19, 126],
              [21, 86],
              [23, 84],
              [24, 63],
              [26, 64],
              [28, 97],
              [31, 97],
              [33, 58],
              [35.5, 58],
              [36.2, 38],
            ],
            t,
          ),
      );
      put('linen.fold', progress(t, 14, 24) - 0.5 * weighFold(t));
      put('linen.sag', U * (8 + 5 * sin(2 * t)) * (1 - 0.65 * progress(t, 13, 24)));
    }
    const x = showX(t);
    for (let j = 0; j < 3; j++) {
      const door = x + j * PERIOD;
      const ajar = j === 2 ? progress(t, 143, 144.19) * (1 - progress(t, 158.2, 160.38)) : 0;
      put('home' + j + '.x', (door + 70) * U);
      put('door' + j + '.x', (door - 89 * (1 - cos(ajar * 1.415))) * U);
      put('door' + j + '.turn', ajar * 0.45);
      put('door' + j + '.z', 89 * U * sin(ajar * 1.415));
      put('shop' + j + '.x', (door - 846) * U);
      put('lamp' + j + '.x', (door - 666) * U);
    }
    for (let j = 0; j < 8; j++) put('stone' + j + '.x', ((((j - 2) * 320 - travel(t) + 4000) % 2560) - 1440) * U);
    for (let j = -1; j <= 1; j++) put('rail' + j + '.x', -travel(t) * 0.055 * U);
    put('boat.x', U * (-485 + t * 5.7));
    put('boat.rz', 3 * sin(1.7 * t));
    put('boat.y', U * (3 * sin(1.25 * t)));
    put(
      'tram.x',
      U *
        sample(
          [
            [0, 980],
            [54, 980],
            [66, -950],
            [128, -950],
            [139, 940],
            [174, 940],
            [184, -844],
          ],
          t,
        ),
    );
    for (let j = 0; j < 5; j++) {
      const f = t - AGE;
      const x = f * 275 + (2 - j) * 314;
      place('veil' + j, x, -15 + 6 * sin(2.4 * f + j));
      put('veil' + j + '.rz', 1.55 * sin(2.2 * f + j));
      place('pin' + j, x - 144, 386 + 6 * sin(2.4 * f + j));
    }
  }
  for (const [key, values] of signals) tl.signal(key, fps, values, true);
}
function weighFold(t: number) {
  return progress(t, 26, 28) * (1 - progress(t, 30.6, 32.8));
}

export function perform(ctx: CueContext) {
  const { tl, master } = ctx,
    k = cueKit(tl, master);
  animate(ctx);
  const end = master.duration;
  for (const id of ['manuelHat', 'manuelOldHat', 'doff', 'give', 'take', 'key', 'pocket']) tl.base(id + '.held', 1);
  tl.base('doff.turn', 1);
  k.pop('pocket', true, AGE);
  k.pop('hook', true, 142.9);
  k.pop('hook', false, 154);
  for (const side of ['L', 'R']) {
    const id = 'clip' + side;
    tl.to(id + '.held', 1, side === 'L' ? 4.53 : 7.75, 0.17, 'sine');
    tl.to(id + '.held', 0, 35.4, 0.16, 'sine');
    k.leave('pole' + side, 9, 2.3, 'sine');
    k.pop(id, false, 36.1);
  }
  k.pop('line', false, 10.75);
  tl.base('basket.x', -408 * U);
  tl.to('basket.x', 0, 31.8, 3.4, 'sine');
  k.pop('linen', false, 36.1);
  k.leave('basket', 36.3, 3.4, 'sine');
  k.pop('tram', true, 52);
  for (let i = 0; i < 5; i++)
    for (const kind of ['veil', 'pin']) {
      k.pop(kind + i, true, 61);
      k.pop(kind + i, false, 80);
    }
  for (const id of ['rosa', 'manuel', 'manuelHat', 'day']) k.pop(id, false, AGE);
  for (const id of ['rosaOld', 'manuelOld', 'manuelOldHat', 'night']) k.pop(id, true, AGE);
  k.pop('manuelOldHat', false, 124.52);
  k.pop('doff', true, 124.52);
  k.pop('doff', false, 129.13);
  k.pop('manuelOldHat', true, 129.13);
  k.pop('key', true, 140);
  k.pop('key', false, 148.6);
  k.pop('give', true, 154);
  k.pop('give', false, 169.83);
  k.pop('take', true, 169.83);

  tl.base('cam.aperture', 0.00035);
  tl.to('curtain.open', 1, -5.4, 4.6, 'sine');
  tl.to('curtain.open', 0, end + 0.7, 5.55, 'sine');
  k.look(-7, 3, {
    fohL: [0.7, 0xffe0b9],
    fohR: [0.54, 0xe0e1ff],
    foot: [0.52, 0xffd4a1],
    ambient: 0.36,
    left: [0.3, 0xffcd9a],
    right: [0.3, 0xc4cdd3],
    back: [0.38, 0xc8a284],
    house: 0,
  });
  k.look(44, 14, { fohL: [0.7, 0xffc18c], left: [0.5, 0xffab64], back: [0.55, 0xfdbc89] });
  k.look(67.9, 5.4, {
    fohL: [0.58, 0xe2e7ff],
    fohR: [0.47, 0xffe2bd],
    foot: [0.46, 0xffcca4],
    ambient: 0.31,
    left: [0.53, 0xa3bff4],
    right: [0.36, 0xffd09a],
    back: [0.6, 0x95baff],
  });
  k.look(143, 2.8, { right: [0.58, 0xffbf73], fohR: [0.56, 0xffdbac] });
  k.look(158.2, 3, { right: [0.36, 0xffd09a], fohR: [0.47, 0xffe2bd] });
  k.look(end + 3, 4, { house: 0.3, fohL: 0.1, fohR: 0.1, foot: 0.2, ambient: 0.2, back: 0.05 });
  const lens = (t: number, d: number, x: number, y: number, z: number, fov: number) =>
    k.cam(t, d, { x: x * 0.68, y: 1.05, z, lx: x, ly: y, lz: -1, fov }, 'sine');
  lens(-7, 0.01, 0, 1.07, 8.02, 26);
  lens(-1, 10, 0, 0.92, 6.8, 24);
  lens(12, 12.65, 0, 0.88, 5.65, 21.7);
  lens(26, 7, 0, 0.87, 5.82, 22);
  lens(34, 7, 0, 0.88, 6.28, 22);
  lens(46, 14, 0.24, 0.95, 7.48, 24);
  lens(61, 6, -0.08, 0.87, 6.25, 22);
  lens(74, 11, 0.01, 0.89, 6.36, 22);
  lens(88, 12, -0.08, 0.87, 5.66, 21.7);
  lens(101, 12, 0, 0.9, 6.26, 23);
  lens(116, 11, 0, 0.9, 5.94, 22);
  lens(129, 5, 0.24, 0.95, 7.22, 24);
  lens(135, 5.4, 0.54, 0.89, 6.33, 22);
  lens(140.6, 5, 0.59, 0.85, 5.52, 22);
  lens(148, 6, 0.89, 0.9, 6.2, 22);
  lens(154.4, 9, 0.57, 0.86, 5.47, 21.7);
  lens(164, 7, 0.5, 0.88, 5.1, 21.3);
  lens(171, 10.8, 0, 1.07, 8.02, 26);
}
