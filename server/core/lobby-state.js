module.exports = function install(ctx) {
  const { allClients, rooms, progression } = ctx;
function send(ws, msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));   // 2v2 bot seats have no socket
}
function broadcastAll(msg) {
  const str = JSON.stringify(msg);
  allClients.forEach((_, ws) => { if (ws.readyState === 1) ws.send(str); });
}
function broadcastRoom(room, msg) {
  const str = JSON.stringify(msg);
  [...room.players, ...room.spectators].forEach(({ ws }) => {
    if (ws && ws.readyState === 1) ws.send(str);
  });
}
function getLobbySnapshot() {
  return rooms.map(r => ({
    id:             r.id,
    mapId:          r.mapId,
    lobbyIndex:     r.lobbyIndex,
    name:           r.name,
    playerCount:    r.players.length,
    spectatorCount: r.spectators.length,
    phase:          r.phase,
    restricted:     false,
    match:          liveMatchInfo(r),
  }));
}
// A live 1v1 in a room, for the LIVE NOW list and the spectator bar, or null.
function liveMatchInfo(r) {
  if (!r.state || r.players.length !== 2) return null;
  const [a, b] = r.players;
  return {
    left: a.info.name, right: b.info.name,
    leftUser: a.info.username || null, rightUser: b.info.username || null,
    scoreLeft: r.state.scoreLeft || 0, scoreRight: r.state.scoreRight || 0,
    mode: r.tournament ? 'TOURNAMENT' : r.ranked ? 'RANKED' : 'QUICK PLAY',
  };
}
// The room a player is playing a live 1v1 in (anyone can watch it), or null.
function liveMatchRoom(info) {
  const room = info && info.room;
  return room && info.role === 'player' && room.players.length === 2 && room.state ? room.id : null;
}
function getPlayerList() {
  const list = [];
  allClients.forEach((info) => {
    list.push({
      name: info.name,
      username: info.username || null,
      status: info.state,
      wins: info.wins || 0,
      rank: info.rank || 'PRIVATE',
      level: info.progression ? info.progression.level : 1,
      rankTitle: info.progression ? info.progression.rankTitle : 'Recruit',
      badge: info.progression ? info.progression.badge : 'REC ^',
      prestige: !!(info.progression && info.progression.prestige),
      matches: info.matches || 0,
      account: !!info.userId,
      watchRoom: liveMatchRoom(info),
    });
  });
  return list;
}
function getPublicPlayer(info) {
  return {
    id: info.id,
    name: info.name,
    username: info.username || null,
    level: info.progression ? info.progression.level : 1,
    rankTitle: info.progression ? info.progression.rankTitle : 'Recruit',
    badge: info.progression ? info.progression.badge : 'REC ^',
    hat: info.hat || 'none',
    hatAnim: info.hatAnim || 'none',
    color: info.bodyColor || '#00ff00',
    hatDrawing: info.hatDrawing || [],
  };
}
let _lobbyFlushTimer = null;
function pushLobbyState() {
  if (_lobbyFlushTimer) return;
  _lobbyFlushTimer = setTimeout(() => {
    _lobbyFlushTimer = null;
    if (allClients.size === 0) return;
    const msg = JSON.stringify({
      type:         'lobby_list',
      lobbies:      getLobbySnapshot(),
      totalPlayers: allClients.size,
      playerList:   getPlayerList(),
    });
    allClients.forEach((_, ws) => { if (ws.readyState === 1) ws.send(msg); });
  }, 50);
}
function randomName() {
  return 'Player' + (Math.floor(Math.random() * 9000) + 1000);
}
function makeClientId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
function getRank(wins) {
  if (wins >= 10) return 'LIEUTENANT';
  if (wins >= 6) return 'SERGEANT';
  if (wins >= 3) return 'CORPORAL';
  return 'PRIVATE';
}

function progressionForUser(user) {
  return progression.getProgression(user && user.stats ? user.stats.xp : 0);
}

function canUseHat(info, hat) {
  return hat !== 'goldcrown' || !!(info.progression && info.progression.unlocks.goldCrown);
}

  Object.assign(ctx, { send, broadcastAll, broadcastRoom, getLobbySnapshot, getPlayerList, liveMatchRoom, getPublicPlayer, pushLobbyState, randomName, makeClientId, getRank, progressionForUser, canUseHat });
};
