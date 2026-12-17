// Account: the victory voice line (Settings > Audio). A signed-in player records
// up to 4 seconds; the clip is saved on the account (/api/me/voice) and plays on
// the podium (js/game/podium.js) when they win an online match.
var VOICE_MAX_MS = 4000;
var voiceRec = null;      // { recorder, startedAt, tick, stop } while recording
var myVoice = null;       // { mime, data } saved on the account
var voicePending = null;  // a fresh take, not saved yet
var voicePlaying = null;  // { src, analyser, buf } while a clip plays

function voiceSupported() {
  return typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && typeof MediaRecorder !== 'undefined';
}

function voiceRecordMime() {
  var c = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
  for (var i = 0; i < c.length; i++) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(c[i])) return c[i];
  return '';
}

function voiceStatus(text, bad) {
  var el = document.getElementById('VoiceStatus');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = bad ? 'var(--pink, #ff66aa)' : '';
}

function blobToVoice(blob) {
  return new Promise(function(resolve, reject) {
    var fr = new FileReader();
    fr.onload = function() { resolve({ mime: (blob.type || 'audio/webm').slice(0, 60), data: String(fr.result).split(',')[1] || '' }); };
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}

function toggleVoiceRecording() { if (voiceRec) stopVoiceRecording(); else startVoiceRecording(); }

function startVoiceRecording() {
  if (!currentAccount) { voiceStatus('Sign in to record a voice line.', true); return; }
  if (!voiceSupported()) { voiceStatus('This browser cannot record audio.', true); return; }
  stopVoicePlayback();
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function(stream) {
    var mime = voiceRecordMime(), opts = { audioBitsPerSecond: 32000 };
    if (mime) opts.mimeType = mime;
    var rec = new MediaRecorder(stream, opts), chunks = [];
    rec.ondataavailable = function(e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function() {
      stream.getTracks().forEach(function(tr) { tr.stop(); });
      var blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
      blobToVoice(blob).then(function(v) {
        voicePending = v;
        renderVoiceUI();
        voiceStatus('Listen back, then SAVE, or record again.');
      });
    };
    rec.start();
    voiceRec = { recorder: rec, startedAt: performance.now() };
    voiceRec.tick = setInterval(renderVoiceUI, 100);
    voiceRec.stop = setTimeout(stopVoiceRecording, VOICE_MAX_MS);
    renderVoiceUI();
  }).catch(function() {
    voiceStatus('Microphone blocked. Allow microphone access for this site and try again.', true);
  });
}

function stopVoiceRecording() {
  var r = voiceRec;
  if (!r) return;
  voiceRec = null;
  clearInterval(r.tick); clearTimeout(r.stop);
  if (r.recorder.state !== 'inactive') r.recorder.stop();
  renderVoiceUI();
}

function base64ToBuffer(b64) {
  var bin = atob(b64), out = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

// Play a clip through the game's audio context. Resolves to its length in
// seconds (0 if it could not be decoded). voiceLevel() follows its loudness.
function playVoiceClip(voice) {
  stopVoicePlayback();
  if (!voice || !voice.data) return Promise.resolve(0);
  var ac = initAC();
  if (ac.state === 'suspended' && ac.resume) ac.resume();
  return ac.decodeAudioData(base64ToBuffer(voice.data)).then(function(buf) {
    var src = ac.createBufferSource(), gain = ac.createGain(), an = ac.createAnalyser();
    src.buffer = buf; gain.gain.value = 1; an.fftSize = 256;
    src.connect(gain); gain.connect(an); an.connect(ac.destination);
    var me = { src: src, analyser: an, data: new Uint8Array(an.fftSize) };
    src.onended = function() { if (voicePlaying === me) { voicePlaying = null; renderVoiceUI(); } };
    voicePlaying = me;
    src.start();
    renderVoiceUI();
    return Math.min(buf.duration, VOICE_MAX_MS / 1000 + 0.5);
  }).catch(function() { return 0; });
}

function stopVoicePlayback() {
  var p = voicePlaying;
  voicePlaying = null;
  if (p) try { p.src.onended = null; p.src.stop(); } catch (e) {}
}

// 0..1 loudness of the clip playing now.
function voiceLevel() {
  var p = voicePlaying;
  if (!p) return 0;
  p.analyser.getByteTimeDomainData(p.data);
  var sum = 0;
  for (var i = 0; i < p.data.length; i++) { var v = (p.data[i] - 128) / 128; sum += v * v; }
  return Math.min(1, Math.sqrt(sum / p.data.length) * 4);
}

function previewVoiceLine() {
  if (voicePlaying) { stopVoicePlayback(); renderVoiceUI(); return; }
  var v = voicePending || myVoice;
  if (!v) { voiceStatus('Nothing recorded yet.', true); return; }
  playVoiceClip(v).then(function(sec) { if (!sec) voiceStatus('This recording cannot be played here.', true); });
}

function saveVoiceLine() {
  if (!voicePending) return;
  voiceStatus('Saving...');
  accountRequest('/api/me/voice', { method: 'POST', body: JSON.stringify(voicePending) }).then(function(res) {
    myVoice = res.voice; voicePending = null;
    renderVoiceUI();
    voiceStatus('Saved. It plays on the podium when you win an online match.');
  }).catch(function(err) { voiceStatus(err.message, true); });
}

function deleteVoiceLine() {
  if (voicePending) { voicePending = null; renderVoiceUI(); voiceStatus(myVoice ? 'Kept your saved voice line.' : ''); return; }
  if (!myVoice) return;
  accountRequest('/api/me/voice', { method: 'DELETE', body: '{}' }).then(function() {
    myVoice = null; renderVoiceUI(); voiceStatus('Voice line deleted.');
  }).catch(function(err) { voiceStatus(err.message, true); });
}

function renderVoiceUI() {
  var rec = document.getElementById('VoiceRecordBtn');
  if (!rec) return;
  var signedIn = !!currentAccount;
  var have = voicePending || myVoice;
  rec.innerHTML = voiceRec ? '&#9632; STOP' : (have ? '&#9679; RE-RECORD' : '&#9679; RECORD');
  rec.disabled = !signedIn;
  var play = document.getElementById('VoicePlayBtn');
  if (play) { play.disabled = !have || !!voiceRec; play.innerHTML = voicePlaying ? '&#9632; STOP' : '&#9654; PLAY'; }
  var save = document.getElementById('VoiceSaveBtn');
  if (save) save.style.display = voicePending ? '' : 'none';
  var del = document.getElementById('VoiceDeleteBtn');
  if (del) { del.style.display = have ? '' : 'none'; del.textContent = voicePending ? 'DISCARD' : 'DELETE'; }
  var fill = document.getElementById('VoiceMeterFill');
  if (fill) fill.style.width = voiceRec ? Math.min(100, (performance.now() - voiceRec.startedAt) / VOICE_MAX_MS * 100) + '%' : '0%';
  if (voiceRec) voiceStatus('Recording... ' + ((performance.now() - voiceRec.startedAt) / 1000).toFixed(1) + ' / 4.0 s');
}

// Settings > Audio opened: load the saved clip once per sign-in.
var voiceLoadedFor = null;
function fillVoiceSettings() {
  renderVoiceUI();
  if (!currentAccount) { voiceStatus('Sign in to record a voice line.'); return; }
  if (voiceLoadedFor === currentAccount.username) return;
  voiceLoadedFor = currentAccount.username;
  myVoice = null; voicePending = null;
  accountRequest('/api/me/voice').then(function(res) {
    myVoice = res.voice || null;
    renderVoiceUI();
    voiceStatus(myVoice ? 'Your voice line is saved.' : 'No voice line yet.');
  }).catch(function() { voiceLoadedFor = null; });
}
