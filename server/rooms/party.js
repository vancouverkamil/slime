// 2v2 party rooms: four seats (two per side), made on demand. A room has a
// short code to share (Discord etc.) and is either public (listed for anyone)
// or private (code only). The host picks the stage and starts; after a game
// everyone stays seated for a rematch. The game itself: party-game.js.
//
// Seats are never empty: a seat without a player holds a CPU bot
// (party-bots.js), so one player can start a 2v2 straight away. A player who
// joins takes a bot's seat, even mid-game; a player who leaves hands the seat
// back to a bot, so the match goes on.
//
// A player is in at most one activity: joining a party leaves Quick Play
// rooms and the ranked queue, and joining those leaves the party.
const { botInfo } = require('./party-bots');
const PARTY_MAX = 40;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0/O/1/I mix-ups

module.exports = function install(ctx) {
  const { send, broadcastAll, leaveRoom, cancelRankedQueue, pushLobbyState } = ctx;
  const parties = new Map();   // code -> party

  function newCode() {
    for (;;) {
      let c = '';
      for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      if (!parties.has(c)) return c;
    }
  }

  function seatsOf(party, side) { return party.players.filter((p) => p.side === side); }
  function humans(party) { return party.players.filter((p) => !p.bot); }
  function humansOn(party, side) { return seatsOf(party, side).filter((p) => !p.bot).length; }
  function reslot(party) {
    ['left', 'right'].forEach((side) => seatsOf(party, side).forEach((p, i) => { p.slot = i; }));
  }

  // Turn a seat into a bot: Slime Master unless the side already has one.
  function makeBot(party, seat) {
    const kind = seatsOf(party, seat.side).some((p) => p !== seat && p.bot && p.kind === 'master') ? 'red' : 'master';
    Object.assign(seat, { ws: null, info: botInfo(kind), bot: true, kind, brain: null });
  }
  // Fill every side up to two seats with bots.
  function fillBots(party) {
    ['left', 'right'].forEach((side) => {
      while (seatsOf(party, side).length < 2) {
        const seat = { side, slot: 0 };
        party.players.push(seat);
        makeBot(party, seat);
      }
    });
    reslot(party);
  }
  // The bot seat a newcomer takes: on the side with fewer players, the weaker bot first.
  function botSeatFor(party) {
    const sides = humansOn(party, 'left') <= humansOn(party, 'right') ? ['left', 'right'] : ['right', 'left'];
    for (const side of sides) {
      const bots = seatsOf(party, side).filter((p) => p.bot);
      if (bots.length) return bots.find((p) => p.kind === 'red') || bots[0];
    }
    return null;
  }

  function view(party) {
    const seat = (p) => ({ name: p.info.name, color: p.info.bodyColor || '#00ff00', host: p.info.id === party.hostId, id: p.info.id, bot: !!p.bot });
    return {
      code: party.code, isPublic: party.isPublic, mapId: party.mapId, phase: party.phase,
      left: seatsOf(party, 'left').map(seat), right: seatsOf(party, 'right').map(seat),
      spectators: party.spectators.length, host: party.hostId,
    };
  }

  function publicList() {
    return [...parties.values()].filter((p) => p.isPublic).map((p) => ({
      code: p.code, mapId: p.mapId, phase: p.phase, players: humans(p).length,
      host: (p.players.find((s) => s.info.id === p.hostId) || { info: { name: '?' } }).info.name,
    }));
  }

  function pushParty(party) {
    const msg = { type: 'party_state', party: view(party) };
    [...humans(party), ...party.spectators].forEach(({ ws, info }) => send(ws, Object.assign({ you: info.id }, msg)));
  }
  function pushList() { broadcastAll({ type: 'party_list', rooms: publicList() }); }

  // Leave every other activity before entering a party.
  function clearActivity(ws, info) {
    if (info.party) leaveParty(ws, info);
    if (info.room) leaveRoom(ws, info, false);
    cancelRankedQueue(ws, info);
  }

  // A player takes a bot's seat. Returns false when four players are seated.
  function seatPlayer(party, ws, info) {
    const seat = botSeatFor(party);
    if (!seat) return false;
    Object.assign(seat, { ws, info, bot: false, kind: null, brain: null });
    party.spectators = party.spectators.filter((s) => s.ws !== ws);
    info.party = party; info.state = 'party';
    if (party.phase === 'playing' && ctx.partySeatChanged) ctx.partySeatChanged(party, seat);
    return true;
  }

  function handlePartyCreate(ws, info, msg) {
    if (info.state === 'playing') return;
    if (parties.size >= PARTY_MAX) { send(ws, { type: 'party_error', error: 'Too many 2v2 rooms are open right now. Try again soon.' }); return; }
    clearActivity(ws, info);
    const mapId = Number.isInteger(msg.mapId) && msg.mapId >= 0 && msg.mapId <= 5 ? msg.mapId : Math.floor(Math.random() * 5);
    const party = { code: newCode(), isPublic: msg.isPublic !== false, mapId, hostId: info.id, players: [], spectators: [], phase: 'lobby', game: null, state: null, party: true };
    parties.set(party.code, party);
    fillBots(party);
    seatPlayer(party, ws, info);
    pushParty(party); pushList(); pushLobbyState();
  }

  function handlePartyJoin(ws, info, msg) {
    if (info.state === 'playing') return;
    const party = parties.get(String(msg.code || '').toUpperCase().trim());
    if (!party) { send(ws, { type: 'party_error', error: 'No 2v2 room with that code.' }); return; }
    if (info.party === party) { pushParty(party); return; }
    clearActivity(ws, info);
    if (!seatPlayer(party, ws, info)) {
      // Four players already: watch from the bleachers instead.
      party.spectators.push({ ws, info }); info.party = party; info.state = 'party';
      pushParty(party);
      if (party.phase === 'playing' && ctx.sendPartyGameTo) ctx.sendPartyGameTo(party, ws);
      return;
    }
    pushParty(party); pushList(); pushLobbyState();
  }

  function handlePartySwitch(ws, info) {
    const party = info.party;
    if (!party || party.phase !== 'lobby') return;
    const seat = party.players.find((p) => p.ws === ws);
    if (seat) {
      // Trade places with a bot on the other side.
      const other = seat.side === 'left' ? 'right' : 'left';
      const bots = seatsOf(party, other).filter((p) => p.bot);
      const bot = bots.find((p) => p.kind === 'red') || bots[0];   // the weaker bot moves over
      if (!bot) return;
      const i = party.players.indexOf(seat), j = party.players.indexOf(bot);
      party.players[i] = bot; party.players[j] = seat;   // each takes the other's spot
      bot.side = seat.side; seat.side = other;
      reslot(party);
      makeBot(party, bot);   // re-pick its kind for its new side
    } else if (!seatPlayer(party, ws, info)) {
      return;   // a spectator found no bot seat to take
    }
    pushParty(party); pushList();
  }

  function handlePartyStage(ws, info, msg) {
    const party = info.party;
    if (!party || party.hostId !== info.id || party.phase !== 'lobby') return;
    const id = Number(msg.mapId);
    if (Number.isInteger(id) && id >= 0 && id <= 5) { party.mapId = id; pushParty(party); pushList(); }
  }

  function handlePartyStart(ws, info) {
    const party = info.party;
    if (!party || party.hostId !== info.id || party.phase !== 'lobby') return;
    fillBots(party);
    ctx.startPartyGame(party);
    pushList();
  }

  function leaveParty(ws, info) {
    const party = info.party;
    if (!party) return;
    info.party = null;
    if (info.state === 'party' || info.state === 'playing') info.state = 'lobby';
    info.gameHandler = null;
    const seat = party.players.find((p) => p.ws === ws);
    party.spectators = party.spectators.filter((s) => s.ws !== ws);
    if (seat) {
      // A bot takes over the seat; a running match goes on.
      makeBot(party, seat);
      if (party.phase === 'playing' && humans(party).length && ctx.partySeatChanged) ctx.partySeatChanged(party, seat);
    }
    if (!humans(party).length) {
      if (party.phase === 'playing' && ctx.abortPartyGame) ctx.abortPartyGame(party, 'Everyone left.');
      parties.delete(party.code);
      party.spectators.forEach((s) => { s.info.party = null; s.info.state = 'lobby'; send(s.ws, { type: 'party_closed' }); });
    } else {
      if (party.hostId === info.id) party.hostId = humans(party)[0].info.id;
      pushParty(party);
    }
    send(ws, { type: 'party_closed' });
    pushList(); pushLobbyState();
  }

  function handlePartyLeave(ws, info) { leaveParty(ws, info); }
  function handlePartyList(ws) { send(ws, { type: 'party_list', rooms: publicList() }); }

  Object.assign(ctx, {
    parties, leaveParty, pushParty, pushPartyList: pushList,
    handlePartyCreate, handlePartyJoin, handlePartySwitch, handlePartyStage, handlePartyStart, handlePartyLeave, handlePartyList,
  });
};
