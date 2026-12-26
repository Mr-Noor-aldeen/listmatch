/* Comparing two lists: what is in both, and what is only in one. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LISTMATCH = factory();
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

  // The same name turns up spelled several ways in Arabic: with or without the vowel marks,
  // with a tatweel stretched through it, with the alef written as أ or ا, with the ya as ى or
  // ي, with the ta marbuta as ة or ه. Comparing two lists means deciding whether those are the
  // same entry, so the folding is a choice the person makes and it is off by default.
  function foldArabic(text) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch === '\u0640' || (ch >= '\u064B' && ch <= '\u0652') || ch === '\u0670') continue;
      if (ch === '\u0623' || ch === '\u0625' || ch === '\u0622' || ch === '\u0671') ch = '\u0627';
      else if (ch === '\u0649') ch = '\u064A';
      else if (ch === '\u0629') ch = '\u0647';
      out += ch;
    }
    return out;
  }

  function normalise(value, options) {
    options = options || {};
    var text = String(value == null ? '' : value);
    if (options.ignoreMarks) text = foldArabic(text);
    if (options.ignoreCase !== false) text = text.toLowerCase();
    text = text.replace(/^\s+|\s+$/g, '');
    if (options.collapseSpaces) text = text.replace(/\s+/g, ' ');
    return text;
  }

  // Keeps one entry per distinct value, remembering where it was first seen and how it was written.
  function indexList(values, options) {
    var seen = Object.create(null);
    var order = [];
    values.forEach(function (value) {
      var raw = String(value == null ? '' : value);
      if (raw.trim() === '') return;
      var key = normalise(raw, options);
      if (key === '') return;
      if (!seen[key]) {
        seen[key] = { value: raw.trim(), count: 0, firstIndex: order.length };
        order.push(key);
      }
      seen[key].count++;
    });
    return { seen: seen, order: order };
  }

  function compareLists(listA, listB, options) {
    options = options || {};
    var a = indexList(listA || [], options);
    var b = indexList(listB || [], options);

    var both = [];
    var onlyA = [];
    var onlyB = [];

    a.order.forEach(function (key) {
      if (b.seen[key]) {
        both.push({ value: a.seen[key].value, countA: a.seen[key].count, countB: b.seen[key].count });
      } else {
        onlyA.push({ value: a.seen[key].value, countA: a.seen[key].count });
      }
    });
    b.order.forEach(function (key) {
      if (!a.seen[key]) onlyB.push({ value: b.seen[key].value, countB: b.seen[key].count });
    });

    var duplicatesA = 0;
    a.order.forEach(function (key) { if (a.seen[key].count > 1) duplicatesA += a.seen[key].count - 1; });
    var duplicatesB = 0;
    b.order.forEach(function (key) { if (b.seen[key].count > 1) duplicatesB += b.seen[key].count - 1; });

    return {
      both: both,
      onlyA: onlyA,
      onlyB: onlyB,
      counts: {
        distinctA: a.order.length,
        distinctB: b.order.length,
        both: both.length,
        onlyA: onlyA.length,
        onlyB: onlyB.length,
        duplicatesA: duplicatesA,
        duplicatesB: duplicatesB
      }
    };
  }

  // Builds a CSV of the result: one section after another, with a blank line between them.
  function toSectionsCsv(result, labels) {
    labels = labels || { both: 'In both', onlyA: 'Only in the first list', onlyB: 'Only in the second list' };
    var rows = [];
    rows.push([labels.both, 'count in first', 'count in second']);
    result.both.forEach(function (item) { rows.push([item.value, item.countA, item.countB]); });
    rows.push([]);
    rows.push([labels.onlyA, 'count']);
    result.onlyA.forEach(function (item) { rows.push([item.value, item.countA]); });
    rows.push([]);
    rows.push([labels.onlyB, 'count']);
    result.onlyB.forEach(function (item) { rows.push([item.value, item.countB]); });
    return toCsv(rows);
  }

  function columnValues(rows, column) {
    var values = [];
    for (var r = 1; r < rows.length; r++) {
      values.push(rows[r][Number(column)] == null ? '' : rows[r][Number(column)]);
    }
    return values;
  }

  function splitList(text) {
    return String(text == null ? '' : text)
      .split(/\r?\n|,|;/)
      .map(function (item) { return item.trim(); })
      .filter(function (item) { return item !== ''; });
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
    parseCsv: parseCsv,
    toCsv: toCsv,
    headerNames: headerNames,
    normalise: normalise,
    compareLists: compareLists,
    toSectionsCsv: toSectionsCsv,
    columnValues: columnValues,
    splitList: splitList,
    decodeBytes: decodeBytes
  };
});
