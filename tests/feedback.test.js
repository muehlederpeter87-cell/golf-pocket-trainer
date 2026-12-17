const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../js/feedback.js');

const ID = '0f8e2c1a-1b2c-4d3e-8f4a-123456789abc';

test('Feedback: gültige Meldung wird gekürzt und bereinigt', () => {
  const m = F.fbSanitize({ id: ID.toUpperCase(), kind: 'bug', text: '  Absturz\r\nbeim Speichern  ', contact: '  Max   Muster ', page: 'Kalender', version: 'v4.204.0', at: 5 });
  assert.equal(m.id, ID);
  assert.equal(m.kind, 'bug');
  assert.equal(m.text, 'Absturz\nbeim Speichern');
  assert.equal(m.contact, 'Max Muster');
  assert.equal(F.fbSanitize({ kind: 'idea', text: 'x'.repeat(3000) }).text.length, F.FEEDBACK_MAX);
});

test('Feedback: ohne Art oder mit zu kurzem Text wird nichts gesendet', () => {
  assert.equal(F.fbSanitize({ kind: 'spam', text: 'Hallo Welt' }), null);
  assert.equal(F.fbSanitize({ kind: 'idea', text: ' ok ' }), null);
  assert.equal(F.fbSanitize(null), null);
});

test('Feedback: Grenze je Stunde', () => {
  const now = 10_000_000;
  assert.equal(F.fbRateOk([], now), true);
  assert.equal(F.fbRateOk([now - 1000, now - 2000], now), true);
  assert.equal(F.fbRateOk([now - 1000, now - 2000, now - 3000], now), false);
  assert.equal(F.fbRateOk([now - 4000 * 1000, now - 5000 * 1000, now - 6000 * 1000], now), true);
});

test('Feedback: Speicher wird bereinigt, Warteschlange nur mit ID', () => {
  const s = F.fbSanitizeStore({
    device: 'abcdef0123456789abcdef0123456789',
    queue: [{ id: ID, kind: 'praise', text: 'Super App' }, { kind: 'praise', text: 'ohne ID' }],
    sent: [1, 'x', 2],
    history: [{ kind: 'idea', text: 'y'.repeat(300), at: 3 }, { kind: 'nix', text: 'a', at: 1 }]
  });
  assert.equal(s.queue.length, 1);
  assert.deepEqual(s.sent, [1, 2]);
  assert.equal(s.history.length, 1);
  assert.equal(s.history[0].text.length, 140);
  assert.equal(F.fbSanitizeStore({ device: 'kurz' }).device, '');
});

test('Feedback: Gerätebeschreibung und Argumente für den Server', () => {
  const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
  assert.equal(F.fbDeviceInfo(ua, 390, 844, true), 'Gerät 17.4 · Safari · App · 390×844');
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
  assert.match(F.fbDeviceInfo(android, 0, 0, false), /^Gerät 14 · Chrome$/);
  const m = F.fbSanitize({ id: ID, kind: 'idea', text: 'Dunkles Design für die Scorekarte', page: 'Runde' });
  const a = F.fbRpcArgs(m, 'dev123456');
  assert.equal(a.p_client_id, ID);
  assert.equal(a.p_kind, 'idea');
  assert.equal(a.p_page, 'Runde');
  assert.equal(a.p_device, 'dev123456');
});
