// 2v2 party rooms (server: server/rooms/party.js). The court picker shows a
// 2V2 section: make a room (public or code only), join by code, or pick an
// open public room. Inside, four seats (two per side); the host picks the
// stage and starts. After a game everyone comes back here for a rematch.
var partyState = null;        // the room I'm in, as the server last sent it
var partyMyId = null;
var partyPublicRooms = [];

function partySend(msg) {
  if (lobbySocket && lobbySocket.readyState === 1) lobbySocket.send(JSON.stringify(msg));
}

// The 2V2 block on the court picker.
function renderPartySection() {
  var rows = partyPublicRooms.map(function(r) {
    var full = r.players >= 4;   // open seats hold CPU slimes a player can take, mid-game too
    return '<div class="party-row">' +
      '<span class="party-row-code">' + escHtml(r.code) + '</span>' +
      '<span class="party-row-host">' + escHtml(r.host) + '\'s room</span>' +
      '<span class="party-row-stage">' + escHtml(MAP_NAMES[r.mapId] || '') + '</span>' +
      '<span class="party-row-count">' + r.players + '/4' + (r.players < 4 ? ' + CPU' : '') + (r.phase === 'playing' ? ' playing' : '') + '</span>' +
      '<button class="party-row-join" onclick="joinParty(' + jsStr(r.code) + ')">' + (full ? 'WATCH' : 'JOIN') + '</button>' +
    '</div>';
  }).join('');
  return '<div class="lobby-map-section party-section">' +
    '<div class="lobby-map-section-title">2V2 PARTY</div>' +
    '<div class="party-intro">Two slimes a side, same court. CPU slimes fill the empty seats, and anyone who joins takes one over.</div>' +
    '<div class="party-actions">' +
      '<button class="btn" onclick="createParty(true)">Public room</button>' +
      '<button class="btn" onclick="createParty(false)">Private room</button>' +
      '<input id="PartyCodeInput" class="party-code-input" maxlength="4" placeholder="CODE" autocomplete="off"' +
        ' onkeydown="if(event.key===\'Enter\')joinPartyFromInput()">' +
      '<button class="btn pink" onclick="joinPartyFromInput()">Join</button>' +
    '</div>' +
    (rows ? '<div class="party-list">' + rows + '</div>' : '<div class="party-empty">No open public rooms yet.</div>') +
  '</div>';
}

function createParty(isPublic) { partySend({ type: 'party_create', isPublic: isPublic }); }
function joinParty(code) { partySend({ type: 'party_join', code: code }); }
function joinPartyFromInput() {
  var el = document.getElementById('PartyCodeInput');
  var code = el ? el.value.trim().toUpperCase() : '';
  if (code.length === 4) joinParty(code);
  else addChatMessage(null, 'Room codes are 4 letters or numbers.');
}
function leaveParty() {
  partySend({ type: 'party_leave' });
  partyState = null;
  resetTeamMode();
  showLobbySelect();
}
function partySwitchSide() { partySend({ type: 'party_switch' }); }
function partyPickStage(id) { partySend({ type: 'party_stage', mapId: id }); }
function partyStart() { partySend({ type: 'party_start' }); }

function resetTeamMode() {
  onlineTeamMode = false; mySlot = 0; teamNames = null;
  slimeLeft2 = slimeRight2 = null;
  if (currentRoomId === -1) { currentRoomId = null; currentRoomMapId = null; }
}

function copyPartyCode() {
  if (!partyState) return;
  try { navigator.clipboard.writeText(partyState.code); addChatMessage(null, 'Room code copied: ' + partyState.code); }
  catch (e) { addChatMessage(null, 'Room code: ' + partyState.code); }
}

// After a 2v2 game (or a called-off one): back to the seats.
function backToPartyRoom() {
  onlineMode = false; isSpectator = false;
  showLeaveBtn(false); hideSpecBadge(); particles = [];
  resetTeamMode();
  if (partyState) renderPartyRoom(); else showLobbySelect();
}

function partySeatHtml(seat, side) {
  if (!seat) return '<div class="party-seat is-empty">Open seat</div>';
  var me = seat.id === partyMyId;
  return '<div class="party-seat' + (me ? ' is-me' : '') + '">' +
    '<span class="party-seat-dot" style="background:' + escHtml(seat.color) + ';"></span>' +
    '<span class="party-seat-name">' + escHtml(seat.name) + (me ? ' (you)' : '') + '</span>' +
    (seat.host ? '<span class="party-seat-host">HOST</span>' : '') +
    (seat.bot ? '<span class="party-seat-host is-cpu">CPU</span>' : '') +
  '</div>';
}

function renderPartyRoom() {
  var p = partyState;
  if (!p) return;
  claimScreen('party-room');
  showingLobbySelect = false;
  canvas.style.display = 'none'; menuDiv.style.display = 'block';
  var isHost = p.host === partyMyId;
  var seated = p.left.concat(p.right).some(function(s) { return s.id === partyMyId; });
  var ready = p.left.length === 2 && p.right.length === 2;   // always: CPU slimes fill the seats
  // Seated: trade with a CPU on the other side. Watching: take any CPU's seat.
  var mine = p.left.some(function(s) { return s.id === partyMyId; }) ? p.right : p.left;
  var botSeat = (seated ? mine : p.left.concat(p.right)).some(function(s) { return s.bot; });
  function side(list, label, cls) {
    return '<div class="party-side ' + cls + '"><div class="party-side-title">' + label + '</div>' +
      partySeatHtml(list[0]) + partySeatHtml(list[1]) + '</div>';
  }
  var stages = '';
  for (var i = 0; i < STAGE_COUNT; i++) {
    stages += '<button class="party-stage' + (p.mapId === i ? ' is-on' : '') + '"' +
      (isHost ? ' onclick="partyPickStage(' + i + ')"' : ' disabled') + '>' +
      (typeof renderMapThumbnail === 'function' ? renderMapThumbnail(i) : '') +
      '<span>' + escHtml(MAP_NAMES[i] || '') + '</span></button>';
  }
  menuDiv.innerHTML =
    '<div class="party-room">' +
      '<div class="party-head">' +
        '<div class="party-title">2V2 ROOM</div>' +
        '<button class="party-code" onclick="copyPartyCode()" title="Copy the code">' + escHtml(p.code) + '</button>' +
        '<div class="party-sub">' + (p.isPublic ? 'Public room: anyone can join from the court list.' : 'Private room: only people with the code can join.') + '</div>' +
      '</div>' +
      '<div class="party-court">' + side(p.left, 'LEFT TEAM', 'is-left') + '<div class="party-net"></div>' + side(p.right, 'RIGHT TEAM', 'is-right') + '</div>' +
      (p.spectators ? '<div class="party-watchers">' + p.spectators + ' watching</div>' : '') +
      '<div class="party-stages-title">STAGE' + (isHost ? '' : ' (the host picks)') + '</div>' +
      '<div class="party-stages">' + stages + '</div>' +
      '<div class="party-foot">' +
        (botSeat ? '<button class="btn" onclick="partySwitchSide()">' + (seated ? 'Switch side' : 'Take a seat') + '</button>' : '') +
        (isHost ? '<button class="btn' + (ready ? '' : ' is-off') + '" onclick="partyStart()">' + (ready ? 'Start match' : 'Need 2 a side') + '</button>' : '<span class="party-wait">' + (ready ? 'Waiting for the host to start' : 'Waiting for players') + '</span>') +
        '<button class="btn pink" onclick="leaveParty()">Leave</button>' +
      '</div>' +
    '</div>';
  showBottomBar();
}

onServerMessage('party_state', function(msg) {
  partyState = msg.party;
  partyMyId = msg.you;
  // Mid-game updates (someone came to watch) don't pull players off the court.
  if (partyState.phase === 'playing' && (onlineMode || isSpectator)) return;
  if (partyState.phase === 'playing') return;   // the game's start message takes the screen
  if (typeof replayInterval !== 'undefined' && replayInterval) return;   // podium first
  renderPartyRoom();
});

onServerMessage('party_list', function(msg) {
  partyPublicRooms = Array.isArray(msg.rooms) ? msg.rooms : [];
  if (showingLobbySelect && typeof renderLobbySelect === 'function') renderLobbySelect(currentLobbies);
});

onServerMessage('party_error', function(msg) { addChatMessage(null, msg.error || 'That did not work.'); });

onServerMessage('party_closed', function() {
  var wasInRoom = !!partyState;
  partyState = null;
  if (wasInRoom && currentScreenOwner() === 'party-room') { resetTeamMode(); showLobbySelect(); }
});
