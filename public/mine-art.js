import { colors, ore, empty, tier } from './mine-core.js';
import { distance, cell } from './mine-world.js?v=7';
const dark = '#201c36',
  light = '#fff4d3',
  metal = ['#bc774a', '#d6ddea', '#43e8f4'],
  rainbow = ['#ff5263', '#ff9b46', '#ffe75e', '#76fc96', '#64dfff', '#6b73fa', '#df62ff'];
const sprites = [
  ['...aa...', '..abba..', '.abbbba.', 'abbcccba', 'accccdda', '.adddda.', '..aaaa..'],
  ['..bbbb..', '.bcccbb.', 'abbcccca', 'abbbbbba', 'accddcca', 'aaa..aaa'],
  ['.bb..bb.', 'abbbbbba', 'accbbcca', 'aabbbbaa', '..bccb..', '..bddb..', '..aaaa..'],
  ['.bbbbbb.', '.bccccb.', '.bbbbbb.', '.bccbcb.', '.bcb.bc.', '.bcb.bc.', '.aaa.aa.'],
  ['.bb..bb.', '.bc..bc.', '.bb..bb.', 'bbb.bbb.', 'ccc.ccc.', 'aaa.aaa.'],
  ['...bb...', '..bcb...', '.bcddb..', '..bddb..', '...aa...', '...bb...', '...bb...', '...aa...'],
  ['..bbbb..', '.bccdcb.', 'bccddccb', 'bccccccb', '.bbbbba.', '.....aa.', '......aa'],
  ['.....bb.', '...bbdcb', '..bdbccb', '.bdbbba.', 'bddbba..', 'bcbaa...', '.aa.....'],
  ['...aa...', '...bb...', '..bdbb..', '..bdcb..', '..bdcb..', '..bccb..', '..bbbb..'],
  ['..aaaa..', '..bccb..', '..bdbb..', '..bddb..', '..bbdb..', '..bccb..', '..aaaa..'],
  ['.bbbb...', '...bbba.', '...a.bb.', '..a..bb.', '.a....b.', 'a.......'],
  ['.a....a.', 'a.abba.a', '.abbbba.', 'abdbbdba', 'a.abba.a', 'a.a..a.a'],
  ['...daa..', '....a...', '..abba..', '.abbbba.', 'abdbbdba', 'abccccba', '.abbbba.', '..a..a..'],
  ['..bbbb..', '.babbab.', '.bbccbb.', '..bbbb..', 'bbbbbbbb', 'b.bbbb.b', '..c..c..', '.aa..aa.'],
  ['..bbbb..', '.babbab.', '.bbabbb.', '..baba..', 'aabbbbba', 'b.bbbb.b', '..b..b..', '.aa..aa.'],
];
function rect(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function sprite(c, index, x, y, s, b, d = light, shade = '#70445a') {
  const palette = { a: dark, b, c: shade, d };
  sprites[index].forEach((row, j) =>
    [...row].forEach((key, i) => {
      if (key !== '.') rect(c, x + i * s, y + j * s, s, s, palette[key]);
    }),
  );
}
function item(c, k, x, y, s) {
  const idx = k < 6 ? 0 : k < 11 ? k - 1 : k < 23 ? ((k - 11) % 4) + 1 : 10;
  const color =
    k < 6
      ? colors[k]
      : k < 11
        ? ['#ff9823', '#ee8372', '#e8a04b', '#4abaf6', '#a059e8'][k - 6]
        : k < 23
          ? metal[tier(k) - 1]
          : metal[k - 23];
  sprite(c, idx, x, y, s, color, light, '#536286');
  if (k === 5) rainbow.forEach((v, i) => rect(c, x + i * s, y + 3 * s, s, s * 2, v));
}
export function icon(k) {
  const el = document.createElement('canvas');
  el.width = el.height = 40;
  item(el.getContext('2d'), k, 4, 4, 4);
  return el;
}
function label(c, text, x, y, color = light, size = 13) {
  c.font = 'bold ' + size + 'px Arial';
  c.textAlign = 'center';
  c.lineWidth = 3;
  c.strokeStyle = dark;
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function sky(c, t) {
  const g = c.createLinearGradient(0, -192, 0, 0);
  g.addColorStop(0, '#64c4e5');
  g.addColorStop(0.58, '#ffe2aa');
  g.addColorStop(1, '#ff977a');
  rect(c, 0, -192, 432, 192, g);
  for (const [r, col] of [
    [50, '#fff0a55c'],
    [37, '#ffeca6a8'],
    [26, '#fff6bb'],
  ]) {
    c.beginPath();
    c.arc(310, -113, r, 0, 7);
    c.fillStyle = col;
    c.fill();
  }
  for (let i = 0; i < 6; i++) {
    const x = ((t * 3 + i * 113) % 550) - 100,
      y = -175 + (i % 3) * 27;
    rect(c, x, y, 78, 6, '#fff5dfbf');
    rect(c, x + 18, y - 7, 33, 7, '#fff5dfbf');
  }
  for (let j = 0; j < 3; j++)
    for (let x = 0; x < 432; x += 6) {
      const h =
        Math.round(
          (92 - j * 24 + Math.sin(x / 46 + j * 2) * 22 + 10 * Math.cos(x / 23) + Math.sin(x / 7) * 4) /
            5,
        ) * 5;
      rect(c, x, -h, 6, h, ['#ad91a9', '#626987', '#385669'][j]);
    }
  for (let i = 0; i < 14; i++) {
    const x = i * 34;
    for (let j = 0; j < 4; j++)
      rect(c, x - j * 4, -65 + Math.sin(i) * 12 + j * 10, 9 + j * 8, 18, '#20394b');
  }
  rect(c, 0, -6, 432, 6, '#d7a66a');
  for (const x of [3, 294]) {
    rect(c, x, -83, 134, 9, '#64374a');
    for (let k = 0; k < 2; k++) rect(c, x + 4 + 119 * k, -80, 7, 78, '#9d6047');
    for (let k = 0; k < 7; k++) rect(c, x + k * 19, -92, 19, 17, k % 2 ? light : '#e37251');
    rect(c, x, -23, 134, 19, '#8e4b42');
    rect(c, x, -24, 134, 5, '#efae62');
  }
}
function person(c, x, y, gear, shirt, face, pick, action) {
  c.save();
  c.translate(x, y);
  c.scale(face, 1);
  const cloth = (i, def) => metal[tier(gear[i]) - 1] || def;
  rect(c, -13, -40, 26, 20, dark);
  rect(c, -10, -35, 21, 14, '#ffbc85');
  rect(c, -4, -31, 3, 5, dark);
  rect(c, 7, -31, 3, 5, dark);
  rect(c, -13, -44, 25, 9, cloth(0, '#f89c29'));
  rect(c, -16, -38, 32, 4, cloth(0, '#f89c29'));
  rect(c, 1, -43, 7, 7, light);
  rect(c, -11, -21, 22, 12, cloth(1, shirt));
  rect(c, -14, -19, 6, 10, '#ffab72');
  rect(c, -9, -10, 18, 6, cloth(2, '#354467'));
  for (let i = -1; i <= 1; i += 2) rect(c, i * 6 - 5, -5 + i * action * 2, 10, 5, cloth(3, dark));
  if (pick != null) {
    c.translate(10, -12);
    c.rotate(action * 0.95 - 0.6);
    rect(c, 0, -16, 4, 22, '#b67b53');
    rect(c, -9, -19, 23, 5, metal[pick]);
    rect(c, 11, -16, 4, 6, metal[pick]);
  }
  c.restore();
}
export const shops = ['Quặng', 'Cuốc', 'Đồ mặc', 'Đồ dùng', 'Đổi đồ'],
  npcs = [0, 1, 2, 6, 8];
export function draw(c, { w, p, clock: t, job, fx, lights }, top) {
  c.save();
  c.translate(0, -48 * top);
  rect(c, 0, 0, 432, 5760, '#000');
  if (top < 0) {
    sky(c, t);
    npcs.forEach((n, i) => {
      const x = n * 48 + 24;
      person(
        c,
        x,
        -21 + Math.sin(t * 3 + i) * 2,
        [String(11 + (i % 3) * 4), '-', '17', '-'],
        ['#7dda9c', '#ef7479', '#ac88fd', '#82daed', '#eda771'][i],
        i < 3 ? 1 : -1,
      );
      label(c, shops[i], x, -8, light, 11);
    });
  }
  for (let y = Math.max(top, 0); y < top + 8; y++)
    for (let x = 0; x < 9; x++) {
      const a = { x, y },
        i = cell(x, y),
        type = ore(p.seed, i),
        dug = empty(p, i),
        d = distance(w, a);
      const lit = lights[i];
      if (!lit) continue;
      c.save();
      c.translate(x * 48, y * 48);
      if (!dug) {
        rect(c, 0, 0, 48, 48, '#29263f');
        rect(c, 1, 1, 46, 43, ['#736579', '#56647a', '#674763'][Math.floor(y / 40)]);
        rect(c, 1, 1, 45, 5, '#ffffff25');
        rect(c, 2, 6, 4, 37, '#ffffff11');
        for (let k = 0; k < 9; k++) {
          const u = 4 + ((i * 13 + k * 19) % 34),
            v = 7 + ((i * 7 + k * k * 7) % 31);
          rect(c, u, v, 7, 5, '#24213a58');
          if (type && k % 2 === 0) {
            rect(c, u, v - 2, 7, 6, type === 5 ? rainbow[(k + Math.floor(t * 3)) % 7] : colors[type]);
            rect(c, u, v - 2, 4, 2, light);
          }
        }
        if (!y) {
          rect(c, 0, 0, 48, 5, '#80ae65');
          rect(c, (i % 4) * 8, 3, 17, 6, '#669954');
        }
        if (job?.i === i) {
          c.strokeStyle = dark;
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(24, 23);
          for (let k = 0; k < job.progress * 9; k++) {
            c.lineTo((k * 31) % 48, (k * 17) % 48);
            c.moveTo(24, 23);
          }
          c.stroke();
          // Chips kicked away from the striking edge.
          for (let n = 0; n < 5; n++) {
            const f = (t * 3 + n * 0.2) % 1;
            rect(
              c,
              22 + Math.cos(n * 4) * 17 * f,
              21 - 13 * Math.sin(f * Math.PI) + 12 * f,
              3,
              3,
              n % 2 ? colors[type] : light,
            );
          }
          rect(c, 3, 39, 42, 5, dark);
          rect(c, 3, 39, 42 * job.progress, 5, '#ffcd54');
        }
      } else {
        rect(c, 0, 0, 48, 48, '#403651');
        rect(c, 3, 6, 30, 4, '#37304c');
        if (i in p.dug) {
          for (let h = 0; h < 3; h++) rect(c, 12, 6 + h * 16, 24, 3, '#866452');
          for (const u of [11, 34]) rect(c, u, 0, 3, 48, '#98705a');
        }
      }
      if (y > 0 || lit > 1) {
        rect(
          c,
          0,
          0,
          48,
          48,
          ['', '#08051b85', '#19122a60', '#fe883015', '#ffb6412a', '#ffc65a49'][lit],
        );
      }
      if (d === 1) {
        c.strokeStyle = '#ffdd87';
        c.lineWidth = 2;
        c.strokeRect(2, 2, 44, 44);
      }
      c.restore();
    }
  for (const a of w.torches) {
    if (a.y < top || a.y >= top + 8) continue;
    const x = a.x * 48 + 6,
      y = a.y * 48 + 22;
    const glow = c.createRadialGradient(x, y, 0, x, y, 19);
    glow.addColorStop(0, '#ffce5a');
    glow.addColorStop(1, '#ff8d2200');
    rect(c, a.x * 48, a.y * 48, 48, 48, glow);
    rect(c, x, y, 4, 21, '#bb653f');
    rect(c, x - 3, y - 6, 10, 11, '#ff8c21');
    rect(c, x, y - 9 + Math.sin(t * 14) * 3, 5, 11, '#fff184');
    for (let i = 0; i < 3; i++)
      rect(c, x + Math.sin(t * 7 + i) * 4, y - ((i * 6 + t * 15) % 19), 2, 2, light);
  }
  for (const m of w.mobs) {
    if (m.hp <= 0 || m.y < top || m.y >= top + 8) continue;
    if (!lights[cell(m.x, m.y)]) continue;
    const x = m.x * 48,
      y = m.y * 48;
    sprite(
      c,
      11 + m.type,
      x + 4,
      y + 7 + 3 * Math.sin(t * 6),
      5,
      m.hit > 0 || (m.fuse && Math.sin(t * 16) > 0)
        ? light
        : ['#bd6ddd', '#ff5757', '#78c552', '#e4d9c7'][m.type],
      '#ffcb52',
    );
    rect(c, x + 3, y, 42, 4, dark);
    rect(c, x + 3, y, (42 * m.hp) / m.max, 4, '#fe5672');
    if (m.fuse) {
      label(c, '💥 ' + Math.ceil(m.fuse), x + 24, y - 5);
      c.beginPath();
      c.arc(x + 24, y + 24, 144, 0, 7);
      c.fillStyle = '#ff401630';
      c.fill();
    }
  }
  const travel = (w.travel || 0) / 0.14;
  const x = (w.x - (w.dx || 0) * travel) * 48 + 24,
    y = (w.y - (w.dy || 0) * travel) * 48 + 47 - (w.jump ? Math.sin(travel * Math.PI) * 9 : 0);
  person(
    c,
    x,
    y,
    p.gear,
    '#2ab3b2',
    w.face,
    p.pick,
    job || w.cd > 0 ? Math.sin(t * 18) : w.step > 0 ? Math.sin(t * 20) : 0,
  );
  if (w.hit > 0 || w.poison > 0) rect(c, x - 16, y - 45, 32, 45, w.hit > 0 ? '#ff454575' : '#7bff5350');
  c.font = 'bold 13px Arial';
  const a = c.measureText(p.name).width / 2 + 4;
  label(c, p.name, Math.max(a, Math.min(432 - a, x)), y - 50, '#ffea95');
  for (const f of fx) {
    const v = 1 - f.life / f.total,
      X = 48 * (0.5 + f.x + v * f.dx),
      Y = 48 * (0.5 + f.y + v * f.dy);
    c.globalAlpha = Math.min(1, 2 * (1 - v));
    if (f.label) label(c, f.label, X, Y - (f.kind === 'text' ? 45 * v : 0), f.color, 17);
    else
      for (let j = 0; j < 18; j++) {
        const r = v * (f.kind === 'blast' ? 155 : 55);
        rect(
          c,
          X + r * Math.cos(j * 7),
          Y + r * Math.sin(j * 7) + 19 * v * v,
          7,
          7,
          j % 2 ? f.color : light,
        );
      }
  }
  c.restore();
}
