import { LatLng } from '../services/route.service';

const METERS_PER_DEGREE = 111320;

// Projeção plana local (suficiente para distâncias de alguns quilômetros)
function toMeters([lat, lng]: LatLng, origin: LatLng): [number, number] {
  return [
    (lng - origin[1]) * METERS_PER_DEGREE * Math.cos((origin[0] * Math.PI) / 180),
    (lat - origin[0]) * METERS_PER_DEGREE,
  ];
}

export function distance(a: LatLng, b: LatLng): number {
  const [x, y] = toMeters(b, a);
  return Math.hypot(x, y);
}

// Menor distância (em metros) entre um ponto e uma linha
export function distanceToPath(point: LatLng, path: LatLng[]): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = toMeters(path[i - 1], point);
    const [bx, by] = toMeters(path[i], point);
    const dx = bx - ax, dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

// Ponto deslocado `meters` para a esquerda (side = 1) ou direita (side = -1) da
// direção do caminho no trecho mais próximo de `point`
export function offsetFromPath(point: LatLng, path: LatLng[], meters: number, side: 1 | -1): LatLng {
  let nearest = 0;
  path.forEach((p, i) => {
    if (distance(point, p) < distance(point, path[nearest])) {
      nearest = i;
    }
  });
  const [x1, y1] = toMeters(path[Math.max(0, nearest - 3)], point);
  const [x2, y2] = toMeters(path[Math.min(path.length - 1, nearest + 3)], point);
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [nx, ny] = [(-(y2 - y1) / length) * side, ((x2 - x1) / length) * side];
  return [
    point[0] + (ny * meters) / METERS_PER_DEGREE,
    point[1] + (nx * meters) / (METERS_PER_DEGREE * Math.cos((point[0] * Math.PI) / 180)),
  ];
}
