// Game: the end-of-match podium (online matches). After the Finisher Cam's slow
// motion the court cuts to an arena: the winner on the tall 1st place pillar,
// the loser on 2nd, the match's spectators seated on the bleachers behind them,
// and the winner's voice line (js/account/voice-line.js). Pure drawing; the
// timing lives in js/game/replay.js. Nothing here strobes.

function podiumEase(k) { k = Math.max(0, Math.min(1, k)); return 1 - Math.pow(1 - k, 3); }

// A seated or standing slime: half disc, one eye looking toward (lookX, lookY).
function podiumSlime(g, cx, baseY, r, color, lookX, lookY, squash) {
  var sy = squash || 1;
  g.save();
  g.translate(cx, baseY); g.scale(1 / Math.sqrt(sy), sy);
  g.fillStyle = color;
  g.beginPath(); g.arc(0, 0, r, Math.PI, Math.PI * 2); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,.14)';
  g.beginPath(); g.arc(-r * 0.3, -r * 0.55, r * 0.28, 0, Math.PI * 2); g.fill();
  var ex = r * 0.3 * (lookX < cx ? -1 : 1), ey = -r * 0.5;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, r / 4, 0, Math.PI * 2); g.fill();
  var dx = lookX - (cx + ex), dy = lookY - (baseY + ey), d = Math.hypot(dx, dy) || 1;
  g.fillStyle = '#000'; g.beginPath(); g.arc(ex + r / 8 * dx / d, ey + r / 8 * dy / d, r / 8, 0, Math.PI * 2); g.fill();
  g.restore();
}

// Bleacher rows (back to front) and the seat each spectator takes: the front
// rows fill first, from the middle outward, so a small crowd sits close.
function podiumBleachers(w, h, spread) {
  var rows = [], n = 4, rowH = h * 0.068, top = h * 0.15;
  for (var i = 0; i < n; i++) {
    var rw = w * (0.62 + i * 0.07);
    rows.push({ y: top + i * rowH, h: rowH, x0: (w - rw) / 2, x1: (w + rw) / 2 });
  }
  var seats = [], seatW = rowH * (spread ? 1.9 : 0.95);   // a small crowd spreads out so names fit
  for (var r = n - 1; r >= 0; r--) {
    var row = rows[r], count = Math.floor((row.x1 - row.x0) / seatW), mid = (row.x0 + row.x1) / 2;
    for (var s = 0; s < count; s++) {
      var off = Math.ceil(s / 2) * (s % 2 ? -1 : 1);
      var x = mid + off * seatW + (count % 2 ? 0 : seatW / 2);
      if (x > row.x0 + seatW * 0.4 && x < row.x1 - seatW * 0.4) seats.push({ x: x, y: row.y + row.h * 0.78, r: row.h * 0.34, row: r });
    }
  }
  return { rows: rows, seats: seats };
}

function podiumPillar(g, cx, floorY, pw, ph, place, rise) {
  var top = floorY - ph * rise;
  var gold = place === 1;
  var grd = g.createLinearGradient(cx - pw / 2, 0, cx + pw / 2, 0);
  grd.addColorStop(0, gold ? '#8a6a12' : '#5b6170');
  grd.addColorStop(0.45, gold ? '#ffe27a' : '#d9dee8');
  grd.addColorStop(1, gold ? '#9c7614' : '#6a7080');
  g.fillStyle = grd;
  g.fillRect(cx - pw / 2, top, pw, floorY - top);
  g.fillStyle = gold ? '#fff3b0' : '#f2f5fa';
  g.fillRect(cx - pw / 2 - 4, top - 6, pw + 8, 8);
  g.save();
  g.beginPath(); g.rect(cx - pw / 2, top, pw, floorY - top); g.clip();
  g.fillStyle = gold ? 'rgba(90,60,0,.85)' : 'rgba(40,45,60,.8)';
  g.textAlign = 'center';
  g.font = 'bold ' + Math.round(ph * (gold ? 0.42 : 0.5)) + 'px "Courier New", monospace';
  g.fillText(String(place), cx, top + ph * (gold ? 0.52 : 0.62));
  g.font = 'bold ' + Math.round(Math.max(12, pw * 0.1)) + 'px "Courier New", monospace';
  g.fillText(gold ? '1ST' : '2ND', cx, top + ph * (gold ? 0.75 : 0.88));
  g.restore();
  return top - 6;
}

// Confetti from the top once the winner lands: fixed pieces, smooth motion.
function podiumConfetti(g, w, h, t, color) {
  if (t <= 0) return;
  var cols = ['#ffd700', '#ffffff', color, '#00ffcc', '#ff3d8b'];
  for (var i = 0; i < 70; i++) {
    var seed = Math.sin(i * 91.7) * 10000, fr = seed - Math.floor(seed);
    var x = (fr * 1.3 - 0.15) * w + Math.sin(t * 1.6 + i) * w * 0.02;
    var y = -20 + (t * (70 + fr * 90) + fr * 300) % (h * 0.95);
    g.save();
    g.translate(x, y); g.rotate(t * (1 + fr * 3) + i);
    g.globalAlpha = Math.min(1, t * 2) * 0.9;
    g.fillStyle = cols[i % cols.length];
    g.fillRect(-4, -2, 8, 4);
    g.restore();
  }
}

// P = { t, wName, lName, wCfg, lCfg, scoreW, scoreL, spectators, spectatorTotal, level, speaking, fxOn }
function drawPodium(g, w, h, P) {
  var t = P.t, floorY = h * 0.86;
  var bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#05030f'); bg.addColorStop(0.55, '#140b30'); bg.addColorStop(1, '#0a0618');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);

  // Bleachers and the crowd.
  var crowd = P.spectators || [];
  var B = podiumBleachers(w, h, crowd.length <= 12);
  B.rows.forEach(function(row) {
    g.fillStyle = 'rgba(30,22,64,.95)'; g.fillRect(row.x0, row.y, row.x1 - row.x0, row.h);
    g.fillStyle = 'rgba(0,255,200,.22)'; g.fillRect(row.x0, row.y + row.h * 0.78, row.x1 - row.x0, 2);
  });
  var cheer = P.speaking ? 0.5 + P.level : 0.25;
  var winX = w * 0.44, winY = floorY - h * 0.3;
  crowd.forEach(function(s, i) {
    var seat = B.seats[i];
    if (!seat) return;
    var hop = Math.max(0, Math.sin(t * 6 + i * 1.7)) * seat.r * 0.35 * cheer;
    podiumSlime(g, seat.x, seat.y - hop, seat.r, s.color || '#00ff00', winX, winY, 1);
    if (typeof drawHatAt === 'function') drawHatAt(g, seat.x, seat.y - hop - seat.r + 1, seat.r, { hat: s.hat, anim: s.hatAnim, drawing: [] });
    if (crowd.length <= 12) {
      g.fillStyle = 'rgba(255,255,255,.6)'; g.textAlign = 'center';
      g.font = '12px "Courier New", monospace';
      g.fillText(String(s.name || '').slice(0, 10), seat.x, seat.y + 13);
    }
  });
  var total = Math.max(crowd.length, P.spectatorTotal || 0);

  // Stage floor.
  var fl = g.createLinearGradient(0, floorY, 0, h);
  fl.addColorStop(0, '#2a1f55'); fl.addColorStop(1, '#07040f');
  g.fillStyle = fl; g.fillRect(0, floorY, w, h - floorY);
  g.fillStyle = 'rgba(0,255,200,.35)'; g.fillRect(0, floorY, w, 2);
  g.textAlign = 'left'; g.font = 'bold ' + Math.round(Math.max(12, h * 0.024)) + 'px "Courier New", monospace';
  g.fillStyle = 'rgba(0,255,200,.7)';
  g.fillText(total ? '観客  ' + total + ' WATCHING' : '観客  NO SPECTATORS', w * 0.04, floorY + h * 0.07);

  // Spotlights sway slowly onto both pillars.
  var x1 = w * 0.44, x2 = w * 0.63;
  [[x1, 0.22, '255,240,170'], [x2, 0.12, '200,220,255']].forEach(function(s, i) {
    var sway = Math.sin(t * 0.7 + i * 2) * w * 0.01;
    var cg = g.createLinearGradient(0, 0, 0, floorY);
    cg.addColorStop(0, 'rgba(' + s[2] + ',0)'); cg.addColorStop(1, 'rgba(' + s[2] + ',' + s[1] + ')');
    g.fillStyle = cg;
    g.beginPath(); g.moveTo(s[0] - w * 0.02, -10); g.lineTo(s[0] + w * 0.02, -10);
    g.lineTo(s[0] + sway + w * 0.1, floorY); g.lineTo(s[0] + sway - w * 0.1, floorY); g.closePath(); g.fill();
  });

  // Pillars rise, then the slimes drop onto them.
  var rise = podiumEase(t / 0.6), pw = Math.min(w * 0.16, h * 0.3);
  var top1 = podiumPillar(g, x1, floorY, pw, h * 0.26, 1, rise);
  var top2 = podiumPillar(g, x2, floorY, pw, h * 0.16, 2, rise);
  // 2v2: both teammates share their pillar, a little smaller, side by side.
  var team = !!(P.wCfg2 || P.lCfg2);
  var r = team ? pw * 0.22 : Math.min(h * 0.075, pw * 0.38), off = team ? pw * 0.24 : 0;

  function drop(delay, targetY) {
    var k = (t - delay) / 0.45;
    if (k < 0) return null;
    if (k < 1) return targetY - (1 - k * k) * h * 0.6;
    return targetY - Math.abs(Math.sin((k - 1) * 7)) * r * 0.4 * Math.max(0, 1 - (k - 1) * 1.4);
  }
  var y2 = drop(0.55, top2), y1 = drop(0.75, top1);
  function stand(cx, y, cfg, fallback, lookX, lookY, squash) {
    podiumSlime(g, cx, y, r, (cfg && cfg.color) || fallback, lookX, lookY, squash);
    if (typeof drawHatAt === 'function' && cfg) drawHatAt(g, cx, y - r * squash + 1, r, cfg);
  }
  if (y2 !== null) {
    stand(x2 - off, y2, P.lCfg, '#ff0000', x1, y1 || top1, 1);
    if (team) stand(x2 + off, y2, P.lCfg2, '#ff8800', x1, y1 || top1, 1);
  }
  if (y1 !== null) {
    var squash = 1 + (P.speaking ? P.level * 0.22 : 0);
    if (P.speaking) {
      g.strokeStyle = 'rgba(255,215,0,' + (0.25 + P.level * 0.6) + ')'; g.lineWidth = 3;
      g.beginPath(); g.arc(x1, y1 - r * 0.4, (team ? r * 2.4 : r * 1.3) + r * P.level * 0.5, 0, Math.PI * 2); g.stroke();
    }
    stand(x1 - off, y1, P.wCfg, '#00ff00', w / 2, h * 0.3, squash);
    if (team) stand(x1 + off, y1, P.wCfg2, '#00ccff', w / 2, h * 0.3, squash);
  }
  if (P.fxOn) podiumConfetti(g, w, h, t - 0.9, (P.wCfg && P.wCfg.color) || '#00ff00');

  // Names and the result.
  var a = podiumEase((t - 0.9) / 0.5);
  g.save();
  g.globalAlpha = a; g.textAlign = 'center';
  g.fillStyle = '#fff'; g.shadowColor = (P.wCfg && P.wCfg.color) || '#ffd700'; g.shadowBlur = 22;
  var title = String(P.wName || '').slice(0, 36);
  g.font = 'bold ' + Math.round(h * (title.length > 24 ? 0.045 : 0.06)) + 'px "Courier New", monospace';
  g.fillText(title, w / 2, h * 0.08 - (1 - a) * 16);
  g.shadowBlur = 10; g.fillStyle = '#ffd700';
  g.font = 'bold ' + Math.round(h * 0.03) + 'px "Yu Gothic", "Meiryo", sans-serif';
  g.fillText('勝利  V I C T O R Y   ' + P.scoreW + ' - ' + P.scoreL, w / 2, h * 0.125);
  g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.75)';
  g.font = 'bold ' + Math.round(Math.max(12, h * 0.028)) + 'px "Courier New", monospace';
  // 2v2 team names ("A & B") stack one per line so the two pillars' labels never collide.
  var lh = h * 0.036;
  function label(name, x) {
    var lines = String(name || '').split(' & ');
    lines.forEach(function(n, i) { g.fillText(n.slice(0, 16), x, floorY + h * 0.06 + i * lh); });
    return lines.length;
  }
  label(P.lName, x2);
  g.fillStyle = '#ffd700';
  var wl = label(P.wName, x1);
  if (P.speaking) { g.fillStyle = 'rgba(255,215,0,.85)'; g.fillText('▶ VOICE LINE', x1, floorY + h * 0.11 + (wl - 1) * lh); }
  g.restore();
}
