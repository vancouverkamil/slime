// Stage 0: Starliner Deck. The court is on the open deck of a ship cruising
// through deep space. Stars pass in three depths, a ringed planet drifts by
// over minutes, freighter convoys cross now and then. The later and closer
// the match, the faster the ship flies: near stars stretch into streaks and
// the engines burn brighter. Match point: the jump to warp.
(function() {
  var warp = 0, lastT = 0;

  function sky(w, gy) {
    return stageBake('s0sky', w, gy, function(g) {
      stageVGrad(g, 0, 0, w, gy, [[0, '#06051a'], [0.55, '#120b30'], [1, '#2a1650']]);
    });
  }

  // Nebula: long painted ribbons, not blobs. Twice the screen wide so it tiles.
  function nebula(w, gy) {
    return stageBake('s0neb', w * 2, gy, function(g, W, H) {
      var r = stageRng(11);
      g.lineCap = 'round';
      for (var i = 0; i < 150; i++) {
        var y = H * (0.12 + 0.55 * r()), x = W * r(), len = W * (0.06 + 0.16 * r());
        var col = r() < 0.65 ? '126,72,210' : '46,170,225';
        g.strokeStyle = 'rgba(' + col + ',' + (0.012 + 0.03 * r()) + ')';
        g.lineWidth = H * (0.006 + 0.035 * r());
        var c1 = H * 0.08 * (r() - 0.5), c2 = H * 0.08 * (r() - 0.5), dy = H * 0.1 * (r() - 0.5);
        [x, x - W].forEach(function(xx) {
          g.beginPath(); g.moveTo(xx, y);
          g.bezierCurveTo(xx + len * 0.3, y + c1, xx + len * 0.7, y + c2, xx + len, y + dy); g.stroke();
        });
      }
    });
  }

  function stars(w, gy, layer) {
    return stageBake('s0stars' + layer, w, gy, function(g, W, H) {
      var r = stageRng(100 + layer), n = [180, 90, 40][layer], u = H / 300;
      for (var i = 0; i < n; i++) {
        var x = W * r(), y = H * r() * 0.97, s = Math.max(1, Math.round((0.8 + layer * 0.7 + r()) * u * 0.8));
        g.fillStyle = r() < 0.15 ? 'rgba(255,210,170,' + (0.5 + layer * 0.2) + ')' : 'rgba(210,225,255,' + (0.35 + layer * 0.25) + ')';
        g.fillRect(Math.round(x), Math.round(y), s, s);
        if (layer === 2 && r() < 0.3) { g.fillRect(x - s * 2, y + s / 2 - 0.5, s * 5, 1); g.fillRect(x + s / 2 - 0.5, y - s * 2, 1, s * 5); }
      }
    });
  }

  // A banded gas giant with a crisp night side and a tilted ring.
  function planet(R) {
    return stageBake('s0planet', R * 4, R * 2.6, function(g, W, H) {
      var cx = W / 2, cy = H / 2;
      function ring(front) {
        g.save(); g.translate(cx, cy); g.rotate(-0.28); g.scale(1, 0.24);
        g.beginPath(); g.arc(0, 0, R * 1.5, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
        g.lineWidth = R * 0.5; g.strokeStyle = 'rgba(214,170,120,.55)'; g.stroke();
        g.lineWidth = R * 0.08; g.strokeStyle = 'rgba(255,226,180,.7)'; g.stroke();
        g.restore();
      }
      ring(false);
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
      var bands = ['#c98a5a', '#e2b07a', '#a86a48', '#d99c6a', '#8a5240', '#e8c08e', '#b77852'];
      for (var i = 0; i < 14; i++) { g.fillStyle = bands[i % bands.length]; g.fillRect(cx - R, cy - R + i * (R * 2 / 14), R * 2, R * 2 / 14 + 1); }
      g.fillStyle = 'rgba(20,8,30,.8)';
      g.beginPath(); g.arc(cx + R * 0.55, cy + R * 0.35, R * 1.25, 0, Math.PI * 2); g.fill();
      g.restore();
      // A thin lit rim on the sun side (upper left).
      g.strokeStyle = 'rgba(255,236,200,.75)'; g.lineWidth = Math.max(1, R * 0.03);
      g.beginPath(); g.arc(cx, cy, R - 1, Math.PI * 0.95, Math.PI * 1.6); g.stroke();
      ring(true);
    });
  }

  function convoy(g, x, y, u, sp) {
    for (var k = 0; k < 3; k++) {
      var sx = x + k * 70 * u, sy = y + (k % 2) * 9 * u, L = (k === 1 ? 44 : 30) * u;
      g.fillStyle = '#1b1838';
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + L * 0.25, sy - 5 * u); g.lineTo(sx + L, sy - 4 * u);
      g.lineTo(sx + L, sy + 4 * u); g.lineTo(sx + L * 0.25, sy + 5 * u); g.closePath(); g.fill();
      g.fillStyle = '#ffcf8a';
      for (var d = 0.35; d < 0.95; d += 0.12) g.fillRect(sx + L * d, sy - 1 * u, 2 * u, 1.2 * u);
      g.globalCompositeOperation = 'lighter';
      stageDrawGlow(g, '90,220,255', sx + L + 3 * u, sy, 7 * u * (1 + sp * 0.1), 0.8);
      g.globalCompositeOperation = 'source-over';
    }
  }

  function deck(w, h, gy) {
    return stageBake('s0deck', w, h - gy, function(g, W, H) {
      stageFloor(g, W, H, 0, { top: '#2a2c46', bottom: '#0d0d1c', line: 'rgba(130,150,210,.16)', edge: '#8ff4ff', sheen: 'rgba(140,200,255,.08)' });
      var u = H / 75, r = stageRng(5);
      g.fillStyle = 'rgba(0,0,0,.25)';
      for (var i = 0; i < 40; i++) g.fillRect(W * r(), H * (0.2 + 0.8 * r()), 3 * u, 2 * u);   // rivets and vents
      // Hazard chevrons at the deck's front edge.
      for (var x = 0; x < W; x += 26 * u) {
        g.fillStyle = (x / (26 * u)) % 2 ? 'rgba(255,190,60,.55)' : 'rgba(20,20,30,.6)';
        g.beginPath(); g.moveTo(x, H); g.lineTo(x + 13 * u, H - 7 * u); g.lineTo(x + 26 * u, H - 7 * u); g.lineTo(x + 13 * u, H); g.fill();
      }
    });
  }

  // The ship's bridge tower at the bow (right edge): lit windows, a beacon.
  function bridge(g, w, gy, u, t) {
    var x = w - 120 * u, top = gy - 150 * u;
    g.fillStyle = '#14142a';
    g.beginPath(); g.moveTo(x, gy - 10 * u); g.lineTo(x + 18 * u, top + 40 * u); g.lineTo(x + 30 * u, top);
    g.lineTo(w + 2, top - 10 * u); g.lineTo(w + 2, gy - 10 * u); g.closePath(); g.fill();
    g.fillStyle = '#2b2c50'; g.fillRect(x + 30 * u, top, w - x, 3 * u);
    var r = stageRng(3);
    for (var row = 0; row < 6; row++) for (var col = 0; col < 7; col++) {
      if (r() < 0.35) continue;
      g.fillStyle = r() < 0.2 ? '#9ff6ff' : '#ffcf8a';
      g.fillRect(x + (36 + col * 12) * u, top + (14 + row * 18) * u, 6 * u, 3 * u);
    }
    g.fillStyle = '#2b2c50'; g.fillRect(x + 60 * u, top - 40 * u, 2 * u, 40 * u);
    if (Math.sin(t * 3) > 0.6) { g.globalCompositeOperation = 'lighter'; stageDrawGlow(g, '255,80,90', x + 61 * u, top - 42 * u, 10 * u, 0.9); g.globalCompositeOperation = 'source-over'; }
  }

  // A thruster pod at the stern (left edge): a hard-edged flame that grows with speed.
  function thruster(g, gy, u, t, sp, I) {
    var cy = gy - 34 * u, fl = 0.85 + 0.15 * Math.sin(t * 31) * Math.sin(t * 9.7);
    var len = (30 + sp * 14) * u * fl;
    g.globalCompositeOperation = 'lighter';
    [['80,150,255', 1, 0.5], ['140,220,255', 0.7, 0.7], ['255,255,255', 0.35, 0.9]].forEach(function(c) {
      g.fillStyle = 'rgba(' + c[0] + ',' + c[2] + ')';
      g.beginPath(); g.moveTo(44 * u, cy - 11 * u * c[1]); g.lineTo(44 * u - len * c[1] - 30 * u, cy); g.lineTo(44 * u, cy + 11 * u * c[1]); g.closePath(); g.fill();
    });
    stageDrawGlow(g, '120,200,255', 30 * u, cy, (40 + I * 40) * u, 0.35);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#1e1f3a';
    g.beginPath(); g.moveTo(40 * u, cy - 16 * u); g.lineTo(110 * u, cy - 10 * u); g.lineTo(120 * u, gy - 10 * u); g.lineTo(40 * u, gy - 10 * u); g.lineTo(40 * u, cy + 16 * u); g.closePath(); g.fill();
    g.fillStyle = '#3a3d64'; g.fillRect(40 * u, cy - 16 * u, 4 * u, 32 * u);
  }

  registerStage(0, {
    name: 'Starliner Deck', text: '#cfe8ff',
    draw: function(g, S) {
      var w = S.w, h = S.h, gy = S.gy, t = S.t, u = h / 375;
      var dt = lastT ? Math.min(0.1, Math.max(0, t - lastT)) : 0; lastT = t;
      warp += ((S.matchPoint ? 1 : 0) - warp) * Math.min(1, dt * 0.7);
      var sp = 1 + S.I * 3.5 + warp * 7;                  // ship speed multiplier

      g.drawImage(sky(w, gy), 0, 0);
      stageScroll(g, nebula(w, gy), t * 4 * u, 0, w);
      var R = gy * 0.17, pl = planet(R);
      var px = w * 1.35 - ((t * 2.2 * u + w * 0.5) % (w * 1.9));
      g.drawImage(pl, px - pl.width / 2, gy * 0.26 - pl.height / 2);
      stageScroll(g, stars(w, gy, 0), t * 5 * u * sp, 0, w);
      stageScroll(g, stars(w, gy, 1), t * 14 * u * sp, 0, w);

      // Freighters cross every ~30 s at mid depth.
      var cyc = (t * 38 * u * (0.6 + sp * 0.4)) % (w * 3.2);
      convoy(g, w + 60 * u - cyc, gy * 0.58, u, sp);

      // Near stars: live, stretching into streaks as the ship speeds up.
      var r = stageRng(77), streak = Math.min(w * 0.3, Math.max(0, sp - 2) * 12 * u);
      g.fillStyle = 'rgba(220,235,255,.6)';
      for (var i = 0; i < 60; i++) {
        var v = (40 + 60 * r()) * u * sp, y = gy * 0.95 * r(), x = ((w * 1.2 * r() - t * v) % (w * 1.2) + w * 1.2) % (w * 1.2) - w * 0.1;
        g.fillRect(x, y, Math.max(2 * u, streak * (0.5 + r())), Math.max(1, 1.4 * u));
      }

      // Warp: lines rushing out of the horizon's centre.
      if (warp > 0.02) {
        var vx = w / 2, vy = gy * 0.55, rr = stageRng(9);
        g.strokeStyle = 'rgba(170,225,255,' + (0.45 * warp) + ')'; g.lineWidth = Math.max(1, 1.5 * u);
        for (var k = 0; k < 64; k++) {
          var a = rr() * Math.PI * 2, ph = (rr() + t * (1.4 + rr())) % 1, d0 = ph * w * 0.8, d1 = d0 + w * 0.12 * ph * warp;
          g.beginPath(); g.moveTo(vx + Math.cos(a) * d0, vy + Math.sin(a) * d0 * 0.6); g.lineTo(vx + Math.cos(a) * d1, vy + Math.sin(a) * d1 * 0.6); g.stroke();
        }
        g.fillStyle = 'rgba(120,180,255,' + (0.12 * warp) + ')'; g.fillRect(0, 0, w, gy);
      }

      // The deck's rail along the horizon, its running lights chase aft.
      g.fillStyle = '#121226'; g.fillRect(0, gy - 10 * u, w, 10 * u);
      g.fillStyle = '#3a3d64'; g.fillRect(0, gy - 10 * u, w, 2 * u);
      g.globalCompositeOperation = 'lighter';
      var chase = (t * 90 * u * (0.5 + sp * 0.3)) % (40 * u);
      for (var x = w - chase; x > -40 * u; x -= 40 * u) {
        var side = x < w / 2 ? 'left' : 'right';
        var boost = S.pulse > 0 && S.scorer === side ? S.pulse : 0;
        stageDrawGlow(g, boost ? '255,220,120' : '110,240,255', x, gy - 5 * u, (6 + boost * 10) * u, 0.55 + boost * 0.45);
      }
      g.globalCompositeOperation = 'source-over';
      bridge(g, w, gy, u, t);
      thruster(g, gy, u, t, sp, S.I);

      g.drawImage(deck(w, h, gy), 0, gy);
      g.drawImage(stageVignette(g, w, h, 0.45), 0, 0);
    },
  });
})();
