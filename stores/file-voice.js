// Victory voice lines for the JSON (local dev) store: one file per user next to
// the accounts file, so the main accounts JSON stays small.
const { fs, path } = require('./shared');
const { cleanVoice } = require('./voice-rules');

function voiceFile(store, userId) {
  return path.join(path.dirname(store.file), 'voices', String(userId).replace(/[^a-zA-Z0-9_-]/g, '') + '.json');
}

module.exports = {
saveVoice(userId, input) {
    const voice = cleanVoice(input);
    const file = voiceFile(this, userId);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(Object.assign({ updatedAt: Date.now() }, voice)));
    return voice;
  },

getVoice(userId) {
    if (!userId) return null;
    try {
      const v = JSON.parse(fs.readFileSync(voiceFile(this, userId), 'utf8'));
      return v && v.mime && v.data ? { mime: v.mime, data: v.data } : null;
    } catch (_) { return null; }
  },

deleteVoice(userId) {
    try { fs.unlinkSync(voiceFile(this, userId)); } catch (_) { /* nothing recorded */ }
  },
};
