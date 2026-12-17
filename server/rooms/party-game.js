// One 2v2 game in a party room (party.js): four slimes, the same court,
// rules and physics as 1v1 (physics.js runs the second slime per side when
// the state has one). No rock-paper-scissors: a random side serves after a
// countdown. 2v2 is casual: it never touches stats or ranked rating. When it
// ends everyone stays seated in the party for a rematch. Bots (party-bots.js)
// play the seats without a player; a player joining or leaving mid-game swaps
// with a bot and the match goes on (partySeatChanged).
const { createGame } = require('./game-lifetime');
const { buildPodium } = require('./podium');
const { driveBots } = require('./party-bots');

module.exports = function install(ctx) {
  const { accounts, send, broadcastRoom, tick, initRound, WIN_AMOUNT, TICK_MS } = ctx;

  const teamName = (party, side) => party.players.filter((p) => p.side === side).sort((a, b) => a.slot - b.slot).map((p) => p.info.name).join(' & ');

  function names(party, side) { return party.players.filter((p) => p.side === side).sort((a, b) => a.slot - b.slot).map((p) => p.info.name); }

  function customizeMsg(p) {
    const i = p.info;
    return { type: 'customize', side: p.side, slot: p.slot, hat: i.hat, hatAnim: i.hatAnim, color: i.bodyColor, hatDrawing: i.hatDrawing, trail: i.trail || 'none' };
  }

  function startInfo(party, game) {
    return {
      mode: '2v2', gameId: game.id, mapId: party.mapId, roomName: '2v2 ' + party.code,
      nameLeft: teamName(party, 'left'), nameRight: teamName(party, 'right'),
      names: { left: names(party, 'left'), right: names(party, 'right') },
    };
  }

  // Someone joined to watch while the game runs.
  function sendPartyGameTo(party, ws) {
    if (!party.game) return;
    send(ws, Object.assign({ type: 'game_started' }, startInfo(party, party.game)));
    party.players.forEach((p) => send(ws, customizeMsg(p)));
  }

  // A player's input goes to their seat's slime.
  function attachPlayer(party, game, p) {
    p.info.state = 'playing';
    p.info.gameHandler = (msg) => {
      if (!game.isCurrent() || p.bot) return;
      if (msg.type === 'emote') {
        const e = String(msg.emoji || '').slice(0, 4);
        if (e) broadcastRoom(party, { type: 'emote', side: p.side, slot: p.slot, emoji: e, gameId: game.id });
        return;
      }
      const input = party.state && party.state['input' + (p.side === 'left' ? 'Left' : 'Right') + (p.slot ? '2' : '')];
      if (!input) return;
      if (typeof msg.movement === 'number') input.movement = msg.movement;
      if (msg.jump) input.jump = true;
    };
  }

  // Mid-game, a player took a bot's seat or a bot took a leaver's: the slime
  // carries on with its new driver, and everyone sees the new names and look.
  function partySeatChanged(party, seat) {
    const game = party.game;
    if (!game || !party.state) return;
    const base = startInfo(party, game);
    if (!seat.bot) {
      attachPlayer(party, game, seat);
      send(seat.ws, Object.assign({ type: 'start', side: seat.side, slot: seat.slot }, base));
      party.players.forEach((p) => { if (p !== seat) send(seat.ws, customizeMsg(p)); });
    } else {
      const input = party.state['input' + (seat.side === 'left' ? 'Left' : 'Right') + (seat.slot ? '2' : '')];
      if (input) { input.movement = 0; input.jump = false; }
    }
    broadcastRoom(party, customizeMsg(seat));
    broadcastRoom(party, { type: 'party_teams', gameId: game.id, nameLeft: base.nameLeft, nameRight: base.nameRight, names: base.names });
  }

  function startPartyGame(party) {
    if (party.game) party.game.dispose();
    const game = createGame(party);
    const state = ctx.createState(true);
    state.mapId = party.mapId;
    state.phase = 'countdown';
    party.state = state;
    party.phase = 'playing';
    const base = startInfo(party, game);

    function bcast(msg) { if (game.isCurrent()) broadcastRoom(party, Object.assign({ gameId: game.id }, msg)); }
    function broadcastState() { bcast(ctx.buildStateMsg(state)); }

    party.players.forEach((p) => { p.brain = null; if (!p.bot) send(p.ws, Object.assign({ type: 'start', side: p.side, slot: p.slot }, base)); });
    party.spectators.forEach((s) => send(s.ws, Object.assign({ type: 'game_started' }, base)));
    party.players.forEach((p) => broadcastRoom(party, customizeMsg(p)));

    function startNextPoint() {
      state.phase = 'playing';
      state.round++;
      initRound(state, state.leftServes);
      ['inputLeft', 'inputRight', 'inputLeft2', 'inputRight2'].forEach((k) => { state[k] = { movement: 0, jump: false }; });
    }

    // A random side serves first, after 3, 2, 1.
    state.leftServes = Math.random() < 0.5;
    initRound(state, state.leftServes);
    broadcastState();
    [3, 2, 1].forEach((n, i) => game.later(400 + i * 1000, () => bcast({ type: 'pregame_countdown', n })));
    game.later(3400, () => { startNextPoint(); broadcastState(); });

    async function gameTick() {
      if (state.phase !== 'playing') return;
      driveBots(party, state);
      const result = tick(state);
      if (result === 0) { broadcastState(); return; }
      if (result === 1) { state.scoreLeft++; state.leftServes = true; } else { state.scoreRight++; state.leftServes = false; }
      broadcastState();
      if (state.scoreLeft >= WIN_AMOUNT || state.scoreRight >= WIN_AMOUNT) {
        state.phase = 'done';
        const winner = state.scoreLeft >= WIN_AMOUNT ? 'left' : 'right';
        const winners = party.players.filter((p) => p.side === winner).sort((a, b) => a.slot - b.slot).map((p) => p.info);
        const podium = await buildPodium(party, winners, accounts);
        bcast({ type: 'game_over', winner, podium, mode: '2v2' });
        endPartyGame(party);
        return;
      }
      state.phase = 'point_pause';
      bcast({ type: 'point', scorer: result === 1 ? 'left' : 'right' });
      game.later(700, () => { startNextPoint(); broadcastState(); });
    }

    party.players.forEach((p) => { if (!p.bot) attachPlayer(party, game, p); });

    game.every(TICK_MS, () => {
      gameTick().catch((err) => {
        console.error('[party] tick failed', { code: party.code, gameId: game.id }, err);
        abortPartyGame(party, 'The match hit a server error.');
      });
    });
    ctx.pushParty(party);
  }

  // Back to the party lobby: same seats, ready for a rematch.
  function endPartyGame(party) {
    if (party.game) party.game.dispose();
    party.state = null;
    party.phase = 'lobby';
    party.players.forEach((p) => { if (!p.bot) { p.info.state = 'party'; p.info.gameHandler = null; } });
    ctx.pushParty(party);
    ctx.pushPartyList();
  }

  function abortPartyGame(party, reason) {
    if (party.phase !== 'playing') return;
    broadcastRoom(party, { type: 'game_aborted', reason, gameId: party.game ? party.game.id : null });
    endPartyGame(party);
  }

  Object.assign(ctx, { startPartyGame, endPartyGame, abortPartyGame, sendPartyGameTo, partySeatChanged });
};
