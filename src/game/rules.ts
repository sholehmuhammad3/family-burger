import {
  CUSTOMERS,
  CUSTOMER_IDS,
  type CustomerId,
  type GateSpec,
  type IngredientKind,
  type IngredientMeta,
  type LevelData,
  type ObstacleSpec,
  type PickupSpec,
  type StackSummary,
  type VerdictType,
} from './types';

export const TRACK_WIDTH = 6.4;
export const PLAYER_HALF_WIDTH = 0.72;
export const MAX_PLAYER_X = TRACK_WIDTH * 0.5 - PLAYER_HALF_WIDTH - 0.15;
export const MAX_VISIBLE_LAYERS = 38;
export const MAX_TOTAL_LAYERS = 120;

export const INGREDIENT_META: Record<IngredientKind, IngredientMeta> = {
  patty: {
    kind: 'patty',
    label: 'Patty',
    category: 'good',
    height: 0.24,
    points: 25,
    color: '#6B361F',
  },
  cheese: {
    kind: 'cheese',
    label: 'Keju',
    category: 'good',
    height: 0.1,
    points: 20,
    color: '#FFC933',
  },
  lettuce: {
    kind: 'lettuce',
    label: 'Selada',
    category: 'good',
    height: 0.14,
    points: 15,
    color: '#52BD43',
  },
  tomato: {
    kind: 'tomato',
    label: 'Tomat',
    category: 'good',
    height: 0.13,
    points: 15,
    color: '#E73C30',
  },
  egg: {
    kind: 'egg',
    label: 'Telur',
    category: 'good',
    height: 0.15,
    points: 24,
    color: '#FFF6E0',
  },
  bacon: {
    kind: 'bacon',
    label: 'Beef Strip',
    category: 'good',
    height: 0.12,
    points: 26,
    color: '#C74434',
  },
  onion: {
    kind: 'onion',
    label: 'Bawang',
    category: 'good',
    height: 0.1,
    points: 14,
    color: '#A861B0',
  },
  chili: {
    kind: 'chili',
    label: 'Cabai',
    category: 'spicy',
    height: 0.14,
    points: 40,
    color: '#FF3622',
  },
  poop: {
    kind: 'poop',
    label: 'Kotoran',
    category: 'gross',
    height: 0.26,
    points: -50,
    color: '#714726',
  },
  mud: {
    kind: 'mud',
    label: 'Lumpur',
    category: 'gross',
    height: 0.18,
    points: -35,
    color: '#5C4633',
  },
};

const GOOD_POOL: IngredientKind[] = [
  'patty',
  'cheese',
  'lettuce',
  'tomato',
  'egg',
  'bacon',
  'onion',
];

const DEFAULT_BONUS_CYCLE: IngredientKind[] = ['patty', 'cheese', 'lettuce', 'tomato', 'egg'];

/** Deterministic PRNG (Mulberry32) so levels are reproducible and testable. */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getCustomerForLevel(level: number, preferred?: CustomerId | 'auto'): CustomerId {
  if (preferred && preferred !== 'auto' && CUSTOMER_IDS.includes(preferred)) {
    return preferred;
  }
  const safeIdx = Math.max(0, Math.floor(level) - 1) % CUSTOMER_IDS.length;
  return CUSTOMER_IDS[safeIdx];
}

export function clampPlayerX(x: number): number {
  return Math.max(-MAX_PLAYER_X, Math.min(MAX_PLAYER_X, x));
}

export function computeStackScore(layers: IngredientKind[]): number {
  let raw = 0;
  let good = 0;
  let spicy = 0;
  let gross = 0;
  for (const item of layers) {
    const meta = INGREDIENT_META[item];
    raw += meta.points;
    if (meta.category === 'good') good++;
    else if (meta.category === 'spicy') spicy++;
    else gross++;
  }
  const heightBonus = layers.length * 8;
  const spicyMultiplier = gross === 0 && spicy > 0 ? 1 + Math.min(spicy, 6) * 0.12 : 1;
  const cleanlinessBonus = gross === 0 && good >= 8 ? 120 : 0;
  const score = Math.round((raw + heightBonus) * spicyMultiplier + cleanlinessBonus);
  return Math.max(0, score);
}

export function computeStackHeightCm(layers: IngredientKind[]): number {
  let heightUnits = 0.42; // bottom bun + top bun
  for (const item of layers) {
    heightUnits += INGREDIENT_META[item].height;
  }
  return Math.round(heightUnits * 18);
}

export function applyGateToStack(
  layers: IngredientKind[],
  gate: Pick<GateSpec, 'kind' | 'value' | 'ingredient'>,
): IngredientKind[] {
  const next = layers.slice();
  if (gate.kind === 'multiply') {
    if (next.length === 0) {
      const count = Math.min(Math.max(gate.value, 1), 3);
      for (let i = 0; i < count; i++) {
        next.push(DEFAULT_BONUS_CYCLE[i % DEFAULT_BONUS_CYCLE.length]);
      }
      return next;
    }
    const targetLen = Math.min(MAX_TOTAL_LAYERS, next.length * Math.max(1, gate.value));
    const snapshot = next.slice();
    let idx = 0;
    while (next.length < targetLen) {
      next.push(snapshot[idx % snapshot.length]);
      idx++;
    }
    return next;
  }

  if (gate.kind === 'add') {
    const addCount = Math.max(0, Math.round(gate.value));
    for (let i = 0; i < addCount && next.length < MAX_TOTAL_LAYERS; i++) {
      next.push(DEFAULT_BONUS_CYCLE[(next.length + i) % DEFAULT_BONUS_CYCLE.length]);
    }
    return next;
  }

  if (gate.kind === 'subtract') {
    const removeCount = Math.max(0, Math.round(gate.value));
    const keep = Math.max(0, next.length - removeCount);
    return next.slice(0, keep);
  }

  if (gate.kind === 'divide') {
    const divisor = Math.max(2, gate.value);
    const keep = Math.floor(next.length / divisor);
    return next.slice(0, keep);
  }

  if (gate.kind === 'topping') {
    const ing = gate.ingredient ?? 'chili';
    const addCount = Math.max(1, Math.round(gate.value));
    for (let i = 0; i < addCount && next.length < MAX_TOTAL_LAYERS; i++) {
      next.push(ing);
    }
    return next;
  }

  if (gate.kind === 'clean') {
    return next.filter((item) => INGREDIENT_META[item].category !== 'gross');
  }

  return next;
}

export function trimStackByObstacle(
  layers: IngredientKind[],
  damage: number,
): { remaining: IngredientKind[]; dropped: IngredientKind[] } {
  const dropCount = Math.min(layers.length, Math.max(1, Math.round(damage)));
  if (dropCount === 0) {
    return { remaining: layers.slice(), dropped: [] };
  }
  const split = layers.length - dropCount;
  return {
    remaining: layers.slice(0, split),
    dropped: layers.slice(split),
  };
}

export function evaluateServing(
  layers: IngredientKind[],
  customer: CustomerId,
): StackSummary {
  let goodCount = 0;
  let spicyCount = 0;
  let grossCount = 0;
  const counts: Partial<Record<IngredientKind, number>> = {};

  for (const item of layers) {
    counts[item] = (counts[item] ?? 0) + 1;
    const cat = INGREDIENT_META[item].category;
    if (cat === 'good') goodCount++;
    else if (cat === 'spicy') spicyCount++;
    else grossCount++;
  }

  const totalLayers = layers.length;
  const heightCm = computeStackHeightCm(layers);
  const score = computeStackScore(layers);
  const name = CUSTOMERS[customer]?.name ?? 'Pelanggan';

  let verdict: VerdictType;
  let stars: 1 | 2 | 3;
  let reactionLine: string;

  if (grossCount > 0) {
    verdict = 'gross';
    stars = 1;
    reactionLine =
      grossCount >= 3
        ? `Uwek! ${name} langsung mual gara-gara kotoran!`
        : `Waduh, ada kotoran nyelip! ${name} shock banget!`;
  } else if (spicyCount >= 2 && totalLayers >= 5) {
    verdict = 'spicy';
    stars = totalLayers >= 12 ? 3 : 2;
    reactionLine = `HUH HAH! Pedas nampol cabainya bikin ${name} melek!`;
  } else if (totalLayers >= 12) {
    verdict = 'delicious';
    stars = 3;
    reactionLine = `Mantap jiwa! ${name} jatuh cinta sama menara burgermu!`;
  } else if (totalLayers >= 6) {
    verdict = 'good';
    stars = totalLayers >= 9 ? 3 : 2;
    reactionLine = `Enak banget! ${name} lahap sampai remah terakhir!`;
  } else {
    verdict = 'tiny';
    stars = 1;
    reactionLine =
      totalLayers === 0
        ? `Lho kok cuma roti kosong?! ${name} masih lapar!`
        : `Lumayan, tapi ${name} masih kurang tinggi nih!`;
  }

  return {
    totalLayers,
    goodCount,
    spicyCount,
    grossCount,
    heightCm,
    score,
    verdict,
    stars,
    reactionLine,
    counts,
  };
}

export function generateLevel(
  level: number,
  preferredCustomer?: CustomerId | 'auto',
): LevelData {
  const safeLevel = Math.max(1, Math.floor(level));
  const rng = createSeededRandom(202612 + safeLevel * 7919);
  const customer = getCustomerForLevel(safeLevel, preferredCustomer);
  const trackLength = Math.min(340, 220 + (safeLevel - 1) * 24);
  const speed = Math.min(13.2, 7.6 + (safeLevel - 1) * 0.55);
  const laneOffset = TRACK_WIDTH * 0.25;

  const pickups: PickupSpec[] = [];
  const gates: GateSpec[] = [];
  const obstacles: ObstacleSpec[] = [];

  let pIdx = 0;
  let gIdx = 0;
  let oIdx = 0;

  // Build deterministic segments from z=11 out to trackLength-16.
  // First 18m is guaranteed welcoming (easy good ingredients, zero hazards).
  let z = 11;
  while (z < trackLength - 16) {
    const progress = z / trackLength;

    // Every ~34m place a dramatic choice gate pair
    if (gIdx < Math.floor((trackLength - 28) / 34) && z >= 26 + gIdx * 34) {
      const leftPos = rng() < 0.55;
      const hasGrossTrap = progress > 0.25 && rng() < 0.48;
      const hasSpicyChoice = rng() < 0.45;
      const cleanGateChance = hasGrossTrap && safeLevel >= 1 ? 0.28 : 0;

      const positiveOptions: Array<Omit<GateSpec, 'id' | 'z' | 'laneSide' | 'x' | 'width'>> = [
        { kind: 'multiply', value: 2, label: '×2', sublabel: 'TUMPUK', tone: 'positive' },
        { kind: 'add', value: 3, label: '+3', sublabel: 'LAPIS', tone: 'positive' },
        { kind: 'add', value: 2, label: '+2', sublabel: 'LAPIS', tone: 'positive' },
        {
          kind: 'topping',
          value: 2,
          ingredient: 'patty',
          label: '+2',
          sublabel: 'PATTY',
          tone: 'positive',
        },
        {
          kind: 'topping',
          value: 2,
          ingredient: 'cheese',
          label: '+2',
          sublabel: 'KEJU',
          tone: 'positive',
        },
      ];
      if (safeLevel >= 2 && progress > 0.55 && rng() < 0.35) {
        positiveOptions.push({
          kind: 'multiply',
          value: 3,
          label: '×3',
          sublabel: 'MEGA',
          tone: 'positive',
        });
      }

      const spicyOption: Omit<GateSpec, 'id' | 'z' | 'laneSide' | 'x' | 'width'> = {
        kind: 'topping',
        value: 2,
        ingredient: 'chili',
        label: '+2',
        sublabel: 'CABAI',
        tone: 'spicy',
      };

      const negativeOptions: Array<Omit<GateSpec, 'id' | 'z' | 'laneSide' | 'x' | 'width'>> = [
        { kind: 'subtract', value: 2, label: '-2', sublabel: 'LAPIS', tone: 'negative' },
        { kind: 'divide', value: 2, label: '÷2', sublabel: 'POTONG', tone: 'negative' },
      ];
      if (hasGrossTrap) {
        negativeOptions.push({
          kind: 'topping',
          value: 2,
          ingredient: 'poop',
          label: '+2',
          sublabel: 'KOTORAN',
          tone: 'gross',
        });
      }

      const cleanOption: Omit<GateSpec, 'id' | 'z' | 'laneSide' | 'x' | 'width'> = {
        kind: 'clean',
        value: 0,
        label: 'BERSIH',
        sublabel: 'CUCI',
        tone: 'clean',
      };

      const goodSpec =
        hasSpicyChoice && rng() < 0.55
          ? spicyOption
          : positiveOptions[Math.floor(rng() * positiveOptions.length)];
      const otherSpec =
        progress > 0.55 && rng() < cleanGateChance
          ? cleanOption
          : negativeOptions[Math.floor(rng() * negativeOptions.length)];

      const leftSpec = leftPos ? goodSpec : otherSpec;
      const rightSpec = leftPos ? otherSpec : goodSpec;

      gates.push({
        ...leftSpec,
        id: `gate-${safeLevel}-${gIdx}-L`,
        z,
        laneSide: 'left',
        x: -laneOffset,
        width: TRACK_WIDTH * 0.46,
      });
      gates.push({
        ...rightSpec,
        id: `gate-${safeLevel}-${gIdx}-R`,
        z,
        laneSide: 'right',
        x: laneOffset,
        width: TRACK_WIDTH * 0.46,
      });
      gIdx++;
      z += 8.5;
      continue;
    }

    // Place a friendly pickup line (3-4 ingredients curving softly)
    const patternRoll = rng();
    const startX = (rng() * 2 - 1) * (MAX_PLAYER_X * 0.72);
    const dir = startX > 0 ? -1 : 1;
    const lineCount = 3;

    for (let i = 0; i < lineCount; i++) {
      const pz = z + i * 2.55;
      if (pz > trackLength - 13) break;
      const px = clampPlayerX(startX + dir * i * (patternRoll < 0.45 ? 0.58 : 0.1));

      let ingredient: IngredientKind = GOOD_POOL[Math.floor(rng() * GOOD_POOL.length)];
      if (i === 1 && progress > 0.18 && rng() < 0.28) {
        ingredient = 'chili';
      }
      pickups.push({
        id: `p-${safeLevel}-${pIdx++}`,
        z: pz,
        x: px,
        ingredient,
      });

      // Add tempting hazard or alternate topping on opposite side after opening zone
      if (i === 1 && progress > 0.14) {
        const oppX = clampPlayerX(-px * 0.92);
        if (Math.abs(oppX - px) > 1.8) {
          const hazardRoll = rng();
          if (hazardRoll < 0.45) {
            pickups.push({
              id: `p-${safeLevel}-${pIdx++}`,
              z: pz,
              x: oppX,
              ingredient: rng() < 0.65 ? 'poop' : 'mud',
            });
          } else if (hazardRoll < 0.72) {
            pickups.push({
              id: `p-${safeLevel}-${pIdx++}`,
              z: pz,
              x: oppX,
              ingredient: 'chili',
            });
          }
        }
      }
    }

    z += 8.8;

    // Place an obstacle between pickup clusters (skip opening 18m so idle players survive!)
    if (z > 18 && z < trackLength - 18 && rng() < Math.min(0.82, 0.5 + safeLevel * 0.05)) {
      const obsRoll = rng();
      if (obsRoll < 0.4) {
        obstacles.push({
          id: `obs-${safeLevel}-${oIdx++}`,
          z,
          x: 0,
          kind: 'rolling_pin',
          width: 1.55,
          sweepRange: MAX_PLAYER_X * 0.82,
          sweepSpeed: 1.0 + safeLevel * 0.1,
          phase: rng() * Math.PI * 2,
          damage: 2,
        });
      } else if (obsRoll < 0.72) {
        const side = rng() < 0.5 ? -1 : 1;
        obstacles.push({
          id: `obs-${safeLevel}-${oIdx++}`,
          z,
          x: side * laneOffset * 0.9,
          kind: 'burner',
          width: 1.75,
          sweepRange: 0,
          sweepSpeed: 0,
          phase: 0,
          damage: 3,
        });
        // Friendly reward pickup on the safe lane beside the burner
        pickups.push({
          id: `p-${safeLevel}-${pIdx++}`,
          z,
          x: -side * laneOffset * 0.9,
          ingredient: rng() < 0.28 ? 'chili' : GOOD_POOL[Math.floor(rng() * GOOD_POOL.length)],
        });
      } else {
        obstacles.push({
          id: `obs-${safeLevel}-${oIdx++}`,
          z,
          x: 0,
          kind: 'spatula',
          width: 1.5,
          sweepRange: MAX_PLAYER_X * 0.75,
          sweepSpeed: 1.25 + safeLevel * 0.12,
          phase: rng() * Math.PI * 2,
          damage: 2,
        });
      }
      z += 7.2;
    }
  }

  return {
    level: safeLevel,
    customer,
    trackLength,
    trackWidth: TRACK_WIDTH,
    speed,
    pickups,
    gates,
    obstacles,
  };
}
