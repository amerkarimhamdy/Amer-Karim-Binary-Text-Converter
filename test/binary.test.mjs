import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bt from '../lib.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');

test('one ASCII letter is one byte of eight bits', () => {
  assert.equal(bt.textToBinary('A'), '01000001');
  assert.deepEqual(bt.utf8Bytes('A'), [65]);
});

test('an Arabic letter is two UTF-8 bytes, not one code unit of eight bits', () => {
  assert.deepEqual(bt.utf8Bytes('م'), [0xd9, 0x85]);
  assert.equal(bt.textToBinary('م'), '11011001 10000101');
});

test('a character past the basic plane is four bytes', () => {
  assert.deepEqual(bt.utf8Bytes('😀'), [0xf0, 0x9f, 0x98, 0x80]);
  assert.equal(bt.textToBinary('😀'), '11110000 10011111 10011000 10000000');
});

test('the code point row carries the hex, the decimal and the binary of the character', () => {
  const row = bt.codePoints('م')[0];
  assert.equal(row.char, 'م');
  assert.equal(row.hex, 'U+0645');
  assert.equal(row.decimal, 1605);
  assert.equal(row.binary, '11001000101');
  assert.equal(row.utf8Hex, 'D9 85');
  assert.equal(row.utf8Binary, '11011001 10000101');
});

test('the code point of an astral character is one row, not two surrogates', () => {
  const rows = bt.codePoints('a😀');
  assert.equal(rows.length, 2);
  assert.equal(rows[1].hex, 'U+1F600');
  assert.equal(rows[1].decimal, 128512);
  assert.equal(rows[1].binary, '11111011000000000');
});

test('Arabic, Latin, a space and an emoji survive a trip through binary and back', () => {
  const text = 'عامر 2026 😀';
  const out = bt.binaryToText(bt.textToBinary(text));
  assert.equal(out.text, text);
  assert.equal(out.charCount, 11);
  assert.equal(out.byteCount, 18);
  assert.equal(out.hex, 'D8 B9 D8 A7 D9 85 D8 B1 20 32 30 32 36 20 F0 9F 98 80');
});

test('two bytes of binary give two letters back', () => {
  assert.equal(bt.binaryToText('01000001 01000010').text, 'AB');
  assert.equal(bt.binaryToText('0100000101000010').text, 'AB');
  assert.equal(bt.binaryToText('0b01000001 0b01000010').text, 'AB');
});

test('the decoder refuses what is not binary, and says why', () => {
  assert.throws(() => bt.binaryToBytes('0100002'), /not a binary digit/);
  assert.throws(() => bt.binaryToBytes('0100000'), /not a whole number of 8 bit bytes/);
  assert.deepEqual(bt.binaryToBytes(''), []);
  assert.equal(bt.binaryToText('').text, '');
});

test('the decoder refuses binary that is not valid UTF-8', () => {
  assert.throws(() => bt.binaryToText('11011001'), /cut short/);
  assert.throws(() => bt.binaryToText('11000000 10000001'), /cannot start a UTF-8 character/);
  assert.throws(() => bt.binaryToText('11011001 01000001'), /not a UTF-8 continuation byte/);
  assert.throws(() => bt.binaryToText('11101101 10100000 10000000'), /surrogate/);
  assert.throws(() => bt.binaryToText('11110000 10011111'), /cut short/);
});

test('code points typed as U+ or decimal give the text back', () => {
  assert.equal(bt.decodeCodePoints('U+0645 U+0631'), 'مر');
  assert.equal(bt.decodeCodePoints('1605 1585'), 'مر');
  assert.equal(bt.decodeCodePoints('U+1F600'), '😀');
  assert.equal(bt.decodeCodePoints('0x645, 0x631'), 'مر');
  assert.throws(() => bt.decodeCodePoints('U+D800'), /surrogate/);
  assert.throws(() => bt.decodeCodePoints('1114112'), /past the last code point/);
  assert.throws(() => bt.decodeCodePoints('U+'), /no digits/);
  assert.throws(() => bt.decodeCodePoints('zz'), /not a code point/);
});

test('an Arabic string literal escapes to the form JavaScript reads', () => {
  assert.equal(bt.escapeText('مر', 'javascript'), '"\\u0645\\u0631"');
  assert.equal(bt.escapeText('مر', 'python'), "'\\u0645\\u0631'");
  assert.equal(bt.escapeText('مر', 'rust'), '"\\u{645}\\u{631}"');
  assert.equal(bt.escapeText('مر', 'php'), '"\\u{645}\\u{631}"');
});

test('an astral character becomes a surrogate pair where the language needs one', () => {
  assert.equal(bt.escapeText('😀', 'javascript'), '"\\uD83D\\uDE00"');
  assert.equal(bt.escapeText('😀', 'java'), '"\\uD83D\\uDE00"');
  assert.equal(bt.escapeText('😀', 'csharp'), '"\\uD83D\\uDE00"');
  assert.equal(bt.escapeText('😀', 'json'), '"\\uD83D\\uDE00"');
  assert.equal(bt.escapeText('😀', 'python'), "'\\U0001F600'");
  assert.equal(bt.escapeText('😀', 'go'), '"\\U0001F600"');
});

test('quotes, backslashes and newlines are escaped for the quoting style of each language', () => {
  assert.equal(bt.escapeText('a"b\\c\nd', 'javascript'), '"a\\"b\\\\c\\nd"');
  assert.equal(bt.escapeText("it's", 'python'), "'it\\'s'");
  assert.equal(bt.escapeText('it\'s', 'java'), '"it\'s"');
  assert.equal(bt.escapeText('\t', 'ruby'), '"\\t"');
});

test('every language in the list produces a literal, and an unknown one is refused', () => {
  const all = bt.literalsFor('م');
  assert.equal(Object.keys(all).length, 10);
  assert.equal(all.python.label, 'Python');
  assert.equal(all.cpp.label, 'C++');
  assert.equal(bt.languages().length, 10);
  assert.throws(() => bt.escapeText('x', 'cobol'), /Unknown language/);
});

test('the library defines its global in a bare context with no module object', () => {
  const source = readFileSync(path.join(root, 'lib.js'), 'utf8');
  const sandbox = { globalThis: {} };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  assert.equal(typeof sandbox.globalThis.BinaryText.textToBinary, 'function');
  assert.equal(sandbox.globalThis.BinaryText.textToBinary('A'), '01000001');
});

test('the page loads the same library the tests run, and no second copy of the maths', () => {
  const page = readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(page, /<script src="lib\.js\?v=\d{8}"><\/script>/);
  assert.match(page, /BinaryText\.textToBinary/);
  assert.match(page, /BinaryText\.escapeText/);
  assert.match(page, /BinaryText\.binaryToText/);
  assert.doesNotMatch(page, /function utf8Bytes/);
});
