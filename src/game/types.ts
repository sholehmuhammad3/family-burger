export type GamePhase = 'title' | 'playing' | 'serving' | 'paused' | 'result';

export type CustomerId = 'ayah' | 'ibu' | 'jalu' | 'jais';

export const CUSTOMER_IDS: CustomerId[] = ['ayah', 'ibu', 'jalu', 'jais'];

export interface CustomerProfile {
  id: CustomerId;
  name: string;
  imageUrl: string;
  tagline: string;
}

export const CUSTOMERS: Record<CustomerId, CustomerProfile> = {
  ayah: {
    id: 'ayah',
    name: 'Ayah',
    imageUrl: '/assets/aistudio/3_053b0ba3.jpeg',
    tagline: 'Suka burger tinggi & super pedas',
  },
  ibu: {
    id: 'ibu',
    name: 'Ibu',
    imageUrl: '/assets/aistudio/4_6aa4dd77.jpeg',
    tagline: 'Penggemar keju lumer & selada segar',
  },
  jalu: {
    id: 'jalu',
    name: 'Jalu',
    imageUrl: '/assets/aistudio/2_9b67dae0.jpeg',
    tagline: 'Jagoan burger double patty & telur',
  },
  jais: {
    id: 'jais',
    name: 'Jais',
    imageUrl: '/assets/aistudio/1_0eff899c.jpeg',
    tagline: 'Si ceria doyan burger ekstra tinggi',
  },
};

export type IngredientKind =
  | 'patty'
  | 'cheese'
  | 'lettuce'
  | 'tomato'
  | 'egg'
  | 'bacon'
  | 'onion'
  | 'chili'
  | 'poop'
  | 'mud';

export type IngredientCategory = 'good' | 'spicy' | 'gross';

export interface IngredientMeta {
  kind: IngredientKind;
  label: string;
  category: IngredientCategory;
  height: number; // world units (meters-ish scale for the stack)
  points: number;
  color: string;
}

export type GateKind =
  | 'multiply'
  | 'add'
  | 'subtract'
  | 'divide'
  | 'topping'
  | 'clean';

export interface GateSpec {
  id: string;
  z: number;
  laneSide: 'left' | 'right';
  x: number;
  width: number;
  kind: GateKind;
  value: number;
  ingredient?: IngredientKind;
  label: string;
  sublabel: string;
  tone: 'positive' | 'negative' | 'spicy' | 'clean' | 'gross';
}

export interface PickupSpec {
  id: string;
  z: number;
  x: number;
  ingredient: IngredientKind;
}

export type ObstacleKind = 'rolling_pin' | 'burner' | 'spatula';

export interface ObstacleSpec {
  id: string;
  z: number;
  x: number;
  kind: ObstacleKind;
  width: number;
  sweepRange: number;
  sweepSpeed: number;
  phase: number;
  damage: number;
}

export interface LevelData {
  level: number;
  customer: CustomerId;
  trackLength: number;
  trackWidth: number;
  speed: number;
  pickups: PickupSpec[];
  gates: GateSpec[];
  obstacles: ObstacleSpec[];
}

export type VerdictType = 'delicious' | 'spicy' | 'gross' | 'good' | 'tiny';

export interface StackSummary {
  totalLayers: number;
  goodCount: number;
  spicyCount: number;
  grossCount: number;
  heightCm: number;
  score: number;
  verdict: VerdictType;
  stars: 1 | 2 | 3;
  reactionLine: string;
  counts: Partial<Record<IngredientKind, number>>;
}

export interface CalloutEvent {
  id: number;
  text: string;
  tone: 'good' | 'spicy' | 'gross' | 'gate' | 'hit';
}

export interface HudSnapshot {
  phase: GamePhase;
  level: number;
  customer: CustomerId;
  score: number;
  bestScore: number;
  layerCount: number;
  chiliCount: number;
  grossCount: number;
  heightCm: number;
  progress: number; // 0..1
  muted: boolean;
  hasSwiped: boolean;
  result: StackSummary | null;
  lastCallout: CalloutEvent | null;
}
