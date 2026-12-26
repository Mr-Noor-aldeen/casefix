/* Changing the case of text in a CSV: upper, lower, title and sentence. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CASEFIX = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function parseCsv(text) {
    var source = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    var firstLine = source.split(/\r?\n/)[0] || '';
    var delimiter = ',';
    var best = 0;
    [',', ';', '\t', '|'].forEach(function (candidate) {
      var count = firstLine.split(candidate).length - 1;
      if (count > best) { best = count; delimiter = candidate; }
    });

    var rows = [], row = [], field = '', inQuotes = false, i = 0;
    while (i < source.length) {
      var ch = source[i];
      if (inQuotes) {
        if (ch === '"') {
          if (source[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQuotes = false; i++; continue;
        }
        field += ch; i++; continue;
      }
      if (ch === '"' && field === '') { inQuotes = true; i++; continue; }
      if (ch === delimiter) { row.push(field); field = ''; i++; continue; }
      if (ch === '\r') { i++; continue; }
      if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += ch; i++;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) {
      return r.length > 1 || (r.length === 1 && String(r[0]).trim() !== '');
    });
  }

  function toCsv(rows) {
    return rows.map(function (row) {
      return row.map(function (cell) {
        var text = cell == null ? '' : String(cell);
        return /[",\n\r]/.test(text) || /^\s|\s$/.test(text)
          ? '"' + text.replace(/"/g, '""') + '"'
          : text;
      }).join(',');
    }).join('\n');
  }

  function headerNames(rows) {
    return (rows && rows[0] ? rows[0] : []).map(function (name, i) {
      return String(name == null || name === '' ? 'column ' + (i + 1) : name);
    });
  }

  var SMALL_WORDS = ['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'the', 'to', 'up', 'vs', 'via'];

  function capitaliseWord(word, index, options) {
    if (word === '') return word;
    var lower = word.toLowerCase();

    // A name with an apostrophe: O'Brien, D'Angelo, l'Hôpital.
    if (/['\u2019]/.test(lower)) {
      return lower.split(/(['\u2019])/).map(function (part, position) {
        if (position % 2 === 1) return part;
        return part.charAt(0).toUpperCase() + part.slice(1);
      }).join('');
    }

    // A hyphenated name: Anne-Marie, Jean-Luc.
    if (lower.indexOf('-') > -1) {
      return lower.split('-').map(function (part) {
        return part.charAt(0).toUpperCase() + part.slice(1);
      }).join('-');
    }

    // A particle or a prefix written onto the name: McDonald, MacLeod, van der Berg is handled by the small-word rule.
    if (/^mc[a-z]/.test(lower) && lower.length > 3) {
      return 'Mc' + lower.charAt(2).toUpperCase() + lower.slice(3);
    }
    if (/^mac[a-z]/.test(lower) && lower.length > 4) {
      return 'Mac' + lower.charAt(3).toUpperCase() + lower.slice(4);
    }

    if (options.keepSmallWords !== false && index > 0 && SMALL_WORDS.indexOf(lower) > -1) {
      return lower;
    }
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }

  function titleCase(text, options) {
    options = options || {};
    var words = String(text == null ? '' : text).split(/(\s+)/);
    var wordIndex = 0;
    return words.map(function (piece) {
      if (/^\s+$/.test(piece)) return piece;
      var result = capitaliseWord(piece, wordIndex, options);
      wordIndex++;
      return result;
    }).join('');
  }

  function sentenceCase(text) {
    var lower = String(text == null ? '' : text).toLowerCase();
    return lower.replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, function (match) {
      return match.toUpperCase();
    });
  }

  function changeCase(text, mode, options) {
    var value = text == null ? '' : String(text);
    if (mode === 'upper') return value.toUpperCase();
    if (mode === 'lower') return value.toLowerCase();
    if (mode === 'title') return titleCase(value, options);
    if (mode === 'sentence') return sentenceCase(value);
    return value;
  }

  function changeRows(rows, options) {
    options = options || {};
    var head = headerNames(rows);
    var columns = options.columns === 'all' || options.columns === undefined
      ? head.map(function (name, index) { return index; })
      : options.columns.map(Number);
    var mode = options.mode || 'title';
    var out = [rows[0] || []];
    var changes = [];

    for (var r = 1; r < rows.length; r++) {
      var source = rows[r];
      var row = source.slice();
      for (var c = 0; c < columns.length; c++) {
        var column = columns[c];
        var before = source[column] == null ? '' : String(source[column]);
        if (before === '') continue;
        var after = changeCase(before, mode, options);
        if (after === before) continue;
        row[column] = after;
        changes.push({ row: r, column: column, columnName: head[column], before: before, after: after });
      }
      out.push(row);
    }

    var seen = Object.create(null);
    var rowsChanged = 0;
    changes.forEach(function (change) {
      if (!seen[change.row]) { seen[change.row] = true; rowsChanged++; }
    });

    return { rows: out, changes: changes, count: changes.length, rowsChanged: rowsChanged, mode: mode };
  }

    // Reading the bytes of a file the person dropped in. UTF-8 first, then the two byte order
  // marks that mean UTF-16 - which is what Excel's "Unicode Text" export writes, and the export
  // Arabic speakers reach for because it is the one that keeps Arabic intact. Without this the
  // UTF-16 file falls through to the code-page guess and every character arrives as garbage.
  // Scores a decoding: Arabic letters and ordinary printable text count in its favour,
  // control characters and replacement characters count hard against it.
  function badness(text) {
    var bad = 0, good = 0, n = text.length;
    for (var i = 0; i < n; i++) {
      var c = text.charCodeAt(i);
      if (c === 0 || (c < 0x20 && c !== 9 && c !== 10 && c !== 13) || c === 0xFFFD) { bad++; continue; }
      if (c < 0x7F) { good++; continue; }
      if ((c >= 0x0600 && c <= 0x06FF) || (c >= 0xFB50 && c <= 0xFEFF)) { good += 2; continue; }
      if ((c >= 0x00A0 && c <= 0x024F) || (c >= 0x2000 && c <= 0x206F) || (c >= 0x0600 && c <= 0x065F)) { good++; continue; }
      if (c === 0x20AC || c === 0x2018 || c === 0x2019 || c === 0x201C || c === 0x201D || c === 0x2013 || c === 0x2014) { good++; continue; }
      // Anything else - CJK, Hangul, private use, symbols - is what a single-byte Arabic file
      // turns into when it is read as UTF-16, so it counts against the reading.
      bad += 2;
    }
    return { bad: bad, score: good - bad * 4 };
  }

  function decodeBytes(bytes) {
    var b = bytes || new Uint8Array(0);
    if (!b.length) return { text: '', encoding: 'utf-8' };
    if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) {
      return { text: new TextDecoder('utf-16le').decode(b.subarray(2)), encoding: 'utf-16le' };
    }
    if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) {
      return { text: new TextDecoder('utf-16be').decode(b.subarray(2)), encoding: 'utf-16be' };
    }
    // No byte order mark. Excel and several ERP exports write UTF-16 without one, and an
    // Arabic file in that shape is mostly ASCII bytes in the low position plus 0x06 in the
    // high one, so a NUL count alone does not catch it and UTF-8 "succeeds" on the noise.
    // Decode every plausible way and keep the one with the fewest control characters.
    var evenNul = 0, oddNul = 0, pairs = 0;
    for (var i = 0; i + 1 < b.length; i += 2) {
      pairs++;
      if (b[i] === 0) evenNul++;
      if (b[i + 1] === 0) oddNul++;
    }
    if (pairs > 4 && oddNul > pairs * 0.6) return { text: new TextDecoder('utf-16le').decode(b), encoding: 'utf-16le' };
    if (pairs > 4 && evenNul > pairs * 0.6) return { text: new TextDecoder('utf-16be').decode(b), encoding: 'utf-16be' };

    var candidates = [];
    if (pairs > 4 && b.length % 2 === 0) {
      try {
        var le = new TextDecoder('utf-16le').decode(b);
        var sl = badness(le);
        candidates.push({ encoding: 'utf-16le', text: le, bad: sl.bad, score: sl.score });
      } catch (error) { /* ignore */ }
      try {
        var be = new TextDecoder('utf-16be').decode(b);
        var sb = badness(be);
        candidates.push({ encoding: 'utf-16be', text: be, bad: sb.bad, score: sb.score });
      } catch (error) { /* ignore */ }
    }
    var utf8 = null;
    try {
      var u = new TextDecoder('utf-8', { fatal: true }).decode(b);
      var su = badness(u);
      utf8 = { encoding: 'utf-8', text: u, bad: su.bad, score: su.score };
    } catch (error) { /* not UTF-8 */ }
    if (utf8) candidates.push(utf8);

    if (candidates.length) {
      var best = candidates[0];
      for (var k = 1; k < candidates.length; k++) {
        // A UTF-16 reading wins only if it scores strictly better, so ordinary UTF-8 text
        // that happens to be even-length is never pulled into UTF-16 by a tie.
        if (candidates[k].score > best.score) best = candidates[k];
      }
      if (best.bad === 0 || best.encoding === 'utf-8') return { text: best.text, encoding: best.encoding };
      // every reading has control characters: fall through to the legacy single-byte path
    }
    var high = 0, run = 0, longestRun = 0;
    for (var j = 0; j < b.length; j++) {
      if (b[j] < 0x80) { run = 0; continue; }
      high++;
      run++;
      if (run > longestRun) longestRun = run;
    }
    var encoding = high && longestRun >= 2 ? 'windows-1256' : 'windows-1252';
    return { text: new TextDecoder(encoding).decode(b), encoding: encoding };
  }

return {
    SMALL_WORDS: SMALL_WORDS,
    parseCsv: parseCsv,
    toCsv: toCsv,
    headerNames: headerNames,
    titleCase: titleCase,
    sentenceCase: sentenceCase,
    changeCase: changeCase,
    changeRows: changeRows,
    decodeBytes: decodeBytes
  };
});
