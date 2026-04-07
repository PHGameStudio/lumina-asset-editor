import { Entity, FloorEntity, LevelData, PlayerEntity, Point, WallSegment } from '../types';

type BarrierMaps = {
  vertical: Set<string>;
  horizontal: Set<string>;
};

const floorKey = (x: number, y: number): string => `${x},${y}`;

const barrierKey = (x: number, y: number): string => `${x},${y}`;

const uuid = (): string => Math.random().toString(36).substring(2, 9);

const getPlayer = (entities: Entity[]): PlayerEntity | null =>
  (entities.find((entity): entity is PlayerEntity => entity.type === 'player') ?? null);

const buildBarrierMaps = (walls: WallSegment[], width: number, height: number): BarrierMaps => {
  const vertical = new Set<string>();
  const horizontal = new Set<string>();

  for (const wall of walls) {
    const { p1, p2 } = wall;
    if (p1.x === p2.x) {
      const x = p1.x;
      const yStart = Math.min(p1.y, p2.y);
      const yEnd = Math.max(p1.y, p2.y);
      for (let y = yStart; y < yEnd; y += 1) {
        if (x >= 0 && x <= width && y >= 0 && y < height) {
          vertical.add(barrierKey(x, y));
        }
      }
      continue;
    }

    if (p1.y === p2.y) {
      const y = p1.y;
      const xStart = Math.min(p1.x, p2.x);
      const xEnd = Math.max(p1.x, p2.x);
      for (let x = xStart; x < xEnd; x += 1) {
        if (x >= 0 && x < width && y >= 0 && y <= height) {
          horizontal.add(barrierKey(x, y));
        }
      }
    }
  }

  return { vertical, horizontal };
};

const hasBarrier = (from: Point, to: Point, barriers: BarrierMaps): boolean => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  if (dx === 1 && dy === 0) return barriers.vertical.has(barrierKey(from.x + 1, from.y));
  if (dx === -1 && dy === 0) return barriers.vertical.has(barrierKey(from.x, from.y));
  if (dx === 0 && dy === 1) return barriers.horizontal.has(barrierKey(from.x, from.y + 1));
  if (dx === 0 && dy === -1) return barriers.horizontal.has(barrierKey(from.x, from.y));
  return true;
};

const floodReachableCells = (start: Point, width: number, height: number, barriers: BarrierMaps): Set<string> => {
  const visited = new Set<string>();
  const queue: Point[] = [{ x: start.x, y: start.y }];
  const directions: Point[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    const key = floorKey(current.x, current.y);
    if (visited.has(key)) continue;
    visited.add(key);

    for (const dir of directions) {
      const next = { x: current.x + dir.x, y: current.y + dir.y };
      if (next.x < 0 || next.x >= width || next.y < 0 || next.y >= height) continue;
      if (hasBarrier(current, next, barriers)) continue;
      const nextKey = floorKey(next.x, next.y);
      if (!visited.has(nextKey)) {
        queue.push(next);
      }
    }
  }

  return visited;
};

export const autoGenerateFloorsFromPlayer = (
  level: LevelData,
): { level: LevelData; filledCount: number; player: PlayerEntity } | { error: string } => {
  const player = getPlayer(level.entities);
  if (!player) {
    return { error: 'Place a Player first.' };
  }

  const { width, height } = level.metadata;
  if (player.x < 0 || player.x >= width || player.y < 0 || player.y >= height) {
    return { error: 'Player is outside the current grid.' };
  }

  const barriers = buildBarrierMaps(level.walls, width, height);
  const reachable = floodReachableCells({ x: player.x, y: player.y }, width, height, barriers);

  const preservedEntities = level.entities.filter((entity) => entity.type !== 'floor');
  const floors: FloorEntity[] = Array.from(reachable, (key) => {
    const [x, y] = key.split(',').map(Number);
    return {
      id: uuid(),
      type: 'floor',
      x,
      y,
    };
  });

  return {
    level: {
      ...level,
      entities: [...preservedEntities, ...floors],
    },
    filledCount: floors.length,
    player,
  };
};
