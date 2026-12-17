// Game stages: shared kit. The living Quick Play stages (js/game/stages/*.js)
// are built from baked layers (offscreen canvases, drawn once per screen size)
// that scroll or drift every frame, plus a few live shapes. Nothing here uses
// shadowBlur or per-frame filters: glows are baked sprites.

// Seeded random: the same stage looks the same every time.
function stageRng(seed) {
  var s = seed | 0;
  return function() { s = (s * 1664525 + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; };
}

function stageCanvas(w, h) {
  var c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

// Bake once per key (stage + size): fn(g, w, h) draws into a fresh canvas.
var _stageBakes = {};
var _stageBakeOrder = [];
function stageBake(key, w, h, fn) {
  var k = key + ':' + Math.round(w) + 'x' + Math.round(h);
  if (_stageBakes[k]) return _stageBakes[k];
  var c = stageCanvas(w, h);
  fn(c.getContext('2d'), c.width, c.height);
  _stageBakes[k] = c;
  _stageBakeOrder.push(k);
  while (_stageBakeOrder.length > 60) delete _stageBakes[_stageBakeOrder.shift()];
  return c;
}
function clearStageBakes() { _stageBakes = {}; _stageBakeOrder = []; }

// A soft round glow, baked per colour and size; draw it with 'lighter'.
function stageGlow(rgb, r) {
  r = Math.max(2, Math.round(r));
  return stageBake('glow:' + rgb, r * 2, r * 2, function(g, w) {
    var gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(' + rgb + ',1)');
    gr.addColorStop(0.25, 'rgba(' + rgb + ',.45)');
    gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
}
function stageDrawGlow(g, rgb, x, y, r, alpha) {
  if (alpha <= 0.01) return;
  var img = stageGlow(rgb, r);
  g.globalAlpha = Math.min(1, alpha);
  g.drawImage(img, x - img.width / 2, y - img.height / 2);
  g.globalAlpha = 1;
}

// Draw a horizontally tiling layer scrolled by `offset` px (positive = moves left).
function stageScroll(g, img, offset, y, w) {
  var iw = img.width;
  var x = -(((offset % iw) + iw) % iw);
  for (; x < w; x += iw) g.drawImage(img, Math.round(x), Math.round(y));
}

function stageLerp(a, b, k) { return a + (b - a) * k; }
function stageClamp01(k) { return k < 0 ? 0 : k > 1 ? 1 : k; }
// Mix two [r,g,b] colours.
function stageMix(a, b, k) {
  return 'rgb(' + Math.round(stageLerp(a[0], b[0], k)) + ',' + Math.round(stageLerp(a[1], b[1], k)) + ',' + Math.round(stageLerp(a[2], b[2], k)) + ')';
}
function stageMixRgb(a, b, k) {
  return Math.round(stageLerp(a[0], b[0], k)) + ',' + Math.round(stageLerp(a[1], b[1], k)) + ',' + Math.round(stageLerp(a[2], b[2], k));
}

// Vertical gradient fill from colour stops [[pos, css], ...].
function stageVGrad(g, x, y, w, h, stops) {
  var gr = g.createLinearGradient(0, y, 0, y + h);
  stops.forEach(function(s) { gr.addColorStop(s[0], s[1]); });
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}

// The court floor every stage shares in shape: a surface seen at a slight
// angle, perspective lines running to the centre, the court's edge line.
// look = { top, bottom, line, edge, sheen } (css colours).
function stageFloor(g, w, h, gy, look, seed) {
  stageVGrad(g, 0, gy, w, h - gy, [[0, look.top], [1, look.bottom]]);
  var cx = w / 2, depth = h - gy;
  g.strokeStyle = look.line; g.lineWidth = Math.max(1, h / 500);
  for (var i = -10; i <= 10; i++) {
    g.beginPath(); g.moveTo(cx + i * w * 0.035, gy); g.lineTo(cx + i * w * 0.16, h); g.stroke();
  }
  for (var j = 1; j < 5; j++) {
    var yy = gy + depth * Math.pow(j / 5, 1.6);
    g.beginPath(); g.moveTo(0, yy); g.lineTo(w, yy); g.stroke();
  }
  g.fillStyle = look.edge; g.fillRect(0, gy, w, Math.max(2, h / 220));
  if (look.sheen) {
    var gr = g.createLinearGradient(0, gy, 0, gy + depth * 0.6);
    gr.addColorStop(0, look.sheen); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, gy, w, depth * 0.6);
  }
}

// Darken the edges a little so the play area reads first.
function stageVignette(g, w, h, strength) {
  return stageBake('vignette:' + strength, w, h, function(c, cw, ch) {
    var gr = c.createRadialGradient(cw / 2, ch * 0.55, ch * 0.35, cw / 2, ch * 0.55, Math.max(cw, ch) * 0.75);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,' + strength + ')');
    c.fillStyle = gr; c.fillRect(0, 0, cw, ch);
  });
}
