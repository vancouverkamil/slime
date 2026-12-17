// Stage 4: Solar Forge. A heat-shielded platform in close orbit over a star,
// where mining rigs skim plasma. The star's surface churns below the horizon,
// prominences loop up from its limb, cargo drones haul glowing ingots past.
// The hotter the match, the higher and brighter the prominences and the
// faster the drones; a point throws a flare on the scorer's side; match
// point: a huge eruption arcs over the whole court.
(function() {
  function space(w, gy) {
    return stageBake('s4space', w, gy, function(g, W, H) {
      stageVGrad(g, 0, 0, W, H, [[0, '#0b0306'], [0.6, '#2a0a08'], [1, '#6a1a08']]);
      var r = stageRng(2);
      for (var i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,220,200,' + (0.2 + r() * 0.5) + ')'; g.fillRect(W * r(), H * r() * 0.6, 1, 1); }
    });
  }

  // The star's surface: a huge arc below the horizon, granulated in cells.
  function surface(w, gy, R) {
    return stageBake('s4sun', w * 2, gy * 0.6, function(g, W, H) {
      var r = stageRng(8);
      stageVGrad(g, 0, 0, W, H, [[0, '#ffcf5a'], [0.25, '#ff8a1e'], [1, '#b8300a']]);
      for (var i = 0; i < 900; i++) {                        // convection cells
        var x = W * r(), y = H * Math.pow(r(), 0.7), s = (6 + r() * 16) * (0.4 + y / H);
        g.fillStyle = r() < 0.5 ? 'rgba(255,240,170,.25)' : 'rgba(150,30,0,.25)';
        g.beginPath(); g.ellipse(x, y, s, s * 0.45, 0, 0, Math.PI * 2); g.fill();
      }
    });
  }

  // A prominence: a looping arc of plasma from the limb, its height animated.
  function prominence(g, x, base, span, hgt, t, ph, u) {
    var k = 0.75 + 0.25 * Math.sin(t * 0.8 + ph);
    var H = hgt * k;
    g.lineCap = 'round';
    [[16, '255,70,10', 0.16], [8, '255,120,30', 0.28], [3, '255,190,90', 0.45]].forEach(function(l) {
      g.strokeStyle = 'rgba(' + l[1] + ',' + l[2] + ')'; g.lineWidth = l[0] * u;
      g.beginPath(); g.moveTo(x, base);
      g.bezierCurveTo(x - span * 0.1, base - H * 1.3, x + span * 1.1, base - H * 1.3, x + span, base); g.stroke();
    });
  }

  function drone(g, x, y, u, t) {
    g.fillStyle = '#1a0d10';
    g.fillRect(x - 14 * u, y - 4 * u, 28 * u, 8 * u);
    g.fillRect(x - 20 * u, y - 7 * u, 6 * u, 3 * u); g.fillRect(x + 14 * u, y - 7 * u, 6 * u, 3 * u);
    g.fillStyle = '#ffb347'; g.fillRect(x - 6 * u, y + 4 * u, 12 * u, 7 * u);       // the hot ingot it carries
    g.globalCompositeOperation = 'lighter';
    stageDrawGlow(g, '255,150,50', x, y + 8 * u, 18 * u, 0.6);
    stageDrawGlow(g, '120,200,255', x + 16 * u, y - 2 * u, 6 * u, Math.sin(t * 9) > 0 ? 0.9 : 0.3);
    g.globalCompositeOperation = 'source-over';
  }

  function shield(w, h, gy) {
    return stageBake('s4floor', w, h - gy, function(g, W, H) {
      stageFloor(g, W, H, 0, { top: '#3a2420', bottom: '#120808', line: 'rgba(255,170,90,.10)', edge: '#ffb347', sheen: 'rgba(255,140,60,.12)' });
      var u = H / 75;
      g.fillStyle = 'rgba(0,0,0,.25)';
      for (var x = 0; x < W; x += 30 * u) for (var y = 6 * u; y < H; y += 14 * u) g.fillRect(x + (y / (14 * u) % 2) * 15 * u, y, 26 * u, 1.5 * u);   // tiles
    });
  }

  registerStage(4, {
    name: 'Solar Forge', text: '#ffe2c4',
    draw: function(g, S) {
      var w = S.w, h = S.h, gy = S.gy, t = S.t, u = h / 375, I = S.I;
      g.drawImage(space(w, gy), 0, 0);

      // The limb's corona behind everything.
      var limbY = gy * 0.8;
      g.globalCompositeOperation = 'lighter';
      stageDrawGlow(g, '255,120,40', w * 0.5, limbY + gy * 0.4, w * 0.9, 0.35 + I * 0.25);
      g.globalCompositeOperation = 'source-over';

      // Prominences: more and taller as the match heats up.
      g.globalCompositeOperation = 'lighter';
      var r = stageRng(6), n = 2 + Math.round(I * 3);
      for (var p = 0; p < n; p++) {
        var px = w * (0.05 + 0.85 * r()), span = (60 + 90 * r()) * u, hg = (40 + 80 * r()) * u * (0.6 + I * 0.9);
        prominence(g, px, limbY + 6 * u, span, hg, t, p * 1.7, u);
      }
      // A point: a flare leaps off the scorer's side of the limb.
      if (S.pulse > 0) {
        var fx = S.scorer === 'left' ? w * 0.22 : w * 0.7;
        prominence(g, fx, limbY + 6 * u, 160 * u, 200 * u * (1.2 - S.pulse * 0.4), t, 0, u * (0.6 + S.pulse));
      }
      // Match point: the great eruption over the court.
      if (S.matchPoint) prominence(g, w * 0.06, limbY + 6 * u, w * 0.88, gy * 0.62, t * 0.6, 1, u * 1.3);
      g.globalCompositeOperation = 'source-over';

      // The surface itself, slowly turning.
      var surf = surface(w, gy, 0);
      g.save();
      g.beginPath(); g.ellipse(w / 2, limbY + w * 2.2, w * 2.6, w * 2.2, 0, 0, Math.PI * 2); g.clip();
      stageScroll(g, surf, t * 6 * u, limbY, w);
      g.fillStyle = 'rgba(40,6,0,.45)'; g.fillRect(0, limbY, w, gy - limbY);   // dimmed so slimes stand out against it
      g.restore();
      g.fillStyle = 'rgba(255,240,200,.85)';
      g.beginPath(); g.ellipse(w / 2, limbY + w * 2.2, w * 2.6, w * 2.2, 0, Math.PI * 1.25, Math.PI * 1.75); g.lineWidth = 2 * u; g.strokeStyle = 'rgba(255,240,200,.8)'; g.stroke();

      // Cargo drones haul ingots across; quicker as the match heats up.
      for (var d = 0; d < 3; d++) {
        var v = (50 + d * 25) * u * (1 + I), span2 = w + 300 * u;
        var dx = ((d * 400 * u + t * v) % span2) - 150 * u;
        drone(g, d % 2 ? w - dx : dx, gy * (0.22 + d * 0.14) + Math.sin(t * 1.5 + d) * 6 * u, u, t + d);
      }

      // Heat shield posts at the platform edge, glowing hotter with the match.
      for (var x = 0; x < w; x += 90 * u) {
        g.fillStyle = '#1c0d0c'; g.fillRect(x, gy - 26 * u, 10 * u, 26 * u);
        g.globalCompositeOperation = 'lighter';
        stageDrawGlow(g, '255,150,60', x + 5 * u, gy - 26 * u, (8 + I * 10) * u, 0.5 + I * 0.4);
        g.globalCompositeOperation = 'source-over';
      }
      g.fillStyle = '#26110e'; g.fillRect(0, gy - 6 * u, w, 6 * u);

      g.drawImage(shield(w, h, gy), 0, gy);
      g.drawImage(stageVignette(g, w, h, 0.45), 0, 0);
    },
  });
})();
