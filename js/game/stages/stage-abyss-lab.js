// Stage 3: Abyss Lab. The court sits under the glass dome of a deep-sea
// research station. Light shafts waver down from far above, marine snow
// drifts up, jellyfish pulse past, and every so often something enormous
// glides by outside the glass. The hotter the match, the more the station
// shifts to alert: the lights turn red and the beacons spin. Match point:
// the leviathan comes close and looks in.
(function() {
  function water(w, gy) {
    return stageBake('s3water', w, gy, function(g) {
      stageVGrad(g, 0, 0, w, gy, [[0, '#0b3a5c'], [0.45, '#062640'], [1, '#03121f']]);
    });
  }

  // Far rock spires and the station's other modules, in blue silhouette.
  function seabed(w, gy) {
    return stageBake('s3bed', w * 2, gy, function(g, W, H) {
      var r = stageRng(3), u = H / 300;
      g.fillStyle = '#05192a';
      g.beginPath(); g.moveTo(0, H);
      for (var x = 0; x <= W; x += 20 * u) g.lineTo(x, H - (30 + 50 * r() + 40 * Math.sin(x / W * Math.PI * 6)) * u);
      g.lineTo(W, H); g.closePath(); g.fill();
      for (var m = 0; m < 4; m++) {                                   // other modules of the station
        var mx = W * (0.1 + m * 0.25 + r() * 0.08), my = H - (70 + r() * 40) * u, mr = (16 + r() * 14) * u;
        g.fillStyle = '#0a2a40'; g.beginPath(); g.arc(mx, my, mr, Math.PI, 0); g.fill(); g.fillRect(mx - mr, my, mr * 2, 6 * u);
        g.fillRect(mx - 1 * u, my, 2 * u, H - my);
        g.fillStyle = 'rgba(255,214,140,.8)';
        for (var k = -2; k <= 2; k++) g.fillRect(mx + k * mr * 0.35 - u, my - mr * 0.4, 2 * u, 2 * u);
      }
    });
  }

  function jelly(g, x, y, s, t, ph, rgb) {
    var pulse = 0.85 + 0.15 * Math.sin(t * 2.4 + ph);
    g.globalCompositeOperation = 'lighter';
    stageDrawGlow(g, rgb, x, y, s * 2.6, 0.35);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(' + rgb + ',.55)';
    g.beginPath(); g.ellipse(x, y, s * pulse, s * 0.7 / pulse, 0, Math.PI, 0); g.fill();
    g.strokeStyle = 'rgba(' + rgb + ',.4)'; g.lineWidth = Math.max(1, s * 0.08);
    for (var k = -2; k <= 2; k++) {
      g.beginPath(); g.moveTo(x + k * s * 0.3, y);
      g.quadraticCurveTo(x + k * s * 0.3 + Math.sin(t * 2 + ph + k) * s * 0.4, y + s * 1.2, x + k * s * 0.25, y + s * 2.2); g.stroke();
    }
  }

  // The leviathan: a long dark silhouette with a row of lights along its side.
  function leviathan(g, x, y, L, t, eye) {
    g.fillStyle = 'rgba(2,10,18,.92)';
    g.beginPath(); g.moveTo(x, y);
    g.bezierCurveTo(x + L * 0.2, y - L * 0.1, x + L * 0.6, y - L * 0.09, x + L, y - L * 0.015 + Math.sin(t) * L * 0.01);
    g.lineTo(x + L * 1.12, y - L * 0.06 + Math.sin(t * 1.3) * L * 0.03); g.lineTo(x + L * 1.1, y + L * 0.05);
    g.bezierCurveTo(x + L * 0.6, y + L * 0.07, x + L * 0.2, y + L * 0.06, x, y); g.fill();
    var sw = Math.sin(t * 0.9) * L * 0.03;                                   // a pectoral fin, gently sweeping
    g.beginPath(); g.moveTo(x + L * 0.3, y + L * 0.05); g.lineTo(x + L * 0.42, y + L * 0.16 + sw); g.lineTo(x + L * 0.46, y + L * 0.06); g.fill();
    g.beginPath(); g.moveTo(x + L * 0.5, y - L * 0.08); g.lineTo(x + L * 0.6, y - L * 0.15); g.lineTo(x + L * 0.66, y - L * 0.08); g.fill();   // dorsal ridge
    g.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 9; k++) stageDrawGlow(g, '80,220,255', x + L * (0.18 + k * 0.08), y + L * 0.025, L * 0.012, 0.8);
    stageDrawGlow(g, eye ? '255,80,60' : '255,200,120', x + L * 0.06, y - L * 0.005, L * (eye ? 0.05 : 0.02), eye ? 0.95 : 0.7);
    g.globalCompositeOperation = 'source-over';
  }

  function floor(w, h, gy) {
    return stageBake('s3floor', w, h - gy, function(g, W, H) {
      stageFloor(g, W, H, 0, { top: '#1b3446', bottom: '#07121b', line: 'rgba(120,230,255,.10)', edge: '#4ff0ff', sheen: 'rgba(120,230,255,.07)' });
    });
  }

  registerStage(3, {
    name: 'Abyss Lab', text: '#bff6ff',
    draw: function(g, S) {
      var w = S.w, h = S.h, gy = S.gy, t = S.t, u = h / 375, I = S.I;
      var alert = stageClamp01((I - 0.55) / 0.35);
      g.drawImage(water(w, gy), 0, 0);

      // Light shafts from the surface, wavering.
      g.globalCompositeOperation = 'lighter';
      for (var k = 0; k < 6; k++) {
        var sx = w * (0.1 + k * 0.17) + Math.sin(t * 0.3 + k) * 30 * u, sw = (30 + 20 * Math.sin(t * 0.5 + k * 2)) * u;
        var gr = g.createLinearGradient(0, 0, 0, gy * 0.9);
        gr.addColorStop(0, 'rgba(120,220,255,' + (0.12 * (1 - alert * 0.7)) + ')'); gr.addColorStop(1, 'rgba(120,220,255,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx + sw, 0); g.lineTo(sx + sw * 2.4 - 40 * u, gy * 0.9); g.lineTo(sx - 40 * u, gy * 0.9); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'source-over';

      stageScroll(g, seabed(w, gy), t * 3 * u, 0, w);

      // The leviathan crosses every ~45 s, closer and bigger on match point.
      var near = S.matchPoint ? 1 : 0;
      var L = (near ? 520 : 300) * u, span = w + L * 1.4;
      var lx = w + L * 0.2 - ((t * (near ? 34 : 22) * u) % (span * 1.6));
      if (lx > -L * 1.2) leviathan(g, lx, gy * (near ? 0.42 : 0.3) + Math.sin(t * 0.4) * 8 * u, L, t, near);

      // Jellyfish drift up; more of them as the match heats up.
      var r = stageRng(19), n = 5 + Math.round(I * 7);
      for (var j = 0; j < n; j++) {
        var jx = w * r() + Math.sin(t * 0.3 + j) * 20 * u, rise = (10 + 10 * r()) * u;
        var jy = gy - ((r() * gy * 1.2 + t * rise) % (gy * 1.2));
        jelly(g, jx, jy, (6 + r() * 9) * u, t, j, j % 3 ? '255,120,220' : '120,240,255');
      }
      // Marine snow.
      g.fillStyle = 'rgba(200,240,255,.35)';
      for (var p = 0; p < 90; p++) {
        var px = (w * r() + Math.sin(t * 0.5 + p) * 6 * u), py = gy - ((r() * gy + t * (6 + 8 * r()) * u) % gy);
        g.fillRect(px, py, Math.max(1, u), Math.max(1, u));
      }

      // The dome: its glass tint, curved ribs and a sheen.
      g.fillStyle = 'rgba(40,140,180,.06)'; g.fillRect(0, 0, w, gy);
      g.strokeStyle = 'rgba(8,24,36,.7)'; g.lineWidth = 4 * u;
      for (var rb = -3; rb <= 3; rb++) {
        g.beginPath(); g.moveTo(w / 2 + rb * w * 0.06, -10); g.quadraticCurveTo(w / 2 + rb * w * 0.2, gy * 0.4, w / 2 + rb * w * 0.34, gy); g.stroke();
      }
      g.beginPath(); g.ellipse(w / 2, gy * 1.05, w * 0.75, gy * 0.75, 0, Math.PI, 0); g.stroke();
      g.strokeStyle = 'rgba(180,240,255,.08)'; g.lineWidth = 30 * u;
      g.beginPath(); g.arc(w * 0.25, gy * 0.9, gy * 0.7, Math.PI * 1.2, Math.PI * 1.45); g.stroke();

      // Alert: the room shifts red and beacons sweep (slowly, never strobing).
      if (alert > 0) {
        g.fillStyle = 'rgba(255,30,60,' + (0.12 * alert * (0.7 + 0.3 * Math.sin(t * 2))) + ')'; g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'lighter';
        [w * 0.06, w * 0.94].forEach(function(bx, i) {
          var a = t * 2.2 + i * Math.PI;
          stageDrawGlow(g, '255,50,50', bx + Math.cos(a) * 40 * u, gy - 60 * u, 50 * u, 0.4 * alert);
          stageDrawGlow(g, '255,120,100', bx, gy - 60 * u, 8 * u, 0.9 * alert);
        });
        g.globalCompositeOperation = 'source-over';
      }
      // A point: a ripple of light along the floor edge on the scorer's side.
      if (S.pulse > 0) {
        g.globalCompositeOperation = 'lighter';
        var cx = S.scorer === 'left' ? w * 0.25 : w * 0.75;
        stageDrawGlow(g, '120,255,230', cx, gy, w * 0.3 * (1.4 - S.pulse), 0.5 * S.pulse);
        g.globalCompositeOperation = 'source-over';
      }

      g.drawImage(floor(w, h, gy), 0, gy);
      g.drawImage(stageVignette(g, w, h, 0.5), 0, 0);
    },
  });
})();
