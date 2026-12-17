// 2v2 party rooms: four seats (two per side), made on demand. A room has a
// short code to share (Discord etc.) and is either public (listed for anyone)
// or private (code only). The host picks the stage and starts; after a game
// everyone stays seated for a rematch. The game itself: party-game.js.
//
// A player is in at most one activity: joining a party leaves Quick Play
// rooms and the ranked queue, and joining those leaves the party.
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
  function reslot(party) {
    ['left', 'right'].forEach((side) => seatsOf(party, side).forEach((p, i) => { p.slot = i; }));
  }

  function view(party) {
    const seat = (p) => ({ name: p.info.name, color: p.info.bodyColor || '#00ff00', host: p.info.id === party.hostId, id: p.info.id });
    return {
      code: party.code, isPublic: party.isPublic, mapId: party.mapId, phase: party.phase,
      left: seatsOf(party, 'left').map(seat), right: seatsOf(party, 'right').map(seat),
      spectators: party.spectators.length, host: party.hostId,
    };
  }

  function publicList() {
    return [...parties.values()].filter((p) => p.isPublic).map((p) => ({
      code: p.code, mapId: p.mapId, phase: p.phase, players: p.players.length,
      host: (p.players.find((s) => s.info.id === p.hostId) || { info: { name: '?' } }).info.name,
    }));
  }

  function pushParty(party) {
    const msg = { type: 'party_state', party: view(party) };
    [...party.players, ...party.spectators].forEach(({ ws, info }) => send(ws, Object.assign({ you: info.id }, msg)));
  }
  function pushList() { broadcastAll({ type: 'party_list', rooms: publicList() }); }

  // Leave every other activity before entering a party.
  function clearActivity(ws, info) {
    if (info.party) leaveParty(ws, info);
    if (info.room) leaveRoom(ws, info, false);
    cancelRankedQueue(ws, info);
  }

  function seatPlayer(party, ws, info) {
    const side = seatsOf(party, 'left').length <= seatsOf(party, 'right').length ? 'left' : 'right';
    party.players.push({ ws, info, side, slot: 0 });
    reslot(party);
    info.party = party; info.state = 'party';
  }

  function handlePartyCreate(ws, info, msg) {
    if (info.state === 'playing') return;
    if (parties.size >= PARTY_MAX) { send(ws, { type: 'party_error', error: 'Too many 2v2 rooms are open right now. Try again soon.' }); return; }
    clearActivity(ws, info);
    const mapId = Number.isInteger(msg.mapId) && msg.mapId >= 0 && msg.mapId <= 5 ? msg.mapId : Math.floor(Math.random() * 5);
    const party = { code: newCode(), isPublic: msg.isPublic !== false, mapId, hostId: info.id, players: [], spectators: [], phase: 'lobby', game: null, state: null, party: true };
    parties.set(party.code, party);
    seatPlayer(party, ws, info);
    pushParty(party); pushList(); pushLobbyState();
  }

  function handlePartyJoin(ws, info, msg) {
    if (info.state === 'playing') return;
    const party = parties.get(String(msg.code || '').toUpperCase().trim());
    if (!party) { send(ws, { type: 'party_error', error: 'No 2v2 room with that code.' }); return; }
    if (info.party === party) { pushParty(party); return; }
    clearActivity(ws, info);
    if (party.phase === 'playing' || party.players.length >= 4) {
      // Full or mid-game: watch from the bleachers instead.
      party.spectators.push({ ws, info }); info.party = party; info.state = 'party';
      pushParty(party);
      if (party.phase === 'playing' && ctx.sendPartyGameTo) ctx.sendPartyGameTo(party, ws);
      return;
    }
    seatPlayer(party, ws, info);
    pushParty(party); pushList(); pushLobbyState();
  }

  function handlePartySwitch(ws, info) {
    const party = info.party;
    if (!party || party.phase !== 'lobby') return;
    const seat = party.players.find((p) => p.ws === ws);
    if (seat) {
      const other = seat.side === 'left' ? 'right' : 'left';
      if (seatsOf(party, other).length >= 2) return;
      seat.side = other;
    } else {
      // A spectator takes a free seat.
      if (party.players.length >= 4) return;
      party.spectators = party.spectators.filter((s) => s.ws !== ws);
      party.players.push({ ws, info, side: seatsOf(party, 'left').length < 2 ? 'left' : 'right', slot: 0 });
    }
    reslot(party);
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
    if (seatsOf(party, 'left').length !== 2 || seatsOf(party, 'right').length !== 2) {
      send(ws, { type: 'party_error', error: 'A 2v2 needs two players on each side.' });
      return;
    }
    ctx.startPartyGame(party);
    pushList();
  }

  function leaveParty(ws, info) {
    const party = info.party;
    if (!party) return;
    info.party = null;
    if (info.state === 'party' || info.state === 'playing') info.state = 'lobby';
    info.gameHandler = null;
    const wasPlayer = party.players.some((p) => p.ws === ws);
    party.players = party.players.filter((p) => p.ws !== ws);
    party.spectators = party.spectators.filter((s) => s.ws !== ws);
    if (wasPlayer && party.phase === 'playing' && ctx.abortPartyGame) ctx.abortPartyGame(party, info.name + ' left the match.');
    if (!party.players.length) {
      parties.delete(party.code);
      party.spectators.forEach((s) => { s.info.party = null; s.info.state = 'lobby'; send(s.ws, { type: 'party_closed' }); });
    } else {
      if (party.hostId === info.id) party.hostId = party.players[0].info.id;
      reslot(party);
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
