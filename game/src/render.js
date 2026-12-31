// All drawing: the arena, the pebbled sheet, the house, stones with
// handles, the brush trail, aim guide, power meter and scoreboard.
import { VIEW, SHEET, RULES, TEAMS } from './config.js';
import { scoreEnd } from './physics.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawArena(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0a1c30');
  grad.addColorStop(0.55, '#071627');
  grad.addColorStop(1, '#040d18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Aurora ribbons over the arena roof.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 16) {
      const y = 26 + band * 22 + Math.sin(x / 190 + time / 2600 + band) * 15;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,224,178,.20)', 'rgba(80,170,255,.16)', 'rgba(190,120,255,.12)'][band];
    ctx.lineWidth = 13 - band * 3;
    ctx.stroke();
  }

  // Crowd silhouettes and arena boards either side of the sheet.
  ctx.fillStyle = 'rgba(16,38,60,.9)';
  ctx.fillRect(0, 96, SHEET.left - 26, VIEW.height - 96);
  ctx.fillRect(SHEET.right + 26, 96, VIEW.width - SHEET.right - 26, VIEW.height - 96);
  for (let row = 0; row < 9; row++) {
    for (let i = 0; i < 46; i++) {
      const x = 14 + ((i * 97 + row * 53) % (SHEET.left - 60));
      const y = 112 + row * 26 + ((i * 31 + row * 17) % 9);
      ctx.fillStyle = `hsla(${(i * 47 + row * 80) % 360},42%,${26 + (i % 5) * 5}%,.75)`;
      ctx.beginPath(); ctx.arc(x, y, 5.2, 0, Math.PI * 2); ctx.fill();
      const x2 = VIEW.width - x;
      ctx.beginPath(); ctx.arc(x2, y, 5.2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawSheet(ctx) {
  const { left, right, top, bottom, centerX, houseY } = SHEET;
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#eef6fb');
  ice.addColorStop(0.5, '#dcecf6');
  ice.addColorStop(1, '#cfe2f0');
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,120,165,.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Pebbled ice texture (deterministic so frames never shimmer).
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  for (let i = 0; i < 650; i++) {
    const x = left + 6 + ((i * 173) % (right - left - 12));
    const y = top + 6 + ((i * 269) % (bottom - top - 12));
    ctx.fillRect(x, y, 2, 1.4);
  }

  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(40,90,150,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(centerX, top + 4); ctx.lineTo(centerX, bottom - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(left + 4, houseY); ctx.lineTo(right - 4, houseY); ctx.stroke();

  // The house: 12, 8 and 4 foot rings plus the button.
  const rings = [
    [SHEET.houseOuter, '#2f6fb4'],
    [SHEET.houseMid, '#f4f9fc'],
    [SHEET.houseInner, '#d23b47'],
    [SHEET.button, '#f4f9fc'],
  ];
  for (const [r, color] of rings) {
    ctx.beginPath();
    ctx.arc(centerX, houseY, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,70,110,.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Hog line, back line, hack.
  ctx.fillStyle = '#d23b47';
  ctx.fillRect(left + 3, SHEET.hogLineY - 3, right - left - 6, 6);
  ctx.fillStyle = 'rgba(40,90,150,.8)';
  ctx.fillRect(left + 3, SHEET.backLineY - 2, right - left - 6, 4);
  ctx.fillStyle = '#23405c';
  roundRect(ctx, centerX - 26, SHEET.hackY + 16, 52, 10, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(35,64,92,.75)';
  ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOG LINE', left + 10, SHEET.hogLineY - 9);
  ctx.fillText('BACK LINE', left + 10, SHEET.backLineY - 8);
}

export function drawTrail(ctx, stone) {
  if (!stone || stone.trail.length < 2) return;
  for (let i = 1; i < stone.trail.length; i++) {
    const p = stone.trail[i];
    const fade = i / stone.trail.length;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.swept ? 15 : 8, 0, Math.PI * 2);
    ctx.fillStyle = p.swept
      ? `rgba(255,255,255,${0.20 * fade})`
      : `rgba(120,170,215,${0.13 * fade})`;
    ctx.fill();
  }
  // Brush strokes across the swept path.
  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.lineWidth = 2;
  for (let i = 4; i < stone.trail.length; i += 5) {
    const p = stone.trail[i];
    if (!p.swept) continue;
    ctx.beginPath();
    ctx.moveTo(p.x - 16, p.y + 6);
    ctx.lineTo(p.x + 16, p.y - 6);
    ctx.stroke();
  }
}

export function drawStone(ctx, stone, highlight) {
  const team = TEAMS[stone.team];
  const r = SHEET.stoneRadius;
  ctx.save();
  ctx.translate(stone.x, stone.y);
  // Shadow and granite body.
  ctx.beginPath();
  ctx.ellipse(2, 4, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,50,80,.28)';
  ctx.fill();
  const body = ctx.createRadialGradient(-4, -5, 2, 0, 0, r);
  body.addColorStop(0, '#aeb9c2');
  body.addColorStop(0.65, '#77828d');
  body.addColorStop(1, '#4c565f');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(25,35,45,.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Running band.
  ctx.beginPath(); ctx.arc(0, 0, r - 3.4, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(230,240,248,.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Coloured handle, rotated by the stone's spin.
  ctx.rotate(stone.angle);
  ctx.beginPath(); ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  roundRect(ctx, -7.5, -2.4, 15, 4.8, 2.4);
  ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = team.dark; ctx.fill();
  ctx.restore();

  if (highlight) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + 6 + Math.sin(Date.now() / 180) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = team.glow;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

export function drawSweepers(ctx, stone, time) {
  if (!stone || !stone.moving) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 8) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const px = -uy;
  const py = ux;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 30 + px * side * 20;
    const by = stone.y + uy * 30 + py * side * 20;
    const swing = Math.sin(time / 55 + side) * 9;
    // Broom head scrubbing the ice.
    ctx.save();
    ctx.translate(bx + px * swing, by + py * swing);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = '#173a5c';
    roundRect(ctx, -4, -15, 8, 30, 3);
    ctx.fill();
    ctx.fillStyle = '#f5b921';
    ctx.fillRect(-4, -15, 8, 5);
    ctx.restore();
    // Sweeper figure skating beside the stone.
    const fx = stone.x + px * side * 34;
    const fy = stone.y + py * side * 34;
    ctx.beginPath(); ctx.arc(fx, fy - 8, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c9a0'; ctx.fill();
    ctx.strokeStyle = TEAMS[stone.team].color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(fx, fy - 2); ctx.lineTo(fx - ux * 4, fy + 13); ctx.stroke();
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 2);
    ctx.lineTo(bx + px * swing * 0.6, by + py * swing * 0.6);
    ctx.stroke();
  }
}

export function drawAimGuide(ctx, state) {
  const { aimX, curl, power } = state;
  const startX = SHEET.centerX;
  const startY = SHEET.hackY;
  // Projected path with curl, dotted.
  const speed = RULES.minSpeed + (power / 100) * (RULES.maxSpeed - RULES.minSpeed);
  const dx = aimX - startX;
  const dy = SHEET.houseY - startY;
  const len = Math.hypot(dx, dy);
  let x = startX; let y = startY;
  let vx = (dx / len) * speed;
  let vy = (dy / len) * speed;
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let step = 0; step < 150; step++) {
    const sp = Math.hypot(vx, vy);
    if (sp < 6) break;
    const bite = Math.max(0, 1 - sp / 620);
    const lateral = curl * RULES.curlAccel * bite;
    vx += (-vy / sp) * lateral * (1 / 30);
    vy += (vx / sp) * lateral * (1 / 30);
    const ns = Math.max(0, sp - RULES.friction * (1 / 30));
    vx = (vx / sp) * ns;
    vy = (vy / sp) * ns;
    x += vx * (1 / 30);
    y += vy * (1 / 30);
    if (step % 3 === 0) {
      ctx.beginPath();
      ctx.arc(x, y, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    if (y < SHEET.top || x < SHEET.left || x > SHEET.right) break;
  }
  // Resting marker where the stone would stop.
  ctx.beginPath();
  ctx.arc(x, y, SHEET.stoneRadius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(227,63,78,.9)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Broom target at the aim point.
  ctx.strokeStyle = '#173a5c';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(aimX, SHEET.houseY - 26); ctx.lineTo(aimX, SHEET.houseY + 4); ctx.stroke();
  ctx.fillStyle = '#173a5c';
  roundRect(ctx, aimX - 13, SHEET.houseY + 2, 26, 7, 3);
  ctx.fill();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,26,44,.96)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,190,240,.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export function drawScoreboard(ctx, state) {
  panel(ctx, 22, 22, 398, 314);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf5ff';
  ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText('AURORA CURLING', 42, 62);
  ctx.fillStyle = '#7fd8c8';
  ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText('CLASH', 42, 96);

  ctx.fillStyle = '#cfe7fa';
  ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
  const endLabel = state.phase === 'matchOver'
    ? 'FINAL'
    : `END ${Math.min(state.end, RULES.ends)} OF ${RULES.ends}`;
  ctx.fillText(endLabel, 42, 132);
  ctx.fillStyle = '#ffd970';
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`🔨 HAMMER: ${TEAMS[state.hammer].name}`, 190, 132);

  // Per-end score grid.
  const gx = 42; const gy = 150;
  const colW = 44; const rowH = 34;
  ctx.font = '700 14px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#8fb8d8';
  ctx.fillText('END', gx, gy + 20);
  for (let e = 0; e < RULES.ends; e++) {
    ctx.fillText(String(e + 1), gx + 118 + e * colW, gy + 20);
  }
  ctx.fillText('TOTAL', gx + 118 + RULES.ends * colW, gy + 20);
  TEAMS.forEach((team, t) => {
    const y = gy + 30 + t * rowH;
    ctx.fillStyle = team.color;
    ctx.beginPath(); ctx.arc(gx + 9, y + 12, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eaf5ff';
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText(team.name === 'AURORA CPU' ? 'CPU' : team.name, gx + 24, y + 17);
    ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
    for (let e = 0; e < RULES.ends; e++) {
      const v = state.endScores[e] ? state.endScores[e][t] : null;
      ctx.fillStyle = v ? '#ffd970' : '#5f83a3';
      ctx.fillText(v === null ? '·' : String(v), gx + 118 + e * colW, y + 17);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px "Segoe UI", Arial, sans-serif';
    ctx.fillText(String(state.totals[t]), gx + 118 + RULES.ends * colW, y + 18);
  });

  // Stones remaining as pips, and who is shot right now.
  ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
  TEAMS.forEach((team, t) => {
    const y = 272 + t * 26;
    ctx.fillStyle = '#cfe7fa';
    ctx.fillText(`${team.name} stones`, 42, y);
    for (let i = 0; i < RULES.stonesPerTeam; i++) {
      ctx.beginPath();
      ctx.arc(222 + i * 27, y - 5, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < state.stonesLeft[t] ? team.color : 'rgba(120,150,180,.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });
  const shot = scoreEnd(state.stones);
  ctx.fillStyle = '#ffd970';
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText(
    shot.team === -1 ? 'House is empty — draw one in!'
      : `Shot stone: ${TEAMS[shot.team].name} counting ${shot.points}`,
    42, 328,
  );
}

export function drawControlsPanel(ctx, state) {
  panel(ctx, 860, 22, 398, 300);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf5ff';
  ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SKIP’S CALL', 882, 56);
  ctx.fillStyle = '#cfe7fa';
  ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
  wrapText(ctx, state.message, 882, 86, 356, 22, 3);

  // Curl selector.
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText('ROTATION  (Q / E)', 882, 168);
  for (const [value, label, x] of [[-1, '↺ CURL LEFT', 882], [1, 'CURL RIGHT ↻', 1062]]) {
    const active = state.curl === value;
    ctx.fillStyle = active ? '#1d6fb8' : 'rgba(40,80,120,.5)';
    roundRect(ctx, x, 178, 168, 38, 9);
    ctx.fill();
    ctx.strokeStyle = active ? '#9fd8ff' : 'rgba(120,190,240,.3)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 84, 202);
    ctx.textAlign = 'left';
  }

  // Power meter with weight zones.
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText('WEIGHT — HOLD, RELEASE TO DELIVER', 882, 244);
  const mx = 882; const my = 256; const mw = 356; const mh = 26;
  const zones = [
    [0, 12, '#3f7fbf', 'GUARD'],
    [12, 30, '#2fae72', 'DRAW'],
    [30, 60, '#e0a51f', 'HIT'],
    [60, 100, '#d23b47', 'PEEL'],
  ];
  for (const [from, to, color, label] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(mx + (from / 100) * mw, my, ((to - from) / 100) * mw, mh);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#eaf5ff';
    ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, mx + ((from + to) / 200) * mw, my + 17);
    ctx.textAlign = 'left';
  }
  const fillW = (state.power / 100) * mw;
  const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, '#39c2d7');
  grad.addColorStop(0.55, '#ffd970');
  grad.addColorStop(1, '#ff5a4e');
  ctx.fillStyle = grad;
  ctx.fillRect(mx, my + mh + 4, fillW, 9);
  ctx.strokeStyle = 'rgba(160,210,250,.6)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(mx, my, mw, mh);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${Math.round(state.power)}%`, mx + mw - 52, my - 8);
}

export function drawShotLog(ctx, state) {
  panel(ctx, 22, 344, 398, 352);
  ctx.fillStyle = '#eaf5ff';
  ctx.font = '800 18px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SHOT LOG', 42, 378);
  ctx.font = '600 14.5px "Segoe UI", Arial, sans-serif';
  state.log.slice(-11).forEach((line, i) => {
    ctx.fillStyle = i === state.log.slice(-11).length - 1 ? '#ffd970' : '#a9cbe6';
    ctx.fillText(line, 42, 408 + i * 25);
  });
}

export function drawHowTo(ctx, state) {
  panel(ctx, 860, 344, 398, 352);
  ctx.fillStyle = '#eaf5ff';
  ctx.font = '800 18px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOW TO PLAY', 882, 378);
  ctx.fillStyle = '#cfe7fa';
  ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
  const lines = [
    '🖱  Move the mouse — the broom',
    '     sets your line.',
    'Q / E — choose which way the',
    '     stone curls as it slows.',
    'Hold mouse / Space — charge',
    '     weight. Release to deliver.',
    'Hold mouse while it runs —',
    '     SWEEP! Less friction,',
    '     straighter, runs farther.',
    '',
    'Closest stone to the button',
    'scores; every stone nearer',
    'than their best counts one.',
    'Blank the end to keep hammer.',
    '',
    'R — restart match',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 882, 408 + i * 21));
}

export function drawBanner(ctx, title, subtitle, color) {
  ctx.fillStyle = 'rgba(4,14,26,.62)';
  ctx.fillRect(0, 268, VIEW.width, 168);
  ctx.textAlign = 'center';
  ctx.fillStyle = color || '#ffffff';
  ctx.font = '900 56px "Segoe UI", Arial, sans-serif';
  ctx.fillText(title, VIEW.width / 2, 348);
  ctx.fillStyle = '#d8ecfb';
  ctx.font = '600 21px "Segoe UI", Arial, sans-serif';
  ctx.fillText(subtitle, VIEW.width / 2, 390);
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      line = word;
      if (lines >= maxLines) return;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}
