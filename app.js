(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var SAMPLE = [
    'email,city',
    'ana@example.com,Lisbon',
    'ben@example.com,Berlin',
    'cara@example.com,Milan',
    'ben@example.com,Berlin'
  ].join('\n');

  var SAMPLE_B = 'ben@example.com\ncara@example.com\ndan@example.com';

  var state = { rows: null, output: null, fileName: 'data.csv' };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function listFromA() {
    if ($('source-a').value === 'pasted') return LISTMATCH.splitList($('list-a').value);
    if (!state.rows) return [];
    return LISTMATCH.columnValues(state.rows, Number($('column-a').value));
  }

  function listFromB() {
    if ($('source-b').value === 'pasted') return LISTMATCH.splitList($('list-b').value);
    if (!state.rows) return [];
    return LISTMATCH.columnValues(state.rows, Number($('column-b').value));
  }

  function buildColumnSelects() {
    var head = LISTMATCH.headerNames(state.rows);
    ['column-a', 'column-b'].forEach(function (id, position) {
      var select = $(id);
      select.innerHTML = '';
      head.forEach(function (name, index) {
        var option = document.createElement('option');
        option.value = String(index);
        option.textContent = name;
        select.appendChild(option);
      });
      select.value = String(Math.min(position, head.length - 1));
    });
  }

  function load(text, name) {
    var rows = LISTMATCH.parseCsv(text);
    if (!rows.length) { alert('That file is empty.'); return; }
    state.rows = rows;
    if (name) state.fileName = name;
    buildColumnSelects();
    $('file-section').classList.remove('hidden');
    $('result').classList.remove('hidden');
    render();
  }

  function render() {
    var a = listFromA();
    var b = listFromB();
    if (!a.length && !b.length) {
      $('summary').textContent = 'Load a file or paste two lists to compare.';
      $('both').innerHTML = '';
      $('only-a').innerHTML = '';
      $('only-b').innerHTML = '';
      state.output = null;
      $('download').disabled = true;
      return;
    }

    var out = LISTMATCH.compareLists(a, b, {
      ignoreCase: $('ignore-case').checked,
      ignoreMarks: $('ignore-marks').checked,
      collapseSpaces: $('collapse-spaces').checked
    });

    $('summary').innerHTML = '<span class="count">' + out.counts.both + '</span> in both, ' +
      '<span class="count">' + out.counts.onlyA + '</span> only in the first list, ' +
      '<span class="count">' + out.counts.onlyB + '</span> only in the second.' +
      (out.counts.duplicatesA || out.counts.duplicatesB
        ? ' Repeats ignored: ' + out.counts.duplicatesA + ' in the first, ' + out.counts.duplicatesB + ' in the second.'
        : '');

    function fill(id, items, countKey) {
      if (!items.length) {
        $(id).innerHTML = '<tr><td class="small">Nothing here.</td></tr>';
        return;
      }
      var limit = Math.min(items.length, 12);
      var html = '<tr><th>Value</th><th>Times</th></tr>';
      for (var i = 0; i < limit; i++) {
        var item = items[i];
        var times = item.countA !== undefined && item.countB !== undefined
          ? item.countA + ' / ' + item.countB
          : String(item[countKey]);
        html += '<tr><td class="mono">' + escapeHtml(item.value) + '</td><td class="mono">' + escapeHtml(times) + '</td></tr>';
      }
      if (items.length > limit) {
        html += '<tr><td class="small" colspan="2">and ' + (items.length - limit) + ' more in the download</td></tr>';
      }
      $(id).innerHTML = html;
    }

    fill('both', out.both, 'countA');
    fill('only-a', out.onlyA, 'countA');
    fill('only-b', out.onlyB, 'countB');

    state.output = LISTMATCH.toSectionsCsv(out);
    $('download').disabled = false;
  }

  // Reads a file as text. UTF-8 first, and only when the bytes are not valid UTF-8 does it
  // fall back: Windows-1256 when the high bytes look Arabic, Windows-1252 otherwise.
  // Reads a file as text. The sniffing lives in core.js so it can be tested: UTF-8
  // first, then the UTF-16 byte order marks Excel writes, then the code-page guess.
  function readFileText(file, done) {
    var reader = new FileReader();
    reader.onload = function () {
      var result = LISTMATCH.decodeBytes(new Uint8Array(reader.result));
      done(result.text, result.encoding);
    };
    reader.readAsArrayBuffer(file);
  }

  function showEncoding(encoding) {
    var note = $('encoding-note');
    if (!note) return;
    if (encoding === 'utf-8') {
      note.textContent = '';
      note.classList.add('hidden');
      return;
    }
    note.textContent = 'Read as ' + encoding + '. If the text looks wrong, save the file as CSV UTF-8 and load it again.';
    note.classList.remove('hidden');
  }

  $('drop').addEventListener('click', function () { $('file').click(); });
  $('drop').addEventListener('dragover', function (e) { e.preventDefault(); $('drop').classList.add('hot'); });
  $('drop').addEventListener('dragleave', function () { $('drop').classList.remove('hot'); });
  $('drop').addEventListener('drop', function (e) {
    e.preventDefault();
    $('drop').classList.remove('hot');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      var file = e.dataTransfer.files[0];
      readFileText(file, function (text, encoding) { showEncoding(encoding); load(text, file.name); });
    }
  });
  $('file').addEventListener('change', function () {
    if (!this.files || !this.files[0]) return;
    var file = this.files[0];
    readFileText(file, function (text, encoding) { showEncoding(encoding); load(text, file.name); });
  });
  $('sample').addEventListener('click', function () {
    $('source-b').value = 'pasted';
    $('list-b').value = SAMPLE_B;
    $('paste-b').classList.remove('hidden');
    load(SAMPLE, 'sample-emails.csv');
  });
  $('paste-toggle').addEventListener('click', function () { $('paste-wrap').classList.toggle('hidden'); });
  $('paste-go').addEventListener('click', function () {
    if (!$('paste').value.trim()) return;
    load($('paste').value, 'pasted.csv');
  });

  function syncSources() {
    var aPasted = $('source-a').value === 'pasted';
    var bPasted = $('source-b').value === 'pasted';
    $('paste-a').classList.toggle('hidden', !aPasted);
    $('paste-b').classList.toggle('hidden', !bPasted);
    $('column-a-wrap').classList.toggle('hidden', aPasted);
    $('column-b-wrap').classList.toggle('hidden', bPasted);
  }

  ['source-a', 'source-b'].forEach(function (id) {
    $(id).addEventListener('change', function () {
      syncSources();
      render();
    });
  });

  syncSources();
  ['column-a', 'column-b', 'ignore-case', 'collapse-spaces'].forEach(function (id) {
    $(id).addEventListener('change', render);
  });
  ['list-a', 'list-b'].forEach(function (id) {
    $(id).addEventListener('input', render);
  });

  $('download').addEventListener('click', function () {
    if (!state.output) return;
    var blob = new Blob(['\uFEFF' + state.output], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = state.fileName.replace(/\.(csv|txt)$/i, '') + '-compared.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });

  $('reset').addEventListener('click', function () {
    state.rows = null;
    state.output = null;
    $('file-section').classList.add('hidden');
    $('result').classList.add('hidden');
    $('paste').value = '';
    $('file').value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
})();
