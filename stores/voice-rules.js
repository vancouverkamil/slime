// Victory voice lines: one short clip per account, played on the podium when
// that player wins an online match. Rules shared by both stores.
const VOICE_MAX_BYTES = 64 * 1024;   // a 4 s clip at ~32 kbps is ~16 KB; this leaves room for Safari's AAC
const VOICE_MIMES = /^audio\/(webm|ogg|mp4|mpeg|aac|x-m4a)(;[a-z0-9=.,\s-]*)?$/i;

// { mime, data } with data as base64, or throws a readable error.
function cleanVoice(input) {
  const mime = String((input && input.mime) || '').slice(0, 60).trim();
  if (!VOICE_MIMES.test(mime)) throw new Error('Unsupported audio format.');
  const data = String((input && input.data) || '').replace(/^data:[^,]*,/, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new Error('The recording is not valid audio.');
  const bytes = Buffer.from(data, 'base64').length;
  if (bytes < 200) throw new Error('The recording is empty.');
  if (bytes > VOICE_MAX_BYTES) throw new Error('The recording is too long. Keep it to 4 seconds.');
  return { mime, data };
}

module.exports = { cleanVoice, VOICE_MAX_BYTES };
