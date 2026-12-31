// Stone physics: ice friction, rotation curl, elastic collisions,
// hog-line and out-of-play removal. Pure functions so the CPU can
// simulate candidate deliveries with the exact same rules.
import { SHEET, RULES } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    curl: 0,          // -1 turns left, +1 turns right, 0 = no rotation
    angle: Math.random() * Math.PI * 2,
    spin: 0,
    moving: false,
    delivered: false, // has crossed the hog line or touched a stone
    touched: false,
    trail: [],
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving);
}

// Advance every stone by dt seconds. `sweeping` polishes the ice in
// front of the delivered stone: less friction, straighter line.
export function stepPhysics(stones, dt, sweeping, deliveredId) {
  const events = [];
  for (const stone of stones) {
    if (!stone.moving) continue;
    const speed = speedOf(stone);
    if (speed <= 0) { stone.moving = false; continue; }

    const isDelivered = stone.id === deliveredId;
    const friction = isDelivered && sweeping ? RULES.sweptFriction : RULES.friction;
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;

    // Curl: rotation bites harder as the stone slows down.
    if (isDelivered && stone.curl !== 0) {
      const bite = Math.max(0, 1 - speed / 620);
      const swept = sweeping ? RULES.sweptCurlFactor : 1;
      const lateral = stone.curl * RULES.curlAccel * bite * swept;
      stone.vx += -uy * lateral * dt;
      stone.vy += ux * lateral * dt;
    }

    const newSpeed = Math.max(0, speed - friction * dt);
    if (newSpeed <= RULES.stopSpeed && speed < 26) {
      stone.vx = 0; stone.vy = 0; stone.moving = false;
    } else {
      stone.vx = ux * newSpeed + (stone.vx - ux * speed);
      stone.vy = uy * newSpeed + (stone.vy - uy * speed);
    }

    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt;
    stone.spin *= (1 - 0.12 * dt);

    if (isDelivered && (stone.y < SHEET.hogLineY || stone.touched)) {
      stone.delivered = true;
    }
    if (isDelivered) {
      stone.trail.push({ x: stone.x, y: stone.y, swept: !!sweeping });
      if (stone.trail.length > 420) stone.trail.shift();
    }
  }

  // Elastic collisions between every pair of stones.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = SHEET.stoneRadius * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate overlapping stones.
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const alongNormal = relVx * nx + relVy * ny;
      if (alongNormal < 0) {
        const impulse = -(1 + RULES.restitution) * alongNormal / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = speedOf(a) > RULES.stopSpeed;
        b.moving = speedOf(b) > RULES.stopSpeed;
        a.touched = true; b.touched = true;
        a.spin += (Math.random() - 0.5) * 1.4;
        b.spin += (Math.random() - 0.5) * 1.4;
        events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, -alongNormal / 320) });
      }
    }
  }

  // Out of play: sides, through the back, or a delivery that never
  // crossed the hog line and touched nothing.
  for (let i = stones.length - 1; i >= 0; i--) {
    const s = stones[i];
    const r = SHEET.stoneRadius;
    const outSide = s.x < SHEET.left - r * 0.4 || s.x > SHEET.right + r * 0.4;
    const outBack = s.y < SHEET.backLineY - r;
    const shortOfHog = !s.moving && s.id === deliveredId && !s.delivered && s.y >= SHEET.hogLineY;
    if (outSide || outBack || shortOfHog) {
      events.push({ type: 'removed', stone: s, reason: shortOfHog ? 'hog' : 'out' });
      stones.splice(i, 1);
    }
  }
  return events;
}

// Run a delivery to rest in fast-forward (used by the CPU and by the
// aim preview). Returns the final stone list.
export function simulateDelivery(stones, delivery) {
  const sim = cloneStones(stones);
  const stone = makeStone(delivery.team, SHEET.centerX, SHEET.hackY);
  stone.vx = delivery.vx;
  stone.vy = delivery.vy;
  stone.curl = delivery.curl;
  stone.spin = delivery.curl * 2.2;
  stone.moving = true;
  sim.push(stone);
  let guard = 0;
  while (anyMoving(sim) && guard++ < 2400) {
    stepPhysics(sim, 1 / 60, false, stone.id);
  }
  return sim;
}

// Curling scoring: only the team with the stone closest to the button
// scores, one point per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const inHouse = stones
    .map((s) => ({ team: s.team, dist: Math.hypot(s.x - SHEET.centerX, s.y - SHEET.houseY) }))
    .filter((s) => s.dist <= SHEET.houseOuter + SHEET.stoneRadius)
    .sort((a, b) => a.dist - b.dist);
  if (inHouse.length === 0) return { team: -1, points: 0, counting: [] };
  const winner = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

export function shotQualityBefore(stones, team) {
  const result = scoreEnd(stones);
  if (result.team === team) return result.points;
  if (result.team === -1) return 0;
  return -result.points;
}
