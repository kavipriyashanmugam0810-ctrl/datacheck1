/* DataCheck reports: issues CSV, Excel report, summary CSV, session history. */
(function (root) {
  'use strict';
  var DC = root.DC = root.DC || {};

  /* Cells starting with = + - @ (or tab/CR) are prefixed with ' so spreadsheets never run them as formulas. */
  function safe(v) {
    var s = String(v == null ? '' : v);
    return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  }
  function csvCell(v) {
    var s = safe(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function buildCSV(rows) {
    return '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }

  function label(key) {
    var c = DC.validation.CATS.filter(function (x) { return x.key === key; })[0];
    return c ? c.label : key;
  }
  function issueRows(res) {
    var rows = [['Row', 'Column', 'Issue', 'Value', 'Detail']];
    res.issues.forEach(function (x) { rows.push([x.row, x.col, label(x.cat), x.value, x.detail]); });
    return rows;
  }
  function summaryRows(res) {
    var rows = [
      ['Metric', 'Value'],
      ['File', res.file], ['Worksheet', res.sheet || 'Not applicable'], ['Validated at', res.ranAt],
      ['Records checked', res.totalRows], ['Columns', res.totalCols],
      ['Valid records', res.validRecords], ['Invalid records', res.invalidRecords],
      ['Clean percentage', res.cleanPct + '%'], ['Grade', res.grade],
      ['Total issues', res.totalIssues], ['Missing values', res.missingCount], ['Duplicate records', res.duplicateRecords]
    ];
    DC.validation.CATS.forEach(function (c) {
      rows.push([c.label, res.checks[c.key] === false ? 'Check switched off' : res.counts[c.key]]);
    });
    return rows;
  }
  function baseName(res) { return String(res.file || 'datacheck').replace(/\.[^.]+$/, '').replace(/[^\w\-]+/g, '_') || 'datacheck'; }

  function download(name, parts, mime) {
    var blob = new Blob(parts, { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 1500);
  }

  function needResult() {
    if (DC.state.result) return DC.state.result;
    DC.ui.toast('Run a validation first. Reports are built from the latest results.', 'error');
    return null;
  }

  var R = DC.reports = {
    safe: safe, csvCell: csvCell, buildCSV: buildCSV, issueRows: issueRows, summaryRows: summaryRows,
    issuesCSV: function (res) { return buildCSV(issueRows(res)); },
    summaryCSV: function (res) { return buildCSV(summaryRows(res)); },

    downloadIssues: function () {
      var res = needResult(); if (!res) return;
      download(baseName(res) + '_issues.csv', [R.issuesCSV(res)], 'text/csv;charset=utf-8');
      DC.ui.toast('Issues CSV downloaded.', 'success');
    },
    downloadSummary: function () {
      var res = needResult(); if (!res) return;
      download(baseName(res) + '_summary.csv', [R.summaryCSV(res)], 'text/csv;charset=utf-8');
      DC.ui.toast('Summary CSV downloaded.', 'success');
    },
    downloadExcel: function () {
      var res = needResult(); if (!res) return;
      if (typeof root.XLSX === 'undefined') {
        DC.ui.toast('Excel support did not load, so the Excel report cannot be built. Check your internet connection and reload, or download the CSV reports instead.', 'error');
        return;
      }
      try {
        var X = root.XLSX, wb = X.utils.book_new();
        var s1 = X.utils.aoa_to_sheet(summaryRows(res));
        var s2 = X.utils.aoa_to_sheet(issueRows(res));
        s1['!cols'] = [{ wch: 26 }, { wch: 40 }];
        s2['!cols'] = [{ wch: 8 }, { wch: 22 }, { wch: 22 }, { wch: 30 }, { wch: 70 }];
        X.utils.book_append_sheet(wb, s1, 'Summary');
        X.utils.book_append_sheet(wb, s2, 'Issues');
        var out = X.write(wb, { bookType: 'xlsx', type: 'array' });
        download(baseName(res) + '_report.xlsx', [out], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        DC.ui.toast('Excel report downloaded.', 'success');
      } catch (e) {
        DC.ui.toast('The Excel report could not be built. Download the CSV reports instead.', 'error');
      }
    },

    record: function (res) {
      var h = DC.state.history;
      var entry = {
        id: res.fileId, name: res.file, sheet: res.sheet, when: res.ranAt, rows: res.totalRows,
        cleanPct: res.cleanPct, grade: res.grade, issues: res.totalIssues, invalid: res.invalidRecords
      };
      var idx = -1;
      h.forEach(function (x, i) { if (x.id === entry.id) idx = i; });
      if (idx >= 0) h.splice(idx, 1);
      h.unshift(entry);
    },
    clearHistory: function () { DC.state.history = []; },

    renderHistory: function (el) {
      var h = DC.state.history, util = DC.util;
      if (!h.length) {
        el.innerHTML = '<div class="empty"><div class="empty-art" aria-hidden="true"></div><h3>No validations in this session</h3><p>Each file you validate is listed here until you close this tab.</p></div>';
        return;
      }
      el.innerHTML = '<div class="table-wrap"><table class="data stack-sm"><thead><tr><th>File</th><th>When</th><th class="num">Records</th><th class="num">Clean</th><th>Grade</th><th class="num">Issues</th></tr></thead><tbody>' +
        h.map(function (x) {
          var d = new Date(x.when);
          return '<tr><td data-label="File">' + util.esc(x.name) + (x.sheet ? ' <span class="dim">(' + util.esc(x.sheet) + ')</span>' : '') + '</td><td data-label="When">' +
            util.esc(isNaN(d) ? '' : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</td><td data-label="Records" class="num">' + util.fmt(x.rows) +
            '</td><td data-label="Clean" class="num">' + util.esc(x.cleanPct) + '%</td><td data-label="Grade"><span class="grade grade-' + util.esc(String(x.grade).toLowerCase().replace(/\s/g, '')) + '">' + util.esc(x.grade) +
            '</span></td><td data-label="Issues" class="num">' + util.fmt(x.issues) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DC;
})(typeof window !== 'undefined' ? window : globalThis);
