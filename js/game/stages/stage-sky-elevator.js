// Stage 2: Sky Elevator. The court rides an open platform up a space
// elevator. The match IS the climb: the platform rises as the game goes on,
// clouds fall away below, the sky deepens from dawn to indigo to black, and
// near the end the curve of the planet shows under the stars. The tether
// beside the court rushes past in lit segments. Match point: through the
// last of the atmosphere into sunlight.
(function() {
  var alt = 0, lastT = 0;

  // Long, flat cloud banks (layered streaks, two tones), tinted by the sky
  // and kept translucent so the ball always reads against them.
  function cloud(seed, cw) {
    return stageBake('s2cloud' + seed, cw, cw * 0.18, function(g, W, H) {
      var r = stageRng(seed);
      function bank(col, dy, k) {
        g.fillStyle = col;
        for (var i = 0; i < 9; i++) {
          var cx = W * (0.08 + 0.84 * r()), rx = W * (0.1 + 0.16 * r()) * k, ry = H * (0.14 + 0.16 * r()) * k;
          g.beginPath(); g.ellipse(cx, H * 0.6 + dy - ry * 0.3, rx, ry, 0, 0, Math.PI * 2); g.fill();
        }
      }
      bank('rgba(255,255,255,.5)', 0, 1);
      bank('rgba(255,255,255,.75)', -H * 0.12, 0.7);
      g.globalCompositeOperation = 'destination-out';
      g.fillRect(0, H * 0.72, W, H);
    });
  }

  function stars(w, gy) {
    return stageBake('s2stars', w, gy, function(g, W, H) {
      var r = stageRng(41);
      for (var i = 0; i < 220; i++) { g.fillStyle = 'rgba(230,236,255,' + (0.3 + r() * 0.6) + ')'; var s = r() < 0.1 ? 2 : 1; g.fillRect(W * r(), H * r(), s, s); }
    });
  }

  // Sky colour by altitude: dawn -> day -> indigo -> space.
  var SKY = [[0, [255, 170, 120], [120, 150, 220]], [0.35, [110, 170, 240], [60, 100, 200]], [0.7, [30, 40, 110], [10, 12, 50]], [1, [4, 4, 18], [2, 2, 10]]];
  function skyAt(a, bottom) {
    for (var i = 1; i < SKY.length; i++) if (a <= SKY[i][0]) {
      var k = (a - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]);
      return stageMix(SKY[i - 1][bottom ? 1 : 2], SKY[i][bottom ? 1 : 2], k);
    }
    return stageMix(SKY[3][1], SKY[3][2], bottom ? 0 : 1);
  }

  // The top of the planet: atmosphere rim, ocean, a few landmasses and cloud streaks.
  function planetBand(w, gy, u) {
    return stageBake('s2planet', w, gy * 0.45, function(g, W, H) {
      var R = W * 1.6, cy = R + 22 * u;
      g.fillStyle = 'rgba(90,170,255,.35)';
      g.beginPath(); g.arc(W / 2, cy - 6 * u, R + 8 * u, 0, Math.PI * 2); g.fill();
      var og = g.createLinearGradient(0, cy - R, 0, cy - R + H);
      og.addColorStop(0, 'rgb(70,140,210)'); og.addColorStop(0.08, 'rgb(28,72,140)'); og.addColorStop(1, 'rgb(10,28,64)');
      g.fillStyle = og; g.beginPath(); g.arc(W / 2, cy, R, 0, Math.PI * 2); g.fill();
      var lr = stageRng(17);
      g.fillStyle = 'rgba(70,110,60,.55)';
      for (var l = 0; l < 6; l++) { g.beginPath(); g.ellipse(W * lr(), cy - R + H * (0.15 + 0.5 * lr()), (30 + 70 * lr()) * u, (4 + 6 * lr()) * u, 0, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(240,245,255,.35)';
      for (var c = 0; c < 18; c++) { g.beginPath(); g.ellipse(W * lr(), cy - R + H * (0.1 + 0.6 * lr()), (10 + 40 * lr()) * u, 3 * u, 0, 0, Math.PI * 2); g.fill(); }
    });
  }

  function platform(w, h, gy) {
    return stageBake('s2deck', w, h - gy, function(g, W, H) {
      stageFloor(g, W, H, 0, { top: '#3a3f52', bottom: '#14161f', line: 'rgba(255,255,255,.08)', edge: '#ffd24a', sheen: 'rgba(255,255,255,.06)' });
      var u = H / 75;
      g.fillStyle = 'rgba(0,0,0,.28)';
      for (var x = 0; x < W; x += 9 * u) g.fillRect(x, H * 0.1, 2 * u, H * 0.9);   // grating
    });
  }

  registerStage(2, {
    name: 'Sky Elevator', text: '#eaf6ff',
    draw: function(g, S) {
      var w = S.w, h = S.h, gy = S.gy, t = S.t, u = h / 375;
      var dt = lastT ? Math.min(0.1, Math.max(0, t - lastT)) : 0; lastT = t;
      var target = Math.min(1, S.I * 1.05 + (S.matchPoint ? 0.15 : 0));
      if (S.I <= 0.16 && alt > target + 0.3) alt = target;      // a new match starts back at the bottom
      alt += (target - alt) * Math.min(1, dt * 0.35);
      var climb = 30 + alt * 50 + (S.matchPoint ? 40 : 0);        // how fast the world falls past (px/s at 375 h)

      stageVGrad(g, 0, 0, w, gy, [[0, skyAt(alt, false)], [1, skyAt(alt, true)]]);
      var starA = stageClamp01((alt - 0.45) / 0.4);
      if (starA > 0) { g.globalAlpha = starA; g.drawImage(stars(w, gy), 0, 0); g.globalAlpha = 1; }

      // The sun: low and warm at the bottom, small and white up high.
      g.globalCompositeOperation = 'lighter';
      var sunY = gy * (0.75 - alt * 0.5), sunR = (60 - alt * 30) * u;
      stageDrawGlow(g, alt < 0.4 ? '255,190,120' : '255,250,235', w * 0.22, sunY, sunR * 2.4, 0.55);
      stageDrawGlow(g, '255,255,255', w * 0.22, sunY, sunR * 0.5, 0.9);
      if (S.matchPoint) stageDrawGlow(g, '255,245,220', w * 0.22, sunY, w * 0.5, 0.25 + 0.1 * Math.sin(t * 2));
      g.globalCompositeOperation = 'source-over';

      // The planet's curve rises into view below once we're high (baked once, slid up).
      var curveA = stageClamp01((alt - 0.55) / 0.35);
      if (curveA > 0) {
        var pb = planetBand(w, gy, u);
        g.globalAlpha = Math.min(1, curveA * 1.5);
        g.drawImage(pb, 0, gy - gy * 0.32 * curveA - 22 * u);
        g.globalAlpha = 1;
      }

      // Clouds fall past (we're rising), thinning out with altitude.
      var cloudA = 1 - stageClamp01((alt - 0.5) / 0.3);
      if (cloudA > 0) {
        var r = stageRng(5), band = gy * 1.6;
        g.globalAlpha = cloudA * 0.55;
        for (var i = 0; i < 8; i++) {
          var cw = (160 + r() * 260) * u, img = cloud(1 + (i % 4), cw);
          var y = ((r() * band + t * climb * u * (0.5 + r())) % band) - img.height;
          var x = w * r() - cw / 2 + Math.sin(t * 0.1 + i) * 10 * u;
          g.drawImage(img, x, y);
        }
        g.globalAlpha = 1;
      }

      // The tether: a tall column right of centre, its lit segments rushing down.
      var tx = w * 0.74, tw = 16 * u;
      g.fillStyle = '#1b2030'; g.fillRect(tx, 0, tw, gy);
      g.fillStyle = '#323a52'; g.fillRect(tx, 0, 3 * u, gy);
      var seg = 46 * u, off = (t * climb * 3 * u) % seg;
      for (var y2 = -seg + off; y2 < gy; y2 += seg) {
        g.fillStyle = '#0c0f18'; g.fillRect(tx - 3 * u, y2, tw + 6 * u, 4 * u);
        g.globalCompositeOperation = 'lighter';
        stageDrawGlow(g, '120,230,255', tx + tw / 2, y2 + 2 * u, 10 * u, 0.5 + alt * 0.4);
        g.globalCompositeOperation = 'source-over';
      }

      // The platform's guard rail; its posts flash the scorer's side on a point.
      g.fillStyle = '#20232f'; g.fillRect(0, gy - 22 * u, w, 3 * u);
      for (var px = 10 * u; px < w; px += 60 * u) {
        g.fillStyle = '#2b2f3e'; g.fillRect(px, gy - 22 * u, 4 * u, 22 * u);
        var side = px < w / 2 ? 'left' : 'right', boost = S.scorer === side ? S.pulse : 0;
        g.globalCompositeOperation = 'lighter';
        stageDrawGlow(g, boost ? '255,220,90' : '255,190,60', px + 2 * u, gy - 24 * u, (5 + boost * 12) * u, 0.6 + boost * 0.4);
        g.globalCompositeOperation = 'source-over';
      }

      g.drawImage(platform(w, h, gy), 0, gy);
      g.drawImage(stageVignette(g, w, h, 0.35), 0, 0);
    },
  });
})();
