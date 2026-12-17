// 2v2 CPU teammates and opponents. A party room's seats are never empty: a
// seat without a player holds a bot, and a player who joins takes a bot's
// seat (mid-game too). The bots are the VS CPU slimes, running the browser AI
// files unchanged (js/ai/), so they play exactly like they do in VS CPU:
//   red    = Angry Red Slime (VS CPU level 2)
//   master = Slime Master    (VS CPU final level)
//
// Those AIs were written for the right side of a 1v1 court and read the
// globals ball / slimeLeft / slimeRight. Each decision runs in one shared
// sandbox with those globals set to a view of the 2v2 court where the bot is
// the right slime (mirrored for a left-side bot) and the nearest opponent is
// the left slime. Two slimes a side need one rule on top: only the teammate
// nearer the ball's landing spot plays it; the other covers the other half.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const BOTS = {
  master: { name: 'Slime Master',    color: '#000', init: 'setMasterSlime' },
  red:    { name: 'Angry Red Slime', color: '#f00', init: 'setAngryRedSlime' },
};
const AI_FILES = ['js/ai/slime-ai.js', 'js/ai/angry-red.js', 'js/ai/slime-master.js'];

const sandbox = { gameWidth: 1000, ball: null, slimeLeft: null, slimeRight: null };
vm.createContext(sandbox);
AI_FILES.forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8'), sandbox, { filename: f }));

let nextBotId = 0;
function botInfo(kind) {
  const b = BOTS[kind];
  return { id: 'cpu-' + (++nextBotId), name: b.name, bodyColor: b.color, hat: 'none', hatAnim: 'none', trail: 'none', bot: true, state: 'party' };
}

// The slime and input keys of a seat in the game state.
function slimeKey(side, slot) { return 'slime' + (side === 'left' ? 'Left' : 'Right') + (slot ? '2' : ''); }
function inputKey(side, slot) { return 'input' + (side === 'left' ? 'Left' : 'Right') + (slot ? '2' : ''); }

function newBrain(kind) {
  const ai = sandbox.newSlimeAI(false, BOTS[kind].name);
  sandbox[BOTS[kind].init](ai);
  return ai;
}

// Where the ball comes down to slime height, in view x (walls bounce it back).
function landingX(ball) {
  let x = ball.x, y = ball.y, vx = ball.velocityX, vy = ball.velocityY;
  for (let i = 0; i < 300 && y > 125; i++) {
    vy = Math.max(vy - 1, -22); x += vx; y += vy;
    if (x < 15) { x = 30 - x; vx = -vx; } else if (x > 985) { x = 1970 - x; vx = -vx; }
  }
  return x;
}

// One bot's input for this tick. seat: { side, slot, kind, brain }.
function botInput(seat, state) {
  const mirror = seat.side === 'left';
  const view = (o) => ({
    x: mirror ? 1000 - o.x : o.x, y: o.y, radius: o.radius,
    velocityX: mirror ? -o.velocityX : o.velocityX, velocityY: o.velocityY,
  });
  const other = seat.side === 'left' ? 'right' : 'left';
  const me = view(state[slimeKey(seat.side, seat.slot)]);
  const mate = view(state[slimeKey(seat.side, seat.slot ? 0 : 1)]);
  const ball = view(state.ball);
  const enemies = [view(state[slimeKey(other, 0)]), view(state[slimeKey(other, 1)])];
  const enemy = Math.abs(enemies[0].x - ball.x) <= Math.abs(enemies[1].x - ball.x) ? enemies[0] : enemies[1];

  // Who takes it: nearer to where it lands on our side (or to the ready spot
  // while it's over there). Ties go to slot 0, so exactly one bot plays it.
  const land = landingX(ball);
  const target = land >= 500 ? land : 800;
  const dMe = Math.abs(me.x - target), dMate = Math.abs(mate.x - target);
  const active = dMe < dMate || (dMe === dMate && seat.slot === 0);

  let movement = 0, jump = false;
  if (active) {
    if (!seat.brain || seat.brain.kind !== seat.kind) { seat.brain = newBrain(seat.kind); seat.brain.kind = seat.kind; }
    sandbox.ball = ball; sandbox.slimeRight = me; sandbox.slimeLeft = enemy;
    seat.brain.move();
    movement = seat.brain.movement; jump = !!seat.brain.jumpSet;
  } else {
    // Cover the half the teammate isn't in. View x: 555 net side .. 950 wall.
    const cover = mate.x < 750 ? 840 : 650;
    movement = Math.abs(me.x - cover) < 12 ? 0 : me.x > cover ? 1 : 2;
  }
  // A ball bouncing straight up and down on a standing slime never ends (the
  // physics has no damping): push it towards the net.
  if (ball.velocityX === 0 && ball.y < 320 && Math.abs(ball.x - me.x) < 40 && me.y === 0) { movement = 1; jump = true; }
  // View movement 1 = towards smaller x. Mirrored back for a left-side bot.
  if (mirror && movement) movement = 3 - movement;
  return { movement, jump };
}

// Set every bot's input before the physics tick.
function driveBots(party, state) {
  party.players.forEach((p) => {
    if (!p.bot) return;
    const input = state[inputKey(p.side, p.slot)];
    if (!input) return;
    const out = botInput(p, state);
    input.movement = out.movement;
    if (out.jump) input.jump = true;
  });
}

module.exports = { BOTS, botInfo, botInput, driveBots, landingX };
