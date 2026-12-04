/* DataCheck validation: CSV parser, header cleanup and every validation rule. */
(function (root) {
  'use strict';
  var DC = root.DC = root.DC || {};

  var CATS = [
    { key: 'missing', label: 'Missing value', check: 'Missing values', hint: 'Cells with no value.' },
    { key: 'dupRow', label: 'Duplicate row', check: 'Duplicate rows', hint: 'Rows that repeat every value of an earlier row.' },
    { key: 'dupValue', label: 'Duplicate value', check: 'Duplicate values in chosen columns', hint: 'Repeated values in the columns you tick below.' },
    { key: 'email', label: 'Invalid email', check: 'Invalid emails', hint: 'Looks at columns with email in the name.' },
    { key: 'phone', label: 'Invalid phone', check: 'Invalid phone numbers', hint: 'Looks at columns named like phone. Needs 7 to 15 digits.' },
    { key: 'date', label: 'Invalid date', check: 'Invalid dates', hint: 'Accepts YYYY-MM-DD, DD/MM/YYYY and MM/DD/YYYY.' },
    { key: 'emptyCol', label: 'Empty column', check: 'Empty columns', hint: 'Columns with no values at all.' },
    { key: 'format', label: 'Inconsistent format', check: 'Inconsistent formats', hint: 'Values shaped differently from most of their column.' }
  ];

  /* ---------- CSV parsing ---------- */
  function detectDelimiter(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var cands = [',', ';', '\t', '|'];
    var best = ',', bestScore = 0;
    cands.forEach(function (d) {
      var counts = [], count = 0, inQ = false, lines = 0, seen = false, i, c;
      for (i = 0; i < text.length && lines < 20; i++) {
        c = text[i];
        if (c === '"') { inQ = !inQ; seen = true; continue; }
        if (inQ) continue;
        if (c === d) { count++; seen = true; }
        else if (c === '\n' || c === '\r') {
          if (c === '\r' && text[i + 1] === '\n') i++;
          if (seen) { counts.push(count); lines++; }
          count = 0; seen = false;
        } else seen = true;
      }
      if (seen && lines < 20) counts.push(count);
      if (!counts.length || !counts[0]) return;
      var first = counts[0];
      var same = counts.filter(function (n) { return n === first; }).length;
      var score = same * 1000 + first;
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return best;
  }

  function parseCSV(text, delim) {
    text = String(text == null ? '' : text);
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    delim = delim || detectDelimiter(text);
    var rows = [], row = [], field = '', inQ = false, i = 0, n = text.length, c;
    while (i < n) {
      c = text[i];
      if (inQ) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"' && field === '') { inQ = true; i++; continue; }
      if (c === delim) { row.push(field); field = ''; i++; continue; }
      if (c === '\r' || c === '\n') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = ''; rows.push(row); row = []; i++; continue;
      }
      field += c; i++;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return !(r.length === 1 && String(r[0]).trim() === ''); });
  }

  function fixHeaders(headers) {
    var seen = {}, out = [];
    headers.forEach(function (h, i) {
      var name = String(h == null ? '' : h).trim();
      if (!name) name = 'Column ' + (i + 1);
      var base = name, k = 2;
      while (seen[name.toLowerCase()]) { name = base + ' (' + k + ')'; k++; }
      seen[name.toLowerCase()] = true;
      out.push(name);
    });
    return out;
  }

  /* rows2d: array of arrays, first row = header. Returns {headers, rows}. */
  function buildDataset(rows2d) {
    var width = 0;
    rows2d.forEach(function (r) { if (r.length > width) width = r.length; });
    var head = rows2d[0] ? rows2d[0].slice() : [];
    while (head.length < width) head.push('');
    var headers = fixHeaders(head);
    var rows = [];
    for (var i = 1; i < rows2d.length; i++) {
      var r = rows2d[i].map(function (v) { return v == null ? '' : String(v); });
      while (r.length < width) r.push('');
      rows.push(r);
    }
    return { headers: headers, rows: rows };
  }

  /* ---------- Column detection ---------- */
  function tokens(h) {
    return String(h).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  }
  var DATE_WORDS = { dob: 1, birth: 1, birthday: 1, created: 1, updated: 1, expiry: 1, expires: 1, joined: 1, signup: 1, timestamp: 0 };
  var NOT_DATE = /(candidate|update|validate|mandate|consolidate|accommodate)$/;
  function isEmailCol(h) { return /e[-_ ]?mail/i.test(h); }
  function isPhoneCol(h) {
    if (/phone|mobile|telephone/i.test(h)) return true;
    return tokens(h).some(function (t) { return t === 'tel' || t === 'cell' || t === 'fax' || t === 'whatsapp'; });
  }
  function isDateCol(h) {
    return tokens(h).some(function (t) {
      if (DATE_WORDS[t]) return true;
      return /date$/.test(t) && !NOT_DATE.test(t);
    });
  }
  function defaultDupCols(headers) {
    var out = [];
    headers.forEach(function (h, i) {
      var t = tokens(h);
      var hit = t.some(function (x) { return x === 'id' || x === 'uuid' || x === 'email' || x === 'sku' || x === 'code' || x === 'ref' || x === 'reference' || x === 'key'; }) || isEmailCol(h);
      if (hit) out.push(i);
    });
    return out;
  }

  /* ---------- Value rules ---------- */
  function isBlank(v) { return v == null || String(v).trim() === ''; }

  function checkEmail(v) {
    var s = String(v).trim();
    if (/\s/.test(s)) return 'Contains spaces';
    if ((s.match(/@/g) || []).length !== 1) return (s.indexOf('@') < 0) ? 'Missing the @ sign' : 'Has more than one @ sign';
    var p = s.split('@'), local = p[0], domain = p[1];
    if (!local) return 'Nothing before the @ sign';
    if (!domain) return 'Nothing after the @ sign';
    if (/\.\./.test(s) || local[0] === '.' || local[local.length - 1] === '.') return 'Has a misplaced dot';
    if (!/^[A-Za-z0-9._%+'\-]+$/.test(local)) return 'Contains characters that are not allowed';
    if (!/^(?:[A-Za-z0-9](?:[A-Za-z0-9\-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(domain)) return 'Domain looks incomplete, for example name@example.com';
    return null;
  }

  function checkPhone(v) {
    var s = String(v).trim();
    if (/[^0-9+()\-.\s]/.test(s)) return 'Contains letters or symbols';
    if (s.indexOf('+') > 0 || (s.match(/\+/g) || []).length > 1) return 'A plus sign can only start the number';
    var d = s.replace(/\D/g, '').length;
    if (d < 7 || d > 15) return 'Has ' + d + ' digit' + (d === 1 ? '' : 's') + '; expected 7 to 15';
    return null;
  }

  function realDate(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || y < 1) return false;
    var leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    var dim = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return d <= dim[m - 1];
  }
  function checkDate(v) {
    var s = String(v).trim(), m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) {
      return realDate(+m[1], +m[2], +m[3]) ? null : 'Not a real calendar date';
    }
    if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))) {
      var a = +m[1], b = +m[2], y = +m[3];
      return (realDate(y, b, a) || realDate(y, a, b)) ? null : 'Not a real calendar date';
    }
    return 'Use YYYY-MM-DD, DD/MM/YYYY or MM/DD/YYYY';
  }

  function pattern(v) {
    var out = '', last = '', ch, cls;
    v = String(v).trim();
    for (var i = 0; i < v.length; i++) {
      ch = v[i];
      if (/[0-9]/.test(ch)) cls = '9';
      else if (/[A-Z]/.test(ch)) cls = 'A';
      else if (/[a-z]/.test(ch)) cls = 'a';
      else if (/\s/.test(ch)) cls = ' ';
      else cls = ch;
      if (cls === last && (cls === '9' || cls === 'A' || cls === 'a' || cls === ' ')) continue;
      out += cls; last = cls;
    }
    return out;
  }

  function grade(pct) {
    if (pct >= 95) return 'Excellent';
    if (pct >= 80) return 'Good';
    if (pct >= 50) return 'Fair';
    return 'Poor';
  }
  function cleanPercent(valid, total, invalid) {
    if (!total) return 0;
    var p = Math.round((valid / total) * 1000) / 10;
    if (invalid > 0 && p >= 100) p = 99.9;
    if (valid > 0 && p <= 0) p = 0.1;
    return p;
  }

  function clip(v) { v = String(v); return v.length > 200 ? v.slice(0, 197) + '...' : v; }

  /* ---------- Main validation ---------- */
  function validate(ds, opts) {
    opts = opts || {};
    var checks = opts.checks || {};
    var on = function (k) { return checks[k] !== false; };
    var headers = ds.headers, rows = ds.rows, ncol = headers.length;
    var issues = [];
    function add(rowIdx, colIdx, cat, value, detail) {
      issues.push({
        row: rowIdx < 0 ? 1 : rowIdx + 2,
        colIdx: colIdx,
        col: colIdx < 0 ? 'All columns' : headers[colIdx],
        cat: cat, value: clip(value), detail: detail
      });
    }

    var emptyCols = {};
    headers.forEach(function (h, j) {
      var any = false;
      for (var i = 0; i < rows.length; i++) { if (!isBlank(rows[i][j])) { any = true; break; } }
      if (!any) emptyCols[j] = true;
    });

    if (on('emptyCol') && rows.length) {
      headers.forEach(function (h, j) {
        if (emptyCols[j]) add(-1, j, 'emptyCol', '', 'Every cell in this column is empty. Remove the column or fill it in.');
      });
    }

    if (on('missing')) {
      for (var i = 0; i < rows.length; i++) {
        for (var j = 0; j < ncol; j++) {
          if (isBlank(rows[i][j]) && !(on('emptyCol') && emptyCols[j])) {
            add(i, j, 'missing', '', 'This cell is empty. Fill it in or confirm it can stay blank.');
          }
        }
      }
    }

    if (on('dupRow')) {
      var seenRows = {};
      rows.forEach(function (r, i) {
        if (r.every(isBlank)) return;
        var key = r.map(function (c) { return String(c).trim(); }).join('\u0001');
        if (seenRows[key] !== undefined) {
          var preview = r.filter(function (c) { return !isBlank(c); }).slice(0, 3).join(' | ');
          add(i, -1, 'dupRow', preview, 'Same as row ' + (seenRows[key] + 2) + '. Remove one copy.');
        } else seenRows[key] = i;
      });
    }

    if (on('dupValue')) {
      var dupCols = opts.dupCols || [];
      dupCols.forEach(function (j) {
        if (j < 0 || j >= ncol) return;
        var seen = {};
        rows.forEach(function (r, i) {
          if (isBlank(r[j])) return;
          var key = String(r[j]).trim().toLowerCase();
          if (seen[key] !== undefined) add(i, j, 'dupValue', r[j], 'Also used in row ' + (seen[key] + 2) + '. Each value should appear once.');
          else seen[key] = i;
        });
      });
    }

    var flagged = {};
    headers.forEach(function (h, j) {
      var rule = null, cat = null;
      if (on('email') && isEmailCol(h)) { rule = checkEmail; cat = 'email'; }
      else if (on('phone') && isPhoneCol(h)) { rule = checkPhone; cat = 'phone'; }
      else if (on('date') && isDateCol(h)) { rule = checkDate; cat = 'date'; }
      if (rule) {
        rows.forEach(function (r, i) {
          if (isBlank(r[j])) return;
          var msg = rule(r[j]);
          if (msg) { add(i, j, cat, r[j], msg); flagged[i + ':' + j] = true; }
        });
      }
    });

    if (on('format')) {
      headers.forEach(function (h, j) {
        if (emptyCols[j] || isEmailCol(h)) return;
        var vals = [];
        rows.forEach(function (r, i) { if (!isBlank(r[j]) && !flagged[i + ':' + j]) vals.push({ i: i, v: r[j], p: pattern(r[j]) }); });
        if (vals.length < 5) return;
        var counts = {}, dom = null, domN = 0;
        vals.forEach(function (x) { counts[x.p] = (counts[x.p] || 0) + 1; });
        Object.keys(counts).forEach(function (p) { if (counts[p] > domN) { domN = counts[p]; dom = p; } });
        if (domN === vals.length || domN / vals.length < 0.7 || !/9/.test(dom)) return;
        var pct = Math.round((domN / vals.length) * 100);
        vals.forEach(function (x) {
          if (x.p !== dom) add(x.i, j, 'format', x.v, 'Shaped like "' + x.p + '" but ' + pct + '% of this column looks like "' + dom + '".');
        });
      });
    }

    issues.sort(function (a, b) { return a.row - b.row || a.colIdx - b.colIdx; });

    var counts = {}, invalidRows = {}, dupRows = {};
    CATS.forEach(function (c) { counts[c.key] = 0; });
    issues.forEach(function (x) {
      counts[x.cat]++;
      if (x.row >= 2) invalidRows[x.row] = true;
      if (x.cat === 'dupRow' || x.cat === 'dupValue') dupRows[x.row] = true;
    });
    var total = rows.length;
    var invalid = Object.keys(invalidRows).length;
    var valid = total - invalid;
    var pct = cleanPercent(valid, total, invalid);
    var biggest = null;
    CATS.forEach(function (c) {
      if (counts[c.key] > 0 && (!biggest || counts[c.key] > biggest.count)) biggest = { key: c.key, label: c.label, count: counts[c.key] };
    });
    return {
      file: opts.file || '', sheet: opts.sheet || '', ranAt: new Date().toISOString(),
      headers: headers, totalRows: total, totalCols: ncol,
      issues: issues, counts: counts, totalIssues: issues.length,
      invalidRecords: invalid, validRecords: valid,
      missingCount: counts.missing, duplicateRecords: Object.keys(dupRows).length,
      cleanPct: pct, grade: total ? grade((valid / total) * 100) : 'No data',
      biggest: biggest, checks: JSON.parse(JSON.stringify(checks)),
      dupColNames: (opts.dupCols || []).map(function (j) { return headers[j]; }).filter(Boolean)
    };
  }

  DC.validation = {
    CATS: CATS, detectDelimiter: detectDelimiter, parseCSV: parseCSV, fixHeaders: fixHeaders,
    buildDataset: buildDataset, defaultDupCols: defaultDupCols, validate: validate,
    checkEmail: checkEmail, checkPhone: checkPhone, checkDate: checkDate, pattern: pattern,
    grade: grade, cleanPercent: cleanPercent, isEmailCol: isEmailCol, isPhoneCol: isPhoneCol, isDateCol: isDateCol
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DC;
})(typeof window !== 'undefined' ? window : globalThis);
