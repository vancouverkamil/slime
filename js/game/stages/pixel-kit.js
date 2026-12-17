// Game stages: pixel-art kit. A stage draws into a small "art" canvas (about
// 200 art pixels tall) that is scaled up with hard edges, so everything has
// the crisp, hand-placed look of the Slimeverse town instead of smooth
// gradients and glows. Shapes come from noise (ridges, wavy bands, lumpy
// rocks) so nothing is a perfect circle or rectangle; shading uses a few
// palette steps blended with ordered dithering.

var PX_BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function pxBayer(x, y) { return (PX_BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; }

function pxHex(hex) {
  var n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function pxRamp(list) { return list.map(pxHex); }

// Pick a colour from a ramp for value v (0..1), dithered between steps.
function pxDither(ramp, v, x, y) {
  var f = Math.max(0, Math.min(0.9999, v)) * (ramp.length - 1);
  var i = Math.floor(f);
  return ramp[(f - i) > pxBayer(x, y) ? Math.min(ramp.length - 1, i + 1) : i];
}

// Value noise that repeats every `period` cells across x (so layers tile).
function pxNoise(seed, period) {
  function h(ix, iy) {
    ix = ((ix % period) + period) % period;
    var n = (ix * 374761393 + iy * 668265263 + seed * 2147483647) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function s(t) { return t * t * (3 - 2 * t); }
  function n2(x, y) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = s(x - ix), fy = s(y - iy);
    var a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  // fbm: octaves of noise, 0..1. Every octave repeats within `period` units
  // of x, so a layer whose width maps to `period` tiles seamlessly.
  return function(x, y, oct) {
    var v = 0, amp = 0.5, tot = 0, f = 1;
    for (var o = 0; o < (oct || 4); o++) { v += amp * n2(x * f, y * f); tot += amp; amp *= 0.5; f *= 2; }
    return v / tot;
  };
}

// A ridge line: `n` heights (0..1) by midpoint displacement, wrapping at the ends.
function pxRidge(seed, n, rough) {
  var r = stageRng(seed), size = 1;
  while (size < n) size *= 2;
  var a = new Array(size + 1); a[0] = a[size] = 0.5;
  for (var step = size, amp = 0.5; step > 1; step /= 2, amp *= rough) {
    for (var i = step / 2; i < size; i += step) a[i] = (a[i - step / 2] + a[i + step / 2]) / 2 + (r() - 0.5) * amp;
  }
  var out = [];
  for (var j = 0; j < n; j++) out.push(Math.max(0, Math.min(1, a[Math.floor(j * size / n)])));
  return out;
}

// Paint an image pixel by pixel: fn(x, y) returns [r,g,b] or [r,g,b,a] or null.
function pxPaint(g, W, H, fn) {
  var img = g.createImageData(W, H), d = img.data;
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
    var c = fn(x, y);
    if (!c) continue;
    var k = (y * W + x) * 4;
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = c.length > 3 ? c[3] : 255;
  }
  g.putImageData(img, 0, 0);
}

// The art frame for a screen: scale k (whole screen px per art px), art size.
var _pxFrame = null;
function pxFrame(w, h) {
  // Whole screen pixels per art pixel on real screens; small previews (lobby
  // thumbnails) scale by a fraction so the art keeps its ~200 px height.
  var k = h >= 400 ? Math.round(h / 200) : h / 200;
  var W = Math.ceil(w / k), H = Math.ceil(h / k);
  if (!_pxFrame || _pxFrame.c.width !== W || _pxFrame.c.height !== H) {
    var c = stageCanvas(W, H);
    _pxFrame = { c: c, g: c.getContext('2d'), W: W, H: H, k: k };
  }
  _pxFrame.k = k;
  return _pxFrame;
}
// Blit the art frame to the screen with hard pixel edges.
function pxPresent(g, F) {
  var was = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false;
  g.drawImage(F.c, 0, 0, F.W * F.k, F.H * F.k);
  g.imageSmoothingEnabled = was;
}

// Integer-snapped tiling scroll inside the art frame.
function pxScroll(g, img, offset, y, W) {
  var iw = img.width, x = -Math.floor(((offset % iw) + iw) % iw);
  for (; x < W; x += iw) g.drawImage(img, x, Math.round(y));
}

function pxRect(g, css, x, y, w, h) { g.fillStyle = css; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

// A sagging cable between two points, one pixel thick.
function pxCable(g, css, x0, y0, x1, y1, sag) {
  g.fillStyle = css;
  var n = Math.max(2, Math.ceil(Math.abs(x1 - x0)));
  for (var i = 0; i <= n; i++) {
    var t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t);
    g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
}

// Shade a silhouette already drawn on g (any colour, alpha = the shape) the
// way a pixel artist would: a dark outline just outside, a lit top and left
// edge, a darker underside, and the body dithered from light (top) to dark.
function pxShadeShape(g, W, H, ramp) {
  var img = g.getImageData(0, 0, W, H), d = img.data, out = g.createImageData(W, H), o = out.data;
  function on(x, y) { return x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 127; }
  var top = H, bot = 0;
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if (on(x, y)) { if (y < top) top = y; if (y > bot) bot = y; }
  var span = Math.max(1, bot - top);
  for (var y2 = 0; y2 < H; y2++) for (var x2 = 0; x2 < W; x2++) {
    var c = null;
    if (on(x2, y2)) {
      var v = 0.62 - 0.42 * (y2 - top) / span;
      if (!on(x2, y2 - 1)) v = 0.98;
      else if (!on(x2, y2 - 2)) v += 0.18;
      if (!on(x2 - 1, y2)) v += 0.15;
      if (!on(x2 + 1, y2) || !on(x2, y2 + 1)) v -= 0.2;
      c = pxDither(ramp, v, x2, y2);
    } else if (on(x2 + 1, y2) || on(x2 - 1, y2) || on(x2, y2 + 1) || on(x2, y2 - 1)) c = ramp[0];
    if (!c) continue;
    var k = (y2 * W + x2) * 4;
    o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = 255;
  }
  g.putImageData(out, 0, 0);
}
