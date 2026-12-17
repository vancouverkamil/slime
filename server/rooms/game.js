const createRpsController = require('./game-rps');
const createDisconnectHandler = require('./game-reconnect');
const { createGame } = require('./game-lifetime');
const { buildPodium } = require('./podium');

module.exports = function install(ctx) {
  const { accounts, progression, crypto, WIN_AMOUNT, TICK_MS, RECONNECT_TIMEOUT_MS, RPS_CHOICES, newBall, newSlime, initRound, tick, send, broadcastRoom, pushLobbyState, getRank, progressionForUser } = ctx;
function startRoomGame(room) {
  if (room.game) room.game.dispose(); // never let a previous game's timers or listeners run into this one
  const game = createGame(room);
  room.state = createState();
  room.state.mapId = room.mapId;
  room.state.phase = 'rps';
  room.phase = 'playing';

  const [left, right] = room.players;
  const names = { nameLeft: left.info.name, nameRight: right.info.name, roomName: room.name, gameId: game.id };
  send(left.ws,  { type: 'start', side: 'left',  ...names });
  send(right.ws, { type: 'start', side: 'right', ...names });
  room.spectators.forEach(({ ws }) => send(ws, { type: 'game_started', ...names }));
  // Exchange customizations so each player sees the opponent's hat/color/anim
  send(left.ws,  { type: 'customize', side: 'right', hat: right.info.hat, hatAnim: right.info.hatAnim, color: right.info.bodyColor, hatDrawing: right.info.hatDrawing, trail: right.info.trail||'none' });
  send(right.ws, { type: 'customize', side: 'left',  hat: left.info.hat,  hatAnim: left.info.hatAnim,  color: left.info.bodyColor,  hatDrawing: left.info.hatDrawing,  trail: left.info.trail ||'none' });
  room.spectators.forEach(({ ws: sw }) => {
    send(sw, { type: 'customize', side: 'left',  hat: left.info.hat,  hatAnim: left.info.hatAnim,  color: left.info.bodyColor,  hatDrawing: left.info.hatDrawing,  trail: left.info.trail ||'none' });
    send(sw, { type: 'customize', side: 'right', hat: right.info.hat, hatAnim: right.info.hatAnim, color: right.info.bodyColor, hatDrawing: right.info.hatDrawing, trail: right.info.trail||'none' });
  });

  // Every game message carries its gameId so clients can ignore a finished game's leftovers.
  function bcast(msg) { if (game.isCurrent()) broadcastRoom(room, Object.assign({ gameId: game.id }, msg)); }
  function broadcastState() { bcast(buildStateMsg(room.state)); }

  const { sendRpsPrompt, handleRpsChoice } = createRpsController({
    room, bcast, startNextPoint, broadcastState, RPS_CHOICES, later: game.later,
  });

  function endRoomGame() {
    game.dispose();
    room.interval = null;
    room.state    = null;
    room.phase    = 'empty';
    room.ranked   = false; // otherwise later Quick Play games in this room count as ranked
    room.tournament = null;
    [...room.players, ...room.spectators].forEach(({ info }) => {
      info.room = null; info.role = null; info.state = 'lobby'; info.gameHandler = null;
    });
    room.players    = [];
    room.spectators = [];
    pushLobbyState();
  }

  function startNextPoint() {
    room.state.phase = 'playing';
    room.state.round++; // clients never blend positions across a new point's reset
    initRound(room.state, room.state.leftServes);
    room.state.inputLeft  = { movement: 0, jump: false };
    room.state.inputRight = { movement: 0, jump: false };
  }

  async function gameTick() {
    if (room.state.phase !== 'playing') return;
    const result = tick(room.state);
    if (result !== 0) {
      if (result === 1) { room.state.scoreLeft++;  room.state.leftServes = true;  }
      else              { room.state.scoreRight++; room.state.leftServes = false; }
      broadcastState();
      if (room.state.scoreLeft >= WIN_AMOUNT || room.state.scoreRight >= WIN_AMOUNT) {
        room.state.phase = 'done';
        const winner = room.state.scoreLeft >= WIN_AMOUNT ? 'left' : 'right';
        // Each match counts for exactly one mode; only a ranked-queue match moves ranked rating.
        const mode = room.tournament ? 'tournament' : room.ranked ? 'ranked' : 'quickplay';
        await accounts.recordMatch(left.info.userId, right.info.userId, winner, room.state.scoreLeft, room.state.scoreRight, mode === 'ranked', mode);
        for (const playerInfo of [left.info, right.info]) {
          if (!playerInfo.userId) continue;
          const user = await accounts.findById(playerInfo.userId);
          if (!user) continue;
          playerInfo.wins = user.stats.wins;
          playerInfo.matches = user.stats.matches;
          playerInfo.rank = getRank(user.stats.wins);
          playerInfo.progression = progressionForUser(user);
          if (user.ranked) playerInfo.ranked = user.ranked;
        }
        // Send ranked rating change to each player individually
        if (mode === 'ranked') {
          send(left.ws,  { type: 'ranked_result', ranked: left.info.ranked  || progression.defaultRanked() });
          send(right.ws, { type: 'ranked_result', ranked: right.info.ranked || progression.defaultRanked() });
        }
        const podium = await buildPodium(room, (winner === 'left' ? left : right).info, accounts);
        bcast({ type: 'game_over', winner, podium });
        const tourn = room.tournament, winnerName = (winner === 'left' ? left : right).info.username;
        endRoomGame();
        if (tourn && ctx.onTournamentGameOver) ctx.onTournamentGameOver(tourn, winnerName);
        return;
      }
      room.state.phase = 'point_pause';
      bcast({ type: 'point', scorer: result === 1 ? 'left' : 'right' });
      pushLobbyState();   // LIVE NOW scores and the spectator bar update on every point
      if (room.tournament && ctx.onTournamentPoint) ctx.onTournamentPoint(room.tournament, room.state.scoreLeft, room.state.scoreRight);
      game.later(700, () => { if (room.state) { startNextPoint(); broadcastState(); } });
      return;
    }
    broadcastState();
  }

  function handleInput(side, msg) {
    if (!room.state) return;
    if (msg.type === 'rps_choice') {
      handleRpsChoice(side, msg.choice);
      return;
    }
    const input = side === 'left' ? room.state.inputLeft : room.state.inputRight;
    if (typeof msg.movement === 'number') input.movement = msg.movement;
    if (msg.jump) input.jump = true;
  }

  left.info.state     = 'playing';
  right.info.state    = 'playing';
  left.info.gameSide  = 'left';
  right.info.gameSide = 'right';
  left.info.gameHandler  = (msg) => {
    if (!game.isCurrent()) return;
    handleInput('left', msg);
    if (msg.type === 'emote') {
      const e = String(msg.emoji || '').slice(0, 4);
      if (e) bcast({ type: 'emote', side: 'left', emoji: e });
    }
  };
  right.info.gameHandler = (msg) => {
    if (!game.isCurrent()) return;
    handleInput('right', msg);
    if (msg.type === 'emote') {
      const e = String(msg.emoji || '').slice(0, 4);
      if (e) bcast({ type: 'emote', side: 'right', emoji: e });
    }
  };

  const handleDisconnect = createDisconnectHandler({
    room, game, bcast, handleInput, pushLobbyState, TICK_MS, buildStateMsg,
    gameTick, send, crypto, RECONNECT_TIMEOUT_MS,
    onAbandon(remainingUsername) {
      if (!room.tournament || !ctx.onTournamentRoomAbandoned) return;
      const t = room.tournament; room.tournament = null;
      ctx.onTournamentRoomAbandoned(t, remainingUsername);
    },
  });

  game.listen(left.ws,  'close', () => handleDisconnect('left'));
  game.listen(right.ws, 'close', () => handleDisconnect('right'));

  room.interval = game.every(TICK_MS, () => {
    gameTick().catch((err) => {
      console.error('[game] tick failed', { room: room.id, gameId: game.id, phase: room.state && room.state.phase }, err);
      bcast({ type: 'game_aborted', reason: 'The match hit a server error.' });
      const tourn = room.tournament;
      endRoomGame();
      if (tourn && ctx.onTournamentRoomAbandoned) ctx.onTournamentRoomAbandoned(tourn, null);
    });
  });
  sendRpsPrompt('start');
  pushLobbyState();
}

function buildStateMsg(state) {
  return {
    type:       'state',
    t:          Math.round((performance.now() - state.startedAt) * 10) / 10, // server ms; clients interpolate on it
    round:      state.round,
    ball:       { x: state.ball.x, y: state.ball.y, velocityX: state.ball.velocityX },
    slimeLeft:  { x: state.slimeLeft.x,  y: state.slimeLeft.y  },
    slimeRight: { x: state.slimeRight.x, y: state.slimeRight.y },
    ...(state.slimeLeft2 ? { slimeLeft2: { x: state.slimeLeft2.x, y: state.slimeLeft2.y }, slimeRight2: { x: state.slimeRight2.x, y: state.slimeRight2.y } } : {}),
    scoreLeft:  state.scoreLeft,
    scoreRight: state.scoreRight,
    phase:      state.phase,
  };
}

// teams: true for 2v2 (a second slime and input per side).
function createState(teams) {
  const s = {
    ball: newBall(), slimeLeft: newSlime(true), slimeRight: newSlime(false),
    scoreLeft: 0, scoreRight: 0,
    inputLeft: { movement: 0, jump: false }, inputRight: { movement: 0, jump: false },
    phase: 'playing', leftServes: true,
    startedAt: performance.now(), round: 0,
  };
  if (teams) {
    s.slimeLeft2 = newSlime(true); s.slimeRight2 = newSlime(false);
    s.inputLeft2 = { movement: 0, jump: false }; s.inputRight2 = { movement: 0, jump: false };
  }
  initRound(s, true);
  return s;
}

  Object.assign(ctx, { startRoomGame, buildStateMsg, createState });
};
