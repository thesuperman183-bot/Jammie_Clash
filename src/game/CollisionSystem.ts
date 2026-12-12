export interface AABB {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function rectsOverlap(a: AABB, b: AABB): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function createFighterHurtbox(centerX: number, bottomY: number, crouching: boolean): AABB {
  const width = 56;
  const height = crouching ? 66 : 104;
  return {
    x: centerX - width / 2,
    y: bottomY - height,
    width,
    height,
  };
}

export function createAttackHitbox(
  centerX: number,
  bottomY: number,
  facingRight: boolean,
  range: number,
  height: number,
  verticalOffset: number
): AABB {
  return {
    x: facingRight ? centerX + 10 : centerX - 10 - range,
    y: bottomY - verticalOffset - height,
    width: range,
    height,
  };
}
