export interface WaterLevel {
  value: number;
  label: string;
  // Frase usada em popups e confirmações, ex.: "knee-deep water"
  description: string;
  image: string;
  color: string;
}

// Mesma escala enviada ao backend em /flooding (0 = não informado)
export const WATER_LEVELS: WaterLevel[] = [
  { value: 1, label: 'Dry', description: 'dry street', image: 'assets/water_level_0.png', color: '#16a34a' },
  { value: 2, label: 'Shoes', description: 'water over your shoes', image: 'assets/water_level_1.png', color: '#eab308' },
  { value: 3, label: 'Ankle', description: 'ankle-deep water', image: 'assets/water_level_2.png', color: '#f97316' },
  { value: 4, label: 'Knee', description: 'knee-deep water', image: 'assets/water_level_3.png', color: '#ef4444' },
  { value: 5, label: 'Waist', description: 'waist-deep water', image: 'assets/water_level_4.png', color: '#b91c1c' },
];

const UNKNOWN_LEVEL: WaterLevel = { value: 0, label: 'Flooding reported', description: 'flooding reported', image: '', color: '#f97316' };

export function waterLevel(value?: number): WaterLevel {
  return WATER_LEVELS.find(level => level.value === value) ?? UNKNOWN_LEVEL;
}
