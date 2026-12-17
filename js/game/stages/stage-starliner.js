// Stage 0: Starliner Deck, in pixel art (pixel-kit.js). The court is the open
// deck of a ship cruising through deep space: a dithered nebula, stars in
// three depths, a banded gas giant drifting by, tumbling asteroids, freighter
// convoys. The later and closer the match, the faster the ship flies: stars
// stretch into streaks and the engine burns longer. Match point: warp.
(function() {
  var warp = 0, lastT = 0;
  var SKY = pxRamp(['#07061a', '#0d0b26', '#151033', '#1e1542', '#2a1b52', '#3a2462']);
  var NEB_V = pxRamp(['#1e1542', '#2f1f5e', '#4a2a7c', '#6b3a96', '#9a5cb4']);
  var NEB_T = pxRamp(['#1e1542', '#1b2f5c', '#1f4c78', '#2c7896', '#56b0bc']);
  var GIANT = pxRamp(['#5a2e2a', '#8a4a36', '#b06a44', '#d0905a', '#e8b878', '#f6dca4']);
  var NIGHT = pxRamp(['#0c0814', '#1e1020', '#341a26', '#4a2a2c']);
  var ROCK = pxRamp(['#120f20', '#2a2338', '#463a52', '#6a5a6c', '#9a8890']);
  var HULL = pxRamp(['#07070f', '#14162a', '#22263e', '#323855', '#464e70', '#6a76a0']);

  function sky(W, GY) {
    return stageBake('p0sky', W, GY, function(g) {
      pxPaint(g, W, GY, function(x, y) { return pxDither(SKY, y / GY, x, y); });
    });
  }

  // Nebula: two noise clouds (violet and teal), stepped and dithered. Tiles across 2W.
  function nebula(W, GY) {
    return stageBake('p0neb', W * 2, GY, function(g, NW) {
      var nv = pxNoise(7, 8), nt = pxNoise(19, 8), sky = SKY;
      pxPaint(g, NW, GY, function(x, y) {
        var fx = x / NW * 8, fy = y / GY * 3;
        var band = Math.max(0, 1 - Math.abs(y / GY - 0.42) * 2.6);
        var v = (nv(fx, fy, 5) - 0.42) * 2.2 * band, t = (nt(fx + 3, fy, 5) - 0.5) * 2.4 * band;
        if (v <= 0.05 && t <= 0.05) return null;
        return v > t ? pxDither(NEB_V, v, x, y) : pxDither(NEB_T, t, x, y);
      });
    });
  }

  function stars(W, GY, layer) {
    return stageBake('p0stars' + layer, W, GY, function(g) {
      var r = stageRng(300 + layer), n = [Math.round(W * GY / 260), Math.round(W * GY / 700), Math.round(W * GY / 2600)][layer];
      var cols = [['#5a5c8a', '#6a5a7a'], ['#a8b4e0', '#d8c0a8'], ['#ffffff', '#ffe8c8']][layer];
      for (var i = 0; i < n; i++) {
        var x = Math.floor(W * r()), y = Math.floor(GY * 0.96 * r());
        g.fillStyle = cols[r() < 0.75 ? 0 : 1]; g.fillRect(x, y, 1, 1);
        if (layer === 2) { g.globalAlpha = 0.55; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); g.globalAlpha = 1; }
      }
    });
  }

  // Gas giant: wavy noise-warped bands, lit from the upper left with a dithered
  // terminator; a tilted ring with a gap, drawn behind and in front.
  function giant(R) {
    var S = Math.ceil(R * 3.4), C = S / 2;
    return stageBake('p0giant' + R, S, S, function(g) {
      var nz = pxNoise(41, 4), L = [-0.62, -0.5, 0.6];
      var tilt = -0.3, ct = Math.cos(tilt), st = Math.sin(tilt);
      function ringAt(x, y) {
        var rx = (x - C) * ct - (y - C) * st, ry = ((x - C) * st + (y - C) * ct) / 0.26;
        var d = Math.sqrt(rx * rx + ry * ry) / R;
        if (d < 1.28 || d > 1.95 || (d > 1.6 && d < 1.67)) return null;
        return { front: ry > 0, v: 0.35 + 0.5 * Math.abs(Math.sin(d * 17)) * (d < 1.6 ? 1 : 0.6) };
      }
      pxPaint(g, S, S, function(x, y) {
        var dx = (x - C) / R, dy = (y - C) / R, rr = dx * dx + dy * dy, ring = ringAt(x, y);
        if (ring && ring.front) return pxDither(GIANT, ring.v, x, y);
        if (rr <= 1) {
          var z = Math.sqrt(1 - rr), lit = Math.max(0, dx * L[0] + dy * L[1] + z * L[2]);
          var band = dy + (nz(dx * 2 + 2, dy * 6 + 2, 3) - 0.5) * 0.35;
          var tone = 0.5 + 0.38 * Math.sin(band * 13) * Math.cos(band * 5.3);
          var shade = Math.pow(lit, 0.8);
          if (shade < 0.12) return pxDither(NIGHT, shade / 0.12 * 0.8 + tone * 0.2, x, y);
          return pxDither(GIANT, tone * (0.3 + 0.7 * shade), x, y);
        }
        if (ring) return pxDither(GIANT, ring.v * 0.8, x, y);
        return null;
      });
    });
  }

  // A lumpy asteroid: noise-bent outline, lit from the upper left, dark outline.
  function rock(seed, R) {
    var S = Math.ceil(R * 2.6), C = S / 2;
    return stageBake('p0rock' + seed + ':' + R, S, S, function(g) {
      var nz = pxNoise(seed, 6);
      function rad(a) { return R * (0.72 + 0.4 * nz((a / (Math.PI * 2)) * 6 + 6, 0.5, 3)); }
      pxPaint(g, S, S, function(x, y) {
        var dx = x - C, dy = y - C, d = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx) + Math.PI, edge = rad(a);
        if (d > edge + 1) return null;
        if (d > edge) return ROCK[0];
        var lit = 0.55 - (dx + dy) / (edge * 2.6) + (nz(x / 5 + 3, y / 5, 2) - 0.5) * 0.5;
        return pxDither(ROCK, lit, x, y);
      });
    });
  }

  function convoy(g, x, y, sp, t) {
    for (var k = 0; k < 3; k++) {
      var sx = Math.round(x + k * 22), sy = Math.round(y + (k % 2) * 4), L = k === 1 ? 14 : 10;
      pxRect(g, '#2a2a48', sx + 2, sy - 2, L - 2, 4);
      pxRect(g, '#3e4068', sx + 2, sy - 2, L - 2, 1);
      pxRect(g, '#2a2a48', sx, sy - 1, 2, 2);
      for (var w = 4; w < L - 1; w += 3) pxRect(g, '#ffd28a', sx + w, sy, 1, 1);
      var fl = 2 + Math.round(sp * 0.6) + ((t * 20 + k) | 0) % 2;
      pxRect(g, '#56b0ff', sx + L, sy - 1, fl, 2);
      pxRect(g, '#e8f6ff', sx + L, sy - 1, 1, 2);
    }
  }

  // The bridge tower at the bow (right): a stepped superstructure, shaded and
  // outlined, with a mast, a dish and sagging cables. Windows and the beacon are live.
  function bridgeBody(GY) {
    return stageBake('p0bridge', 90, GY, function(g, BW, BH) {
      var x0 = 18, top = BH - 70;
      g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(x0, BH - 4); g.lineTo(x0 + 7, top + 30); g.quadraticCurveTo(x0 + 9, top + 22, x0 + 18, top + 21);
      g.lineTo(x0 + 22, top + 10); g.quadraticCurveTo(x0 + 26, top, x0 + 40, top); g.lineTo(BW, top); g.lineTo(BW, BH - 4); g.fill();
      g.fillRect(x0 + 44, top - 26, 2, 26);                    // mast
      g.fillRect(x0 + 38, top - 20, 11, 2);                    // yard
      g.beginPath(); g.ellipse(x0 + 60, top - 7, 7, 3, -0.5, 0, Math.PI); g.fill();   // dish
      g.fillRect(x0 + 59, top - 5, 2, 5);
      pxShadeShape(g, BW, BH, HULL);
      g.fillStyle = HULL_CSS[1];                               // window bands and plate seams
      g.fillRect(x0 + 27, top + 4, BW, 1); g.fillRect(x0 + 10, top + 33, BW, 1); g.fillRect(x0 + 7, top + 50, BW, 1);
      for (var v = x0 + 36; v < BW; v += 14) g.fillRect(v, top + 34, 1, 16);
      pxCable(g, '#3a3f60', x0 + 45, top - 24, x0 + 24, top + 6, 3);
      pxCable(g, '#3a3f60', x0 + 46, top - 24, x0 + 70, top, 2);
    });
  }
  function bridge(g, W, GY, t, beacon) {
    var body = bridgeBody(GY), bx = W - 84, top = GY - 70, x0 = bx + 18;
    g.drawImage(body, bx, 0);
    var r = stageRng(3);
    for (var row = 0; row < 3; row++) for (var col = 0; col < 6; col++) {
      if (r() < 0.3) continue;
      var on = r() < 0.92 || Math.sin(t * 0.7 + row * 3 + col) > 0;
      var wx = x0 + 30 + col * 7, wy = top + 9 + row * 12;
      pxRect(g, on ? (r() < 0.25 ? '#9ff6ff' : '#ffcf8a') : '#23253e', wx, wy, 4, 2);
    }
    if (beacon) { pxRect(g, '#ff5a6a', x0 + 43, top - 28, 4, 2); pxRect(g, '#ffd0d4', x0 + 44, top - 28, 2, 1); }
    else pxRect(g, '#5a2430', x0 + 44, top - 27, 2, 1);
  }

  // The engine nacelle at the stern (left): shaded body with banded rings,
  // a ragged pixel flame that grows with speed.
  function engineBody(GY) {
    return stageBake('p0engine', 70, 34, function(g, EW, EH) {
      var cy = 16;
      g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(4, cy - 10); g.quadraticCurveTo(36, cy - 14, 58, cy - 5); g.lineTo(64, EH - 1); g.lineTo(4, EH - 1); g.lineTo(4, cy + 10); g.fill();
      g.fillRect(0, cy - 8, 5, 16);                            // nozzle lip
      pxShadeShape(g, EW, EH, HULL);
      g.fillStyle = HULL_CSS[1];
      for (var b = 0; b < 3; b++) g.fillRect(12 + b * 7, cy - 11 + b, 1, 22);
      g.fillStyle = '#c89a3a'; g.fillRect(36, cy - 3, 10, 2);  // hazard band
      g.fillStyle = '#1a1a28'; g.fillRect(38, cy - 3, 2, 2); g.fillRect(42, cy - 3, 2, 2);
    });
  }
  function engine(g, GY, t, sp, I) {
    var body = engineBody(GY), ey = GY - 4 - body.height + 1, cy = ey + 16, len = Math.round(10 + sp * 5 + I * 6);
    var FL = ['#2a5cff', '#56b0ff', '#a8e4ff', '#ffffff'];
    for (var i = 0; i < len; i++) {
      var k = i / len, half = Math.max(0, Math.round((1 - k) * 6 + Math.sin(t * 40 + i * 1.7) * 1.2));
      for (var j = 0; j < FL.length; j++) {
        var hj = Math.round(half * (1 - j * 0.28));
        if (hj > 0) pxRect(g, FL[j], 9 - i, cy - hj, 1, hj * 2);
      }
    }
    g.drawImage(body, 8, ey);
  }

  // Deck plating: plates with seams, rivets, scuffs, hazard stripes at the front.
  function deck(W, DH) {
    return stageBake('p0deck', W, DH, function(g) {
      var nz = pxNoise(5, 16), DECK = pxRamp(['#0a0a16', '#14152a', '#1d2038', '#272b48', '#353b5e']);
      pxPaint(g, W, DH, function(x, y) {
        var v = 0.75 - y / DH * 0.6 + (nz(x / W * 16, y / 6, 3) - 0.5) * 0.25;
        if (y === 0) return pxHex('#8ff4ff');
        if (y === 1) return pxHex('#3d8a9c');
        var row = Math.floor((y - 2) / 9), px = (x + row * 13) % 32;
        if ((y - 2) % 9 === 0 || px === 0) v -= 0.3;                    // seams
        if (((y - 2) % 9 === 1 || px === 1) && v > 0.2) v += 0.12;     // lit plate edges
        if ((px === 3 || px === 28) && (y - 2) % 9 === 3) v += 0.35;    // rivets
        return pxDither(DECK, v, x, y);
      });
      for (var x = 0; x < W; x += 12) {
        g.fillStyle = (x / 12) % 2 ? '#c89a3a' : '#1a1a28';
        g.beginPath(); g.moveTo(x, DH); g.lineTo(x + 6, DH - 4); g.lineTo(x + 12, DH - 4); g.lineTo(x + 6, DH); g.fill();
      }
    });
  }

  var HULL_CSS = ['#0c0c1a', '#181a2e', '#262a44', '#363c5c', '#4c5478', '#7480a8'];
  var ROCKS = [[71, 7, 0.55, 0.22], [72, 4, 0.8, 0.4], [73, 10, 0.25, 0.12], [74, 3, 0.95, 0.55], [75, 5, 0.4, 0.62]];

  registerStage(0, {
    name: 'Starliner Deck', text: '#cfe8ff',
    draw: function(screen, S) {
      var F = pxFrame(S.w, S.h), g = F.g, W = F.W, H = F.H, GY = Math.round(S.gy / F.k), t = S.t;
      var dt = lastT ? Math.min(0.1, Math.max(0, t - lastT)) : 0; lastT = t;
      warp += ((S.matchPoint ? 1 : 0) - warp) * Math.min(1, dt * 0.7);
      var sp = 1 + S.I * 3.5 + warp * 7;

      g.drawImage(sky(W, GY), 0, 0);
      pxScroll(g, nebula(W, GY), t * 1.2, 0, W);
      pxScroll(g, stars(W, GY, 0), t * 1.5 * sp, 0, W);
      var R = Math.round(GY * 0.2), gi = giant(R);
      var gx = W * 1.3 - ((t * 0.6 + W * 0.45) % (W * 1.9));
      g.drawImage(gi, Math.round(gx - gi.width / 2), Math.round(GY * 0.3 - gi.height / 2));
      pxScroll(g, stars(W, GY, 1), t * 4 * sp, 0, W);

      // Asteroids tumble past at mid depth.
      ROCKS.forEach(function(a, i) {
        var img = rock(a[0], a[1]), span = W + img.width * 2;
        var x = span - ((t * (3 + a[1] * 0.4) * (0.6 + sp * 0.4) + a[2] * span) % span) - img.width;
        g.drawImage(img, Math.round(x), Math.round(GY * a[3]));
      });

      var cyc = (t * 11 * (0.6 + sp * 0.4)) % (W * 3.2);
      convoy(g, W + 20 - cyc, GY * 0.56, sp, t);
      pxScroll(g, stars(W, GY, 2), t * 9 * sp, 0, W);

      // Near stars: single pixels that stretch into streaks with speed.
      var r = stageRng(77), streak = Math.max(1, Math.round(Math.max(0, sp - 1.8) * 3));
      g.fillStyle = '#d8e4ff';
      for (var i = 0; i < 26; i++) {
        var v = (12 + 18 * r()) * sp, y = Math.floor(GY * 0.92 * r()), span = W + 40;
        var x = ((W * r() - t * v) % span + span) % span - 20;
        g.fillRect(Math.round(x), y, Math.round(streak * (0.6 + r())), 1);
      }

      // Warp: pixel lines rushing out of the centre.
      if (warp > 0.02) {
        var vx = W / 2, vy = GY * 0.5, rr = stageRng(9);
        g.fillStyle = 'rgba(190,230,255,' + (0.8 * warp) + ')';
        for (var k = 0; k < 70; k++) {
          var ang = rr() * Math.PI * 2, ph = (rr() + t * (1.2 + rr())) % 1, d0 = ph * W * 0.7, n = Math.round(4 + 26 * ph * warp);
          for (var s = 0; s < n; s += 1) g.fillRect(Math.round(vx + Math.cos(ang) * (d0 + s)), Math.round(vy + Math.sin(ang) * (d0 + s) * 0.55), 1, 1);
        }
      }

      // Hull line and rail along the horizon; rail lights chase aft, flare for the scorer.
      pxRect(g, HULL_CSS[1], 0, GY - 4, W, 4);
      pxRect(g, HULL_CSS[3], 0, GY - 4, W, 1);
      for (var px = 0; px < W; px += 10) pxRect(g, HULL_CSS[2], px, GY - 9, 1, 5);
      pxRect(g, HULL_CSS[2], 0, GY - 9, W, 1);
      var chase = Math.floor(t * 16 * (0.5 + sp * 0.3)) % 10;
      for (var lx = W - chase; lx > -10; lx -= 10) {
        var side = lx < W / 2 ? 'left' : 'right', hot = S.pulse > 0.15 && S.scorer === side;
        pxRect(g, hot ? '#ffe28a' : '#6ff0ff', lx + 5, GY - 7, 1, 1);
        if (hot) { pxRect(g, '#c89a3a', lx + 4, GY - 7, 3, 1); pxRect(g, '#c89a3a', lx + 5, GY - 8, 1, 3); pxRect(g, '#fff4c8', lx + 5, GY - 7, 1, 1); }
      }
      bridge(g, W, GY, t, Math.sin(t * 3) > 0.5);
      engine(g, GY, t, sp, S.I);
      g.drawImage(deck(W, H - GY), 0, GY);

      pxPresent(screen, F);
    },
  });
})();
