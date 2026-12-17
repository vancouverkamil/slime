// Victory voice line + podium: clip rules, the file store, and the podium
// payload the server puts in game_over.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { AccountStore } = require('../account-store');
const { cleanVoice } = require('../stores/voice-rules');
const { buildPodium, MAX_BLEACHER } = require('../server/rooms/podium');

const results = [];
function test(name, fn) { results.push(Promise.resolve().then(fn).then(() => console.log(`ok - ${name}`), (err) => { console.error(`not ok - ${name}`); throw err; })); }

const clip = (bytes) => ({ mime: 'audio/webm;codecs=opus', data: Buffer.alloc(bytes, 7).toString('base64') });

test('clip rules: audio only, not empty, at most 64 KB', () => {
  assert.strictEqual(cleanVoice(clip(16000)).mime, 'audio/webm;codecs=opus');
  assert.ok(cleanVoice({ mime: 'audio/mp4', data: 'data:audio/mp4;base64,' + clip(5000).data }));
  assert.throws(() => cleanVoice({ mime: 'text/html', data: clip(5000).data }), /format/);
  assert.throws(() => cleanVoice({ mime: 'audio/webm', data: '<script>' }), /valid/);
  assert.throws(() => cleanVoice(clip(50)), /empty/);
  assert.throws(() => cleanVoice(clip(70 * 1024)), /too long/);
});

test('file store saves, replaces and deletes one clip per user', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slime-voice-'));
  const store = new AccountStore(path.join(dir, 'accounts.json'));
  const user = store.register('voice_tester', 'password123');
  assert.strictEqual(store.getVoice(user.id), null);
  store.saveVoice(user.id, clip(3000));
  store.saveVoice(user.id, clip(4000));
  assert.strictEqual(Buffer.from(store.getVoice(user.id).data, 'base64').length, 4000);
  assert.ok(!fs.readFileSync(path.join(dir, 'accounts.json'), 'utf8').includes(clip(4000).data), 'audio stays out of the accounts file');
  store.deleteVoice(user.id);
  assert.strictEqual(store.getVoice(user.id), null);
});

const info = (name, extra) => Object.assign({ name, bodyColor: '#123456', hat: 'crown', hatAnim: 'none', hatDrawing: [[1, 2]] }, extra);

test('podium carries the crowd, the winner clip, and no custom hat drawings', async () => {
  const room = { spectators: [{ info: info('watcher1') }, { info: info('watcher2', { hat: 'custom' }) }] };
  const p = await buildPodium(room, { userId: 'u1' }, { getVoice: async (id) => (id === 'u1' ? clip(2000) : null) });
  assert.deepStrictEqual(p.spectators.map((s) => s.name), ['watcher1', 'watcher2']);
  assert.strictEqual(p.spectators[1].hat, 'none');
  assert.ok(p.spectators.every((s) => !('hatDrawing' in s)));
  assert.strictEqual(p.voice.mime, 'audio/webm;codecs=opus');
});

test('podium: guests have no clip, a failed lookup still ends the match, big crowds are capped', async () => {
  const many = { spectators: Array.from({ length: 70 }, (_, i) => ({ info: info('w' + i) })) };
  const guest = await buildPodium(many, { userId: null }, { getVoice: async () => { throw new Error('never called'); } });
  assert.strictEqual(guest.voice, null);
  assert.strictEqual(guest.spectators.length, MAX_BLEACHER);
  assert.strictEqual(guest.spectatorTotal, 70);
  const failed = await buildPodium({ spectators: [] }, { userId: 'u1' }, { getVoice: async () => { throw new Error('db down'); } });
  assert.strictEqual(failed.voice, null);
});

Promise.all(results).catch(() => { process.exitCode = 1; });
