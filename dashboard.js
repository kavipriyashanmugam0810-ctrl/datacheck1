/* DataCheck dashboard: tiles, donut, category bars, activity. Shows the latest validation only. */
(function (root) {
  'use strict';
  var DC = root.DC = root.DC || {};
  var util = DC.util;

  function tile(cls, label, value, note, i) {
    return '<div class="tile tile-' + cls + '" style="--i:' + i + '"><div class="tile-label">' + util.esc(label) + '</div>' +
      '<div class="tile-value">' + util.esc(value) + '</div><div class="tile-note">' + util.esc(note) + '</div></div>';
  }

  function donut(res) {
    var C = 2 * Math.PI * 54;
    var has = !!res;
    var pct = has ? res.cleanPct : 0;
    var dash = (Math.max(0, Math.min(100, pct)) / 100) * C;
    return '<svg class="donut" viewBox="0 0 140 140" role="img" aria-label="' + (has ? 'Clean records: ' + pct + ' percent' : 'No validation yet') + '">' +
      '<defs><linearGradient id="donutGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)"/></linearGradient></defs>' +
      '<circle class="donut-track" cx="70" cy="70" r="54" fill="none" stroke-width="14"/>' +
      (has && dash > 0 ? '<circle class="donut-arc" cx="70" cy="70" r="54" fill="none" stroke="url(#donutGrad)" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + dash.toFixed(2) + ' ' + C.toFixed(2) + '" transform="rotate(-90 70 70)"/>' : '') +
      '<text class="donut-num" x="70" y="72" text-anchor="middle" dominant-baseline="middle">' + (has ? util.esc(pct) + '%' : '\u2014') + '</text>' +
      '<text class="donut-sub" x="70" y="96" text-anchor="middle">clean</text></svg>';
  }

  DC.dashboard = {
    donut: donut,
    render: function () {
      var res = DC.state.result;
      var hist = DC.state.history;
      var cur = DC.files.current();

      util.byId('dashContinue').hidden = !cur;
      var showing = util.byId('dashShowing');
      showing.textContent = res ? 'Showing the latest validation: ' + res.file + (res.sheet ? ' (' + res.sheet + ')' : '') : 'No validation yet. Check a file to see results here.';

      var dash = '\u2014';
      util.byId('dashTiles').innerHTML =
        tile('files', 'Files processed', util.fmt(hist.length), 'This session', 0) +
        tile('records', 'Records checked', res ? util.fmt(res.totalRows) : dash, 'Latest file', 1) +
        tile('valid', 'Valid', res ? util.fmt(res.validRecords) : dash, 'Records with no issues', 2) +
        tile('invalid', 'Invalid', res ? util.fmt(res.invalidRecords) : dash, 'Records with an issue', 3) +
        tile('missing', 'Missing values', res ? util.fmt(res.missingCount) : dash, 'Empty cells', 4) +
        tile('dupes', 'Duplicate records', res ? util.fmt(res.duplicateRecords) : dash, 'Repeated rows or values', 5);

      var q = util.byId('dashQuality');
      if (!res) {
        q.innerHTML = '<h3>Record quality</h3><div class="quality"><div class="donut-wrap">' + donut(null) + '</div><div class="quality-text"><p class="muted">Your clean percentage and grade appear here after your first validation.</p></div></div>';
      } else {
        var text = res.totalRows ? util.fmt(res.validRecords) + ' of ' + util.fmt(res.totalRows) + ' records are clean. ' + util.fmt(res.invalidRecords) + ' need attention.' : 'This file has no data rows to check.';
        var big = res.biggest ? '<p class="biggest">Biggest problem: <strong>' + util.esc(res.biggest.label) + '</strong> (' + util.fmt(res.biggest.count) + ' issue' + (res.biggest.count === 1 ? '' : 's') + ')</p>' : '<p class="biggest">No problems found.</p>';
        var tip = (res.biggest && res.biggest.key === 'dupValue') ? '<p class="tip"><strong>Tip:</strong> some columns are meant to repeat, such as country or plan. Untick them under \u201cDuplicate values\u201d on the Validate screen, then run validation again.</p>' : '';
        q.innerHTML = '<h3>Record quality</h3><div class="quality"><div class="donut-wrap">' + donut(res) + '</div><div class="quality-text">' +
          '<span class="grade grade-' + util.esc(res.grade.toLowerCase().replace(/\s/g, '')) + '" id="dashGrade">' + util.esc(res.grade) + '</span>' +
          '<p class="quality-line" id="dashQualityLine">' + util.esc(text) + '</p>' + big + tip + '</div></div>';
      }

      var bars = util.byId('dashBars');
      if (!res) {
        bars.innerHTML = '<h3>Issues by category</h3><div class="empty empty-small"><p>Category bars show up once a file has been checked.</p></div>';
      } else {
        var max = 0;
        DC.validation.CATS.forEach(function (c) { if (res.counts[c.key] > max) max = res.counts[c.key]; });
        bars.innerHTML = '<h3>Issues by category</h3><ul class="bars">' + DC.validation.CATS.map(function (c) {
          var off = res.checks[c.key] === false, n = res.counts[c.key];
          var w = max ? Math.max(n ? 3 : 0, Math.round((n / max) * 100)) : 0;
          return '<li class="bar-row' + (off ? ' is-off' : '') + '"><span class="bar-label">' + util.esc(c.label) + '</span>' +
            '<span class="bar-track"><span class="bar-fill bar-' + c.key + '" style="width:' + w + '%"></span></span>' +
            '<span class="bar-n num">' + (off ? 'Off' : util.fmt(n)) + '</span></li>';
        }).join('') + '</ul>';
      }

      var act = util.byId('dashActivity');
      if (!hist.length) {
        act.innerHTML = '<h3>Recent activity</h3><div class="empty empty-small"><p>Files you validate will be listed here.</p></div>';
      } else {
        act.innerHTML = '<h3>Recent activity</h3><ul class="activity">' + hist.slice(0, 5).map(function (x) {
          var d = new Date(x.when);
          return '<li><span class="act-dot grade-dot-' + util.esc(String(x.grade).toLowerCase().replace(/\s/g, '')) + '"></span><span class="act-main"><strong>' + util.esc(x.name) + '</strong>' +
            '<span class="dim"> ' + util.fmt(x.rows) + ' rows, ' + util.esc(x.cleanPct) + '% clean</span></span><span class="act-time dim">' +
            util.esc(isNaN(d) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) + '</span></li>';
        }).join('') + '</ul>';
      }
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DC;
})(typeof window !== 'undefined' ? window : globalThis);
