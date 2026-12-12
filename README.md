# Amer Karim — Binary and Unicode Text Converter

A working page for the part of computing that confuses everyone at first: what a character actually becomes when it is stored. You type any text, Arabic included, and the page shows the binary of its UTF-8 bytes, the Unicode code point of every character, the same text ready as a string literal in ten programming languages, and the way back from binary to text.

**Live page:** https://amerkarimhamdy.github.io/Amer-Karim-Binary-Text-Converter/

## What it does

- **Text to binary.** Any text becomes its UTF-8 bytes in binary, with the character count, the byte count and the bit count next to it, plus the same bytes in hexadecimal.
- **Every character's code point.** A table of the text one character at a time: the character, its Unicode code point as `U+0645`, the same number in decimal and in binary, and the UTF-8 bytes that code point is stored as, in hex and in binary. This is the distinction the whole topic turns on: the code point is the number of the character, the bytes are how that number is written down.
- **The text as a string literal** in JavaScript, Python, Java, C#, C++, PHP, Ruby, Go, Rust and JSON, with the quotes and backslashes escaped the way each language needs, and the non-ASCII characters written in the escape form that language reads.
- **Binary back to text.** Paste binary, with or without spaces, and the page decodes the UTF-8 bytes and shows the text. Or switch the input to code points and type `U+0645 U+0631` or the decimal numbers.

Every value on the page comes from `lib.js`, the same file the test suite runs, so the page and the tests cannot drift apart.

## The computing behind it

A code point is a number: `م` is U+0645, which is 1605, which is `11001000101` in binary. That is eleven bits, and a file cannot store eleven bits on its own, so UTF-8 writes it in two bytes, `11011001 10000101`. Reading those two bytes back gives the number again: the leading `110` says two bytes are coming, and the remaining bits `11001 000101` join to make `11001000101`.

The rules the page implements:

- One byte for U+0000 to U+007F, with the leading bit 0.
- Two bytes for U+0080 to U+07FF, starting `110`.
- Three bytes for U+0800 to U+FFFF, starting `1110`. This is why every Arabic letter is two bytes while a Chinese character is three.
- Four bytes for U+10000 to U+10FFFF, starting `11110`. Emoji live here.
- Anything above U+10FFFF is refused, and so is a byte sequence that is cut short, overlong, or encodes a surrogate. Those are exactly the errors that turn a file into a mess of question marks.

Languages differ in how they spell a code point in source code. JavaScript, Java, C# and JSON have no syntax for a code point past U+FFFF, so `😀` has to be written as the surrogate pair `\uD83D\uDE00`. Python and Go write it as `\U0001F600`, Rust and PHP as `\u{1F600}`. The page produces the right form for each.

## Worked cases

- `A` is one byte: `01000001`.
- `م` is U+0645, 1605, `11001000101` as a code point, and `11011001 10000101` as bytes.
- `😀` is U+1F600, four bytes: `11110000 10011111 10011000 10000000`.
- `عامر 2026 😀` is 11 characters and 18 bytes, and the decoder gives it back unchanged.
- `مر` in JavaScript is `"\u0645\u0631"`, and in Rust `"\u{645}\u{631}"`.

## What it does not do

No Base64 or compression, no legacy code pages, no keyboard layout of its own. It also does not convert numbers between bases: that is the separate [Number Bases](https://amerkarim996.github.io/Amer-Karim-Number-Bases/) page, which turns 255 into `11111111`; this page starts where that one stops, at text.

## Why the results can be trusted

`lib.js` holds the encoding and the escaping, and the page loads that same file. The suite in `test/binary.test.mjs` covers 16 cases: one ASCII letter as one byte, an Arabic letter as two bytes, an emoji as four, the code point row of `م` with its hex, decimal, binary and bytes, an astral character as one row rather than two surrogates, a round trip through binary and back for Arabic, Latin, a space and an emoji with the byte and hex totals, two bytes of binary read back as two letters, the refusals for a character that is not a digit and for a bit count that is not a multiple of eight, the refusals for binary that is not valid UTF-8 (cut short, overlong, a bad continuation byte, a surrogate), the code point input in `U+`, decimal and `0x` forms with its own refusals, the literal forms for Arabic and for an emoji in each escaping style, the escaping of quotes, backslashes, newlines and tabs, the ten languages with an unknown one refused, the library defining its global in a bare context with no `module` object, and that the page loads the same library and holds no second copy of the maths.

```bash
npm test
```

## Files

- `lib.js` — the encoding, the escaping and the decoding, no DOM, works in the page and in Node.
- `index.html` — the page, four sections, Arabic labels, every number isolated left to right.
- `test/binary.test.mjs` — the suite.
- `.github/workflows/ci.yml` — runs the suite on Node 18, 20 and 22.

MIT licensed.
