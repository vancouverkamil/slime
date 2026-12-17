// Stage 1: Neon Heights. A rooftop court high in a rain-washed megacity at
// night. Sky lanes of hover traffic stream past at three depths, a giant
// holo billboard plays across a tower, searchlights sweep the clouds. The
// hotter the match, the heavier the traffic and rain and the more beams;
// a point flashes the billboard in the scorer's colour; match point puts
// MATCH POINT on the billboard and every searchlight on the court.
(function() {
  var NEON = ['255,60,170', '60,235,255', '255,190,60', '160,90,255'];

  function sky(w, gy) {
    return stageBake('s1sky', w, gy, function(g) {
      stageVGrad(g, 0, 0, w, gy, [[0, '#070512'], [0.5, '#1a0b2e'], [0.82, '#3b1240'], [1, '#5a1a48']]);
    });
  }

  // A skyline strip, twice the screen wide so it can drift (parallax).
  function skyline(w, gy, layer) {
    return stageBake('s1city' + layer, w * 2, gy, function(g, W, H) {
      var r = stageRng(20 + layer), u = H / 300;
      var base = ['#1c1030', '#120a22', '#09060f'][layer];
      var x = 0;
      while (x < W) {
        var bw = (18 + r() * [30, 40, 54][layer]) * u, bh = H * ([0.45, 0.3, 0.14][layer] + r() * [0.3, 0.25, 0.22][layer]);
        var top = H - bh;
        g.fillStyle = base; g.fillRect(x, top, bw, bh);
        if (r() < 0.5) g.fillRect(x + bw * 0.4, top - 12 * u, 2 * u, 12 * u);            // antenna
        if (layer > 0 && r() < 0.55) {                                                    // a neon edge line
          g.fillStyle = 'rgba(' + NEON[(r() * 4) | 0] + ',' + (0.35 + layer * 0.2) + ')';
          g.fillRect(x, top, Math.max(1, u), bh);
        }
        var ww = Math.max(1, Math.round(1.5 * u)), lit = 0.12 + layer * 0.08;
        for (var wy = top + 5 * u; wy < H - 4 * u; wy += 6 * u) for (var wx = x + 3 * u; wx < x + bw - 3 * u; wx += 5 * u) {
          if (r() > lit) continue;
          g.fillStyle = r() < 0.7 ? 'rgba(255,210,150,' + (0.35 + layer * 0.2) + ')' : 'rgba(120,230,255,.6)';
          g.fillRect(wx, wy, ww, ww);
        }
        x += bw + r() * 6 * u;
      }
    });
  }

  // Wet rooftop: dark concrete with the city's neon smeared in it.
  function roof(w, h, gy) {
    return stageBake('s1roof', w, h - gy, function(g, W, H) {
      stageFloor(g, W, H, 0, { top: '#22182c', bottom: '#0a070e', line: 'rgba(255,120,200,.08)', edge: '#ff5ab4', sheen: 'rgba(255,90,180,.10)' });
      var r = stageRng(4);
      for (var i = 0; i < 26; i++) {
        var x = W * r(), c = NEON[(r() * 4) | 0];
        var gr = g.createLinearGradient(0, 0, 0, H * 0.9);
        gr.addColorStop(0, 'rgba(' + c + ',.22)'); gr.addColorStop(1, 'rgba(' + c + ',0)');
        g.fillStyle = gr; g.fillRect(x, 0, (2 + r() * 5) * H / 75, H * (0.4 + r() * 0.5));
      }
    });
  }

  function billboard(g, x, y, bw, bh, t, S, u) {
    g.fillStyle = '#0b0714'; g.fillRect(x - 4 * u, y - 4 * u, bw + 8 * u, bh + 8 * u);
    var flash = S.pulse > 0 ? S.pulse : 0;
    var col = S.scorer === 'right' ? '255,70,130' : '70,255,150';
    g.fillStyle = 'rgba(20,10,40,.9)'; g.fillRect(x, y, bw, bh);
    g.save(); g.beginPath(); g.rect(x, y, bw, bh); g.clip();
    if (S.matchPoint) {
      var on = Math.sin(t * 5) > -0.2;
      g.fillStyle = on ? '#ff3da8' : '#5a1444'; g.fillRect(x, y, bw, bh);
      g.fillStyle = '#fff'; g.textAlign = 'center';
      g.font = 'bold ' + Math.round(Math.min(bh * 0.42, bw / 7.2)) + 'px "Courier New", monospace';
      g.fillText('MATCH POINT', x + bw / 2, y + bh * 0.62);
    } else {
      // Scrolling glyph blocks: an ad loop that reads as type from afar.
      var r = stageRng(8), off = (t * 40 * u) % (bw * 1.5);
      for (var row = 0; row < 3; row++) {
        var gx = x + bw - off + row * 30 * u;
        for (var k = 0; k < 18; k++) {
          var gw = (6 + r() * 14) * u;
          g.fillStyle = 'rgba(' + NEON[(row + k) % 4] + ',.85)';
          g.fillRect(gx, y + bh * (0.18 + row * 0.27), gw, bh * 0.14);
          gx += gw + 5 * u;
          if (gx > x + bw * 2.5) break;
        }
      }
    }
    if (flash) { g.fillStyle = 'rgba(' + col + ',' + (0.75 * flash) + ')'; g.fillRect(x, y, bw, bh); }
    g.restore();
    g.globalCompositeOperation = 'lighter';
    stageDrawGlow(g, S.matchPoint ? '255,60,170' : flash ? col : '160,90,255', x + bw / 2, y + bh / 2, bw * 0.55, 0.22 + flash * 0.3);
    g.globalCompositeOperation = 'source-over';
  }

  // One sky lane: pairs of lights (cars) gliding across at a depth.
  function lane(g, w, y, dir, speed, gap, size, t, seed, density, u) {
    var r = stageRng(seed), n = Math.ceil(w / gap) + 2, span = n * gap;
    for (var i = 0; i < n; i++) {
      if (r() > density) continue;
      var x = ((i * gap + dir * t * speed + r() * gap * 0.5) % span + span) % span - gap;
      var front = dir > 0 ? '255,240,210' : '255,60,80';
      g.fillStyle = '#0d0a18'; g.fillRect(x - size * 2, y - size * 0.6, size * 4, size * 1.2);
      stageDrawGlow(g, front, x + dir * size * 2, y, size * 2.2, 0.9);
      stageDrawGlow(g, dir > 0 ? '255,60,80' : '255,240,210', x - dir * size * 2, y, size * 1.4, 0.6);
    }
  }

  registerStage(1, {
    name: 'Neon Heights', text: '#ffd6f0',
    draw: function(g, S) {
      var w = S.w, h = S.h, gy = S.gy, t = S.t, u = h / 375, I = S.I;
      g.drawImage(sky(w, gy), 0, 0);

      // Searchlights from below the skyline sweep the clouds.
      g.globalCompositeOperation = 'lighter';
      var beams = 2 + Math.round(I * 3), focus = S.matchPoint ? 1 : 0;
      for (var b = 0; b < beams; b++) {
        var bx = w * (0.15 + 0.7 * (b + 0.5) / beams);
        var ang = focus ? Math.atan2(w / 2 - bx, gy) * 0.6 : Math.sin(t * (0.35 + b * 0.07) + b * 2) * 0.5;
        g.save(); g.translate(bx, gy); g.rotate(ang);
        var gr = g.createLinearGradient(0, 0, 0, -gy);
        gr.addColorStop(0, 'rgba(200,220,255,.16)'); gr.addColorStop(1, 'rgba(200,220,255,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(-6 * u, 0); g.lineTo(6 * u, 0); g.lineTo(60 * u, -gy * 1.1); g.lineTo(-60 * u, -gy * 1.1); g.closePath(); g.fill();
        g.restore();
      }
      g.globalCompositeOperation = 'source-over';

      // The city's glow on the low clouds behind the skyline.
      g.globalCompositeOperation = 'lighter';
      stageDrawGlow(g, '255,60,170', w * 0.3, gy * 0.75, w * 0.45, 0.22 + S.I * 0.1);
      stageDrawGlow(g, '60,200,255', w * 0.78, gy * 0.8, w * 0.35, 0.16 + S.I * 0.08);
      g.globalCompositeOperation = 'source-over';
      stageScroll(g, skyline(w, gy, 0), t * 1.5 * u, 0, w);
      g.globalCompositeOperation = 'lighter';
      var dens = 0.35 + I * 0.55;
      lane(g, w, gy * 0.14, 1, (40 + I * 60) * u, 70 * u, 1.6 * u, t, 1, dens, u);
      lane(g, w, gy * 0.2, -1, (55 + I * 70) * u, 90 * u, 1.8 * u, t, 2, dens, u);
      g.globalCompositeOperation = 'source-over';
      stageScroll(g, skyline(w, gy, 1), t * 4 * u, 0, w);
      billboard(g, w * 0.58, gy * 0.3, w * 0.26, gy * 0.14, t, S, u);
      g.globalCompositeOperation = 'lighter';
      lane(g, w, gy * 0.5, -1, (90 + I * 120) * u, 120 * u, 2.6 * u, t, 3, dens, u);
      lane(g, w, gy * 0.6, 1, (110 + I * 140) * u, 150 * u, 3 * u, t, 4, dens, u);
      g.globalCompositeOperation = 'source-over';
      stageScroll(g, skyline(w, gy, 2), t * 9 * u, 0, w);

      // Rooftop edge: a parapet and service units, beacons blinking.
      g.fillStyle = '#0e0914'; g.fillRect(0, gy - 8 * u, w, 8 * u);
      g.fillStyle = '#160f20'; g.fillRect(20 * u, gy - 34 * u, 60 * u, 26 * u); g.fillRect(w - 110 * u, gy - 26 * u, 80 * u, 18 * u);
      g.fillStyle = '#2a1d38'; for (var f = 0; f < 4; f++) g.fillRect(26 * u + f * 13 * u, gy - 30 * u, 9 * u, 18 * u);
      if (Math.sin(t * 2.2) > 0.5) { g.globalCompositeOperation = 'lighter'; stageDrawGlow(g, '255,60,80', 50 * u, gy - 38 * u, 9 * u, 0.9); stageDrawGlow(g, '255,60,80', w - 70 * u, gy - 30 * u, 9 * u, 0.9); g.globalCompositeOperation = 'source-over'; }

      // Rain: slanted streaks, heavier as the match heats up.
      var drops = Math.round(50 + I * 140), r = stageRng(31), fall = 700 * u;
      g.strokeStyle = 'rgba(190,200,255,.22)'; g.lineWidth = Math.max(1, u * 0.8);
      g.beginPath();
      for (var d = 0; d < drops; d++) {
        var x0 = w * 1.2 * r(), ph = r(), y = ((ph * (h + 40 * u) + t * fall) % (h + 40 * u)) - 20 * u, x = x0 - y * 0.18;
        g.moveTo(x, y); g.lineTo(x - 4 * u, y + 16 * u);
      }
      g.stroke();

      g.drawImage(roof(w, h, gy), 0, gy);
      g.drawImage(stageVignette(g, w, h, 0.5), 0, 0);
    },
  });
})();
