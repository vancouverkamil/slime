// Game stages: the engine. Picks the stage for a map id, keeps the stage's
// clock, and turns the match into an intensity the stage reacts to:
//   I        0..1, rises as the match gets later and closer (smoothed)
//   pulse    1 right after a point, fading over ~1 s
//   scorer   'left' | 'right' (who scored the last point)
//   matchPoint  true once either side needs one more point
// The intensity comes only from the score on this screen, so it never
// touches physics or what the server decides.

// Stage registry: id -> { name, text, draw(g, S) }. Stage files add themselves.
var STAGES = {};
function registerStage(id, stage) { STAGES[id] = stage; }

// Older map ids (Final 4 bosses, saved settings, old clients) land on the
// closest new stage.
var STAGE_ALIAS = { 6: 4, 7: 1, 8: 0, 9: 4, 10: 3, 11: 1, 12: 1, 13: 3, 14: 0, 15: 5 };
var STAGE_COUNT = 6;
var CHAMPIONSHIP_STAGE = 5;
function stageFor(id) {
  id = id | 0;
  if (STAGES[id]) return id;
  if (STAGE_ALIAS[id] !== undefined) return STAGE_ALIAS[id];
  return 0;
}

var stageFx = { I: 0.15, pulse: 0, scorer: null, matchPoint: false, lastL: 0, lastR: 0, lastT: 0, key: null };

function stageTargetIntensity(a, b, win) {
  var top = Math.max(a, b), gap = Math.abs(a - b);
  var I = 0.12 + 0.5 * (top / win) + 0.25 * (1 - Math.min(1, gap / 3)) * ((a + b) / (2 * win - 1));
  if (top >= win - 1) I = Math.max(I, 0.82);
  if (a >= win - 1 && b >= win - 1) I = 1;
  return Math.min(1, I);
}

// Called once per frame before the stage draws.
function stepStageFx(now) {
  var a = typeof slimeLeftScore === 'number' ? slimeLeftScore : 0;
  var b = typeof slimeRightScore === 'number' ? slimeRightScore : 0;
  var win = typeof WIN_AMOUNT === 'number' ? WIN_AMOUNT : 7;
  var dt = stageFx.lastT ? Math.min(0.1, Math.max(0, now - stageFx.lastT)) : 0;
  stageFx.lastT = now;
  if (a + b < stageFx.lastL + stageFx.lastR) { stageFx.I = 0.15; stageFx.pulse = 0; }   // a new match
  else if (a > stageFx.lastL || b > stageFx.lastR) { stageFx.pulse = 1; stageFx.scorer = a > stageFx.lastL ? 'left' : 'right'; }
  stageFx.lastL = a; stageFx.lastR = b;
  stageFx.matchPoint = Math.max(a, b) >= win - 1;
  stageFx.I += (stageTargetIntensity(a, b, win) - stageFx.I) * Math.min(1, dt * 0.9);
  stageFx.pulse = Math.max(0, stageFx.pulse - dt * 1.1);
}

function stageState(w, h, gy, now) {
  return { w: w, h: h, gy: gy, t: now, I: stageFx.I, pulse: stageFx.pulse, scorer: stageFx.scorer, matchPoint: stageFx.matchPoint };
}

// The live stage behind the court (render.js renderBackground).
function drawMapBackground(id) {
  var w = Math.max(1, Math.round(viewWidth || 1));
  var h = Math.max(1, Math.round(viewHeight || 1));
  var gy = Math.max(1, Math.round(courtYPix || 1));
  var stage = STAGES[stageFor(id)];
  var now = performance.now() / 1000;
  stepStageFx(now);
  stage.draw(ctx, stageState(w, h, gy, now));
  backTextColor = stage.text || '#fff';
}

// A still frame (lobby cards and previews): mid-match intensity, fixed time.
function drawStageStill(id, g, w, h, gy) {
  var stage = STAGES[stageFor(id)];
  stage.draw(g, { w: w, h: h, gy: gy, t: 12.5, I: 0.45, pulse: 0, scorer: null, matchPoint: false });
}

function clearMapBackgroundCache() { clearStageBakes(); }
