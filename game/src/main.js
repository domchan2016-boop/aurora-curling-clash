// Aurora Curling Clash — match flow: ends, hammer, deliveries,
// sweeping, CPU turns, scoring, and staged demo scenes for screenshots.
import { SHEET, RULES, TEAMS } from './config.js';
import { makeStone, stepPhysics, anyMoving, scoreEnd } from './physics.js';
import { chooseCpuShot, powerForSpeed } from './ai.js';
import {
  drawArena, drawSheet, drawTrail, drawStone, drawSweepers, drawAimGuide,
  drawScoreboard, drawControlsPanel, drawShotLog, drawHowTo, drawBanner,
} from './render.js';
import { ensureAudio, stoneClick, releaseThud, setSweeping, scoreChime } from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');

const state = {
  phase: 'aim', // aim | charging | running | cpuWait | endOver | matchOver
  stones: [],
  end: 1,
  hammer: 0,
  turn: 0,
  stonesLeft: [RULES.stonesPerTeam, RULES.stonesPerTeam],
  totals: [0, 0],
  endScores: [],
  aimX: SHEET.centerX,
  curl: 1,
  power: 32,
  chargeDir: 1,
  sweeping: false,
  deliveredId: null,
  message: '',
  log: [],
  banner: null,
  bannerUntil: 0,
  cpuAt: 0,
  demo: null,
};

function logLine(text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

function firstThrower() {
  return state.hammer === 0 ? 1 : 0; // hammer team throws last
}

function startEnd() {
  state.stones = [];
  state.stonesLeft = [RULES.stonesPerTeam, RULES.stonesPerTeam];
  state.turn = firstThrower();
  state.deliveredId = null;
  state.power = 32;
  logLine(`— End ${state.end} · hammer ${TEAMS[state.hammer].name} —`);
  beginTurn();
}

function beginTurn() {
  if (state.stonesLeft[0] === 0 && state.stonesLeft[1] === 0) {
    finishEnd();
    return;
  }
  if (state.turn === 0) {
    state.phase = 'aim';
    state.message = state.stones.length === 0
      ? 'Your lead stone. Draw to the button, or put up a guard?'
      : 'Your stone. Read the house, set the broom, pick a weight.';
  } else {
    state.phase = 'cpuWait';
    state.cpuAt = performance.now() + 950;
    state.message = 'Aurora CPU is reading the ice…';
  }
}

function deliver(team, vx, vy, curl, label) {
  const stone = makeStone(team, SHEET.centerX, SHEET.hackY);
  stone.vx = vx;
  stone.vy = vy;
  stone.curl = curl;
  stone.spin = curl * 2.4;
  stone.moving = true;
  state.stones.push(stone);
  state.deliveredId = stone.id;
  state.stonesLeft[team]--;
  state.phase = 'running';
  state.sweeping = false;
  releaseThud();
  logLine(`${TEAMS[team].name}: ${label}`);
}

function playerDeliver() {
  const speed = RULES.minSpeed + (state.power / 100) * (RULES.maxSpeed - RULES.minSpeed);
  const dx = state.aimX - SHEET.centerX;
  const dy = SHEET.houseY - SHEET.hackY;
  const len = Math.hypot(dx, dy);
  const kind = state.power < 12 ? 'guard weight'
    : state.power < 30 ? 'draw weight'
      : state.power < 60 ? 'hit weight' : 'peel weight';
  deliver(0, (dx / len) * speed, (dy / len) * speed, state.curl,
    `${kind} ${Math.round(state.power)}%, curl ${state.curl < 0 ? 'left' : 'right'}`);
  state.message = 'Stone away! Hold the mouse to sweep it home.';
}

function cpuDeliver() {
  const shot = chooseCpuShot(state);
  state.message = shot.intent;
  state.power = powerForSpeed(shot.speed);
  state.curl = shot.curl;
  deliver(1, shot.vx, shot.vy, shot.curl, `${shot.label} (${state.power}%)`);
}

function finishShot() {
  setSweeping(false);
  state.sweeping = false;
  const shot = scoreEnd(state.stones);
  if (shot.team !== -1) {
    logLine(`  → ${TEAMS[shot.team].name} sitting ${shot.points}`);
  } else {
    logLine('  → house empty');
  }
  state.turn = state.turn === 0 ? 1 : 0;
  // Skip a team that is out of stones (cannot happen with equal counts,
  // but keeps the flow honest if rules change).
  if (state.stonesLeft[state.turn] === 0 && state.stonesLeft[1 - state.turn] > 0) {
    state.turn = 1 - state.turn;
  }
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const row = [0, 0];
  if (result.team !== -1) row[result.team] = result.points;
  state.endScores.push(row);
  state.totals[0] += row[0];
  state.totals[1] += row[1];

  let title;
  let subtitle;
  if (result.team === -1) {
    title = 'BLANK END';
    subtitle = `${TEAMS[state.hammer].name} keeps the hammer.`;
    logLine(`End ${state.end}: blank — hammer stays`);
  } else {
    title = `${TEAMS[result.team].name} SCORES ${result.points}`;
    subtitle = result.points >= 3 ? 'A big end! The crowd is on its feet.'
      : result.points === 2 ? 'A tidy deuce.'
        : 'One point, hard earned.';
    logLine(`End ${state.end}: ${TEAMS[result.team].name} +${result.points}`);
    // Scoring team gives up the hammer.
    state.hammer = 1 - result.team;
    scoreChime(result.team === 0);
  }

  if (state.end >= RULES.ends) {
    state.phase = 'matchOver';
    const winner = state.totals[0] === state.totals[1] ? -1
      : state.totals[0] > state.totals[1] ? 0 : 1;
    state.banner = {
      title: winner === -1 ? 'MATCH TIED' : `${TEAMS[winner].name} WINS ${state.totals[winner]}–${state.totals[1 - winner]}`,
      subtitle: winner === 0 ? 'Champion of the aurora rink! Press R to play again.'
        : winner === 1 ? 'The CPU takes it. Press R for a rematch.'
          : 'Honours even under the northern lights. Press R to play again.',
      color: winner === 0 ? '#7fd8c8' : winner === 1 ? '#ffd970' : '#ffffff',
    };
    logLine(`Match over: YOU ${state.totals[0]} — ${state.totals[1]} CPU`);
  } else {
    state.phase = 'endOver';
    state.banner = { title, subtitle: `${subtitle} Next end shortly…`, color: '#ffffff' };
    state.bannerUntil = performance.now() + 3400;
    state.end++;
  }
}

function restartMatch() {
  state.end = 1;
  state.hammer = Math.random() < 0.5 ? 0 : 1;
  state.totals = [0, 0];
  state.endScores = [];
  state.log = [];
  state.banner = null;
  logLine('New match — good curling!');
  startEnd();
}

// ---- Input -------------------------------------------------------------
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const pos = canvasPos(event);
  if (state.phase === 'aim' || state.phase === 'charging') {
    state.aimX = Math.max(SHEET.left + 26, Math.min(SHEET.right - 26, pos.x));
  }
});

canvas.addEventListener('pointerdown', (event) => {
  ensureAudio();
  if (state.demo) return;
  if (state.phase === 'aim') {
    state.phase = 'charging';
    state.power = 0;
    state.chargeDir = 1;
  } else if (state.phase === 'running') {
    const delivered = state.stones.find((s) => s.id === state.deliveredId);
    if (delivered && delivered.team === 0) state.sweeping = true;
  }
  event.preventDefault();
});

window.addEventListener('pointerup', () => {
  if (state.demo) return;
  if (state.phase === 'charging') playerDeliver();
  state.sweeping = false;
  setSweeping(false);
});

window.addEventListener('keydown', (event) => {
  ensureAudio();
  const key = event.key.toLowerCase();
  if (key === 'q') state.curl = -1;
  if (key === 'e') state.curl = 1;
  if (key === 'arrowleft') state.aimX = Math.max(SHEET.left + 26, state.aimX - 7);
  if (key === 'arrowright') state.aimX = Math.min(SHEET.right - 26, state.aimX + 7);
  if (key === 'r' && !state.demo) restartMatch();
  if (key === ' ' && state.phase === 'aim' && !event.repeat) {
    state.phase = 'charging';
    state.power = 0;
    state.chargeDir = 1;
    event.preventDefault();
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === ' ' && state.phase === 'charging') playerDeliver();
});

// ---- Demo scenes (real renders of this code, staged for screenshots) ---
function placeStone(team, x, y) {
  const stone = makeStone(team, x, y);
  stone.delivered = true;
  stone.touched = true;
  state.stones.push(stone);
  return stone;
}

function setupDemo(scene) {
  state.demo = scene;
  state.end = 4;
  state.hammer = 0;
  state.totals = [4, 3];
  state.endScores = [[2, 0], [0, 2], [2, 1]];
  state.log = [
    '— End 4 · hammer YOU —',
    'AURORA CPU: centre guard (24%)',
    'YOU: draw weight 34%, curl right',
    '  → YOU sitting 1',
    'AURORA CPU: takeout (78%)',
    '  → AURORA CPU sitting 1',
    'YOU: freeze weight 41%, curl left',
    '  → YOU sitting 2',
  ];
  state.stonesLeft = [2, 2];

  if (scene === 'aim') {
    placeStone(1, 636, 286);            // CPU centre guard
    placeStone(0, 612, 168);            // your shot stone
    placeStone(1, 676, 196);
    placeStone(0, 668, 132);
    placeStone(1, 596, 214);
    state.phase = 'aim';
    state.aimX = 586;
    state.curl = 1;
    state.power = 24;
    state.message = 'Your stone. Curl it around the guard and sit two.';
  } else if (scene === 'sweep') {
    placeStone(1, 636, 286);
    placeStone(1, 664, 188);
    placeStone(0, 606, 158);
    placeStone(0, 690, 226);
    const running = placeStone(0, 622, 392);
    running.vx = -14; running.vy = -168; running.moving = true; running.curl = 1;
    running.spin = 2.4;
    for (let i = 0; i < 46; i++) {
      running.trail.push({ x: 640 - i * 0.42, y: 628 - i * 5.2, swept: i > 16 });
    }
    state.deliveredId = running.id;
    state.phase = 'running';
    state.sweeping = true;
    state.power = 26;
    state.message = 'SWEEP! Hard! Bring it home to the button!';
  } else if (scene === 'house') {
    placeStone(0, 634, 172);
    placeStone(0, 668, 150);
    placeStone(1, 612, 196);
    placeStone(0, 596, 140);
    placeStone(1, 700, 210);
    placeStone(1, 640, 282);
    placeStone(0, 566, 232);
    placeStone(1, 724, 130);
    state.phase = 'aim';
    state.aimX = 640;
    state.curl = -1;
    state.power = 58;
    state.message = 'Last stone of the end. Hit weight to sit three.';
    state.stonesLeft = [1, 0];
  } else if (scene === 'score') {
    placeStone(0, 636, 174);
    placeStone(0, 664, 148);
    placeStone(1, 608, 200);
    placeStone(0, 600, 136);
    placeStone(1, 696, 214);
    placeStone(1, 640, 284);
    state.phase = 'endOver';
    state.banner = {
      title: 'YOU SCORES 3',
      subtitle: 'A big end! The crowd is on its feet. Next end shortly…',
      color: '#7fd8c8',
    };
    state.message = 'Three points and the hammer changes hands.';
    state.stonesLeft = [0, 0];
  }
}

// ---- Main loop -----------------------------------------------------------
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (!state.demo) {
    if (state.phase === 'charging') {
      state.power += state.chargeDir * dt * 62;
      if (state.power >= 100) { state.power = 100; state.chargeDir = -1; }
      if (state.power <= 0) { state.power = 0; state.chargeDir = 1; }
    }
    if (state.phase === 'cpuWait' && now >= state.cpuAt) cpuDeliver();
    if (state.phase === 'endOver' && now >= state.bannerUntil) {
      state.banner = null;
      startEnd();
    }
  }

  if (state.phase === 'running') {
    const delivered = state.stones.find((s) => s.id === state.deliveredId);
    const sweepingNow = state.sweeping && delivered && delivered.team === 0;
    if (!state.demo) setSweeping(!!sweepingNow);
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const events = stepPhysics(state.stones, dt / steps, sweepingNow, state.deliveredId);
      for (const event of events) {
        if (event.type === 'hit' && !state.demo) stoneClick(event.strength);
        if (event.type === 'removed' && !state.demo) {
          logLine(event.reason === 'hog'
            ? '  → hogged! Stone removed.'
            : '  → stone out of play.');
        }
      }
    }
    if (state.demo && delivered) {
      // Keep the staged stone running forever for the screenshot.
      delivered.vy = -168;
      delivered.vx = -14;
      delivered.moving = true;
      if (delivered.y < 330) delivered.y = 392;
    }
    if (!state.demo && !anyMoving(state.stones)) finishShot();
  }

  drawArena(ctx, now);
  drawSheet(ctx);
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  drawTrail(ctx, delivered);
  if (state.phase === 'aim' || state.phase === 'charging') drawAimGuide(ctx, state);
  const shot = scoreEnd(state.stones);
  for (const stone of state.stones) {
    const isShot = shot.team === stone.team
      && Math.hypot(stone.x - SHEET.centerX, stone.y - SHEET.houseY)
        === Math.min(...state.stones.map((s) => Math.hypot(s.x - SHEET.centerX, s.y - SHEET.houseY)));
    drawStone(ctx, stone, isShot && state.stones.length > 1);
  }
  if (state.phase === 'running') drawSweepers(ctx, delivered, now);
  drawScoreboard(ctx, state);
  drawControlsPanel(ctx, state);
  drawShotLog(ctx, state);
  drawHowTo(ctx, state);
  if (state.banner) drawBanner(ctx, state.banner.title, state.banner.subtitle, state.banner.color);

  requestAnimationFrame(frame);
}

const params = new URLSearchParams(location.search);
const scene = params.get('scene');
if (scene) {
  setupDemo(scene);
} else {
  restartMatch();
}
requestAnimationFrame(frame);
