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
    send: (ws, msg) => sent.push({ to: ws.id, msg }),
    broadcastAll: () => {}, leaveRoom: () => {}, cancelRankedQueue: () => {}, pushLobbyState: () => {},
    started: 0, startPartyGame(party) { ctx.started++; party.phase = 'playing'; },
    abortPartyGame(party) { party.phase = 'lobby'; ctx.aborted = true; },
  };
  installParty(ctx);
  return { ctx, sent };
}
let nextId = 0;
const player = () => { const id = 'c' + (++nextId); return { ws: { id }, info: { id, name: 'P' + id, state: 'lobby', bodyColor: '#00ff00' } }; };

test('a party fills two a side, then spectators; only the host starts', () => {
  const { ctx } = fakeCtx();
  const [a, b, c, d, e] = [player(), player(), player(), player(), player()];
  ctx.handlePartyCreate(a.ws, a.info, { isPublic: false });
  const code = a.info.party.code;
  assert.match(code, /^[A-Z2-9]{4}$/);
  [b, c, d].forEach((p) => ctx.handlePartyJoin(p.ws, p.info, { code: code.toLowerCase() }));
  const party = a.info.party;
  assert.strictEqual(party.players.filter((p) => p.side === 'left').length, 2);
  assert.strictEqual(party.players.filter((p) => p.side === 'right').length, 2);
  ctx.handlePartyJoin(e.ws, e.info, { code });
  assert.strictEqual(party.spectators.length, 1);
  ctx.handlePartySwitch(b.ws, b.info);     // other side is full: stays
  assert.strictEqual(party.players.filter((p) => p.side === 'left').length, 2);
  ctx.handlePartyStart(b.ws, b.info);      // not the host
  assert.strictEqual(ctx.started, 0);
  ctx.handlePartyStart(a.ws, a.info);
  assert.strictEqual(ctx.started, 1);
});

test('private rooms are not listed; the host passes on; empty rooms close', () => {
  const { ctx, sent } = fakeCtx();
  const [a, b] = [player(), player()];
  ctx.handlePartyCreate(a.ws, a.info, { isPublic: false });
  ctx.handlePartyList(b.ws, b.info);
  assert.deepStrictEqual(sent.filter((s) => s.msg.type === 'party_list').pop().msg.rooms, []);
  const code = a.info.party.code;
  ctx.handlePartyJoin(b.ws, b.info, { code });
  ctx.handlePartyLeave(a.ws, a.info);
  assert.strictEqual(ctx.parties.get(code).hostId, b.info.id);
  ctx.handlePartyLeave(b.ws, b.info);
  assert.strictEqual(ctx.parties.size, 0);
});

test('a player leaving mid-game calls the game off', () => {
  const { ctx } = fakeCtx();
  const ps = [player(), player(), player(), player()];
  ctx.handlePartyCreate(ps[0].ws, ps[0].info, { isPublic: true });
  ps.slice(1).forEach((p) => ctx.handlePartyJoin(p.ws, p.info, { code: ps[0].info.party.code }));
  ctx.handlePartyStart(ps[0].ws, ps[0].info);
  ctx.handlePartyLeave(ps[3].ws, ps[3].info);
  assert.ok(ctx.aborted);
});
