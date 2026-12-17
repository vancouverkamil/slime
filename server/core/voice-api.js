// Victory voice line: a signed-in player's 4-second clip, played on the podium
// when they win an online match. The clip reaches other players only inside
// game_over (server/rooms/podium.js), never through a public URL.
const { createRateLimiter } = require('./rate-limit');

const voiceSaves = createRateLimiter({ limit: 30, windowMs: 60 * 60 * 1000 });

module.exports = function install(ctx) {
  const { app, accounts, getReqUser } = ctx;

  app.get('/api/me/voice', async (req, res) => {
    const user = await getReqUser(req);
    if (!user) { res.status(401).json({ error: 'Login required.' }); return; }
    res.json({ voice: await accounts.getVoice(user.id) });
  });

  app.post('/api/me/voice', async (req, res) => {
    const user = await getReqUser(req);
    if (!user) { res.status(401).json({ error: 'Login required.' }); return; }
    if (!voiceSaves.allow(user.id)) { res.status(429).json({ error: 'Too many recordings. Try again later.' }); return; }
    try {
      const voice = await accounts.saveVoice(user.id, req.body || {});
      res.json({ voice });
    } catch (err) {
      res.status(400).json({ error: err.message || 'Could not save the recording.' });
    }
  });

  app.delete('/api/me/voice', async (req, res) => {
    const user = await getReqUser(req);
    if (!user) { res.status(401).json({ error: 'Login required.' }); return; }
    await accounts.deleteVoice(user.id);
    res.json({ voice: null });
  });
};
