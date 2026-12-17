// Stage 5: Hyperdome (the championship stage). A sold-out arena in orbit:
// tiers of fans under a glass roof with the planet turning overhead, camera
// drones, a scoreboard hanging over the net, sweeping spotlights. The crowd
// lives with the match: it murmurs early, starts the wave as it gets close,
// jumps on every point (hardest on the scorer's side) and lets off
// fireworks at match point.
(function() {
  var FAN = ['#ff3d8b', '#4ff0ff', '#ffd24a', '#a070ff', '#5aff9a', '#ffffff'];

  function shell(w, gy) {
    return stageBake('s5shell', w, gy, function(g, W, H) {
      stageVGrad(g, 0, 0, W, H, [[0, '#04030c'], [0.4, '#0f0a24'], [1, '#1d1236']]);
      var r = stageRng(4);
      for (var i = 0; i < 120; i++) { g.fillStyle = 'rgba(220,225,255,' + (0.2 + r() * 0.5) + ')'; g.fillRect(W * r(), H * r() * 0.35, 1, 1); }
      // The roof's glass ribs.
      g.strokeStyle = 'rgba(120,130,200,.25)'; g.lineWidth = Math.max(1, H / 200);
      for (var k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(W / 2 + k * W * 0.05, 0); g.quadraticCurveTo(W / 2 + k * W * 0.12, H * 0.2, W / 2 + k * W * 0.2, H * 0.4); g.stroke(); }
    });
  }

  // The crowd: tiers of fans, each a small head and body in a team colour.
  var seats = null, seatKey = '';
  function crowd(w, gy, u) {
    var key = w + 'x' + gy;
    if (seats && seatKey === key) return seats;
    seats = []; seatKey = key;
    var r = stageRng(12), rows = 7, top = gy * 0.42, rowH = (gy - 30 * u - top) / rows;
    for (var row = 0; row < rows; row++) {
      var y = top + row * rowH, step = (7 + row * 0.8) * u;
      for (var x = r() * step; x < w; x += step * (0.8 + r() * 0.4)) {
        var shade = 22 + row * 5 + r() * 14;
        seats.push({ x: x, y: y + rowH * 0.8, row: row, s: (2.2 + row * 0.35) * u, c: 'rgb(' + Math.round(shade * 1.1) + ',' + Math.round(shade * 0.8) + ',' + Math.round(shade * 1.8) + ')',
          light: r() < 0.22 ? FAN[(r() * (FAN.length - 1)) | 0] : null, ph: r() * 6.28 });
      }
    }
    return seats;
  }

  function firework(g, x, y, k, rgb, u) {
    if (k <= 0 || k >= 1) return;
    var R = 70 * u * Math.sqrt(k), a = 1 - k;
    g.fillStyle = 'rgba(' + rgb + ',' + a + ')';
    for (var i = 0; i < 24; i++) {
      var ang = i / 24 * Math.PI * 2, px = x + Math.cos(ang) * R, py = y + Math.sin(ang) * R + k * k * 30 * u;
      g.fillRect(px - 1.5 * u, py - 1.5 * u, 3 * u, 3 * u);
    }
    stageDrawGlow(g, rgb, x, y, R * 0.9, 0.25 * a);
  }

  function court(w, h, gy) {
    return stageBake('s5floor', w, h - gy, function(g, W, H) {
      stageFloor(g, W, H, 0, { top: '#2a1f4a', bottom: '#0b0818', line: 'rgba(255,210,120,.12)', edge: '#ffd24a', sheen: 'rgba(255,200,120,.10)' });
      var u = H / 75;
      g.strokeStyle = 'rgba(255,210,120,.35)'; g.lineWidth = 2 * u;
      g.beginPath(); g.ellipse(W / 2, H * 0.4, W * 0.12, H * 0.25, 0, 0, Math.PI * 2); g.stroke();   // the centre ring
    });
  }

  registerStage(5, {
    name: 'Hyperdome', text: '#ffe8a0',
    draw: function(g, S) {
      var w = S.w, h = S.h, gy = S.gy, t = S.t, u = h / 375, I = S.I;
      g.drawImage(shell(w, gy), 0, 0);

      // The planet turning overhead through the roof.
      var PR = w * 0.5;
      g.fillStyle = '#123a6a'; g.beginPath(); g.arc(w * 0.5, -PR * 0.78, PR, 0, Math.PI * 2); g.fill();
      g.save(); g.beginPath(); g.arc(w * 0.5, -PR * 0.78, PR, 0, Math.PI * 2); g.clip();
      g.fillStyle = 'rgba(230,240,255,.3)';
      var cr = stageRng(30);
      for (var c = 0; c < 14; c++) { var cx = ((w * cr() + t * 6 * u) % (w * 1.2)) - w * 0.1; g.beginPath(); g.ellipse(cx, PR * 0.18 * cr() + 4 * u, (30 + 60 * cr()) * u, 3 * u, 0, 0, Math.PI * 2); g.fill(); }
      g.restore();
      g.strokeStyle = 'rgba(120,200,255,.6)'; g.lineWidth = 3 * u; g.beginPath(); g.arc(w * 0.5, -PR * 0.78, PR + 2 * u, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();

      // Spotlights from the roof; they lock on the court at match point.
      g.globalCompositeOperation = 'lighter';
      for (var b = 0; b < 4; b++) {
        var bx = w * (0.12 + b * 0.25), ang = S.matchPoint ? Math.atan2(w / 2 - bx, gy) : Math.sin(t * (0.4 + b * 0.1) + b) * 0.45;
        g.save(); g.translate(bx, gy * 0.18); g.rotate(ang);
        var gr = g.createLinearGradient(0, 0, 0, gy);
        gr.addColorStop(0, 'rgba(255,240,200,' + (0.1 + I * 0.08) + ')'); gr.addColorStop(1, 'rgba(255,240,200,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(-5 * u, 0); g.lineTo(5 * u, 0); g.lineTo(70 * u, gy); g.lineTo(-70 * u, gy); g.closePath(); g.fill();
        g.restore();
      }
      g.globalCompositeOperation = 'source-over';

      // The stands, then the crowd: murmur -> the wave -> jumps on a point.
      var fans = crowd(w, gy, u), waveOn = stageClamp01((I - 0.4) / 0.3), waveX = (t * 0.35 % 1.4 - 0.2) * w;
      g.fillStyle = '#120c22'; g.fillRect(0, gy * 0.4, w, gy * 0.6);
      for (var i = 0; i < fans.length; i++) {
        var f = fans[i], lift = Math.max(0, Math.sin(t * 2 + f.ph)) * f.s * 0.3 * (0.4 + I);
        if (waveOn > 0) lift += Math.max(0, 1 - Math.abs(f.x - waveX) / (80 * u)) * f.s * 2.2 * waveOn;
        if (S.pulse > 0 && ((S.scorer === 'left') === (f.x < w / 2))) lift += f.s * 2.6 * S.pulse * Math.abs(Math.sin(t * 9 + f.ph));
        g.fillStyle = f.c;
        g.beginPath(); g.arc(f.x, f.y - f.s * 1.6 - lift, f.s * 0.6, 0, Math.PI * 2); g.fill();      // head
        g.fillRect(f.x - f.s * 0.8, f.y - f.s - lift, f.s * 1.6, f.s * 1.2);                        // shoulders
        if (f.light) { g.fillStyle = f.light; g.fillRect(f.x + f.s * 0.5, f.y - f.s * 2.6 - lift * 1.3, f.s * 0.5, f.s * 0.9); }   // a phone light / glow stick
      }
      // Tier fronts with LED ad bands.
      for (var row = 1; row < 7; row += 2) {
        var ty = gy * 0.42 + row * ((gy - 30 * u - gy * 0.42) / 7) + 6 * u;
        g.fillStyle = '#0b0716'; g.fillRect(0, ty, w, 3 * u);
        g.fillStyle = 'rgba(255,210,90,' + (0.35 + 0.25 * Math.sin(t * 1.5 + row)) + ')';
        for (var lx = ((t * 40 * u * (row % 4 ? 1 : -1)) % (40 * u)) - 40 * u; lx < w; lx += 40 * u) g.fillRect(lx, ty + 1 * u, 20 * u, 1 * u);
      }

      // The scoreboard over the net, on a cable.
      var sbW = 140 * u, sbH = 46 * u, sbX = w / 2 - sbW / 2, sbY = gy * 0.12 + Math.sin(t * 0.6) * 3 * u;
      g.fillStyle = '#2a2540'; g.fillRect(w / 2 - 1 * u, 0, 2 * u, sbY);
      g.fillStyle = '#08060f'; g.fillRect(sbX, sbY, sbW, sbH);
      g.strokeStyle = S.matchPoint ? '#ff3d8b' : '#ffd24a'; g.lineWidth = 2 * u; g.strokeRect(sbX, sbY, sbW, sbH);
      g.fillStyle = '#ffe8a0'; g.textAlign = 'center';
      g.font = 'bold ' + Math.round(22 * u) + 'px "Courier New", monospace';
      var a = typeof slimeLeftScore === 'number' ? slimeLeftScore : 0, bsc = typeof slimeRightScore === 'number' ? slimeRightScore : 0;
      g.fillText(a + '  :  ' + bsc, w / 2, sbY + sbH * 0.55);
      g.font = 'bold ' + Math.round(9 * u) + 'px "Courier New", monospace';
      g.fillStyle = S.matchPoint ? '#ff3d8b' : 'rgba(255,232,160,.7)';
      g.fillText(S.matchPoint ? 'MATCH POINT' : 'HYPERDOME FINAL', w / 2, sbY + sbH * 0.85);
      g.textAlign = 'left';

      // Camera drones orbit the court.
      for (var d = 0; d < 2; d++) {
        var da = t * (0.25 + d * 0.1) + d * 3, dx = w / 2 + Math.cos(da) * w * 0.4, dy = gy * (0.32 + d * 0.08) + Math.sin(da * 2) * 10 * u;
        g.fillStyle = '#1a1530'; g.fillRect(dx - 8 * u, dy - 3 * u, 16 * u, 6 * u);
        g.globalCompositeOperation = 'lighter'; stageDrawGlow(g, '255,60,80', dx, dy, 5 * u, Math.sin(t * 6 + d) > 0 ? 0.9 : 0.3); g.globalCompositeOperation = 'source-over';
      }

      // Fireworks at match point.
      if (S.matchPoint) {
        g.globalCompositeOperation = 'lighter';
        var fr = stageRng(55);
        for (var k = 0; k < 5; k++) {
          var period = 2.2 + fr() * 1.2, ph = (t + fr() * period) % period / 1.4;
          firework(g, w * (0.1 + 0.8 * fr()), gy * (0.15 + 0.2 * fr()), ph, ['255,90,170', '90,240,255', '255,220,90'][k % 3], u);
        }
        g.globalCompositeOperation = 'source-over';
      }

      g.drawImage(court(w, h, gy), 0, gy);
      g.drawImage(stageVignette(g, w, h, 0.45), 0, 0);
    },
  });
})();
