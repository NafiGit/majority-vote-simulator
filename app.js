(function () {
  'use strict';

  var SEED = 20261217;
  var N = 10000;
  var MAX_VOTES = 5;
  var CHART_MAX = 20; // percent, fixed axis

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Pre-draw the random numbers once so slider moves change thresholds, not the noise.
  var rng = mulberry32(SEED);
  var uSys = new Float64Array(N);
  var uVote = new Float64Array(N * MAX_VOTES);
  for (var i = 0; i < N; i++) {
    uSys[i] = rng();
    for (var k = 0; k < MAX_VOTES; k++) uVote[i * MAX_VOTES + k] = rng();
  }

  var $ = function (id) { return document.getElementById(id); };
  var sysEl = $('sys'), errEl = $('err'), votesEl = $('votes');

  function pct(x, d) { return (x * 100).toFixed(d === undefined ? 2 : d) + '%'; }

  function state() {
    var p = parseFloat(errEl.value) / 100;
    var s = parseFloat(sysEl.value) / 100;
    if (s > p) { s = p; sysEl.value = (s * 100).toString(); }
    var v = parseInt(votesEl.value, 10);
    var r = s >= 1 ? 0 : (p - s) / (1 - s); // random-error rate for non-systematic items
    return { p: p, s: s, v: v, r: r };
  }

  function simulate(st) {
    var single = 0, voted = 0, calls = 0;
    var need = (st.v + 1) / 2;
    for (var i = 0; i < N; i++) {
      var sysItem = uSys[i] < st.s;
      var wrongVotes = 0, firstWrong = false;
      for (var k = 0; k < st.v; k++) {
        var w = sysItem || uVote[i * MAX_VOTES + k] < st.r;
        if (k === 0) firstWrong = w;
        if (w) wrongVotes++;
      }
      if (firstWrong) single++;
      if (wrongVotes >= need) voted++;
      if (st.v === 3) {
        var a = sysItem || uVote[i * MAX_VOTES] < st.r;
        var b = sysItem || uVote[i * MAX_VOTES + 1] < st.r;
        calls += (a === b) ? 2 : 3;
      } else {
        calls += st.v;
      }
    }
    return { single: single / N, voted: voted / N, calls: calls / N, singleN: single, votedN: voted };
  }

  function binom(n, k) {
    var c = 1;
    for (var i = 1; i <= k; i++) c = c * (n - k + i) / i;
    return c;
  }
  function majorityFail(p, n) {
    var tot = 0;
    for (var k = (n + 1) / 2; k <= n; k++) tot += binom(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
    return tot;
  }

  function renderChart(single, voted, floor) {
    var items = [
      { cls: 'single', label: '1 call', val: single },
      { cls: 'voted', label: 'Voted', val: voted },
      { cls: 'floor', label: 'Floor', val: floor }
    ];
    var chart = $('chart');
    if (!chart.firstChild) {
      var labels = document.createElement('div');
      labels.className = 'chart-labels';
      items.forEach(function (it) {
        var col = document.createElement('div');
        col.className = 'bar-col';
        col.innerHTML = '<div class="bar-val"></div><div class="bar ' + it.cls + '"></div>';
        chart.appendChild(col);
        var l = document.createElement('span');
        l.textContent = it.label;
        labels.appendChild(l);
      });
      chart.parentNode.insertBefore(labels, chart.nextSibling);
    }
    var cols = chart.children;
    items.forEach(function (it, i) {
      var h = Math.min(100, (it.val * 100) / CHART_MAX * 100);
      cols[i].querySelector('.bar-val').textContent = pct(it.val, 1);
      // reserve room for the value label above the bar
      cols[i].querySelector('.bar').style.height = 'calc((100% - 28px) * ' + (h / 100) + ')';
    });
    chart.setAttribute('aria-label', 'Error rates. 1 call: ' + pct(single, 1) + '. Voted: ' + pct(voted, 1) + '. Floor: ' + pct(floor, 1) + '.');
  }

  function update() {
    var st = state();
    $('sys-out').textContent = pct(st.s, 1);
    $('err-out').textContent = pct(st.p, 1);
    var res = simulate(st);

    $('r-single').textContent = pct(res.single);
    $('r-voted').textContent = pct(res.voted);
    $('r-floor').textContent = pct(st.s);
    $('r-calls').textContent = res.calls.toFixed(2);
    $('r-calls-note').textContent = st.v === 3 ? 'with early stopping' : (st.v === 5 ? 'always all 5 votes' : 'one call each');
    $('r-cost').textContent = res.calls.toFixed(2) + 'x';
    var fixed = res.singleN - res.votedN;
    $('r-fixed').textContent = fixed.toLocaleString('en-US');
    $('r-explain').textContent = st.v === 1
      ? 'With one vote there is nothing to outvote, so voted error equals single-call error.'
      : 'Voting removes the random errors but cannot touch the ' + pct(st.s, 1) + ' of items that are wrong on every call. Voted error cannot drop below that floor.';

    renderChart(res.single, res.voted, st.s);

    var p = st.p;
    $('formula-3').textContent = 'P(3 votes fail) = 3p\u00B2(1 \u2212 p) + p\u00B3 = 3 \u00D7 ' + (p * p).toFixed(4) +
      ' \u00D7 ' + (1 - p).toFixed(3) + ' + ' + (p * p * p).toFixed(5) + ' = ' + pct(majorityFail(p, 3)) +
      '   (p = ' + pct(p, 1) + ')';
    $('formula-sel').textContent = st.v === 1
      ? 'Selected: 1 vote. P(fail) = p = ' + pct(p)
      : 'Selected: ' + st.v + ' votes. P(majority fails) = sum of C(' + st.v + ',k) p^k (1 \u2212 p)^(' + st.v + '\u2212k) for k \u2265 ' + (st.v + 1) / 2 + ' = ' + pct(majorityFail(p, st.v)) +
      '. Simulated with the floor: ' + pct(res.voted);
  }

  // ---- One-item explorer ----
  var tally = { tries: 0, sys: 0, fixed: 0, wrong: 0 };
  var exRng = mulberry32(SEED ^ 0x9E3779B9);

  function askOne() {
    var st = state();
    var kind, answers = [];
    if (exRng() < st.s) {
      kind = 'systematic';
      answers = [false, false, false]; // false = wrong
    } else {
      for (var i = 0; i < 3; i++) answers.push(!(exRng() < st.r));
      kind = answers.every(Boolean) ? 'correct' : 'random';
    }
    var wrongN = answers.filter(function (a) { return !a; }).length;
    var majorityRight = wrongN < 2;

    tally.tries++;
    if (kind === 'systematic') tally.sys++;
    if (kind === 'random' && majorityRight) tally.fixed++;
    if (!majorityRight) tally.wrong++;

    $('ex-type').textContent = 'Drew a ' + ({ systematic: 'systematic-error', random: 'random-error', correct: 'clean' }[kind]) + ' item.';
    var chips = $('ex-chips');
    chips.innerHTML = '';
    answers.forEach(function (ok, i) {
      var li = document.createElement('li');
      li.className = 'chip ' + (ok ? 'right' : 'wrong');
      li.textContent = 'Call ' + (i + 1) + ': ' + (ok ? 'right' : 'wrong');
      chips.appendChild(li);
    });
    $('ex-verdict').textContent = 'Majority verdict: ' + (majorityRight ? 'right' : 'wrong') +
      ' (' + (3 - wrongN) + ' right, ' + wrongN + ' wrong)';
    var why;
    if (kind === 'systematic') why = 'This item is wrong for a built-in reason, such as the prompt misreading it, so every call lands on the same wrong answer and the vote just confirms it.';
    else if (kind === 'random') why = majorityRight
      ? 'The slip was random, so the other calls disagreed with it and the vote outvoted it.'
      : 'Unlucky: two random slips landed on the same item, enough to flip the majority.';
    else why = 'All three calls got it right, so the vote changed nothing.';
    $('ex-why').textContent = why;
    renderTally();
  }

  function renderTally() {
    $('t-tries').textContent = tally.tries;
    $('t-sys').textContent = tally.sys;
    $('t-fixed').textContent = tally.fixed;
    $('t-wrong').textContent = tally.wrong;
  }

  $('ask').addEventListener('click', askOne);
  $('reset').addEventListener('click', function () {
    tally = { tries: 0, sys: 0, fixed: 0, wrong: 0 };
    exRng = mulberry32(SEED ^ 0x9E3779B9);
    $('ex-type').textContent = 'No item drawn yet.';
    $('ex-chips').innerHTML = '';
    $('ex-verdict').textContent = '';
    $('ex-why').textContent = '';
    renderTally();
  });

  $('seed-out').textContent = String(SEED);
  [sysEl, errEl].forEach(function (el) { el.addEventListener('input', update); });
  votesEl.addEventListener('change', update);
  update();
})();
