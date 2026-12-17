// Lobby: stage thumbnails. Each card shows a still of the real stage
// (js/game/stages/, drawStageStill), rendered once and kept as an image.
var STAGE_THUMBS = {};

function stageThumbUrl(mapId) {
  var id = typeof stageFor === 'function' ? stageFor(mapId) : mapId;
  if (STAGE_THUMBS[id]) return STAGE_THUMBS[id];
  if (typeof drawStageStill !== 'function') return '';
  var c = document.createElement('canvas');
  c.width = 480; c.height = 255;
  drawStageStill(id, c.getContext('2d'), c.width, c.height, Math.round(c.height * 0.8));
  STAGE_THUMBS[id] = c.toDataURL('image/jpeg', 0.86);
  return STAGE_THUMBS[id];
}

function renderMapThumbnail(mapId) {
  var name = (typeof MAP_NAMES !== 'undefined' && MAP_NAMES[mapId]) || 'Stage';
  return '<span class="map-thumb" data-map-id="' + mapId + '">' +
    '<img class="map-thumb-svg" src="' + stageThumbUrl(mapId) + '" alt="' + escHtml(name) + ' preview" draggable="false">' +
    '</span>';
}
