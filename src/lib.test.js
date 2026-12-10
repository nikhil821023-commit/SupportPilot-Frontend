import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import {
  titleOf, parseSummary, initials, isEmail, normOrigin, parseOrigins,
  buildSnippet, mix, onColor, genPassword,
  fmtBytes, fileKind, validateFile, splitDuplicates, garbledRatio, isGarbled,
  highlight, friendlyDocError, matchPct,
} from './lib.js';

test('titleOf takes the customer question out of a summary', () => {
  assert.equal(titleOf('Customer asked: "Where is my order #4821?"\nHandoff reason: x'), 'Where is my order #4821?');
  assert.equal(
    titleOf('AI summary: They want tracking.\n\nCustomer asked: "Where is my order?"\nHandoff reason: x'),
    'Where is my order?'
  );
  assert.equal(titleOf('Customer asked: "He said "hi" to me"\nHandoff reason: x'), 'He said "hi" to me');
});

test('titleOf has sensible fallbacks', () => {
  assert.equal(titleOf(''), 'New conversation');
  assert.equal(titleOf(null), 'New conversation');
  assert.equal(titleOf('Just some text\nsecond line'), 'Just some text');
  const long = titleOf(`Customer asked: "${'a'.repeat(300)}"`);
  assert.equal(long.length, 111);
  assert.ok(long.endsWith('…'));
});

test('parseSummary separates the AI part from the details', () => {
  const r = parseSummary('AI summary: Wants a refund.\n\nCustomer asked: "x"\nHandoff reason: y');
  assert.equal(r.ai, 'Wants a refund.');
  assert.equal(r.details, 'Customer asked: "x"\nHandoff reason: y');
  assert.deepEqual(parseSummary('Customer asked: "x"'), { ai: '', details: 'Customer asked: "x"' });
});

test('initials and isEmail', () => {
  assert.equal(initials('John Doe'), 'JD');
  assert.equal(initials(''), 'U');
  assert.equal(isEmail('a.b@c.com'), true);
  assert.equal(isEmail('a@b.com?bcc=evil@x.com'), false);   // would be dangerous in a mailto: link
  assert.equal(isEmail('no spaces@x.com'), false);
});

test('normOrigin follows the backend rule', () => {
  assert.equal(normOrigin('https://Shop.Example.com/'), 'https://shop.example.com');
  assert.equal(normOrigin('  http://localhost:3000 '), 'http://localhost:3000');
  for (const bad of [null, 'null', '*', 'ftp://example.com', 'javascript:alert(1)',
                     'https://example.com/path', 'https://exa mple.com']) {
    assert.equal(normOrigin(bad), null, String(bad));
  }
});

test('parseOrigins splits pasted text and reports bad entries', () => {
  const r = parseOrigins('https://A.com/, http://localhost:3000\nftp://x.com https://a.com');
  assert.deepEqual(r.good, ['https://a.com', 'http://localhost:3000']);
  assert.deepEqual(r.bad, ['ftp://x.com']);
});

test('buildSnippet writes only what differs from the defaults', () => {
  assert.equal(
    buildSnippet('http://localhost:8080/', 'sp_pub_abc12345', {
      color: '#4f46e5', position: 'right', theme: 'light', title: '', greeting: '',
    }),
    '<script src="http://localhost:8080/widget.js"\n        data-key="sp_pub_abc12345"\n        defer></script>'
  );
});

test('buildSnippet escapes values and ignores bad colours', () => {
  const s = buildSnippet('https://api.acme.com', 'sp_pub_abc12345', {
    color: '#0F766E', position: 'left', theme: 'auto', title: 'Acme "Help"', greeting: 'Hi <b>',
  });
  assert.match(s, /data-color="#0f766e"/);
  assert.match(s, /data-position="left"/);
  assert.match(s, /data-theme="auto"/);
  assert.match(s, /data-title="Acme &quot;Help&quot;"/);
  assert.match(s, /data-greeting="Hi &lt;b&gt;"/);
  assert.doesNotMatch(buildSnippet('https://a.com', 'sp_pub_abc12345', { color: 'red' }), /data-color/);
});

test('colour helpers', () => {
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(onColor('#ffffff'), '#12163a');
  assert.equal(onColor('#4f46e5'), '#ffffff');
});

test('genPassword makes distinct passwords from a safe alphabet', () => {
  const a = genPassword(12, webcrypto);
  const b = genPassword(12, webcrypto);
  assert.equal(a.length, 12);
  assert.match(a, /^[A-HJ-NP-Za-km-z2-9]+$/);              // no 0 O 1 l I
  assert.notEqual(a, b);
  assert.equal(genPassword(16, webcrypto).length, 16);
});

test('fmtBytes', () => {
  assert.equal(fmtBytes(500), '500 B');
  assert.equal(fmtBytes(1536), '1.5 KB');
  assert.equal(fmtBytes(20480), '20 KB');
  assert.equal(fmtBytes(2621440), '2.5 MB');
  assert.equal(fmtBytes(10485760), '10 MB');
  assert.equal(fmtBytes(-1), '');
});

test('fileKind and validateFile', () => {
  assert.equal(fileKind('Return Policy.PDF'), 'pdf');
  assert.equal(fileKind('notes.md'), 'md');
  assert.equal(fileKind('malware.exe'), null);
  assert.equal(fileKind('noextension'), null);
  assert.equal(validateFile({ name: 'a.pdf', size: 1000 }), null);
  assert.match(validateFile({ name: 'a.exe', size: 1000 }), /Only PDF/);
  assert.match(validateFile({ name: 'a.pdf', size: 0 }), /empty/);
  assert.match(validateFile({ name: 'a.pdf', size: 11 * 1024 * 1024 }), /Too large/);
});

test('splitDuplicates ignores case and catches repeats inside one batch', () => {
  const f = (name) => ({ name });
  const r = splitDuplicates([f('A.pdf'), f('b.pdf'), f('B.PDF'), f('c.txt')], ['a.PDF']);
  assert.deepEqual(r.fresh.map((x) => x.name), ['b.pdf', 'c.txt']);
  assert.deepEqual(r.dups.map((x) => x.name), ['A.pdf', 'B.PDF']);
});

test('garbled text detection', () => {
  assert.equal(garbledRatio(''), 0);
  assert.equal(garbledRatio('Hello world'), 0);
  assert.equal(isGarbled('रिफंड नीति: 7 दिन में वापसी'), false);
  assert.equal(isGarbled('\uE001'.repeat(5) + 'a'.repeat(95)), true);
  assert.equal(isGarbled('\uE001' + 'a'.repeat(99)), false);
  assert.equal(isGarbled('abc\uFFFD\uFFFD\uFFFD\uFFFD def'), true);
});

test('highlight marks query words and never loses text', () => {
  const segs = highlight('Refund policy: items can be returned', 'refund policy?');
  assert.deepEqual(segs.filter((s) => s.hit).map((s) => s.text), ['Refund', 'policy']);
  assert.equal(segs.map((s) => s.text).join(''), 'Refund policy: items can be returned');
  assert.deepEqual(highlight('plain text', 'a b'), [{ text: 'plain text', hit: false }]);
  assert.deepEqual(highlight('', 'refund'), [{ text: '', hit: false }]);
  // regex characters in the question are harmless
  assert.doesNotThrow(() => highlight('x (y)', 'a.* (b)+ [c]'));
});

test('friendlyDocError explains the backend messages', () => {
  assert.match(friendlyDocError('No readable text found. Scanned PDFs need OCR, which is not supported yet.').hint, /scanned/i);
  assert.match(friendlyDocError('Document is too large (more than 2000 chunks)').title, /too large/i);
  assert.match(friendlyDocError('PDF has 400 pages; the limit is 300').title, /pages/i);
  assert.match(friendlyDocError('Embedding service is unavailable. Is Ollama running and the model pulled?').hint, /Ollama/);
  assert.match(friendlyDocError('Server is busy. Please try again in a minute.').title, /busy/i);
  assert.equal(friendlyDocError(null).title, 'Processing failed');
});

test('matchPct clamps and rounds', () => {
  assert.equal(matchPct(0.456), 46);
  assert.equal(matchPct(-0.2), 0);
  assert.equal(matchPct(1.4), 100);
  assert.equal(matchPct(undefined), 0);
});