import { ore, cave, stats, empty, apply, times, names, colors } from './mine-core.js';
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = () => 5 + Math.random() * 5;
export const cell = (x, y) => 9 * y + x;
export const monsters = ['Nhện', 'Quái bom', 'Zombie', 'Bộ xương'];
export function scene(p) {
  return {
    round: p.round,
    x: 4,
    y: -1,
    face: 1,
    hp: stats(p).hp,
    max: stats(p).hp,
    food: 100,
    water: 100,
    poison: 0,
    slow: 0,
    hit: 0,
    cd: 0,
    step: 0,
    torches: [],
    mobs: Array.from({ length: 10 }, (_, b) => {
      const i = cave(p.seed, b),
        type = Math.floor(Math.random() * 4),
        max = [400, 800, 1200, 500][type];
      return {
        x: (i % 9) + Math.floor(Math.random() * 4),
        y: Math.floor(i / 9) + 1,
        type,
        max,
        hp: max,
        step: 0,
        cd: 1,
        cast: rand(),
        fuse: 0,
        hit: 0,
      };
    }),
  };
}
// Light spreads through open tunnels and stops on the first solid face.
export function lightMap(p, w) {
  const field = new Uint8Array(1080),
    queue = [];
  for (let i = 0; i < 9; i++) field[i] = 1;
  for (const a of w.torches) {
    const i = cell(a.x, a.y);
    if (a.y >= 0 && a.y < 120 && empty(p, i)) {
      field[i] = 5;
      queue.push(i);
    }
  }
  for (let j = 0; j < queue.length; j++) {
    const i = queue[j],
      power = field[i] - 1;
    if (power < 1) continue;
    for (const k of [i + 9, i - 9, i + 1, i - 1]) {
      if (k < 0 || k >= 1080 || Math.abs((k % 9) - (i % 9)) > 1 || field[k] >= power) continue;
      field[k] = power;
      if (empty(p, k)) queue.push(k);
    }
  }
  return field;
}
export function world(initial, saved, save, notify, change) {
  let p = initial,
    w = saved?.round === p.round ? saved : scene(p),
    lights = lightMap(p, w),
    job = null,
    fx = [],
    pending = false,
    clock = 0;
  const open = (x, y) => x >= 0 && x < 9 && y >= -1 && y < 120 && empty(p, cell(x, y));
  const adjacent = (x, y) => Math.abs(w.x - x) + Math.abs(w.y - y) === 1;
  function effect(kind, a, color, label = '', to = a, life = 0.55) {
    fx.push({ kind, x: a.x, y: a.y, dx: to.x - a.x, dy: to.y - a.y, life, total: life, color, label });
  }
  function hurt(n) {
    w.hp = Math.max(0, w.hp - n);
    w.hit = 0.22;
    effect('text', w, '#ff8592', '−' + n);
  }
  function disturb(amount = 0.1) {
    w.water = Math.max(0, w.water - amount);
  }
  function reset() {
    job = null;
    w.x = 4;
    w.y = -1;
    w.poison = w.slow = 0;
    w.step = 0;
    w.travel = 0;
    fx = [];
  }
  function move(dx, dy) {
    if (pending) return;
    const x = w.x + dx,
      y = w.y + dy;
    if (dx) w.face = dx;
    if (!open(x, y)) return;
    if (w.step > 0) return;
    job = null;
    w.dx = dx;
    w.dy = dy;
    w.travel = 0.14;
    w.x = x;
    w.y = y;
    w.step = 0.25 / (w.poison > 0 ? 0.4 : w.slow > 0 ? 0.7 : 1);
    w.jump = dy < 0;
    disturb();
  }
  function dig(x, y) {
    if (pending || !adjacent(x, y) || x < 0 || x >= 9 || y < 0 || y >= 120)
      return notify('Chọn một ô sát bên, trên hoặc dưới.');
    const i = cell(x, y);
    if (!lights[i]) return notify('Quá tối! Đặt đuốc tại chỗ đứng.');
    if (empty(p, i)) return notify('Ô trống · dùng cần di chuyển.');
    if (job?.i === i) return;
    try {
      apply(p, 'dig', i, Date.now());
    } catch (e) {
      return notify(e.message);
    }
    const t = ore(p.seed, i);
    w.face = x < w.x ? -1 : 1;
    job = { x, y, i, t, progress: 0 };
    notify(names[t] + ' · ' + (times[t] / stats(p).speed / 1000).toFixed(2) + ' giây');
  }
  async function finish(j) {
    pending = true;
    try {
      await change('dig', j.i);
      if (w.round !== p.round) {
        w = scene(p);
        lights = lightMap(p, w);
        notify('Đã dọn sạch mỏ! +20 xu · Mỏ mới đã mở.');
        return;
      }
      w.food = Math.max(0, w.food - 0.4 - j.t * 0.1);
      disturb(0.5);
      effect('burst', j, colors[j.t]);
      effect('text', j, '#fff4aa', '+1 ' + names[j.t]);
      notify('+1 ' + names[j.t] + ' vào balo');
    } catch (e) {
      notify(e.message);
    } finally {
      pending = false;
      job = null;
      save(w);
    }
  }
  function attack() {
    if (w.cd > 0 || pending) return;
    w.cd = 0.42;
    job = null;
    disturb(0.25);
    w.food = Math.max(0, w.food - 0.12);
    const m = w.mobs
      .filter((m) => m.hp > 0 && distance(w, m) <= 1.5)
      .sort((a, b) => distance(w, a) - distance(w, b))[0];
    if (!m) return notify('Đến gần quái để đánh bằng cuốc.');
    w.face = m.x < w.x ? -1 : 1;
    const n = [100, 150, 250][p.pick];
    m.hp -= n;
    m.hit = 0.18;
    effect('text', m, '#ffdb77', '−' + n);
    if (m.hp <= 0) {
      effect('burst', m, '#ea6f88');
      notify('Đã hạ ' + monsters[m.type]);
    }
  }
  function enemies(dt) {
    for (const m of w.mobs) {
      const d = distance(m, w);
      if (m.hp <= 0) continue;
      m.hit -= dt;
      if (m.fuse > 0) {
        m.fuse -= dt;
        if (m.fuse <= 0) {
          effect('blast', m, '#ff9b39');
          if (w.y >= 0 && d <= 3) hurt(200);
          m.hp = 0;
        }
        continue;
      }
      if (w.y < 0 || d > 7) continue;
      // A closed wall keeps the cave dormant.
      let blocked = false;
      const steps = Math.ceil(d);
      for (let j = 1; j < steps; j++) {
        const x = Math.round(m.x + ((w.x - m.x) * j) / steps),
          y = Math.round(m.y + ((w.y - m.y) * j) / steps);
        if (!open(x, y)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      m.cd -= dt;
      m.step -= dt;
      m.cast -= dt;
      if (m.type === 0 && m.cast <= 0) {
        if (d < 6) {
          w.poison = 5;
          w.poisonTick = 1;
          effect('shot', m, '#b0ff65', '✳', w);
        }
        m.cast = rand();
      }
      if (m.type === 1 && m.cast <= 0) {
        m.fuse = 4;
        continue;
      }
      if (d <= (m.type === 3 ? 4 : 1.01) && m.cd <= 0) {
        m.cd = m.type === 3 ? 2 : 1.25;
        if (m.type === 3) {
          w.slow = 2;
          effect('shot', m, '#feeac2', '➶', w);
        }
        hurt([20, 40, 70, 40][m.type]);
      }
      if (d > (m.type === 3 ? 4 : 1) && m.step <= 0) {
        m.step = m.type === 2 ? 0.25 / 1.3 : 0.58;
        const next = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]
          .map(([x, y]) => ({ x: m.x + x, y: m.y + y }))
          .filter((a) => a.y >= 0 && open(a.x, a.y) && distance(a, w) < d)
          .sort((a, b) => distance(a, w) - distance(b, w))[0];
        if (next) Object.assign(m, next);
      }
    }
  }
  function tick(dt) {
    clock += dt;
    w.travel = Math.max(0, (w.travel || 0) - dt);
    w.step -= dt;
    w.cd -= dt;
    w.slow -= dt;
    w.hit -= dt;
    fx = fx.filter((f) => (f.life -= dt) > 0);
    enemies(dt);
    if (w.poison > 0) {
      w.poisonTick -= dt;
      w.poison -= dt;
      if (w.poisonTick <= 0.0001) {
        hurt(10);
        w.poisonTick += 1;
      }
    }
    if (!w.food || !w.water) {
      w.starve = (w.starve || 0) + dt;
      if (w.starve >= 1) {
        hurt((w.food ? 0 : 50) + (w.water ? 0 : 100));
        w.starve--;
      }
    } else w.starve = 0;
    if (w.hp <= 0) {
      reset();
      w.hp = w.max;
      w.food = w.water = 100;
      notify('Bạn đã hồi sinh tại trại. Balo được giữ lại.');
      save(w);
    }
    if (job && !pending) {
      job.progress += (dt * 1000 * stats(p).speed) / times[job.t];
      if (job.progress >= 1) finish(job);
    }
  }
  function portable() {
    if (w.y < 0) return notify('Xuống hầm để đặt đuốc.');
    if (job || pending) return notify('Chờ đào xong để dời đuốc.');
    if (w.torches.some((a) => a.x === w.x && a.y === w.y)) return notify('Ô này đã có đuốc.');
    w.torches = w.torches.filter((a) => !a.portable);
    w.torches.push({ x: w.x, y: w.y, portable: true });
    lights = lightMap(p, w);
    save(w);
    notify('Đã đặt đuốc · sáng tối đa 4 ô.');
  }
  function consume(k) {
    if (k === 6) w.torches.push({ x: w.x, y: w.y });
    if (k === 6) lights = lightMap(p, w);
    if (k === 7 || k === 8) w.food = Math.min(100, w.food + (k === 7 ? 8 : 6));
    if (k === 9 || k === 10) w.water = Math.min(100, w.water + (k === 9 ? 10 : 6));
    save(w);
  }
  return {
    move,
    dig,
    tick,
    attack,
    consume,
    portable,
    reset,
    get view() {
      return { w, p, job, fx, clock, pending, lights };
    },
    update(next) {
      p = next;
      if (w.round !== p.round && !pending) {
        w = scene(p);
        job = null;
        notify('Đã mở mỏ mới · thưởng 20 xu');
      }
      lights = lightMap(p, w);
      const max = stats(p).hp;
      w.hp = Math.max(1, Math.min(max, w.hp + Math.max(0, max - w.max)));
      w.max = max;
    },
  };
}
