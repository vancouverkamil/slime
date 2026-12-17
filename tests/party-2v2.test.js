// 2v2: teammate bumping in the shared physics, and the party room rules
// (seats, sides, host-only actions, spectators, closing empty rooms).
const assert = require('assert');
const P = require('../physics');
const installParty = require('../server/rooms/party');

function test(name, fn) { try { fn(); console.log(`ok - ${name}`); } catch (err) { console.error(`not ok - ${name}`); throw err; } }

function teamState() {
  return {
    ball: P.newBall(), slimeLeft: P.newSlime(true), slimeRight: P.newSlime(false),
    slimeLeft2: P.newSlime(true), slimeRight2: P.newSlime(false),
    inputLeft: { movement: 0, jump: false }, inputRight: { movement: 0, jump: false },
    inputLeft2: { movement: 0, jump: false }, inputRight2: { movement: 0, jump: false },
    scoreLeft: 0, scoreRight: 0,
  };
}

test('teammates running into each other stop a body apart', () => {
  const s = teamState();
  P.initRound(s, true);
  s.inputLeft.movement = 2; s.inputLeft2.movement = 1;   // towards each other
  for (let i = 0; i < 60; i++) P.tick(s);
  assert.ok(s.slimeLeft2.x - s.slimeLeft.x >= 100, 'gap ' + (s.slimeLeft2.x - s.slimeLeft.x));
});

test('a teammate pinned on the wall pushes the other one, never through the wall', () => {
  const a = P.newSlime(true), b = P.newSlime(true);
  a.x = 50; b.x = 60; a.y = b.y = 0;
  P.bumpTeammates(a, b, 50, 445);
  assert.ok(a.x >= 50 && b.x <= 445);
  assert.ok(b.x - a.x >= 100, 'gap ' + (b.x - a.x));
});

test('a teammate in the air clears one on the ground without a sideways shove', () => {
  const a = P.newSlime(true), b = P.newSlime(true);
  a.x = 200; a.y = 0; b.x = 210; b.y = 120;   // jumped right over
  P.bumpTeammates(a, b, 50, 445);
  assert.strictEqual(a.x, 200); assert.strictEqual(b.x, 210);
});

test('a 1v1 state is untouched by the 2v2 code path', () => {
  const s = teamState();
  delete s.slimeLeft2; delete s.slimeRight2; delete s.inputLeft2; delete s.inputRight2;
  P.initRound(s, true);
  for (let i = 0; i < 30; i++) P.tick(s);
  assert.ok(!('slimeLeft2' in s));
});

test('the ball bounces off a second-slot slime', () => {
  const s = teamState();
  P.initRound(s, true);
  s.ball.x = s.slimeLeft2.x; s.ball.y = 140; s.ball.velocityX = 0; s.ball.velocityY = -5;
  s.slimeLeft.x = 60;
  let bounced = false;
  for (let i = 0; i < 8 && !bounced; i++) { P.tick(s); bounced = s.ball.velocityY > 0; }
  assert.ok(bounced, 'ball should bounce up off the second slime');
});

// Party rooms with a fake server context.
function fakeCtx() {
  const sent = [];
  const ctx = {
    send: (ws, msg) => { if (ws) sent.push({ to: ws.id, msg }); },
    broadcastAll: () => {}, leaveRoom: () => {}, cancelRankedQueue: () => {}, pushLobbyState: () => {},
    started: 0, startPartyGame(party) { ctx.started++; party.phase = 'playing'; },
    abortPartyGame(party) { party.phase = 'lobby'; ctx.aborted = true; },
    seatChanges: [], partySeatChanged(party, seat) { ctx.seatChanges.push(seat.bot ? 'bot' : seat.info.id); },
  };
  installParty(ctx);
  return { ctx, sent };
}
let nextId = 0;
const player = () => { const id = 'c' + (++nextId); return { ws: { id }, info: { id, name: 'P' + id, state: 'lobby', bodyColor: '#00ff00' } }; };
const humansOf = (party) => party.players.filter((p) => !p.bot);
const botsOn = (party, side) => party.players.filter((p) => p.bot && p.side === side).map((p) => p.kind).sort();

test('a new room is the host plus three CPU slimes, and can start at once', () => {
  const { ctx } = fakeCtx();
  const a = player();
  ctx.handlePartyCreate(a.ws, a.info, { isPublic: true });
  const party = a.info.party;
  assert.strictEqual(party.players.length, 4);
  assert.strictEqual(humansOf(party).length, 1);
  assert.deepStrictEqual(botsOn(party, 'left'), ['master']);           // the host's teammate
  assert.deepStrictEqual(botsOn(party, 'right'), ['master', 'red']);
  ctx.handlePartyStart(a.ws, a.info);
  assert.strictEqual(ctx.started, 1);
});

test('joiners take bot seats (weaker bot first), then spectate; only the host starts', () => {
  const { ctx } = fakeCtx();
  const [a, b, c, d, e] = [player(), player(), player(), player(), player()];
  ctx.handlePartyCreate(a.ws, a.info, { isPublic: false });
  const code = a.info.party.code;
  assert.match(code, /^[A-Z2-9]{4}$/);
  const party = a.info.party;
  ctx.handlePartyJoin(b.ws, b.info, { code: code.toLowerCase() });
  assert.strictEqual(party.players.find((p) => p.info === b.info).side, 'right');
  assert.deepStrictEqual(botsOn(party, 'right'), ['master']);         // Angry Red gave up its seat
  [c, d].forEach((p) => ctx.handlePartyJoin(p.ws, p.info, { code }));
  assert.strictEqual(humansOf(party).length, 4);
  assert.strictEqual(party.players.length, 4);
  ctx.handlePartyJoin(e.ws, e.info, { code });
  assert.strictEqual(party.spectators.length, 1);
  ctx.handlePartySwitch(b.ws, b.info);     // no bot on the other side: stays
  assert.strictEqual(party.players.filter((p) => p.side === 'left').length, 2);
  ctx.handlePartyStart(b.ws, b.info);      // not the host
  assert.strictEqual(ctx.started, 0);
  ctx.handlePartyStart(a.ws, a.info);
  assert.strictEqual(ctx.started, 1);
});

test('switching side trades places with a bot', () => {
  const { ctx } = fakeCtx();
  const a = player();
  ctx.handlePartyCreate(a.ws, a.info, { isPublic: true });
  const party = a.info.party;
  ctx.handlePartySwitch(a.ws, a.info);
  assert.strictEqual(party.players.find((p) => p.info === a.info).side, 'right');
  assert.strictEqual(party.players.filter((p) => p.side === 'left').length, 2);
  assert.strictEqual(party.players.filter((p) => p.side === 'right').length, 2);
  assert.deepStrictEqual(botsOn(party, 'right'), ['master']);
  assert.deepStrictEqual(botsOn(party, 'left'), ['master', 'red']);
});

test('private rooms are not listed; the host passes on; rooms close when the last player leaves', () => {
  const { ctx, sent } = fakeCtx();
  const [a, b] = [player(), player()];
  ctx.handlePartyCreate(a.ws, a.info, { isPublic: false });
  ctx.handlePartyList(b.ws, b.info);
  assert.deepStrictEqual(sent.filter((s) => s.msg.type === 'party_list').pop().msg.rooms, []);
  const code = a.info.party.code;
  ctx.handlePartyJoin(b.ws, b.info, { code });
  ctx.handlePartyLeave(a.ws, a.info);
  const party = ctx.parties.get(code);
  assert.strictEqual(party.hostId, b.info.id);
  assert.strictEqual(party.players.length, 4);     // a bot took the leaver's seat
  ctx.handlePartyLeave(b.ws, b.info);
  assert.strictEqual(ctx.parties.size, 0);         // bots alone don't keep a room open
});

test('mid-game, a leaver hands the seat to a bot and a joiner takes it back; the game goes on', () => {
  const { ctx } = fakeCtx();
  const [a, b, c] = [player(), player(), player()];
  ctx.handlePartyCreate(a.ws, a.info, { isPublic: true });
  const code = a.info.party.code;
  ctx.handlePartyJoin(b.ws, b.info, { code });
  ctx.handlePartyStart(a.ws, a.info);
  ctx.handlePartyLeave(b.ws, b.info);
  assert.ok(!ctx.aborted, 'the match goes on with a bot');
  assert.deepStrictEqual(ctx.seatChanges, ['bot']);
  ctx.handlePartyJoin(c.ws, c.info, { code });
  assert.deepStrictEqual(ctx.seatChanges, ['bot', c.info.id]);
  assert.strictEqual(c.info.party.spectators.length, 0);
  ctx.handlePartyLeave(c.ws, c.info);
  ctx.handlePartyLeave(a.ws, a.info);
  assert.ok(ctx.aborted, 'everyone left: called off');
});

// The bots really play: four of them finish a game with rallies, from both sides.
const { driveBots } = require('../server/rooms/party-bots');
test('four CPU slimes play a whole game to 7 with real rallies', () => {
  const s = teamState();
  const kinds = { left: ['master', 'red'], right: ['red', 'master'] };
  const party = { players: [] };
  ['left', 'right'].forEach((side) => [0, 1].forEach((slot) => party.players.push({ side, slot, bot: true, kind: kinds[side][slot] })));
  let leftServes = true, crossings = 0, hitsLeft = 0, hitsRight = 0, ticks = 0;
  P.initRound(s, leftServes);
  while (s.scoreLeft < 7 && s.scoreRight < 7 && ticks < 200000) {
    ticks++;
    const before = s.ball.x, vy = s.ball.velocityY;
    driveBots(party, s);
    const r = P.tick(s);
    if ((before < 500) !== (s.ball.x < 500)) crossings++;
    if (s.ball.velocityY > vy + 1) { if (s.ball.x < 500) hitsLeft++; else hitsRight++; }
    if (r) { if (r === 1) s.scoreLeft++; else s.scoreRight++; leftServes = r === 1; P.initRound(s, leftServes); }
  }
  assert.ok(s.scoreLeft === 7 || s.scoreRight === 7, 'game finished, ' + s.scoreLeft + '-' + s.scoreRight);
  assert.ok(crossings > 30, 'rallies: ' + crossings + ' net crossings');
  assert.ok(hitsLeft > 20 && hitsRight > 20, 'both sides hit the ball: ' + hitsLeft + '/' + hitsRight);
  console.log('   bot game ' + s.scoreLeft + '-' + s.scoreRight + ', ' + crossings + ' crossings, ' + ticks + ' ticks');
});
