// The Aurora CPU skip: it reads the house, names a shot (draw, guard,
// takeout, freeze), then simulates a spread of deliveries with the
// real physics and plays the one that leaves it best off — with a
// human-sized wobble so it can be beaten.
import { SHEET, RULES } from './config.js';
import { simulateDelivery, scoreEnd, shotQualityBefore } from './physics.js';

function deliveryFromAim(aimX, speed, curl) {
  const dx = aimX - SHEET.centerX;
  const dy = SHEET.houseY - SHEET.hackY;
  const len = Math.hypot(dx, dy);
  return { vx: (dx / len) * speed, vy: (dy / len) * speed, curl };
}

function evaluatePosition(stones, team, hasHammer, stonesLeft) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += result.points * 10;
  else if (result.team !== -1) value -= result.points * 10;
  // Stones in the house and guards in front of it are future points.
  for (const s of stones) {
    const dist = Math.hypot(s.x - SHEET.centerX, s.y - SHEET.houseY);
    const mine = s.team === team;
    if (dist <= SHEET.houseOuter + SHEET.stoneRadius) {
      value += (mine ? 1 : -1) * (3.2 - dist / 60);
    } else if (s.y > SHEET.houseY && s.y < SHEET.hogLineY && Math.abs(s.x - SHEET.centerX) < 90) {
      value += mine ? 0.9 : -0.9; // a centre guard
    }
  }
  // With hammer, a blank end is fine; without it, force the issue.
  if (result.team === -1 && hasHammer) value += 1.5;
  if (stonesLeft === 0 && result.team !== team) value -= 4;
  return value;
}

export function chooseCpuShot(state) {
  const team = 1;
  const before = shotQualityBefore(state.stones, team);
  const opponentBest = state.stones
    .filter((s) => s.team === 0)
    .sort((a, b) => Math.hypot(a.x - SHEET.centerX, a.y - SHEET.houseY)
      - Math.hypot(b.x - SHEET.centerX, b.y - SHEET.houseY))[0];

  const candidates = [];
  const addSpread = (aimX, speeds, label) => {
    for (const speed of speeds) {
      for (const curl of [-1, 1]) {
        candidates.push({ ...deliveryFromAim(aimX, speed, curl), label });
      }
    }
  };

  // Draws to the button and to either side of the house.
  addSpread(SHEET.centerX, [292, 302, 312, 322], 'draw to the button');
  addSpread(SHEET.centerX - 58, [298, 310, 322], 'draw to the four-foot');
  addSpread(SHEET.centerX + 58, [298, 310, 322], 'draw to the four-foot');
  // Guards out front.
  addSpread(SHEET.centerX, [252, 264, 276], 'centre guard');
  addSpread(SHEET.centerX - 70, [258, 272], 'corner guard');
  addSpread(SHEET.centerX + 70, [258, 272], 'corner guard');
  // Takeouts and peels on the opponent's shot stone.
  if (opponentBest) {
    addSpread(opponentBest.x, [430, 480, 530, 565], 'takeout');
    addSpread(opponentBest.x, [330, 356], 'freeze');
    addSpread(opponentBest.x - 26, [470, 530], 'hit and roll');
    addSpread(opponentBest.x + 26, [470, 530], 'hit and roll');
  }

  let best = null;
  for (const candidate of candidates) {
    const after = simulateDelivery(state.stones, { ...candidate, team });
    const value = evaluatePosition(after, team, state.hammer === team, state.stonesLeft[team] - 1);
    if (!best || value > best.value) best = { ...candidate, value };
  }

  // Human wobble: the skip is good, not perfect.
  const wobble = (Math.random() - 0.5) * 0.035;
  const cos = Math.cos(wobble);
  const sin = Math.sin(wobble);
  const vx = best.vx * cos - best.vy * sin;
  const vy = best.vx * sin + best.vy * cos;
  const speedScale = 1 + (Math.random() - 0.5) * 0.035;

  const intent = before < 0 && best.label.includes('takeout')
    ? 'The CPU calls the takeout to sit shot.'
    : `The CPU calls a ${best.label}.`;
  return {
    vx: vx * speedScale,
    vy: vy * speedScale,
    curl: best.curl,
    label: best.label,
    intent,
    speed: Math.hypot(vx, vy) * speedScale,
  };
}

export function powerForSpeed(speed) {
  return Math.round(((speed - RULES.minSpeed) / (RULES.maxSpeed - RULES.minSpeed)) * 100);
}
