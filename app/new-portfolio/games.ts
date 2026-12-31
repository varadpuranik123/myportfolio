/** The games on the handheld. Every world has its own. */
import { beep, LCD, sizeOf, type Brush, type Game, type Round } from "./arcade";
import type { View } from "./views";

const { w: W, h: H } = LCD;
const rnd = (a: number, b: number) => a + Math.random() * (b - a), pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)], mod = (a: number, n: number) => ((a % n) + n) % n;
const hit = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) => ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
/** The same every time it is asked. */
const luck = (n: number) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- valley: get the corgi across the road, the railway and the river ---------- */
const CORGI = "...o......o./..oo.....oo./..ooooooooo./.oofooooofoo/.ofkfooofkfo/.offfffffffo/..fffkkkfff./...ffffpff../..owwwwwwwo./.oowwwwwwwoo/.oo.wwwww.oo/.ff.......ff";
const CART = "......nnnnnnnn../.....nttttttttn./rr..nttyttyttttn/rrr.nnnnnnnnnnnn/krrrrnnnnnnnnnn./.rrrr.kkk..kkk../.kkk.kswsk.kswsk/kswsk.kkk...kkk./.kkk............";
const TRACTOR = "....kkkkkk....../....kccccgk...../....kccccggggg../....kccccgggggk./..kkgggggggggyk./.kssskgggggggkk./ksssssk.gg.kssk./ksswssk...ksswk./ksssssk...kssk../.kssskk....kk.../..kkk...........";
const lanes = [
  { row: 1, speed: 0.42, gap: 88, n: 3, len: 48, kind: "log" }, { row: 2, speed: -0.55, gap: 64, n: 4, len: 32, kind: "lily" }, { row: 3, speed: 0.7, gap: 104, n: 3, len: 64, kind: "log" },
  { row: 5, speed: -0.6, gap: 76, n: 3, len: 16, kind: "cart" }, { row: 6, speed: 1.9, gap: 420, n: 1, len: 112, kind: "train" }, { row: 7, speed: 0.45, gap: 70, n: 3, len: 16, kind: "tractor" },
] as const;
const laneAt = (l: (typeof lanes)[number], i: number, t: number) => { const all = Math.max(l.gap * l.n, W + l.len + 16); return mod(i * l.gap + t * l.speed, all) - l.len - 8; };
function valleyBack(g: Brush, t: number) {
  g.scene("valley", (dot) => {
    dot(0, 0, W, H, "#9fdc5a");
    for (const y of [0, 64, 128]) for (let i = 0; i < 70; i++) { const x = luck(i + y) * W, v = y + luck(i * 3 + y) * 16; dot(x, v, 1, 2, "#5fae3c"); if (i % 9 === 0) { dot(x + 4, v, 2, 2, i % 2 ? "w" : "p"); } }
    dot(0, 16, W, 48, "#5cb4ea");
    for (let i = 0; i < 90; i++) dot(luck(i + 9) * W, 17 + luck(i * 5) * 45, 3 + luck(i) * 7, 1, i % 3 ? "#8fd2f8" : "#4a9ad8");
    dot(0, 80, W, 48, "#e2c48c"); dot(0, 95, W, 1, "#c9a266"); dot(0, 112, W, 1, "#c9a266");
    for (let i = 0; i < 60; i++) dot(luck(i + 40) * W, 81 + luck(i * 7) * 46, 2, 1, "#cda970");
    for (let x = 0; x < W; x += 6) dot(x, 98, 3, 13, "#8a5a34"); dot(0, 100, W, 2, "s"); dot(0, 107, W, 2, "s");
  });
  for (const l of lanes) for (let i = 0; i < l.n; i++) {
    const x = laneAt(l, i, t), y = l.row * 16;
    if (l.kind === "log") { g.box(x, y + 3, l.len, 11, "n"); g.box(x, y + 4, l.len, 3, "#a4683c"); g.box(x + l.len - 4, y + 3, 4, 11, "t"); g.box(x + 9, y + 9, 12, 1, "#5c3418"); }
    else if (l.kind === "lily") for (let k = 0; k < 2; k++) { g.box(x + k * 16 + 2, y + 3, 12, 10, "g"); g.box(x + k * 16 + 1, y + 5, 14, 6, "g"); g.box(x + k * 16 + 3, y + 4, 9, 3, "l"); if (k) g.box(x + 23, y + 6, 4, 4, "p"); }
    else if (l.kind === "train") for (let k = 0; k < 7; k++) { g.box(x + k * 16, y + 1, 15, 11, k === 6 ? "r" : "f"); g.box(x + k * 16, y + 8, 15, 3, "r"); g.box(x + k * 16 + 2, y + 3, 4, 4, "b"); g.box(x + k * 16 + 8, y + 3, 4, 4, "b"); g.box(x + k * 16 + 3, y + 12, 3, 2, "k"); g.box(x + k * 16 + 10, y + 12, 3, 2, "k"); }
    else g.put(l.kind === "cart" ? CART : TRACTOR, x, y + 3);
  }
}
function crossing(): Round {
  let t = 0, x = 80, row = 8, from = 8, hop = 0, top = 8, dead = 0, pace = 1, face = false;
  const me: Round = {
    score: 0, lives: 3, over: false,
    step(_, now) {
      t += pace;
      if (dead) { if (++dead > 40) { dead = 0; if (!--me.lives!) me.over = true; else { x = 80; row = from = top = 8; hop = 0; } } return; }
      if (hop > 0) hop--;
      else if (now.up || now.down || now.left || now.right) {
        from = row; hop = 7; beep(330, 520, 0.05);
        if (now.up) row--; else if (now.down) row = Math.min(8, row + 1); else { x = Math.max(0, Math.min(W - 16, x + (now.left ? -16 : 16))); face = now.left; }
        if (row < top) { top = row; me.score += 10; }
        if (row === 0) { me.score += 100; pace += 0.12; row = from = top = 8; x = 80; hop = 0; beep(520, 1040, 0.25); return; }
      }
      const l = lanes.find((q) => q.row === row);
      if (!l || hop > 2) return;
      const spots = Array.from({ length: l.n }, (_, i) => laneAt(l, i, t));
      if (row < 4) {
        if (!spots.some((s) => x + 8 > s && x + 8 < s + l.len)) { dead = 1; beep(400, 80, 0.3, "sine"); return; }
        x += l.speed * pace;
        if (x < -10 || x > W - 6) { dead = 1; beep(400, 80, 0.3, "sine"); }
      } else if (spots.some((s) => hit(x + 3, 0, 10, 1, s, 0, l.len, 1))) { dead = 1; beep(220, 60, 0.3); }
    },
    draw(g) {
      valleyBack(g, t);
      const y = (row + ((from - row) * hop) / 7) * 16 + 2 - (hop ? 3 : 0);
      if (dead && row < 4) { const r = Math.min(8, dead / 3); g.box(x + 8 - r, y + 7, 2 * r, 1, "w"); g.box(x + 8 - r / 2, y + 4, r, 1, "w"); g.box(x + 8 - r / 2, y + 10, r, 1, "w"); }
      else if (!dead || dead % 8 < 4) g.put(CORGI, x + 2, y, { flip: face });
    },
  };
  return me;
}

/* ---------- ocean: the eel that keeps growing ---------- */
const EEL = "..vvvvvv../.vvvvvvvv./vvwwvvwwvv/vvwkvvwkvv/vvvvvvvvvv/vvpvvvvpvv/.vvppppvv./..vvvvvv..", SHRIMP = ".pp...p/p..ppp./.ppppkp/ppppppp/.p.p.p.";
function oceanBack(g: Brush, t: number) {
  g.scene("ocean", (dot) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 2) dot(x + (y & 1), y, 1, 1, y / H > luck(x + y * 91) * 0.4 + 0.5 ? "#14508c" : "#1c6cb0");
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 2) dot(x + 1 - (y & 1), y, 1, 1, y / H > luck(x * 3 + y * 17) * 0.5 + 0.3 ? "#185c9c" : "#2480c4");
    for (let i = 0; i < 16; i++) { const x = luck(i + 5) * W, h = 5 + luck(i * 3) * 13; for (let k = 0; k < h; k++) dot(x + Math.round(Math.sin(k * 0.6 + i) * 1.4), H - k, 2, 1, i % 3 ? "#2f8f6c" : "#d8648c"); }
  });
  for (let i = 0; i < 9; i++) { const y = mod(H - t * (0.2 + 0.2 * luck(i)) - i * 31, H + 10) - 5; g.box(luck(i * 7) * W + 2 * Math.sin(t / 30 + i), y, 2, 2, "#9adcf8"); }
}
function eel(): Round {
  const C = 8, X = W / C, Y = H / C, body: [number, number][] = [[8, 9], [7, 9], [6, 9], [5, 9]], turns: [number, number][] = [];
  let way: [number, number] = [1, 0], food: [number, number] = [15, 9], t = 0, wait = 0, grow = 0;
  const me: Round = {
    score: 0, over: false,
    step(down, now) {
      t++;
      const last = turns[turns.length - 1] ?? way, ask: [number, number] | null = now.left ? [-1, 0] : now.right ? [1, 0] : now.up ? [0, -1] : now.down ? [0, 1] : null;
      if (ask && turns.length < 2 && ask[0] !== -last[0] && ask[1] !== -last[1] && (ask[0] !== last[0] || ask[1] !== last[1])) turns.push(ask);
      if (++wait < (down.a ? 3 : Math.max(4, 9 - body.length / 9))) return;
      wait = 0; way = turns.shift() ?? way;
      const head: [number, number] = [mod(body[0][0] + way[0], X), mod(body[0][1] + way[1], Y)];
      if (body.some(([x, y], i) => i < body.length - 1 && x === head[0] && y === head[1])) { me.over = true; return; }
      body.unshift(head);
      if (head[0] === food[0] && head[1] === food[1]) { me.score += 10; grow += 2; beep(600, 1200, 0.09); do food = [Math.floor(rnd(1, X - 1)), Math.floor(rnd(2, Y - 1))]; while (body.some(([x, y]) => x === food[0] && y === food[1])); }
      if (grow) grow--; else body.pop();
    },
    draw(g) {
      oceanBack(g, t);
      g.put(SHRIMP, food[0] * C, food[1] * C + 1 + Math.round(Math.sin(t / 9)));
      for (let i = body.length - 1; i > 0; i--) { const [x, y] = body[i], thin = i > body.length - 3 ? 1 : 0; g.box(x * C + thin, y * C + thin, C - 2 * thin, C - 2 * thin, "#5c3cb0"); g.box(x * C + 1 + thin, y * C + 1 + thin, C - 2 - 2 * thin, C - 2 - 2 * thin, i % 3 === 0 ? "y" : "v"); }
      g.put(EEL, body[0][0] * C - 1, body[0][1] * C, { flip: way[0] < 0 });
    },
  };
  return me;
}

/* ---------- sky: a paper plane between the thunderclouds ---------- */
const PLANE = "wwww............/.wwwwwww......../..wwwwwwwwww..../...ssswwwwwwwww./....ssssswwwwwww/...sskkssssss.../...sk........../...k............";
function skyBack(g: Brush, t: number) {
  g.scene("sky", (dot) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dot(x, y, 1, 1, ["#58b4f4", "#86ccf8", "#b4e2fc", "#e2f5ff"][Math.min(3, Math.floor((y / H) * 3 + luck(x + y * 191) * 0.9))]); });
  for (let i = 0; i < 6; i++) { const x = mod(luck(i) * 260 - t * (0.12 + i * 0.05), W + 70) - 60, y = 18 + i * 21, w = 26 + luck(i * 5) * 26; g.box(x, y + 5, w, 6, "w"); g.box(x + 5, y + 1, w * 0.5, 6, "w"); g.box(x + w * 0.4, y - 2, w * 0.3, 8, "w"); }
}
function plane(): Round {
  type Gate = { x: number; y: number; gap: number; past: boolean };
  let y = 60, v = 0, t = 0, begun = false; const gates: Gate[] = [];
  const me: Round = {
    score: 0, over: false,
    step(_, now) {
      t++;
      if (now.a) { begun = true; v = -2.05; beep(420, 640, 0.06); }
      if (!begun) { y = 60 + 3 * Math.sin(t / 14); return; }
      v = Math.min(3, v + 0.13); y += v;
      const pace = 1.05 + Math.min(0.9, me.score * 0.025), last = gates[gates.length - 1];
      if (!last || last.x < W - 78) gates.push({ x: W + 14, y: rnd(20, H - 74), gap: Math.max(42, 58 - me.score * 0.6), past: false });
      for (const q of gates) {
        q.x -= pace;
        if (!q.past && q.x + 24 < 34) { q.past = true; me.score++; beep(880, 1100, 0.06); }
        if (hit(36, y + 1, 12, 5, q.x + 2, -20, 20, q.y + 20) || hit(36, y + 1, 12, 5, q.x + 2, q.y + q.gap, 20, H)) me.over = true;
      }
      if (gates[0]?.x < -30) gates.shift();
      if (y > H - 6 || y < -14) me.over = true;
    },
    draw(g) {
      skyBack(g, t);
      for (const q of gates) for (const [a, b, up] of [[-6, q.y, 1], [q.y + q.gap, H + 6, 0]] as const) {
        g.box(q.x + 3, a, 18, b - a, "#64759a");
        for (let k = Math.ceil((b - a) / 8); k >= 0; k--) { const y = up ? b - 11 - k * 8 : a - 2 + k * 8, side = Math.round(3 * Math.sin(k * 2.4 + q.gap)), tone = k ? "#7485aa" : "#8b9bbd", x = q.x - 2 + side; g.box(x + 4, y, 20, 13, tone); g.box(x + 2, y + 2, 24, 9, tone); g.box(x + 1, y + 4, 26, 5, tone); g.box(x + 6, y + 1, 9, 2, "#b6c3dc"); g.box(x + 3, y + 3, 5, 2, "#a3b2d0"); }
        if (mod(t + q.y * 7, 90) < 7) { const v = up ? b : a - 10; g.box(q.x + 12, v, 2, 5, "y"); g.box(q.x + 10, v + 4, 2, 5, "y"); }
      }
      g.put(PLANE, 32, y + (v < -0.6 ? -1 : 0));
    },
  };
  return me;
}

/* ---------- forest: up and up, from mushroom to mushroom ---------- */
const FROG = "..ll...ll../.lwwl.lwwl./.lwkl.lkwl./.lllllllll./lllllllllll/llkllllllkl/.llkkkkkkl./.lfffffffl./llfffffffll/ll.lfffl.ll/ggg.....ggg";
const CAP = "......rrrrrrrrrr....../...rrrrwwrrrrrrrrrr.../..rrwwwwwwrrrrwwwrrrr../.rrrwwwwwwrrrrwwwwrrrr./rrrrrwwrrrrrrrrwwrrrrrr/rrrrrrrrrrrrrrrrrrrrrrr/.nfffffffffffffffffffn./........fffffff......../........ffffff.........";
const LEAF = "....gggggggggggg....../..gglllllllllllggg..../.gllllllllllllllllggg./glllgggggggggggggglllg/.gllllllllllllllllgg../...gggllllllggggg.....", DRY = "...nnnnnnn...nnnnn..../.nttttttttnnttttttnn../nttttnnntttttttnnttttn/.nntttttttttnnnttttn../...nnnnn....nnnnnn....";
function forestBack(g: Brush, t: number, rise = 0) {
  g.scene("forest", (dot) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dot(x, y, 1, 1, ["#d8f49c", "#b4e67c", "#8cd464", "#64b850"][Math.min(3, Math.floor((y / H) * 2.6 + luck(x + y * 191) * 1.1))]);
    for (let i = 0; i < 7; i++) { const x = i * 27 + luck(i) * 12, w = 7 + luck(i * 3) * 6; dot(x, 0, w, H, i % 2 ? "#5a9a4c" : "#78b45c"); dot(x + 1, 0, 2, H, "#9ccc74"); }
  });
  for (let i = 0; i < 12; i++) { const y = mod(i * 29 + rise * 0.45, H + 24) - 16, left = i % 2; for (let k = 0; k < 3; k++) { g.box(left ? 0 : W - 22 + k * 5, y + k * 5, 22 - k * 5, 6, k === 1 ? "g" : "m"); } }
  for (let i = 0; i < 7; i++) if (mod(t + i * 37, 120) < 70) g.box(luck(i * 3) * W + 8 * Math.sin(t / 60 + i), luck(i * 7) * H + 6 * Math.cos(t / 50 + i * 2), 2, 2, "y");
}
function hopper(): Round {
  type Step = { x: number; y: number; kind: 0 | 1 | 2; gone: number; way: number };
  let x = 82, y = 96, vx = 0, vy = -4, t = 0, rise = 0, face = false;
  const steps: Step[] = [{ x: 76, y: 126, kind: 0, gone: 0, way: 1 }];
  const more = () => { while (steps[steps.length - 1].y > -rise - 40) { const high = Math.min(1, rise / 4000), k = Math.random(); steps.push({ x: rnd(4, W - 28), y: steps[steps.length - 1].y - rnd(20, 28 + 20 * high), kind: k < 0.14 + 0.3 * high ? 1 : k < 0.2 + 0.36 * high && steps[steps.length - 1].kind !== 2 ? 2 : 0, gone: 0, way: pick([-1, 1]) }); } };
  more();
  const me: Round = {
    score: 0, over: false,
    step(down) {
      t++;
      vx += (down.left ? -0.28 : 0) + (down.right ? 0.28 : 0); vx *= 0.88; x = mod(x + vx + 12, W + 12) - 12;
      if (down.left) face = true; if (down.right) face = false;
      const feet = y + 11; vy += 0.14; y += vy;
      for (const s of steps) {
        if (s.kind === 1) { s.x += 0.6 * s.way; if (s.x < 2 || s.x > W - 26) s.way *= -1; }
        if (s.gone) { s.gone++; s.y += s.gone * 0.12; }
        else if (vy > 0 && feet <= s.y + 2.5 && y + 11 >= s.y && x + 9 > s.x && x + 2 < s.x + 22) { vy = s.kind === 2 ? -3.6 : -4.15; if (s.kind === 2) { s.gone = 1; beep(200, 120, 0.1); } else beep(260, 620, 0.09, "triangle"); }
      }
      if (-y + 62 > rise) { rise = -y + 62; me.score = Math.max(me.score, Math.floor(rise / 10)); }
      while (steps[0].y > -rise + H + 30) steps.shift();
      more();
      if (y + rise > H + 6) me.over = true;
    },
    draw(g) {
      forestBack(g, t, rise);
      for (const s of steps) if (s.gone < 30) g.put([CAP, LEAF, DRY][s.kind], s.x, s.y + rise);
      g.put(FROG, x, y + rise + (vy > 1 ? -1 : 0), { flip: face });
    },
  };
  return me;
}

/* ---------- north: down the mountain on two skis ---------- */
const SKIER = "....rrr..../...rrrrr.../...ffkfk.../....fff..../..bbbbbbb../.bbbbbbbbb./fk.bbbbb.kf/k..bbbbb..k/...kk.kk.../...kk.kk.../..yy.yy..../.yy.yy.....", FIR = "......ww....../.....wggw...../....wggggw..../...wggggggw.../....gggggg..../...wggggggw.../..wggggggggw../.wggggggggggw./...gggggggg.../..wggggggggw../.wggggggggggw./wggggggggggggw/......nn....../......nn......", STONE = "...wwww..../.wwwsssse../wwsssssseee/wsssseeeeee/.sseeeeeee.";
function northBack(g: Brush, t: number, down = t * 0.6) {
  g.box(0, 0, W, H, "#eef6ff");
  for (let i = 0; i < 26; i++) { const y = mod(luck(i * 3) * 300 - down, H + 20) - 10; g.box(luck(i) * W, y, 8 + luck(i * 7) * 16, 1, "#cfe2f6"); g.box(luck(i * 11) * W, mod(y + 60, H), 2, 1, "#b4cfec"); }
}
function downhill(): Round {
  type Thing = { x: number; y: number; kind: "fir" | "stone" | "gate"; done?: boolean };
  let x = 82, vx = 0, pace = 1.2, gone = 0, t = 0, air = 0, hurt = 0, next = 60; const things: Thing[] = [], tracks: [number, number][] = [];
  const me: Round = {
    score: 0, lives: 3, over: false,
    step(down, now) {
      t++;
      if (hurt) { if (++hurt > 50) { hurt = 0; if (!--me.lives!) me.over = true; pace = 1; vx = 0; } return; }
      const top = 1.7 + Math.min(1.8, gone / 6000);
      pace += ((down.down ? top * 1.4 : down.up ? 0.8 : top) - pace) * 0.02;
      if (!air) vx += (down.left ? -0.16 : 0) + (down.right ? 0.16 : 0); vx = Math.max(-2.4, Math.min(2.4, vx * 0.95)); x = Math.max(0, Math.min(W - 11, x + vx));
      if (air) air--; else if (now.a) { air = 34; beep(300, 700, 0.15, "triangle"); }
      gone += pace; me.score = Math.max(me.score, 0) + (Math.floor(gone / 40) - Math.floor((gone - pace) / 40));
      if (!air) tracks.push([x, gone]); if (tracks.length > 60) tracks.shift();
      for (next -= pace; next < 0; next += rnd(13, 26) - Math.min(6, gone / 1500)) { const k = Math.random(); things.push(k < 0.13 ? { x: rnd(10, W - 60), y: H + 16, kind: "gate" } : { x: rnd(-6, W - 8), y: H + 16, kind: k < 0.72 ? "fir" : "stone" }); }
      for (const q of things) {
        q.y -= pace;
        if (q.done) continue;
        if (q.kind === "gate") { if (q.y < 46 && q.y > 30 && x + 5 > q.x && x + 5 < q.x + 40) { q.done = true; me.score += 10; beep(700, 1400, 0.1); } }
        else if ((q.kind === "fir" || !air) && hit(x + 2, 44, 7, 7, q.x + (q.kind === "fir" ? 4 : 1), q.y + (q.kind === "fir" ? 8 : 1), q.kind === "fir" ? 6 : 9, 5)) { q.done = true; hurt = 1; beep(180, 50, 0.35, "sawtooth"); }
      }
      while (things[0]?.y < -20) things.shift();
    },
    draw(g) {
      northBack(g, t, gone);
      for (const [a, b] of tracks) { const y = 50 - (gone - b); g.box(a + 2, y, 1, 3, "#b4cfec"); g.box(a + 7, y, 1, 3, "#b4cfec"); }
      const lift = air ? Math.round(12 * Math.sin((air / 34) * Math.PI)) : 0;
      const skier = () => { if (lift) g.box(x + 1, 49, 9, 2, "#b4cfec"); if (!hurt) g.put(SKIER, x, 39 - lift, { flip: vx < -0.1 }); else if (hurt % 8 < 5) { g.box(x - 2, 45, 15, 4, "b"); g.box(x + 10, 43, 4, 4, "r"); g.box(x - 6, 41, 1, 9, "y"); g.box(x + 16, 40, 1, 9, "y"); g.box(x - 1, 50, 13, 2, "w"); } };
      let drawn = false;
      for (const q of things) {
        if (!drawn && q.y + sizeOf(FIR).h > 52) { skier(); drawn = true; }
        if (q.kind === "gate") for (const k of [0, 40]) { g.box(q.x + k, q.y - 8, 1, 14, "k"); g.box(q.x + k + 1, q.y - 8, 7, 5, q.done ? "g" : k ? "b" : "r"); } else g.put(q.kind === "fir" ? FIR : STONE, q.x, q.y);
      }
      if (!drawn) skier();
    },
  };
  return me;
}

/* ---------- space: they come down in rows ---------- */
const SHIP = "......w....../.....www...../.....wcw...../....wwcww..../.w..wwwww..w./.r.wwwwwww.r./wwwwwwwwwwwww/w.wrrwwwrrw.w/...oo...oo...";
const CREW = [["..l.....l../...l...l.../..lllllll../.ll.lll.ll./lllllllllll/l.lllllll.l/l.l.....l.l/...ll.ll...", "..l.....l../l..l...l..l/l.lllllll.l/lll.lll.lll/lllllllllll/.lllllllll./..l.....l../.l.......l."], ["....ppp..../..ppppppp../.ppppppppp./.p..ppp..p./.ppppppppp./...p.p.p.../..p.....p../...p...p...", "....ppp..../..ppppppp../.ppppppppp./.p..ppp..p./.ppppppppp./..p.p.p.p../.p.......p./p.........p"], ["...cccc..../..cccccc.../.cccccccc../cc.cccc.cc./cccccccccc./..c....c.../.c.cccc.c../c.c....c.c.", "...cccc..../..cccccc.../.cccccccc../cc.cccc.cc./cccccccccc./.c.cccc.c../c........c./.c......c.."]];
const SAUCER = "....rrrrrr..../..rrrrrrrrrr../.rryrryrryrrr./rrrrrrrrrrrrrr/..ooo....ooo..";
function spaceBack(g: Brush, t: number) {
  g.box(0, 0, W, H, "d");
  for (let i = 0; i < 60; i++) { const far = 1 + (i % 3); if (mod(t + i * 13, 160) > 12) g.box(luck(i) * W, mod(luck(i * 7) * H + (t * far) / 24, H), 1, 1, ["e", "s", "w"][far - 1]); }
}
function invaders(): Round {
  type One = { x: number; y: number; kind: number };
  let fleet: One[] = [], way = 1, wait = 0, pose = 0, wave = 0, x = 82, dead = 0, t = 0, cool = 0, shots: { x: number; y: number }[] = [], bombs: { x: number; y: number }[] = [], saucer: { x: number; way: number } | null = null, bangs: { x: number; y: number; t: number }[] = [];
  const wall = new Set<number>();
  const arrive = () => { fleet = Array.from({ length: 32 }, (_, i) => ({ x: 14 + (i % 8) * 16, y: 20 + Math.min(3, wave) * 6 + Math.floor(i / 8) * 13, kind: [2, 1, 0, 0][Math.floor(i / 8)] })); way = 1; shots = []; bombs = []; wall.clear(); for (const c of [26, 76, 126]) for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) if (!(j > 3 && i > 3 && i < 8) && !(j === 0 && (i === 0 || i === 11))) wall.add((c + i * 2) * 1000 + 106 + j * 2); wave++; };
  arrive();
  const bite = (a: number, b: number) => { let any = false; for (const k of [...wall]) { const wx = Math.floor(k / 1000), wy = k % 1000; if (Math.abs(wx + 1 - a) < 3.5 && Math.abs(wy + 1 - b) < 3.5) { if (Math.abs(wx + 1 - a) < 2.2 || Math.random() < 0.5) wall.delete(k); any = true; } } return any; };
  const me: Round = {
    score: 0, lives: 3, over: false,
    step(down, now) {
      t++; bangs = bangs.filter((b) => ++b.t < 16);
      if (dead) { if (++dead > 60) { dead = 0; bombs = []; if (!--me.lives!) me.over = true; else x = 82; } return; }
      x = Math.max(2, Math.min(W - 15, x + (down.right ? 1.5 : 0) - (down.left ? 1.5 : 0)));
      if (cool) cool--;
      if ((now.a || now.b || down.a) && !cool && shots.length < 2) { shots.push({ x: x + 6, y: 124 }); cool = 16; beep(900, 260, 0.1); }
      for (const s of shots) {
        s.y -= 3.2;
        const i = fleet.findIndex((f) => hit(s.x, s.y, 1, 4, f.x, f.y, 11, 8));
        if (i >= 0) { const f = fleet[i]; me.score += 10 + 10 * f.kind; bangs.push({ x: f.x + 5, y: f.y + 4, t: 0 }); fleet.splice(i, 1); s.y = -9; beep(300, 90, 0.12, "sawtooth"); }
        else if (saucer && hit(s.x, s.y, 1, 4, saucer.x, 13, 14, 5)) { me.score += 100; bangs.push({ x: saucer.x + 7, y: 15, t: 0 }); saucer = null; s.y = -9; beep(1200, 200, 0.4); }
        else if (s.y > 100 && bite(s.x, s.y)) s.y = -9;
      }
      shots = shots.filter((s) => s.y > 2);
      if (!fleet.length) { me.score += 50; arrive(); beep(440, 1320, 0.4); return; }
      if (++wait > Math.max(2, fleet.length * 0.95 - wave * 2)) {
        wait = 0; pose ^= 1; beep(pose ? 90 : 75, 60, 0.05);
        if (fleet.some((f) => (way > 0 ? f.x > W - 15 : f.x < 4))) { way = -way; for (const f of fleet) f.y += 5; } else for (const f of fleet) f.x += 3 * way;
      }
      if (Math.random() < 0.012 + wave * 0.004 && bombs.length < 3 + wave) { const f = pick(fleet); bombs.push({ x: f.x + 5, y: f.y + 8 }); }
      for (const b of bombs) { b.y += 1.1 + wave * 0.12; if (hit(b.x, b.y, 2, 4, x + 1, 127, 11, 8)) { dead = 1; b.y = 999; bangs.push({ x: x + 6, y: 130, t: -20 }); beep(200, 40, 0.5, "sawtooth"); } else if (b.y > 102 && bite(b.x, b.y)) b.y = 999; }
      bombs = bombs.filter((b) => b.y < H);
      if (saucer) { saucer.x += saucer.way * 0.8; if (saucer.x < -16 || saucer.x > W + 2) saucer = null; } else if (Math.random() < 0.0012) { const right = Math.random() < 0.5; saucer = { x: right ? -14 : W, way: right ? 1 : -1 }; }
      if (fleet.some((f) => f.y > 116)) me.over = true;
    },
    draw(g) {
      spaceBack(g, t);
      for (const k of wall) g.box(Math.floor(k / 1000), k % 1000, 2, 2, "s");
      for (const f of fleet) g.put(CREW[f.kind][pose], f.x, f.y);
      if (saucer) g.put(SAUCER, saucer.x, 13);
      for (const s of shots) g.box(s.x, s.y, 1, 5, "y");
      for (const b of bombs) { g.box(b.x + (t % 8 < 4 ? 1 : 0), b.y, 1, 2, "r"); g.box(b.x + (t % 8 < 4 ? 0 : 1), b.y + 2, 1, 2, "o"); }
      if (!dead) g.put(SHIP, x, 126);
      for (const b of bangs) for (let i = 0; i < 9; i++) { const r = 2 + Math.max(0, b.t) * 0.6 * luck(i + b.x), a = i * 0.7; g.box(b.x + r * Math.cos(a), b.y + r * Math.sin(a), 2, 2, b.t > 8 ? "r" : i % 2 ? "o" : "y"); }
    },
  };
  return me;
}

/* ---------- the collision: what is left of two Earths ---------- */
const ROCKS = [15, 9, 5];
const LUMP = "....rrrrooo...../..rrnnnnnnoo..../.rnnnggnnnnno.../rnngggggnnnnno../rnngggggbbnnnoo./nnnnggbbbbbnnno./nnnnnnbbbbbnnnn./nnnnnnnbbbnnnnn./.nnndnnnnnnnnnn./.dnnnnnnndnnnd../..ddnnnnnnnnd.../....ddddddd.....";
function clashBack(g: Brush, t: number) {
  spaceBack(g, t);
  for (let i = 0; i < 22; i++) g.box(mod(luck(i + 70) * W - t * 0.08 * (1 + (i % 3)), W), luck(i * 9) * H, 1 + (i % 2), 1, i % 3 ? "#7a3018" : "o");
}
function rocks(): Round {
  type Rock = { x: number; y: number; vx: number; vy: number; size: number; seed: number };
  let x = 88, y = 72, vx = 0, vy = 0, turn = -Math.PI / 2, t = 0, safe = 90, wave = 0, dead = 0, cool = 0, all: Rock[] = [], shots: { x: number; y: number; vx: number; vy: number; t: number }[] = [], bits: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
  const rock = (a: number, b: number, size: number): Rock => { const d = rnd(0, 6.28), v = rnd(0.2, 0.42) * (1 + size * 0.5) * (1 + wave * 0.08); return { x: a, y: b, vx: Math.cos(d) * v, vy: Math.sin(d) * v, size, seed: Math.floor(rnd(1, 9)) }; };
  const arrive = () => { wave++; all = Array.from({ length: 2 + wave }, () => { const side = Math.random() < 0.5; return rock(side ? 0 : rnd(0, W), side ? rnd(0, H) : 0, 0); }); };
  arrive();
  const dust = (a: number, b: number, n: number) => { for (let i = 0; i < n; i++) bits.push({ x: a, y: b, vx: rnd(-1, 1), vy: rnd(-1, 1), t: 0 }); };
  const near = (a: number, b: number, q: Rock, r: number) => { const dx = Math.abs(a - q.x), dy = Math.abs(b - q.y); return Math.hypot(Math.min(dx, W - dx), Math.min(dy, H - dy)) < r + ROCKS[q.size]; };
  const me: Round = {
    score: 0, lives: 3, over: false,
    step(down, now) {
      t++;
      for (const q of all) { q.x = mod(q.x + q.vx, W); q.y = mod(q.y + q.vy, H); }
      bits = bits.filter((b) => { b.x += b.vx; b.y += b.vy; return ++b.t < 34; });
      if (dead) { if (++dead > 70) { dead = 0; if (!--me.lives!) me.over = true; x = 88; y = 72; vx = vy = 0; safe = 110; } return; }
      if (safe) safe--; if (cool) cool--;
      turn += (down.right ? 0.075 : 0) - (down.left ? 0.075 : 0);
      if (down.up || down.b) { vx += 0.035 * Math.cos(turn); vy += 0.035 * Math.sin(turn); if (t % 6 === 0) beep(70, 50, 0.05, "sawtooth"); }
      vx *= 0.992; vy *= 0.992; x = mod(x + vx, W); y = mod(y + vy, H);
      if ((now.a || down.a) && !cool && shots.length < 5) { cool = 12; shots.push({ x: x + 6 * Math.cos(turn), y: y + 6 * Math.sin(turn), vx: vx + 2.6 * Math.cos(turn), vy: vy + 2.6 * Math.sin(turn), t: 0 }); beep(1000, 300, 0.08); }
      shots = shots.filter((s) => {
        s.x = mod(s.x + s.vx, W); s.y = mod(s.y + s.vy, H);
        const i = all.findIndex((q) => near(s.x, s.y, q, 1));
        if (i < 0) return ++s.t < 46;
        const [q] = all.splice(i, 1); me.score += [20, 50, 100][q.size]; dust(q.x, q.y, 10); beep(160 + q.size * 80, 50, 0.2, "sawtooth");
        if (q.size < 2) all.push(rock(q.x, q.y, q.size + 1), rock(q.x, q.y, q.size + 1));
        return false;
      });
      if (!safe && all.some((q) => near(x, y, q, 3))) { dead = 1; dust(x, y, 24); beep(220, 40, 0.6, "sawtooth"); }
      if (!all.length) { arrive(); safe = 60; beep(440, 1320, 0.4); }
    },
    draw(g) {
      clashBack(g, t);
      for (const q of all) {
        const r = ROCKS[q.size], s = 2 * r + 3;
        for (const ox of [0, q.x < r ? W : q.x > W - r ? -W : 0]) for (const oy of [0, q.y < r ? H : q.y > H - r ? -H : 0]) g.scene(`rock ${q.size} ${q.seed}`, (dot) => {
          for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) {
            const dx = a - r - 1, dy = b - r - 1, th = Math.atan2(dy, dx), edge = r * (0.84 + 0.1 * Math.sin(th * 3 + q.seed) + 0.08 * Math.sin(th * 5 + q.seed * 2)), l = Math.hypot(dx, dy);
            if (l > edge) continue;
            const land = Math.sin(dx * 0.5 + q.seed) + Math.cos(dy * 0.45 + q.seed * 3), dark = (dx + dy) / r > 0.55;
            dot(a, b, 1, 1, l > edge - 1.2 && dx + dy < 0 ? "o" : land > 0.75 ? (dark ? "m" : "g") : land < -0.95 ? "b" : dark ? "#4c2c1c" : "n");
          }
        }, q.x - r - 1 + ox, q.y - r - 1 + oy, s, s);
      }
      for (const s of shots) g.box(s.x, s.y, 2, 2, "y");
      for (const b of bits) g.box(b.x, b.y, 1, 1, b.t < 16 ? "y" : "o");
      if (dead || (safe && safe % 10 < 4)) return;
      // the ship, dot by dot at whatever angle it has
      const c = Math.cos(turn), n = Math.sin(turn);
      for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) { const u = a * c + b * n, v = Math.abs(b * c - a * n); if (u > -5 && u < 7 && v < (7 - u) * 0.42 && !(u < -3 && v < 1.6)) g.box(x + a, y + b, 1, 1, u > 1 && v < 1 ? "c" : v > (7 - u) * 0.42 - 1.1 && u < 0 ? "r" : "w"); }
      const pushed = Math.hypot(vx, vy) > 0.25 && t % 6 < 3; if (pushed) g.box(x - 6 * c - 0.5, y - 6 * n - 0.5, 2, 2, "o");
    },
  };
  return me;
}

export const GAMES: Record<View, Game> = {
  valley: { name: "Corgi Cross", goal: "Get the corgi over the road, the railway and the river.", keys: [[["up", "left", "down", "right"], "Hop"]], hero: CORGI, back: (g, t) => valleyBack(g, t), start: crossing },
  ocean: { name: "Hungry Eel", goal: "Eat the shrimps and grow. Don’t bite your own tail.", keys: [[["up", "left", "down", "right"], "Turn"], [["a"], "Swim faster"]], hero: EEL, back: oceanBack, dark: true, start: eel },
  sky: { name: "Paper Plane", goal: "Fly between the storm clouds. Don’t touch them.", keys: [[["a"], "Fly up"]], hero: PLANE, back: skyBack, start: plane },
  forest: { name: "Frog Up", goal: "Jump from mushroom to mushroom, as high as you can.", keys: [[["left", "right"], "Move"]], hero: FROG, back: (g, t) => forestBack(g, t), start: hopper },
  north: { name: "Downhill", goal: "Ski between the flags. Watch out for trees and stones.", keys: [[["left", "right"], "Steer"], [["down"], "Go faster"], [["a"], "Jump over stones"]], hero: SKIER, back: (g, t) => northBack(g, t), start: downhill },
  space: { name: "Earth Rocks", goal: "Two Earths broke up. Clear the pieces.", keys: [[["left", "right"], "Turn"], [["up", "b"], "Fly"], [["a"], "Shoot"]], hero: LUMP, back: clashBack, dark: true, start: rocks },
  clash: { name: "Invaders", goal: "Shoot them all before they land.", keys: [[["left", "right"], "Move"], [["a"], "Shoot"]], hero: CREW[0][0], back: spaceBack, dark: true, start: invaders },
};
