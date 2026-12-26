/* Run with: node test.js */
const assert = require('assert');
const C = require('./core.js');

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

test('upper case', () => {
  assert.strictEqual(C.changeCase('ana ruiz', 'upper'), 'ANA RUIZ');
});

test('lower case', () => {
  assert.strictEqual(C.changeCase('Ana RUIZ', 'lower'), 'ana ruiz');
});

test('title case capitalises each word', () => {
  assert.strictEqual(C.titleCase('ana ruiz'), 'Ana Ruiz');
});

test('title case leaves small words alone after the first word', () => {
  assert.strictEqual(C.titleCase('the bank of lisbon'), 'The Bank of Lisbon');
});

test('small words can be capitalised too', () => {
  assert.strictEqual(C.titleCase('the bank of lisbon', { keepSmallWords: false }), 'The Bank Of Lisbon');
});

test('a name with an apostrophe keeps both parts capitalised', () => {
  assert.strictEqual(C.titleCase("o'brien"), "O'Brien");
});

test('a hyphenated first name keeps both parts', () => {
  assert.strictEqual(C.titleCase('anne-marie dubois'), 'Anne-Marie Dubois');
});

test('Mc names get the third letter capitalised', () => {
  assert.strictEqual(C.titleCase('mcdonald'), 'McDonald');
});

test('Mac names get the fourth letter capitalised', () => {
  assert.strictEqual(C.titleCase('macloed'), 'MacLoed');
});

test('extra spaces between words are preserved', () => {
  assert.strictEqual(C.titleCase('ana   ruiz'), 'Ana   Ruiz');
});

test('a multi-line cell is titled line by line', () => {
  assert.strictEqual(C.titleCase('ana ruiz\nben carter'), 'Ana Ruiz\nBen Carter');
});

test('sentence case only capitalises the first letter of each sentence', () => {
  assert.strictEqual(C.sentenceCase('ANA RUIZ LEFT. THE FILE WAS EMPTY.'), 'Ana ruiz left. The file was empty.');
});

test('empty text stays empty in every mode', () => {
  ['upper', 'lower', 'title', 'sentence'].forEach((mode) => {
    assert.strictEqual(C.changeCase('', mode), '');
  });
});

test('null is treated as empty', () => {
  assert.strictEqual(C.changeCase(null, 'title'), '');
});

test('changing case in one column leaves the others alone', () => {
  const rows = [['name', 'note'], ['ana ruiz', 'keep ME'], ['ben carter', 'keep ME']];
  const out = C.changeRows(rows, { columns: [0], mode: 'title' });
  assert.deepStrictEqual(out.rows[1], ['Ana Ruiz', 'keep ME']);
  assert.strictEqual(out.count, 2);
});

test('changing case in every column', () => {
  const rows = [['name', 'note'], ['ana ruiz', 'keep me']];
  const out = C.changeRows(rows, { columns: 'all', mode: 'title' });
  assert.deepStrictEqual(out.rows[1], ['Ana Ruiz', 'Keep Me']);
});

test('the header row is never rewritten', () => {
  const rows = [['full name'], ['ana ruiz']];
  const out = C.changeRows(rows, { columns: 'all', mode: 'title' });
  assert.deepStrictEqual(out.rows[0], ['full name']);
});

test('a cell already in the right case is not reported as a change', () => {
  const rows = [['name'], ['Ana Ruiz']];
  const out = C.changeRows(rows, { columns: 'all', mode: 'title' });
  assert.strictEqual(out.count, 0);
});

test('empty cells are skipped rather than filled', () => {
  const rows = [['name'], ['']];
  const out = C.changeRows(rows, { columns: 'all', mode: 'title' });
  assert.strictEqual(out.count, 0);
});

test('records before and after for each change', () => {
  const rows = [['name'], ['ana ruiz']];
  const out = C.changeRows(rows, { columns: 'all', mode: 'upper' });
  assert.deepStrictEqual(out.changes, [
    { row: 1, column: 0, columnName: 'name', before: 'ana ruiz', after: 'ANA RUIZ' }
  ]);
});

test('counts changed rows separately from changed cells', () => {
  const rows = [['a', 'b'], ['x', 'y'], ['ok', 'z']];
  const out = C.changeRows(rows, { columns: 'all', mode: 'upper' });
  assert.strictEqual(out.count, 4);
  assert.strictEqual(out.rowsChanged, 2);
});

test('the input rows are not modified', () => {
  const rows = [['name'], ['ana ruiz']];
  const copy = JSON.parse(JSON.stringify(rows));
  C.changeRows(rows, { columns: 'all', mode: 'title' });
  assert.deepStrictEqual(rows, copy);
});

test('CSV quoting survives a round trip', () => {
  const rows = C.parseCsv('a,b\n"x, y","said ""hi"""\n');
  assert.deepStrictEqual(rows, [['a', 'b'], ['x, y', 'said "hi"']]);
  assert.strictEqual(C.toCsv(rows), 'a,b\n"x, y","said ""hi"""');
});

test('semicolon files are detected', () => {
  assert.deepStrictEqual(C.parseCsv('a;b\n1;2\n'), [['a', 'b'], ['1', '2']]);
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
  const out = C.decodeBytes(bytes);
  assert.strictEqual(out.encoding, 'utf-16le');
  assert.strictEqual(out.text, text);
});

test('still guesses Windows-1256 for a page of Arabic bytes', () => {
  const out = C.decodeBytes(new Uint8Array([0xE3, 0xCD, 0xE3, 0xCF]));
  assert.strictEqual(out.encoding, 'windows-1256');
  assert.strictEqual(out.text, '\u0645\u062D\u0645\u062F');
});

console.log('\n' + passed + ' checks passed');
