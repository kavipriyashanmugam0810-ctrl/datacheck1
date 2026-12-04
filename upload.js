/* DataCheck upload: file intake, CSV/Excel parsing, sample data, file table and data preview. */
(function (root) {
  'use strict';
  var DC = root.DC = root.DC || {};
  var util = DC.util, V = DC.validation;
  var MAX = 25 * 1024 * 1024;

  var SAMPLE_CSV = [
    'customer_id,full_name,email,phone,signup_date,country,plan,order_ref,notes',
    '1001,Aisha Rahman,aisha.rahman@example.com,+60 12-345 6789,2024-01-15,Malaysia,Pro,ORD-1001,',
    '1002,Daniel Tan,daniel.tan@example,+60 3-2161 8899,15/02/2024,Malaysia,Starter,ORD-1002,',
    '1003,"Lee, Marcus",marcus.lee@example.com,+65 6123 4567,2024-02-30,Singapore,Pro,ORD-1003,',
    '1004,Priya Nair,priya.nair@@example.com,12345,2024-03-09,India,Team,ORD-1004,',
    '1004,Priya Nair,priya.nair@example.com,+91 98765 43210,2024-03-09,India,Team,ORD-1005,',
    '1006,"Sam ""Sammy"" Ortiz",sam.ortiz@example.com,+1 (415) 555-0132,03/14/2024,USA,Pro,ORD-1006,',
    '1007,,no-email-here,+44 20 7946 0958,2024-04-02,UK,Starter,ORD-1007,',
    '1008,Hana Kimura,hana.kimura@example.com,call me,31/04/2024,Japan,Pro,ORD-1008,',
    '1009,Omar Haddad,omar.haddad@example.com,+971 4 123 4567,2024-04-21,UAE,Team,ORD-1009,',
    '1010,Chloe Martin,chloe.martin@example.com,+33 1 23 45 67 89,2024-05-03,France,Starter,ord1010,',
    '1011,Ravi Kumar,ravi.kumar@example.com,+91 99887 76655,2024-05-18,India,Pro,ORD-1011,',
    '1012,Mei Ling,mei.ling@example.com,,2024-05-29,Malaysia,Starter,ORD-1012,',
    '1013,Tomas Novak,tomas.novak@example.com,+420 601 234 567,not a date,Czechia,Pro,ORD-1013,',
    '1014,Nina Petrova,nina.petrova@example.com,+7 495 123 4567,2024-06-11,Russia,Team,ORD-1014,',
    '1015,Lucas Silva,lucas.silva@example.com,+55 11 91234 5678,2024-06-25,Brazil,Starter,1015,',
    '1016,Fatima Zahra,fatima.zahra@example.com,+212 522 123 456,13/13/2024,Morocco,Pro,ORD-1016,',
    '1017,Jonas Berg,jonas.berg@example.com,+46 8 123 456 78,2024-07-14,Sweden,Team,ORD-1017,',
    '1018,Grace Okafor,grace.okafor@example.com,+234 803 123 4567,2024-07-30,Nigeria,Pro,ORD-1018,',
    '1019,Wei Zhang,wei.zhang@example.com,+86 10 1234 5678,2024-08-08,China,Starter,ORD 1019,',
    '1020,Isla Campbell,isla.campbell@example.com,+61 2 9876 5432,2024-08-19,Australia,Pro,ORD-1020,',
    '1021,Kofi Mensah,kofi.mensah@example.com,+233 24 123 4567,2024-09-01,Ghana,Team,ORD-1021,',
    '1022,Sofia Rossi,sofia.rossi@example.com,+39 06 1234 5678,2024-09-12,Italy,Starter,ORD-1022,',
    '1023,Ethan Brown,ethan.brown@example.com,+1 212 555 0187,2024-09-27,USA,Pro,ORD-1023,',
    '1024,Yara Haddad,yara.haddad@example.com,+961 1 234 567,2024-10-05,Lebanon,Team,ORD-1024,',
    '1025,Noah Fischer,noah.fischer@example.com,+49 30 1234567,2024-10-22,Germany,Pro,ORD-1025,',
    '1026,Amara Diallo,amara.diallo@example.com,+221 77 123 45 67,2024-11-04,Senegal,Starter,ORD-1026,',
    '1027,Hugo Laurent,hugo.laurent@example.com,+33 6 12 34 56 78,2024-11-19,France,Pro,ORD-1027,',
    '1002,Daniel Tan,daniel.tan@example,+60 3-2161 8899,15/02/2024,Malaysia,Starter,ORD-1002,'
  ].join('\n');

  function nextId() { DC.state.seq++; return 'f' + DC.state.seq; }
  function extOf(name) { var m = /\.([a-z0-9]+)$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; }

  function readText(file) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result)); };
      r.onerror = function () { rej(new Error('"' + file.name + '" could not be read. Check that it still exists and try again.')); };
      r.readAsText(file);
    });
  }
  function readBuffer(file) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(r.result); };
      r.onerror = function () { rej(new Error('"' + file.name + '" could not be read. Check that it still exists and try again.')); };
      r.readAsArrayBuffer(file);
    });
  }

  function sheetToRows(ws) {
    return root.XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: false, dateNF: 'yyyy-mm-dd' });
  }
  function rowsHaveData(rows) {
    return rows.some(function (r) { return r.some(function (c) { return String(c == null ? '' : c).trim() !== ''; }); });
  }

  function applyDataset(f, ds) {
    f.headers = ds.headers; f.rows = ds.rows;
    f.dupCols = V.defaultDupCols(ds.headers);
  }

  function setSheet(id, sheet) {
    var f = DC.files.get(id);
    if (!f || !f.wb) return false;
    var rows = sheetToRows(f.wb.Sheets[sheet]);
    if (!rowsHaveData(rows)) {
      DC.ui.toast('Worksheet "' + sheet + '" is empty. Pick another worksheet.', 'error');
      return false;
    }
    f.sheet = sheet;
    applyDataset(f, V.buildDataset(rows));
    DC.state.result = DC.state.result && DC.state.result.fileId === id ? null : DC.state.result;
    return true;
  }

  /* Parse one browser File into a file record. Throws Error with a friendly message. */
  function parseFile(file) {
    var ext = extOf(file.name);
    if (['csv', 'xlsx', 'xls'].indexOf(ext) < 0) {
      return Promise.reject(new Error('"' + file.name + '" is not a CSV or Excel file. Save it as .csv, .xlsx or .xls and try again.'));
    }
    if (file.size > MAX) {
      return Promise.reject(new Error('"' + file.name + '" is ' + util.bytes(file.size) + ', over the 25 MB limit. Split it into smaller files and try again.'));
    }
    var rec = { id: nextId(), name: file.name, type: ext.toUpperCase(), size: file.size, sheets: [], sheet: '', wb: null };
    if (ext === 'csv') {
      return readText(file).then(function (text) {
        var rows = V.parseCSV(text);
        if (!rows.length) throw new Error('"' + file.name + '" is empty. Add a header row and some data, then try again.');
        applyDataset(rec, V.buildDataset(rows));
        rec.delimiter = V.detectDelimiter(text);
        return rec;
      });
    }
    if (typeof root.XLSX === 'undefined') {
      return Promise.reject(new Error('Excel support did not load, so "' + file.name + '" cannot be read. Check your internet connection and reload, or save the file as CSV.'));
    }
    return readBuffer(file).then(function (buf) {
      var wb;
      try { wb = root.XLSX.read(buf, { type: 'array', cellDates: true }); }
      catch (e) { throw new Error('"' + file.name + '" could not be opened. It may be damaged or password protected. Re-save it and try again.'); }
      rec.wb = wb; rec.sheets = wb.SheetNames.slice();
      var chosen = null, rows = null;
      for (var i = 0; i < rec.sheets.length; i++) {
        var r = sheetToRows(wb.Sheets[rec.sheets[i]]);
        if (rowsHaveData(r)) { chosen = rec.sheets[i]; rows = r; break; }
      }
      if (!chosen) throw new Error('"' + file.name + '" has no data in any worksheet. Add a header row and some data, then try again.');
      rec.sheet = chosen;
      applyDataset(rec, V.buildDataset(rows));
      return rec;
    });
  }

  /* Adds files, shows an error toast per failure. Resolves with the records added. */
  function addFiles(fileList) {
    var list = Array.prototype.slice.call(fileList || []);
    var added = [];
    var chain = Promise.resolve();
    var done = list.length ? DC.ui.busy('Reading files\u2026') : function () {};
    list.forEach(function (f) {
      chain = chain.then(function () { return parseFile(f); }).then(function (rec) {
        DC.state.files.push(rec); added.push(rec);
      }, function (err) { DC.ui.toast(err.message, 'error'); });
    });
    return chain.then(function () {
      done();
      if (added.length) DC.state.currentId = added[added.length - 1].id;
      return added;
    });
  }

  function loadSample() {
    var rows = V.parseCSV(SAMPLE_CSV);
    var rec = { id: nextId(), name: 'sample-customers.csv', type: 'CSV', size: SAMPLE_CSV.length, sheets: [], sheet: '', wb: null, delimiter: ',' };
    applyDataset(rec, V.buildDataset(rows));
    DC.state.files.push(rec);
    DC.state.currentId = rec.id;
    return rec;
  }

  DC.files = {
    MAX: MAX, SAMPLE_CSV: SAMPLE_CSV,
    get: function (id) { return DC.state.files.filter(function (f) { return f.id === id; })[0] || null; },
    current: function () { return DC.files.get(DC.state.currentId); },
    parseFile: parseFile, addFiles: addFiles, loadSample: loadSample, setSheet: setSheet,
    use: function (id) { if (DC.files.get(id)) DC.state.currentId = id; },
    remove: function (id) {
      DC.state.files = DC.state.files.filter(function (f) { return f.id !== id; });
      if (DC.state.currentId === id) {
        DC.state.currentId = DC.state.files.length ? DC.state.files[DC.state.files.length - 1].id : null;
      }
    },
    clearAll: function () { DC.state.files = []; DC.state.currentId = null; },

    renderTable: function (el) {
      var files = DC.state.files;
      if (!files.length) {
        el.innerHTML = '<div class="empty"><div class="empty-art" aria-hidden="true"></div><h3>No files yet</h3>' +
          '<p>Drop a CSV or Excel file above, or try the sample data to see how DataCheck works.</p></div>';
        return;
      }
      var rows = files.map(function (f) {
        var cur = f.id === DC.state.currentId;
        return '<tr' + (cur ? ' class="is-current"' : '') + '><td data-label="Name"><span class="file-name">' + util.esc(f.name) + '</span>' +
          (cur ? ' <span class="badge">In use</span>' : '') + '</td>' +
          '<td data-label="Type">' + util.esc(f.type) + '</td>' +
          '<td data-label="Size" class="num">' + util.esc(util.bytes(f.size)) + '</td>' +
          '<td data-label="Rows \u00d7 columns" class="num">' + util.fmt(f.rows.length) + ' \u00d7 ' + util.fmt(f.headers.length) + '</td>' +
          '<td data-label="Sheets" class="num">' + (f.sheets.length ? util.fmt(f.sheets.length) : '\u2014') + '</td>' +
          '<td class="actions"><button type="button" class="btn btn-small" data-act="use-file" data-id="' + util.esc(f.id) + '"' + (cur ? ' aria-pressed="true"' : '') + '>Use</button> ' +
          '<button type="button" class="btn btn-small btn-quiet" data-act="remove-file" data-id="' + util.esc(f.id) + '" aria-label="Remove ' + util.esc(f.name) + '">Remove</button></td></tr>';
      }).join('');
      el.innerHTML = '<div class="table-wrap"><table class="data stack-sm"><thead><tr><th>Name</th><th>Type</th><th class="num">Size</th><th class="num">Rows \u00d7 columns</th><th class="num">Sheets</th><th><span class="sr">Actions</span></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    },

    renderPreview: function (el) {
      var f = DC.files.current();
      if (!f) {
        el.innerHTML = '<div class="empty"><div class="empty-art" aria-hidden="true"></div><h3>Nothing to preview yet</h3><p>Add a file first, then come back to see its rows and columns.</p>' +
          '<button type="button" class="btn btn-primary" data-act="goto" data-to="upload">Go to upload</button></div>';
        return;
      }
      var n = DC.view.pvRows;
      var opts = [10, 25, 50, 100].map(function (k) { return '<option value="' + k + '"' + (k === n ? ' selected' : '') + '>' + k + ' rows</option>'; }).join('');
      var fileOpts = DC.state.files.map(function (x) { return '<option value="' + util.esc(x.id) + '"' + (x.id === f.id ? ' selected' : '') + '>' + util.esc(x.name) + '</option>'; }).join('');
      var sheetSel = f.sheets.length > 1 ? '<label class="field"><span>Worksheet</span><select id="pvSheet" data-sheet-select>' +
        f.sheets.map(function (s) { return '<option' + (s === f.sheet ? ' selected' : '') + '>' + util.esc(s) + '</option>'; }).join('') + '</select></label>' : '';
      var shown = f.rows.slice(0, n);
      var head = '<th class="rownum">Row</th>' + f.headers.map(function (h) { return '<th>' + util.esc(h) + '</th>'; }).join('');
      var body = shown.map(function (r, i) {
        return '<tr><td class="rownum num">' + (i + 2) + '</td>' + r.map(function (c) { return '<td>' + (String(c).trim() === '' ? '<span class="dim">\u2014</span>' : util.esc(c)) + '</td>'; }).join('') + '</tr>';
      }).join('');
      el.innerHTML =
        '<div class="toolbar"><label class="field"><span>File</span><select id="pvFile">' + fileOpts + '</select></label>' + sheetSel +
        '<label class="field"><span>Show</span><select id="pvRows">' + opts + '</select></label></div>' +
        '<div class="chips"><span class="chip"><strong>' + util.fmt(f.rows.length) + '</strong> rows</span><span class="chip"><strong>' + util.fmt(f.headers.length) +
        '</strong> columns</span><span class="chip">Showing <strong>' + util.fmt(shown.length) + '</strong> of ' + util.fmt(f.rows.length) + '</span>' +
        '<span class="chip">Row 1 is the header</span></div>' +
        (f.rows.length ? '<div class="table-wrap"><table class="data" id="pvTable"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' :
          '<div class="empty"><h3>This file has a header but no rows</h3><p>Add data below the first row and upload it again.</p></div>') +
        '<div class="step-actions"><button type="button" class="btn btn-primary" data-act="goto" data-to="validate" id="pvNext">Continue to validate</button></div>';
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DC;
})(typeof window !== 'undefined' ? window : globalThis);
