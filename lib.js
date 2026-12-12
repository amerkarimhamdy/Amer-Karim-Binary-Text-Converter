/* Amer Karim - Binary and Unicode Text Converter
 * Text to UTF-8 bytes in binary, the Unicode code point of every character,
 * the same text as a string literal in ten programming languages, and the
 * way back from binary to text. No DOM, runs the same in the page and Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) {
    module.exports = factory();
  } else {
    root.BinaryText = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var QUOTES = {
    javascript: '"',
    python: "'",
    java: '"',
    csharp: '"',
    cpp: '"',
    php: '"',
    ruby: '"',
    go: '"',
    rust: '"',
    json: '"'
  };

  var STYLES = {
    javascript: 'surrogate',
    python: 'upper',
    java: 'surrogate',
    csharp: 'surrogate',
    cpp: 'upper',
    php: 'brace',
    ruby: 'upper',
    go: 'upper',
    rust: 'brace',
    json: 'surrogate'
  };

  var LABELS = {
    javascript: 'JavaScript',
    python: 'Python',
    java: 'Java',
    csharp: 'C#',
    cpp: 'C++',
    php: 'PHP',
    ruby: 'Ruby',
    go: 'Go',
    rust: 'Rust',
    json: 'JSON'
  };

  function assertString(value, name) {
    if (typeof value !== 'string') {
      throw new TypeError((name || 'value') + ' must be a string');
    }
  }

  function pad(value, width, fill) {
    var s = String(value);
    while (s.length < width) s = fill + s;
    return s;
  }

  function bits8(byte) {
    return pad(byte.toString(2), 8, '0');
  }

  function hex2(byte) {
    return pad(byte.toString(16).toUpperCase(), 2, '0');
  }

  function pushFour(out, cp) {
    out.push(
      0xf0 | (cp >> 18),
      0x80 | ((cp >> 12) & 0x3f),
      0x80 | ((cp >> 6) & 0x3f),
      0x80 | (cp & 0x3f)
    );
  }

  function utf8Bytes(text) {
    assertString(text, 'text');
    var out = [];
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff) {
        var next = text.charCodeAt(i + 1);
        if (!(next >= 0xdc00 && next <= 0xdfff)) {
          throw new Error('Unpaired high surrogate at character ' + i);
        }
        var cp = 0x10000 + ((c - 0xd800) << 10) + (next - 0xdc00);
        pushFour(out, cp);
        i++;
      } else if (c >= 0xdc00 && c <= 0xdfff) {
        throw new Error('Unpaired low surrogate at character ' + i);
      } else if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function bytesToUtf8(bytes) {
    if (!Array.isArray(bytes)) throw new TypeError('bytes must be an array');
    var out = '';
    var i = 0;
    while (i < bytes.length) {
      var b = bytes[i];
      if (typeof b !== 'number' || b !== Math.floor(b) || b < 0 || b > 255) {
        throw new Error('Byte ' + i + ' is not a whole number from 0 to 255');
      }
      var cp, need, min;
      if (b < 0x80) {
        cp = b;
        need = 0;
        min = 0;
      } else if (b >= 0xc2 && b <= 0xdf) {
        cp = b & 0x1f;
        need = 1;
        min = 0x80;
      } else if (b >= 0xe0 && b <= 0xef) {
        cp = b & 0x0f;
        need = 2;
        min = 0x800;
      } else if (b >= 0xf0 && b <= 0xf4) {
        cp = b & 0x07;
        need = 3;
        min = 0x10000;
      } else {
        throw new Error('Byte ' + i + ' (' + b + ') cannot start a UTF-8 character');
      }
      if (i + need > bytes.length - 1) {
        throw new Error('The UTF-8 sequence starting at byte ' + i + ' is cut short');
      }
      for (var k = 1; k <= need; k++) {
        var cont = bytes[i + k];
        if (typeof cont !== 'number' || cont !== Math.floor(cont) || cont < 0x80 || cont > 0xbf) {
          throw new Error('Byte ' + (i + k) + ' is not a UTF-8 continuation byte');
        }
        cp = (cp << 6) | (cont & 0x3f);
      }
      if (cp < min) {
        throw new Error('The UTF-8 sequence at byte ' + i + ' is overlong');
      }
      if (cp > 0x10ffff) {
        throw new Error('The UTF-8 sequence at byte ' + i + ' is past U+10FFFF');
      }
      if (cp >= 0xd800 && cp <= 0xdfff) {
        throw new Error('The UTF-8 sequence at byte ' + i + ' encodes a surrogate');
      }
      out += String.fromCodePoint(cp);
      i += need + 1;
    }
    return out;
  }

  function codePoints(text) {
    assertString(text, 'text');
    var rows = [];
    for (var i = 0; i < text.length; i++) {
      var cp = text.codePointAt(i);
      var ch = String.fromCodePoint(cp);
      if (cp > 0xffff) i++;
      var bytes = utf8Bytes(ch);
      rows.push({
        char: ch,
        codePoint: cp,
        hex: 'U+' + pad(cp.toString(16).toUpperCase(), 4, '0'),
        decimal: cp,
        binary: cp.toString(2),
        utf8: bytes,
        utf8Hex: bytes.map(hex2).join(' '),
        utf8Binary: bytes.map(bits8).join(' ')
      });
    }
    return rows;
  }

  function textToBytes(text) {
    return utf8Bytes(text);
  }

  function bytesToBinary(bytes, separator) {
    if (!Array.isArray(bytes)) throw new TypeError('bytes must be an array');
    var sep = separator === undefined ? ' ' : separator;
    return bytes.map(function (b) {
      if (typeof b !== 'number' || b !== Math.floor(b) || b < 0 || b > 255) {
        throw new Error('Byte ' + b + ' is not a whole number from 0 to 255');
      }
      return bits8(b);
    }).join(sep);
  }

  function textToBinary(text, separator) {
    return bytesToBinary(utf8Bytes(text), separator);
  }

  function bytesToHex(bytes) {
    if (!Array.isArray(bytes)) throw new TypeError('bytes must be an array');
    return bytes.map(hex2).join(' ');
  }

  function binaryToBytes(input) {
    assertString(input, 'binary');
    var cleaned = input.replace(/\s+/g, '').replace(/0[bB]/g, '');
    if (cleaned.length === 0) return [];
    var bad = cleaned.match(/[^01]/);
    if (bad) {
      throw new Error('"' + bad[0] + '" is not a binary digit: use only 0 and 1');
    }
    if (cleaned.length % 8 !== 0) {
      throw new Error(
        'That is ' + cleaned.length + ' bits, which is not a whole number of 8 bit bytes'
      );
    }
    var out = [];
    for (var i = 0; i < cleaned.length; i += 8) {
      out.push(parseInt(cleaned.slice(i, i + 8), 2));
    }
    return out;
  }

  function binaryToText(input) {
    var bytes = binaryToBytes(input);
    var text = bytesToUtf8(bytes);
    return {
      text: text,
      bytes: bytes,
      hex: bytesToHex(bytes),
      byteCount: bytes.length,
      charCount: codePoints(text).length
    };
  }

  function decodeCodePoints(input) {
    assertString(input, 'code points');
    var tokens = input.split(/[\s,;]+/).filter(function (t) {
      return t.length > 0;
    });
    var out = '';
    for (var i = 0; i < tokens.length; i++) {
      var raw = tokens[i];
      var token = raw.replace(/^[Uu]\+/, '');
      var base = 10;
      if (token !== raw) {
        base = 16;
      } else if (/^0[xX]/.test(token)) {
        token = token.slice(2);
        base = 16;
      }
      if (token.length === 0) throw new Error('Entry ' + (i + 1) + ' has no digits');
      if (!/^[0-9a-fA-F]+$/.test(token) || (base === 10 && !/^[0-9]+$/.test(token))) {
        throw new Error('"' + raw + '" is not a code point in hexadecimal or decimal');
      }
      var cp = parseInt(token, base);
      if (cp < 0 || cp > 0x10ffff) {
        throw new Error('"' + raw + '" is past the last code point U+10FFFF');
      }
      if (cp >= 0xd800 && cp <= 0xdfff) {
        throw new Error('"' + raw + '" is a surrogate, not a character of its own');
      }
      out += String.fromCodePoint(cp);
    }
    return out;
  }

  function escapeChar(ch, quote, style) {
    var cp = ch.codePointAt(0);
    if (ch === '\\') return '\\\\';
    if (ch === quote) return '\\' + quote;
    if (ch === '\n') return '\\n';
    if (ch === '\r') return '\\r';
    if (ch === '\t') return '\\t';
    if (cp < 0x20 || cp === 0x7f) {
      return '\\u' + pad(cp.toString(16).toUpperCase(), 4, '0');
    }
    if (cp < 0x80) return ch;
    if (style === 'brace') {
      return '\\u{' + cp.toString(16).toUpperCase() + '}';
    }
    if (cp <= 0xffff) {
      return '\\u' + pad(cp.toString(16).toUpperCase(), 4, '0');
    }
    if (style === 'surrogate') {
      var offset = cp - 0x10000;
      var high = 0xd800 + (offset >> 10);
      var low = 0xdc00 + (offset & 0x3ff);
      return '\\u' + pad(high.toString(16).toUpperCase(), 4, '0') +
        '\\u' + pad(low.toString(16).toUpperCase(), 4, '0');
    }
    return '\\U' + pad(cp.toString(16).toUpperCase(), 8, '0');
  }

  function escapeText(text, language) {
    assertString(text, 'text');
    var key = String(language || '').toLowerCase();
    var quote = QUOTES[key];
    var style = STYLES[key];
    if (!quote) {
      throw new Error('Unknown language "' + language + '": pick one of ' + Object.keys(QUOTES).join(', '));
    }
    var body = '';
    var chars = Array.from(text);
    for (var i = 0; i < chars.length; i++) {
      body += escapeChar(chars[i], quote, style);
    }
    return quote + body + quote;
  }

  function literalsFor(text) {
    var out = {};
    Object.keys(QUOTES).forEach(function (key) {
      out[key] = { label: LABELS[key], literal: escapeText(text, key) };
    });
    return out;
  }

  function languages() {
    return Object.keys(QUOTES).map(function (key) {
      return { key: key, label: LABELS[key] };
    });
  }

  return {
    utf8Bytes: utf8Bytes,
    bytesToUtf8: bytesToUtf8,
    codePoints: codePoints,
    textToBytes: textToBytes,
    bytesToBinary: bytesToBinary,
    textToBinary: textToBinary,
    bytesToHex: bytesToHex,
    binaryToBytes: binaryToBytes,
    binaryToText: binaryToText,
    decodeCodePoints: decodeCodePoints,
    escapeText: escapeText,
    literalsFor: literalsFor,
    languages: languages
  };
});
