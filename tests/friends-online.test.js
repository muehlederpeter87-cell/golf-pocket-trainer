const test = require('node:test');
const assert = require('node:assert/strict');
const { foCleanUsername, foUsernameProblem, foSuggestUsername, foErrorText, foPublicFields, foProfileDiffers, foMergeFriends, foInviteLink, foInviteFromSearch, foInviteText } = require('../js/friends-online.js');

global.isPlainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
global.sanitizeHcp = v => (typeof v === 'number' && v >= -10 && v <= 54 ? Math.round(v * 10) / 10 : null);
const { sanitizeFriends } = require('../js/friends.js');

const U1 = '11111111-1111-1111-1111-111111111111';
const U2 = '22222222-2222-2222-2222-222222222222';

test('Spielername prüfen', () => {
  assert.equal(foCleanUsername('  @Peter.Golf '), 'peter.golf');
  assert.equal(foUsernameProblem('peter87'), '');
  assert.equal(foUsernameProblem('@Peter_87'), '');
  assert.match(foUsernameProblem('pe'), /mindestens 3/);
  assert.match(foUsernameProblem('a'.repeat(21)), /höchstens 20/);
  assert.match(foUsernameProblem('_peter'), /beginnen/);
  assert.match(foUsernameProblem('pëter'), /Erlaubt/);
  assert.match(foUsernameProblem('peter golf'), /Erlaubt/);
});

test('Vorschlag aus dem Profilnamen', () => {
  assert.equal(foSuggestUsername('Peter Müller'), 'peter.mueller');
  assert.equal(foSuggestUsername('  Jörg  Groß '), 'joerg.gross');
  assert.equal(foSuggestUsername('Zoë'), 'zoe');
  assert.equal(foSuggestUsername('Al'), '');
  assert.equal(foSuggestUsername(''), '');
  assert.equal(foUsernameProblem(foSuggestUsername('Maximilian Alexander Huber-Schmidt')), '');
});

test('Fehler verständlich', () => {
  assert.match(foErrorText(new Error('username taken')), /schon jemand/);
  assert.match(foErrorText(new Error('no profile')), /Spielernamen/);
  assert.match(foErrorText(new Error('not friends')), /bestätigten/);
  assert.match(foErrorText({ code: 'PGRST202', message: 'Could not find the function public.profile_search' }), /friends\.sql/);
});

test('Öffentliche Felder und Vergleich', () => {
  const f = foPublicFields({ n: ' Peter ', av: 'g1', col: 2 }, 12.34);
  assert.deepEqual(f, { name: 'Peter', avatar: 'g1', col: 2, hcp: 12.3 });
  assert.equal(foPublicFields({}, 'none').hcp, null);
  assert.equal(foProfileDiffers({ name: 'Peter', avatar: 'g1', col: 2, hcp: '12.3' }, f), false);
  assert.equal(foProfileDiffers({ name: 'Peter', avatar: 'g1', col: 2, hcp: 13 }, f), true);
  assert.equal(foProfileDiffers({ name: 'Peter', avatar: '', col: 2, hcp: 12.3 }, f), true);
  assert.equal(foProfileDiffers(null, f), false);
});

let n = 0;
const opts = { max: 30, avatarKeys: ['g1', 'g2'], colors: 6, makeFriend: name => ({ id: `fnew${++n}`, n: name, hi: null, av: '', col: 0 }) };

test('Bestätigter Freund mit gleichem Namen wird verknüpft', () => {
  const local = [{ id: 'fa', n: 'Max', hi: 18, av: '', col: 1 }];
  const online = [{ uid: U1, username: 'max_golf', name: 'Max', avatar: 'g2', col: 4, hcp: 16.2, rel: 'accepted' }];
  const r = foMergeFriends(local, online, opts);
  assert.equal(r.changed, true);
  assert.deepEqual(r.added, []);
  assert.deepEqual(r.friends[0], { id: 'fa', n: 'Max', hi: 16.2, av: 'g2', col: 4, uid: U1, un: 'max_golf' });
  assert.equal(local[0].uid, undefined, 'Original bleibt unverändert');
  // Zweiter Durchlauf: nichts mehr zu tun
  assert.equal(foMergeFriends(r.friends, online, opts).changed, false);
});

test('Neuer Freund wird angelegt, Name bleibt bei Umbenennung', () => {
  const online = [{ uid: U1, username: 'eva.g', name: 'Eva', avatar: '', col: 9, hcp: null, rel: 'accepted' }];
  const r = foMergeFriends([], online, opts);
  assert.deepEqual(r.added, ['Eva']);
  assert.equal(r.friends[0].col, 3, 'Farbe aus dem Profil, auf 6 Farben begrenzt');
  assert.equal(r.friends[0].hi, null);
  // Eva nennt sich im Profil um: lokaler Name bleibt (Runden hängen am Namen)
  const r2 = foMergeFriends(r.friends, [{ ...online[0], name: 'Evi', hcp: 30 }], opts);
  assert.equal(r2.friends[0].n, 'Eva');
  assert.equal(r2.friends[0].hi, 30);
  // Bild und Farbe folgen dem Profil (v4.184.0), auch zurück auf Initialen
  const r3 = foMergeFriends([{ ...r2.friends[0], av: 'g1', col: 0 }], [{ ...online[0], avatar: 'nix', col: 2 }], opts);
  assert.deepEqual([r3.friends[0].av, r3.friends[0].col], ['', 2]);
});

test('Namenskonflikt: Spielername statt Anzeigename', () => {
  const local = [{ id: 'fa', n: 'Max', hi: null, av: '', col: 0, uid: U2, un: 'max.other' }];
  const online = [
    { uid: U2, username: 'max.other', name: 'Max', avatar: '', col: 0, hcp: null, rel: 'accepted' },
    { uid: U1, username: 'max_golf', name: 'Max', avatar: '', col: 0, hcp: null, rel: 'accepted' }
  ];
  const r = foMergeFriends(local, online, opts);
  assert.deepEqual(r.added, ['max_golf']);
  assert.equal(r.friends.length, 2);
});

test('Offene Anfragen werden nicht verknüpft, gelöste Freundschaft entfernt die Verknüpfung', () => {
  const pending = [{ uid: U1, username: 'max_golf', name: 'Max', rel: 'incoming' }, { uid: U2, username: 'eva', name: 'Eva', rel: 'outgoing' }];
  assert.equal(foMergeFriends([], pending, opts).friends.length, 0);
  const local = [{ id: 'fa', n: 'Max', hi: 16, av: 'g2', col: 1, uid: U1, un: 'max_golf' }];
  const r = foMergeFriends(local, [], opts);
  assert.equal(r.changed, true);
  assert.deepEqual(r.friends[0], { id: 'fa', n: 'Max', hi: 16, av: 'g2', col: 1 });
});

test('Höchstzahl an Golffreunden wird eingehalten', () => {
  const local = Array.from({ length: 30 }, (_, i) => ({ id: `f${i}`, n: `F${i}`, hi: null, av: '', col: 0 }));
  const r = foMergeFriends(local, [{ uid: U1, username: 'neu', name: 'Neu', rel: 'accepted' }], opts);
  assert.equal(r.friends.length, 30);
  assert.deepEqual(r.added, []);
});

test('Golffreunde behalten die Verknüpfung beim Speichern', () => {
  const out = sanitizeFriends([
    { id: 'fa', n: 'Max', hi: 16, uid: U1.toUpperCase(), un: 'max_golf' },
    { id: 'fb', n: 'Eva', uid: 'kaputt', un: 'eva' },
    { id: 'fc', n: 'Tom', uid: U1, un: 'tom' }
  ]);
  assert.equal(out[0].uid, U1);
  assert.equal(out[0].un, 'max_golf');
  assert.equal(out[1].uid, undefined);
  assert.equal(out[1].un, undefined);
  assert.equal(out[2].uid, undefined, 'dieselbe uid nur einmal');
});

test('Einladungslink: bauen, lesen, Text (v4.197.0)', () => {
  const link = foInviteLink('https://golf.example/app/index.html?x=1#top', '@Peter.Golf');
  assert.equal(link, 'https://golf.example/app/index.html?freund=peter.golf');
  assert.equal(foInviteFromSearch('?freund=peter.golf'), 'peter.golf');
  assert.equal(foInviteFromSearch('?a=1&freund=%40Peter.Golf&b=2'), 'peter.golf');
  assert.equal(foInviteFromSearch('?freund=x'), '');            // zu kurz
  assert.equal(foInviteFromSearch('?freund=bad%20name'), '');   // ungültig
  assert.equal(foInviteFromSearch('?freund=%E0%A4%A'), '');     // kaputt kodiert
  assert.equal(foInviteFromSearch(''), '');
  assert.equal(foInviteLink('https://x/', ''), '');
  const text = foInviteText('Peter', 'peter.golf', link);
  assert.match(text, /^Peter hier – /);
  assert.ok(text.includes('@peter.golf') && text.endsWith(link));
});
