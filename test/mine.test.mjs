import { mineStore } from '../public/mine-store.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  epoch,
  terrain,
  ore,
  seenCave,
  cave,
  start,
  stats,
  apply,
  validChat,
  validName,
} from '../public/mine-core.js';
import { scene, world, lightMap } from '../public/mine-world.js';

test('Each board has 6500 solids, 260 open cells and an unbreakable floor', () => {
  for (const seed of [0, 3, 18, 281, 9999]) {
    const freq = Array(8).fill(0);
    for (let i = 0; i < 6800; i++) freq[ore(seed, i) + 1]++;
    assert.equal(freq[0], 260);
    assert.equal(freq[7], 40);
    assert.ok(freq[6] <= 1);
    for (const [type, floor] of [
      [3, 130],
      [4, 150],
      [5, 162],
    ])
      for (let i = 0; i < 40 * (floor - 1); i++) assert.notEqual(ore(seed, i), type);
    assert.throws(() => apply({ ...start('An', seed, 0), pick: 2 }, 'dig', 6760, 100));
  }
});
test('Unvisited caves stay behind stone until mining reaches a true edge', () => {
  const p = start('An', 0, 0),
    at = cave(0, 0);
  assert.equal(seenCave(p, at), false);
  p.dug[at - 1] = true;
  assert.equal(seenCave(p, at), false);
  p.dug[at - 40] = true;
  assert.equal(seenCave(p, at + 124), true);
});
test('Rainbow is optional and sells for 3000 coins', () => {
  const p = { ...start('An', 4, 0), pick: 2 };
  assert.equal(ore(4, 6441), 5);
  assert.equal(apply(apply(p, 'dig', 6441, 0), 'sell', 5, 1).coins, 3000);
  assert.ok(!Array.from({ length: 6760 }, (_, i) => ore(1, i)).includes(5));
});
test('Room and time isolate terrain and a new epoch returns everybody to camp', () => {
  const round = epoch(1199999);
  const a = terrain('1', round, [{ round, dug: { 4: true }, torches: { 4: true } }]);
  const p = { ...start('An', 1, 0), ...a };
  const g = world(
    p,
    null,
    () => {},
    () => {},
    () => {},
  );
  g.move(0, 1);
  assert.equal(g.view.w.y, 0);
  const b = terrain('1', epoch(1200000), [a]);
  assert.deepEqual(b.dug, {});
  assert.deepEqual(b.torches, {});
  assert.notEqual(a.seed, terrain('2', round).seed);
  g.update({ ...p, ...b });
  assert.equal(g.view.w.y, -1);
});
test('Inventory, tools, gear, effect duration and caps', () => {
  let p = { ...start('An', 4, 0), coins: 500000 };
  const dig = (t) => Array.from({ length: 6760 }, (_, i) => i).find((i) => ore(p.seed, i) === t);
  const act = (op, k) => (p = apply(p, op, k, 1000));
  assert.throws(() => act('dig', dig(2)));
  act('pick', 1);
  act('dig', dig(3));
  assert.throws(() => act('dig', dig(4)));
  act('pick', 2);
  assert.throws(() => act('pick', 2));
  for (let k = 19; k <= 22; k++) {
    act('buy', k);
    act('wear', k);
  }
  assert.deepEqual(stats(p), { hp: 650, bonus: 12, speed: 2.24, energy: false });
  act('wear', 19);
  assert.equal(stats(p).hp, 500);
  act('buy', 10);
  act('use', 10);
  assert.equal(stats(p, 60999).speed, 2.64);
  assert.equal(stats(p, 61000).energy, false);
  for (let i = 6; i < 9; i++) act('buy', i);
  assert.throws(() => act('buy', 9));
  for (let i = 0; i < 12; i++) act('slot', 0);
  assert.throws(() => act('slot', 0));
});
test('Name and chat validation', () => {
  for (const n of ['An1', 'a'.repeat(16), 'Địt mẹ', 'Con cặc', '<img>'])
    assert.equal(validName(n), false);
  assert.ok(validName('Mây Trắng'));
  for (const n of ['x'.repeat(101), 'a.vn', 'http://abc', 'www', 'a@b.com', '<img>'])
    assert.equal(validChat(n), false);
  assert.ok(validChat('Xin chào các bạn!'));
});
test('Poison ticks five times, bomb has four seconds of warning, survival meters stack', () => {
  const p = start('An', 1, 0),
    w = scene(p);
  w.y = 0;
  w.x = 0;
  p.dug = { 0: true, 1: true, 2: true };
  w.mobs = [{ x: 2, y: 0, type: 0, hp: 400, step: 12, cd: 20, cast: 0, hit: 0, fuse: 0 }];
  const g = world(
    p,
    w,
    () => {},
    () => {},
    () => {},
  );
  for (let i = 0; i < 51; i++) g.tick(0.1);
  assert.equal(w.hp, 450);
  Object.assign(w.mobs[0], { type: 1, cast: 0 });
  g.tick(0.1);
  assert.equal(w.mobs[0].fuse, 4);
  for (let i = 0; i < 41; i++) g.tick(0.1);
  assert.equal(w.hp, 250);
  w.food = w.water = 0;
  g.tick(1);
  assert.equal(w.hp, 100);
});
test('Movement cannot break blocks, darkness hides the next ore, torches stop at rock', async () => {
  const p = start('An', 4, 0),
    w = scene(p);
  w.mobs = [];
  const g = world(
    p,
    w,
    () => {},
    () => {},
    async (op, i) => {
      Object.assign(p, apply(p, op, i, 500));
      g.update(p);
    },
  );
  g.move(0, 1);
  assert.equal(g.view.job, null);
  assert.equal(w.y, -1);
  g.dig(4, 0);
  g.tick(0.5);
  await Promise.resolve();
  assert.equal(w.food, 99.6);
  g.move(0, 1);
  assert.equal(w.y, 0);
  assert.equal(g.view.lights[44], 100);
  assert.equal(g.view.lights[84], 0);
  await g.place();
  assert.equal(p.starter, 19);
  await g.place();
  assert.equal(p.starter, 19);
  g.dig(4, 1);
  g.tick(0.5);
  await Promise.resolve();
  g.move(0, 1);
  await g.place();
  assert.deepEqual(p.torches, { 4: true, 44: true });
  assert.equal(p.starter, 18);
  g.attack();
  assert.ok(Math.abs(w.food - 99.08) < 0.0001);
});
test('Daylight fades along shafts and more quickly around bends. Torches reach four steps.', () => {
  const p = start('An', 4, 0);
  for (let j = 0; j <= 120; j++) p.dug[40 * j] = true;
  for (let j = 0; j <= 10; j++) p.dug[4800 + j] = true;
  const light = lightMap(p);
  assert.ok(light[40] > light[120] && light[120] > light[1 + 40]);
  const lit = lightMap({ ...p, torches: { 4800: true } });
  assert.equal(lit[4804], 20);
  assert.equal(lit[4805], 0);
  let n = { ...p, coins: 20 };
  for (let j = 0; j < 20; j++) n = apply(n, 'torch', j * 40, 0);
  assert.throws(() => apply(n, 'torch', 800, 0), /hết đuốc/);
  n = apply(n, 'buy', 6, 0);
  n = apply(n, 'torch', 800, 0);
  assert.equal(n.bag[6], undefined);
});

test('room heartbeat tolerates an unresolved server timestamp and keeps updating', async t => {
  t.mock.timers.enable({apis:['setInterval']});
  let updates = 0;
  const errors = [];
  const sdk = {
    doc: () => ({}), collection: () => ({}), where: () => ({}), query: () => ({}),
    FieldPath: class {}, Timestamp: {fromMillis: value => value},
    serverTimestamp: () => null, onSnapshot: () => () => {},
    updateDoc: async () => { updates++; },
    getDocFromServer: async () => ({data: () => ({members:{me:null}})})
  };
  const store = mineStore({sdk,uid:'me'});
  const stop = store.listen(() => {}, error => errors.push(error));
  for (let i = 0; i < 3; i++) {
    t.mock.timers.tick(35000);
    await new Promise(resolve => setImmediate(resolve));
  }
  stop();
  assert.equal(updates,3);
  assert.deepEqual(errors,[]);
  assert.deepEqual(store.active({me:null,other:{toMillis:Date.now}}),['other']);
});
