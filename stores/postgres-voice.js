// Victory voice lines in Postgres: their own table, so loading a user never
// pulls the audio along.
const { cleanVoice } = require('./voice-rules');

module.exports = {
async ensureVoiceSchema() {
    await this.sql`
      CREATE TABLE IF NOT EXISTS victory_voices (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        mime TEXT NOT NULL,
        audio TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `;
  },

async saveVoice(userId, input) {
    await this.ready;
    const voice = cleanVoice(input);
    await this.sql`
      INSERT INTO victory_voices (user_id, mime, audio) VALUES (${userId}, ${voice.mime}, ${voice.data})
      ON CONFLICT (user_id) DO UPDATE SET mime = EXCLUDED.mime, audio = EXCLUDED.audio, updated_at = now()
    `;
    return voice;
  },

async getVoice(userId) {
    if (!userId) return null;
    await this.ready;
    const rows = await this.sql`SELECT mime, audio FROM victory_voices WHERE user_id = ${userId} LIMIT 1`;
    return rows[0] ? { mime: rows[0].mime, data: rows[0].audio } : null;
  },

async deleteVoice(userId) {
    await this.ready;
    await this.sql`DELETE FROM victory_voices WHERE user_id = ${userId}`;
  },
};
