import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ore, start, stats, apply, validChat, validName } from '../public/mine-core.js';
import { scene, world } from '../public/mine-world.js';

test('Each board has the exact quotas, 80 open cells and one completion reward', () => {
  for (const seed of [0, 3, 18, 281, 9999]) {
    let p = { ...start('An', seed, 0), pick: 2 };
    for (let i = 0; i < 1080; i++) if (ore(seed, i) >= 0) p = apply(p, 'dig', i, 0);
    assert.deepEqual(p.bag, { 0: 800, 1: 80, 2: 60, 3: 35, 4: 20, 5: 5 });
    assert.equal(p.round, 2);
    assert.equal(p.coins, 20);
    assert.deepEqual(p.dug, {});
    p = apply(p, 'sell', 0, 0);
    assert.equal(p.coins, 286);
    assert.equal(p.bag[0], 2);
  }
});
test('Inventory, tools, gear, effect duration and caps', () => {
  let p = { ...start('An', 4, 0), coins: 500000 };
  const dig = (t) => Array.from({ length: 1080 }, (_, i) => i).find((i) => ore(p.seed, i) === t);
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
  g.dig(4, 1);
  assert.equal(g.view.job, null);
  assert.equal(g.view.lights[13], 0);
  g.portable();
  assert.ok(g.view.lights[13]);
  assert.equal(g.view.lights[22], 0);
  g.dig(4, 1);
  g.tick(0.5);
  await Promise.resolve();
  assert.ok(g.view.lights[22]);
  g.move(0, 1);
  g.portable();
  assert.equal(w.torches.length, 1);
  assert.equal(w.torches[0].y, 1);
  g.attack();
  assert.ok(Math.abs(w.food - 99.08) < 0.0001);
});
