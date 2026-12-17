// The persistent Quick Play rooms: ten per stage (js/game/stages/, since 2026-12-17).
// Stage 5, the Hyperdome, is the championship stage: ranked and tournaments avoid it.
const ROOM_NAMES = ['Starliner Deck', 'Neon Heights', 'Sky Elevator', 'Abyss Lab', 'Solar Forge', 'Hyperdome'];
const QUICKPLAY_MAP_IDS = [0, 1, 2, 3, 4, 5];
const CHAMPIONSHIP_MAP_ID = 5;
const LOBBIES_PER_MAP = 10;

function createRooms() {
  return QUICKPLAY_MAP_IDS.flatMap((mapId) =>
    Array.from({ length: LOBBIES_PER_MAP }, (_, lobbyIndex) => ({
      id: mapId * LOBBIES_PER_MAP + lobbyIndex,
      mapId,
      lobbyIndex,
      name: ROOM_NAMES[mapId],
      players:          [], // [{ ws, info }], max 2
      spectators:       [], // [{ ws, info }], unlimited
      state:            null,
      interval:         null,
      phase:            'empty', // 'empty' | 'waiting' | 'playing'
      pendingReconnect: null,    // { side, userId, rejoinToken, timer, resumeGame }
    })));
}

module.exports = { createRooms, ROOM_NAMES, QUICKPLAY_MAP_IDS, LOBBIES_PER_MAP, CHAMPIONSHIP_MAP_ID };
