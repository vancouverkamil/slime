// The end-of-match podium: who stands on 1st and 2nd, who watched from the
// bleachers, and the winner's voice line. Sent inside game_over, before the
// room forgets its spectators.
const MAX_BLEACHER = 48;

function slimeLook(info) {
  return {
    name: String(info.name || info.username || 'Slime').slice(0, 24),
    color: String(info.bodyColor || '#00ff00').slice(0, 20),
    // Bleacher slimes are tiny: custom drawn hats stay home so a full crowd can't bloat the message.
    hat: info.hat === 'custom' ? 'none' : String(info.hat || 'none').slice(0, 20),
    hatAnim: String(info.hatAnim || 'none').slice(0, 20),
  };
}

// winners: the winning player's info, or (2v2) the winning team's infos in
// slot order: the first of them with a recorded clip is heard.
// A voice lookup failure must never stop the match from ending.
async function buildPodium(room, winners, accounts) {
  let voice = null;
  const list = (Array.isArray(winners) ? winners : [winners]).filter(Boolean);
  for (const w of list) {
    if (voice || !w.userId || typeof accounts.getVoice !== 'function') continue;
    try { voice = await accounts.getVoice(w.userId); }
    catch (err) { console.error('[podium] voice lookup failed', { userId: w.userId }, err.message); }
  }
  const spectators = room.spectators.slice(0, MAX_BLEACHER).map(({ info }) => slimeLook(info));
  return { spectators, spectatorTotal: room.spectators.length, voice };
}

module.exports = { buildPodium, slimeLook, MAX_BLEACHER };
