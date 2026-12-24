import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_TOTAL_LAYERS,
  applyGateToStack,
  clampPlayerX,
  computeStackHeightCm,
  computeStackScore,
  evaluateServing,
  generateLevel,
  trimStackByObstacle,
} from './rules';

test('applyGateToStack multiplies, adds, subtracts, divides, and cleans properly', () => {
  const base = ['patty', 'cheese', 'lettuce'] as const;
  const doubled = applyGateToStack([...base], { kind: 'multiply', value: 2 });
  assert.equal(doubled.length, 6);
  assert.deepEqual(doubled.slice(0, 3), [...base]);

  const added = applyGateToStack([...base], { kind: 'add', value: 2 });
  assert.equal(added.length, 5);

  const subbed = applyGateToStack([...base], { kind: 'subtract', value: 2 });
  assert.equal(subbed.length, 1);

  const halved = applyGateToStack(['patty', 'cheese', 'lettuce', 'tomato', 'egg'], {
    kind: 'divide',
    value: 2,
  });
  assert.equal(halved.length, 2);

  const withPoop = applyGateToStack([...base], {
    kind: 'topping',
    value: 2,
    ingredient: 'poop',
  });
  assert.equal(withPoop.length, 5);
  const cleaned = applyGateToStack(withPoop, { kind: 'clean', value: 0 });
  assert.deepEqual(cleaned, [...base]);

  // Empty stack hitting x2 still rewards starter layers
  const boosted = applyGateToStack([], { kind: 'multiply', value: 2 });
  assert.equal(boosted.length, 2);

  // Huge stack respects MAX_TOTAL_LAYERS cap
  const huge = Array.from({ length: 80 }, () => 'patty' as const);
  assert.equal(applyGateToStack(huge, { kind: 'multiply', value: 3 }).length, MAX_TOTAL_LAYERS);
});

test('trimStackByObstacle removes from top of stack and reports dropped layers', () => {
  const res = trimStackByObstacle(['patty', 'cheese', 'tomato', 'chili'], 2);
  assert.deepEqual(res.remaining, ['patty', 'cheese']);
  assert.deepEqual(res.dropped, ['tomato', 'chili']);

  const empty = trimStackByObstacle(['patty'], 5);
  assert.equal(empty.remaining.length, 0);
  assert.deepEqual(empty.dropped, ['patty']);
});

test('evaluateServing handles delicious, spicy, gross, and tiny verdicts', () => {
  const delicious = evaluateServing(
    Array.from({ length: 12 }, () => 'patty' as const),
    'ayah',
  );
  assert.equal(delicious.verdict, 'delicious');
  assert.equal(delicious.stars, 3);
  assert.ok(delicious.score > 200);
  assert.ok(delicious.heightCm > 50);

  const spicy = evaluateServing(['patty', 'cheese', 'chili', 'chili', 'lettuce'], 'ayah');
  assert.equal(spicy.verdict, 'spicy');
  assert.equal(spicy.spicyCount, 2);
  assert.ok(spicy.score > computeStackScore(['patty', 'cheese', 'lettuce']));

  const gross = evaluateServing(['patty', 'cheese', 'poop', 'lettuce', 'tomato'], 'ibu');
  assert.equal(gross.verdict, 'gross');
  assert.equal(gross.stars, 1);
  assert.equal(gross.grossCount, 1);
  assert.match(gross.reactionLine, /Ibu/);

  const tiny = evaluateServing([], 'ibu');
  assert.equal(tiny.verdict, 'tiny');
  assert.equal(tiny.stars, 1);
});

test('computeStackHeightCm grows monotonically with layers', () => {
  const h0 = computeStackHeightCm([]);
  const h1 = computeStackHeightCm(['patty']);
  const h2 = computeStackHeightCm(['patty', 'cheese', 'tomato']);
  assert.ok(h0 < h1 && h1 < h2);
});

test('generateLevel creates deterministic, safe-opening, escalating levels', () => {
  const l1a = generateLevel(1, 'auto');
  const l1b = generateLevel(1, 'auto');
  assert.deepEqual(l1a, l1b);
  assert.equal(l1a.customer, 'ayah');
  assert.ok(l1a.trackLength >= 200, `expected long track >= 200m, got ${l1a.trackLength}`);
  assert.ok(l1a.speed <= 9, `expected calm speed <= 9, got ${l1a.speed}`);

  const l2 = generateLevel(2, 'auto');
  assert.equal(l2.customer, 'ibu');
  assert.ok(l2.trackLength > l1a.trackLength);
  assert.ok(l2.speed > l1a.speed);

  const l3 = generateLevel(3, 'auto');
  assert.equal(l3.customer, 'jalu');
  const l4 = generateLevel(4, 'auto');
  assert.equal(l4.customer, 'jais');
  const l5 = generateLevel(5, 'auto');
  assert.equal(l5.customer, 'ayah');

  assert.equal(generateLevel(1, 'jalu').customer, 'jalu');
  assert.equal(generateLevel(1, 'jais').customer, 'jais');

  const jaluRes = evaluateServing(Array.from({ length: 12 }, () => 'patty' as const), 'jalu');
  assert.match(jaluRes.reactionLine, /Jalu/);
  const jaisRes = evaluateServing(['patty', 'cheese', 'chili', 'chili', 'lettuce'], 'jais');
  assert.match(jaisRes.reactionLine, /Jais/);

  // Opening 15m has zero obstacles so idle players survive the start cleanly
  for (const obs of l1a.obstacles) {
    assert.ok(obs.z > 15, `expected obstacle z > 15, got ${obs.z}`);
  }
  assert.ok(l1a.gates.length >= 2);
  assert.ok(l1a.pickups.length >= 6);
  // All pickups stay within clamp range
  for (const p of l1a.pickups) {
    assert.equal(p.x, clampPlayerX(p.x));
  }
});
