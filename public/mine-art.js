import { colors, ore, revealed, tier } from './mine-core.js?v=10';
import { distance, cell } from './mine-world.js?v=10';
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
function sky(c, t, left) {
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
    const x = ((t * 3 + i * 113 + 550 - left * 2) % 550) - 100,
      y = -175 + (i % 3) * 27;
    rect(c, x, y, 78, 6, '#fff5dfbf');
    rect(c, x + 18, y - 7, 33, 7, '#fff5dfbf');
  }
  for (let j = 0; j < 3; j++)
    for (let x = 0; x < 432; x += 6) {
      const h =
        Math.round(
          (92 -
            j * 24 +
            Math.sin((x + left * 4) / 46 + j * 2) * 22 +
            10 * Math.cos(x / 23) +
            Math.sin(x / 7) * 4) /
            5,
        ) * 5;
      rect(c, x, -h, 6, h, ['#ad91a9', '#626987', '#385669'][j]);
    }
  for (let i = 0; i < 14; i++) {
    const x = i * 34 - ((left * 11) % 34);
    for (let j = 0; j < 4; j++)
      rect(c, x - j * 4, -65 + Math.sin(i) * 12 + j * 10, 9 + j * 8, 18, '#20394b');
  }
  rect(c, 0, -6, 432, 6, '#d7a66a');
}
// Layered pixel figures. The hat, jacket, trousers and boots take their own material colour.
function person(c, x, y, gear, shirt, face, pick, stride, swing, t, npc = -1) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(face, 1);
  const cloth = (i, def) => metal[tier(gear[i]) - 1] || def;
  const hat = cloth(0, npc < 0 ? '#ffae32' : shirt);
  const skin = ['#ffbb89', '#db886b', '#ffe1ae', '#c88064', '#ffbd8f'][npc] || '#ffc08c';
  const hair = ['#883e36', '#512e3b', '#623878', '#2a233c', '#e7debc'][npc] || '#6a3740';
  const r = (...a) => rect(c, ...a);
  r(-15, -3, 30, 4, '#10132d66');
  for (const side of [-1, 1]) {
    const x = side * 5 + side * stride * 4,
      y = -10 - Math.max(0, side * stride) * 4;
    r(x - 5, y, 10, 10, dark);
    r(x - 3, y, 6, 6, cloth(2, '#454b78'));
    r(x - 4, y + 5, 11, 5, dark);
    r(x - 3, y + 5, 8, 3, cloth(3, '#98523b'));
    r(x + 2, y + 5, 3, 2, '#ffcf81');
  }
  c.translate(0, -Math.round(Math.abs(stride) * 2 + Math.sin(t * 3)));
  // Rucksack, jacket, brass belt and scarf
  r(-15, -21, 12, 15, dark);
  r(-13, -19, 9, 10, '#955047');
  r(-13, -18, 7, 3, '#d99655');
  r(-10, -24, 21, 16, dark);
  r(-8, -22, 17, 11, cloth(1, shirt));
  r(-8, -15, 16, 3, '#2a224957');
  r(1, -13, 5, 4, '#ffe491');
  r(2, -18, 2, 4, light);
  r(-15, -23, 23, 4, '#c54245');
  r(-12, -22, 17, 2, '#ff7a4b');
  // Face, hair, cheeks and blinking eyes
  r(-12, -37, 26, 15, dark);
  r(-9, -35, 21, 13, hair);
  r(-6, -34, 18, 11, skin);
  r(-10, -31, 5, 6, skin);
  r(-8, -35, 6, 6, hair);
  r(-4, -35, 5, 3, hair);
  for (const i of [0, 9]) {
    r(i, -31, 3, (t + npc + 2) % 4 < 0.14 ? 1 : 5, dark);
    r(i - 2, -26, 3, 2, '#ee826b');
  }
  if (npc === 1 || npc === 4) {
    r(-5, -26, 17, 5, hair);
    r(1, -23, 8, 4, hair);
    r(4, -25, 3, 1, dark);
  }
  if (npc === 2 || npc === 3) {
    r(-15, -37, 8, 18, hair);
    r(-16, -24, 7, 4, shirt);
  }
  r(-10, -46, 20, 4, dark);
  r(-13, -43, 26, 9, dark);
  r(-14, -38, 31, 5, dark);
  r(-9, -44, 18, 4, hat);
  r(-11, -41, 22, 6, hat);
  r(-12, -37, 27, 2, hat);
  r(-7, -43, 8, 2, '#fffac489');
  if (npc < 0) {
    r(1, -44, 10, 10, '#57425b');
    r(3, -43, 6, 7, '#ffe384');
    r(4, -42, 4, 4, '#ffffe8');
  } else {
    r(-10, -39, 21, 2, light);
    r(-6, -46, 4, 6, shirt);
  }
  c.translate(-3, -17);
  c.rotate(swing * 1.5 + 0.6 + stride * 0.25);
  r(-4, -2, 10, 9, dark);
  r(-2, -1, 6, 5, shirt);
  r(3, 1, 8, 6, dark);
  r(4, 2, 6, 4, skin);
  if (pick != null) {
    r(8, -14, 5, 25, dark);
    r(9, -13, 3, 22, '#bf7644');
    r(7, 2, 6, 4, '#ffc685');
    r(-1, -17, 24, 6, dark);
    r(19, -16, 6, 10, dark);
    r(0, -16, 22, 4, metal[pick]);
    r(20, -14, 4, 6, metal[pick]);
    r(2, -16, 17, 1, light);
  }
  c.restore();
}
export const shops = ['Quặng', 'Cuốc', 'Đồ mặc', 'Đồ dùng', 'Đổi đồ'],
  npcs = [2, 11, 19, 28, 37];
const stalls = ['#4cc9a4', '#f27755', '#b792ff', '#65c8ed', '#f0ad4e'];
function stall(c, n, i, t) {
  const x = 48 * n + 24,
    color = stalls[i];
  rect(c, x - 42, -77, 84, 72, '#502c42');
  rect(c, x - 38, -75, 76, 65, '#38293e');
  for (const side of [-1, 1]) {
    rect(c, x + side * 39 - 3, -78, 6, 78, '#b76c47');
    rect(c, x + side * 39 - 2, -76, 2, 76, '#eb9958');
    rect(c, x + side * 31 - 3, -67, 6, 10, '#ffbd55');
    rect(c, x + side * 31 - 2, -65, 4, 6, light);
  }
  for (let j = 0; j < 9; j++) {
    const u = x - 45 + j * 10;
    rect(c, u, -90, 10, 18, j % 2 ? light : color);
    rect(c, u + 1, -72, 8, 3, j % 2 ? light : color);
    rect(c, u, -77, 10, 5, '#53183930');
  }
  person(c, x, -14, [], color, i % 2 ? -1 : 1, null, 0, 0, t + i, i);
  rect(c, x - 42, -18, 84, 18, '#784042');
  rect(c, x - 43, -18, 86, 4, '#f5ad5d');
  item(c, [3, 24, 19, 8, 4][i], x - 33, -34, 2);
  label(c, shops[i], x, -3, light, 12);
}
function monster(c, m, x, y, t) {
  const blink = m.hit > 0 || (m.fuse && Math.sin(t * 16) > 0);
  const color = blink ? light : ['#b152d5', '#df4956', '#89c553', '#e2dbbe'][m.type];
  const bob = Math.sin(t * 6 + m.type) * 2;
  c.save();
  c.translate(Math.round(x + 24), Math.round(y + 26 + bob));
  const r = (...a) => rect(c, ...a);
  if (m.type === 0) {
    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++) {
        r(s * 13 - 4, j * 6 - 8, 9, 4, color);
        r(s * (17 + j) - 2, j * 6 - 7 + Math.sin(t * 13 + j) * 2, 4, 10, '#893bb0');
      }
    r(-14, -10, 28, 22, dark);
    r(-11, -9, 22, 16, color);
    r(-10, -5, 20, 9, '#452153');
    for (const i of [-9, -4, 2, 7]) r(i, -4, 3, 5, '#ff7b44');
    for (const i of [-7, 5]) r(i, 4, 3, 6, light);
  } else if (m.type === 1) {
    r(-6, -18, 12, 6, dark);
    r(0, -22, 4, 7, '#cf874d');
    r(0, -24, 6, 5, '#fff19b');
    for (const [w, h, col] of [
      [32, 23, dark],
      [24, 31, dark],
      [28, 19, color],
      [20, 27, color],
    ])
      r(-w / 2, 2 - h / 2, w, h, col);
    r(-12, -4, 24, 10, '#411c3b');
    r(-7, -3, 4, 6, '#ffcb53');
    r(4, -3, 4, 6, '#ffcb53');
    r(-7, -10, 6, 3, light);
    r(-12, 15, 9, 5, dark);
    r(5, 15, 9, 5, dark);
  } else {
    const sk = m.type === 3;
    r(-12, -19, 24, 19, dark);
    r(-10, -17, 20, 16, color);
    r(-7, -2, 14, 5, color);
    for (const i of [-7, 3]) {
      r(i, -12, 6, 6, dark);
      r(i + 1, -11, 2, 3, sk ? '#ffad51' : '#ff425b');
      r(i, 10, 5, 10 + Math.sin(t * 8 + i) * 2, color);
      r(i * 2, 1, 5, 11, color);
    }
    r(-5, -4, 10, 3, dark);
    r(-9, 2, 18, 11, sk ? dark : '#536299');
    if (sk) {
      for (let j = 0; j < 3; j++) r(-7, 3 + 4 * j, 14, 2, color);
      r(15, -5, 3, 22, '#d7884d');
      r(18, 0, 3, 12, '#ffd37b');
      r(8, 5, 15, 2, light);
    } else {
      r(-10, -18, 20, 5, '#476736');
      r(-9, 10, 18, 4, '#4b355d');
      r(2, -3, 3, 3, light);
    }
  }
  c.restore();
}
export function draw(c, { w, p, clock: t, job, fx, lights }, top, left, peers, detail) {
  c.save();
  rect(c, 0, 0, 432, 384, '#1c1c35');
  c.translate(0, -48 * top);
  if (top < 0) sky(c, t, left);
  c.translate(-48 * left, 0);
  if (top < 0 && detail) {
    for (let j = Math.floor(left); j < left + 10; j++) {
      const x = j * 48;
      if (j % 3 === 0) {
        rect(c, x, -26, 6, 21, '#73444a');
        rect(c, x, -26, 6, 4, '#ffa668');
      }
      rect(c, x, -19, 48, 4, '#976353');
      rect(c, x, -19, 48, 1, '#ffba75');
      for (let k = 0; k < 6; k++)
        rect(c, x + 3 + k * 4, -8 - ((j * k) % 7), 3, 6, k % 2 ? '#73ae69' : '#52936c');
      if (j % 2 === 0) rect(c, x + 10, -14, 4, 4, '#fff1a5');
    }
  }
  if (top < 0)
    npcs.forEach((n, i) => {
      if (n >= left - 1 && n <= left + 9) stall(c, n, i, t);
    });
  for (let y = Math.max(Math.floor(top), 0); y < Math.ceil(top + 8); y++)
    for (let x = Math.floor(left); x < Math.ceil(left + 9); x++) {
      const a = { x, y },
        i = cell(x, y),
        dug = revealed(p, i),
        d = distance(w, a);
      const exposed =
        y === 0 ||
        i - 40 in p.dug ||
        i + 40 in p.dug ||
        (x > 0 && i - 1 in p.dug) ||
        (x < 39 && i + 1 in p.dug) ||
        d === 1;
      const type = exposed ? ore(p.seed, i) : 0;
      const lit = lights[i];
      c.save();
      c.translate(x * 48, y * 48);
      if (y === 169) {
        rect(c, 0, 0, 48, 48, '#15172d');
        for (let j = 0; j < 4; j++)
          for (let k = 0; k < 2; k++) {
            rect(c, 24 * k + 1, j * 12 + 1, 22, 10, '#444568');
            rect(c, 24 * k + 1, j * 12 + 1, 20, 2, '#70708f');
          }
        rect(c, 3, 2, 42, 5, '#87524b');
        for (let k = 0; k < 5; k++) rect(c, 4 + k * 9, 2, 4, 5, '#f4b356');
      } else if (!dug) {
        rect(c, 0, 0, 48, 48, '#29263f');
        rect(
          c,
          1,
          1,
          46,
          43,
          ['#807183', '#56647a', '#674763', '#555175', '#744648'][Math.floor(y / 40)],
        );
        rect(c, 1, 1, 45, 5, '#ffffff25');
        rect(c, 2, 6, 4, 37, '#ffffff11');
        for (let k = 0; k < (detail ? 9 : 4); k++) {
          const u = 4 + ((i * 13 + k * 19) % 34),
            v = 7 + ((i * 7 + k * k * 7) % 31);
          rect(c, u, v, 7, 5, '#24213a58');
          if (type && k % 2 === 0) {
            rect(c, u, v - 2, 7, 6, type === 5 ? rainbow[(k + Math.floor(t * 3)) % 7] : colors[type]);
            rect(c, u, v - 2, 4, 2, light);
          }
        }
        if (type === 0 && y > 0 && detail) {
          rect(c, 4, 41, 39, 2, '#40344f55');
          rect(c, 40, 8, 3, 12, '#ffffff12');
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
      rect(c, 0, 0, 48, 48, 'rgba(10,9,34,' + (0.72 - 0.0069 * lit) + ')');
      if (lit > 0 && !dug && exposed && type > 0 && detail) {
        const z = Math.sin(t * 3 + i) * 3;
        if (z > 0) {
          rect(c, 18 - z, 12, z * 2, 1, light);
          rect(c, 18, 12 - z, 1, z * 2, light);
        }
      }
      if (d === 1) {
        c.strokeStyle = '#ffdd87';
        c.lineWidth = 2;
        c.strokeRect(2, 2, 44, 44);
      }
      c.restore();
    }
  for (let row = Math.max(0, Math.floor(top)); row < top + 8; row++)
    for (let col = Math.floor(left); col < left + 9; col++) {
      if (!p.torches?.[cell(col, row)]) continue;
      const a = { x: col, y: row };

      const x = a.x * 48 + 6,
        y = a.y * 48 + 22;
      if (detail) {
        const glow = c.createRadialGradient(x, y, 0, x, y, 44);
        glow.addColorStop(0, '#ffce5a');
        glow.addColorStop(1, '#ff8d2200');
        rect(c, x - 44, y - 44, 88, 88, glow);
      }
      rect(c, x, y, 4, 21, '#bb653f');
      rect(c, x - 3, y - 6, 10, 11, '#ff8c21');
      rect(c, x, y - 9 + Math.sin(t * 14) * 3, 5, 11, '#fff184');
      for (let i = 0; i < 3; i++)
        rect(c, x + Math.sin(t * 7 + i) * 4, y - ((i * 6 + t * 15) % 19), 2, 2, light);
    }
  for (const m of w.mobs) {
    if (m.hp <= 0 || m.y < top || m.y >= top + 8) continue;
    const at = cell(m.x, m.y);
    if (m.y >= 0 && !revealed(p, at)) continue;
    if (!lights[cell(m.x, m.y)] && distance(w, m) > 4) continue;
    const v = (m.travel || 0) / 0.16;
    const x = (m.x - v * (m.dx || 0)) * 48,
      y = (m.y - v * (m.dy || 0)) * 48;
    monster(c, m, x, y, t);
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
  for (const peer of peers) {
    if (
      peer.round !== p.round ||
      peer.x < left - 1 ||
      peer.x > left + 9 ||
      peer.y < top ||
      peer.y >= top + 8
    )
      continue;
    const f = Math.max(0, 1 - (performance.now() - peer.moved) / 350);
    const x = (peer.x - peer.dx * f) * 48 + 24,
      y = (peer.y - peer.dy * f) * 48 + 47;
    if (peer.x === w.x && peer.y === w.y) {
      label(c, '+' + peer.count, x, y - 68, '#b4f5ff', 11);
      continue;
    }
    c.globalAlpha = 0.9;
    person(c, x, y, [], '#a487fc', peer.face, 0, f * Math.sin(t * 18), 0, t);
    label(c, peer.count === 1 ? peer.name : peer.count + ' thợ mỏ', x, y - 54, '#b4f5ff', 11);
    c.globalAlpha = 1;
  }
  const travel = (w.travel || 0) / 0.21;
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
    Math.sin(travel * 2 * Math.PI),
    job ? Math.sin(t * 18) * 0.8 : w.cd > 0 ? Math.sin(w.cd * 12) : 0,
    t,
  );
  if (w.hit > 0 || w.poison > 0) rect(c, x - 16, y - 45, 32, 45, w.hit > 0 ? '#ff454575' : '#7bff5350');
  c.font = 'bold 13px Arial';
  const a = c.measureText(p.name).width / 2 + 4;
  label(c, p.name, Math.max(48 * left + a, Math.min(48 * left + 432 - a, x)), y - 53, '#ffea95');
  for (const f of fx) {
    const v = 1 - f.life / f.total,
      X = 48 * (0.5 + f.x + v * f.dx),
      Y = 48 * (0.5 + f.y + v * f.dy);
    c.globalAlpha = Math.min(1, 2 * (1 - v));
    if (f.kind === 'slash') {
      c.save();
      c.translate(48 * (f.x + 0.5), 48 * (f.y + 0.5));
      c.scale(f.dx, 1);
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.lineWidth = 5 - i;
        c.strokeStyle = [light, '#ffa349', '#ffcd584d'][i];
        c.arc(0, 0, 38 + v * 8 - i * 6, -1.7 + v * 1.6, -1.5 + v * 3.3);
        c.stroke();
      }
      c.restore();
    } else if (f.label) label(c, f.label, X, Y - (f.kind === 'text' ? 45 * v : 0), f.color, 17);
    else
      for (let j = 0; j < (detail ? 18 : 6); j++) {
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
  if (w.hit > 0) {
    const glow = c.createRadialGradient(216, 192, 85, 216, 192, 265);
    glow.addColorStop(0, '#ff233800');
    glow.addColorStop(1, 'rgba(255,50,54,' + w.hit * 3 + ')');
    rect(c, 0, 0, 432, 384, glow);
  }
}
