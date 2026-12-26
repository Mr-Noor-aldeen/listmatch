/* Run with: node test.js */
const assert = require('assert');
const L = require('./core.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok   ' + name);
  } catch (err) {
    console.error('FAIL ' + name);
    console.error('     ' + err.message);
    process.exitCode = 1;
  }
}

const A = ['ana@example.com', 'ben@example.com', 'cara@example.com'];
const B = ['ben@example.com', 'cara@example.com', 'dan@example.com'];

test('finds what is in both lists', () => {
  const out = L.compareLists(A, B);
  assert.deepStrictEqual(out.both.map((item) => item.value), ['ben@example.com', 'cara@example.com']);
});

test('finds what is only in the first list', () => {
  const out = L.compareLists(A, B);
  assert.deepStrictEqual(out.onlyA.map((item) => item.value), ['ana@example.com']);
});

test('finds what is only in the second list', () => {
  const out = L.compareLists(A, B);
  assert.deepStrictEqual(out.onlyB.map((item) => item.value), ['dan@example.com']);
});

test('counts everything', () => {
  const out = L.compareLists(A, B);
  assert.deepStrictEqual(out.counts, {
    distinctA: 3, distinctB: 3, both: 2, onlyA: 1, onlyB: 1, duplicatesA: 0, duplicatesB: 0
  });
});

test('ignores case by default', () => {
  const out = L.compareLists(['Ana@Example.com'], ['ana@example.com']);
  assert.strictEqual(out.counts.both, 1);
});

test('case can matter when asked', () => {
  const out = L.compareLists(['Ana@Example.com'], ['ana@example.com'], { ignoreCase: false });
  assert.strictEqual(out.counts.both, 0);
  assert.strictEqual(out.counts.onlyA, 1);
});

test('ignores spaces around a value', () => {
  const out = L.compareLists(['  ana@example.com  '], ['ana@example.com']);
  assert.strictEqual(out.counts.both, 1);
});

test('can collapse inner spaces too', () => {
  const out = L.compareLists(['Ana   Ruiz'], ['ana ruiz'], { collapseSpaces: true });
  assert.strictEqual(out.counts.both, 1);
});

test('repeats are counted, not listed twice', () => {
  const out = L.compareLists(['a', 'a', 'a'], ['a']);
  assert.strictEqual(out.both.length, 1);
  assert.strictEqual(out.both[0].countA, 3);
  assert.strictEqual(out.counts.duplicatesA, 2);
});

test('blank lines are ignored on both sides', () => {
  const out = L.compareLists(['', 'a', '  '], ['a', '']);
  assert.strictEqual(out.counts.distinctA, 1);
  assert.strictEqual(out.counts.distinctB, 1);
});

test('two empty lists compare to nothing at all', () => {
  const out = L.compareLists([], []);
  assert.deepStrictEqual(out.counts, {
    distinctA: 0, distinctB: 0, both: 0, onlyA: 0, onlyB: 0, duplicatesA: 0, duplicatesB: 0
  });
});

test('order follows the first list, not the alphabet', () => {
  const out = L.compareLists(['z', 'a', 'm'], ['a', 'm', 'z']);
  assert.deepStrictEqual(out.both.map((item) => item.value), ['z', 'a', 'm']);
});

test('a number and the same number written as text are the same value', () => {
  const out = L.compareLists([1, 2], ['1', '3']);
  assert.strictEqual(out.counts.both, 1);
  assert.strictEqual(out.counts.onlyB, 1);
});

test('reads a column of values out of a parsed file', () => {
  const rows = L.parseCsv('email,city\nana@example.com,Lisbon\nben@example.com,Berlin\n');
  assert.deepStrictEqual(L.columnValues(rows, 0), ['ana@example.com', 'ben@example.com']);
});

test('splits a pasted list on lines, commas and semicolons', () => {
  assert.deepStrictEqual(L.splitList('a\nb, c; d\n\n'), ['a', 'b', 'c', 'd']);
});

test('writes the three sections as one CSV', () => {
  const out = L.compareLists(['a', 'b'], ['b', 'c']);
  const csv = L.toSectionsCsv(out);
  const lines = csv.split('\n');
  assert.strictEqual(lines[0], 'In both,count in first,count in second');
  assert.ok(csv.indexOf('Only in the first list') > -1);
  assert.ok(csv.indexOf('Only in the second list') > -1);
});

test('CSV quoting survives a round trip', () => {
  const rows = L.parseCsv('a,b\n"x, y","said ""hi"""\n');
  assert.deepStrictEqual(rows, [['a', 'b'], ['x, y', 'said "hi"']]);
  assert.strictEqual(L.toCsv(rows), 'a,b\n"x, y","said ""hi"""');
});

test('semicolon files are detected', () => {
  assert.deepStrictEqual(L.parseCsv('a;b\n1;2\n'), [['a', 'b'], ['1', '2']]);
});

test('treats two Arabic spellings of one name as the same entry when asked', () => {
  const a = ['\u0645\u062D\u0645\u062F \u0639\u0644\u064A', '\u0625\u0631\u0628\u062F'];
  const b = ['\u0645\u062D\u0645\u0651\u062F \u0639\u0644\u064A', '\u0627\u0631\u0628\u062F'];
  const out = L.compareLists(a, b, { ignoreMarks: true });
  assert.strictEqual(out.both.length, 2);
  assert.strictEqual(out.onlyA.length, 0);
  assert.strictEqual(out.onlyB.length, 0);
});

test('keeps them apart when the folding is not asked for', () => {
  const a = ['\u0645\u062D\u0645\u062F \u0639\u0644\u064A'];
  const b = ['\u0645\u062D\u0645\u0651\u062F \u0639\u0644\u064A'];
  const out = L.compareLists(a, b, {});
  assert.strictEqual(out.both.length, 0);
  assert.strictEqual(out.onlyA.length, 1);
  assert.strictEqual(out.onlyB.length, 1);
});

test('folds a tatweel and a ta marbuta inside a name', () => {
  assert.strictEqual(L.normalise('\u0637\u0644\u0640\u0640\u0628\u0629', { ignoreMarks: true }), L.normalise('\u0637\u0644\u0628\u0647', {}));
});

test('reads a UTF-16 file the way Excel writes one for Arabic', () => {
  const text = '\u0627\u0644\u0627\u0633\u0645';
  const bytes = new Uint8Array(2 + text.length * 2);
  bytes[0] = 0xFF; bytes[1] = 0xFE;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes[2 + i * 2] = code & 0xFF;
    bytes[3 + i * 2] = code >> 8;
  }
  const out = L.decodeBytes(bytes);
  assert.strictEqual(out.encoding, 'utf-16le');
  assert.strictEqual(out.text, text);
});

test('still guesses Windows-1256 for a page of Arabic bytes', () => {
  const out = L.decodeBytes(new Uint8Array([0xE3, 0xCD, 0xE3, 0xCF]));
  assert.strictEqual(out.encoding, 'windows-1256');
  assert.strictEqual(out.text, '\u0645\u062D\u0645\u062F');
});

console.log('\n' + passed + ' checks passed');
