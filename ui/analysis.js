/* Easy Budget — «Анализ» и «Выводы». */
(function () {
  "use strict";
  // ===== АНАЛИЗ =====
  // План и факт (решение 15 дек): «Анализ» показывает весь год с планом, на графиках план — пунктиром или штриховкой.
  // Тогл «Только факт» — в «Доле сбережений»: сколько уже отложено за прошедшие месяцы. Нужен, только если в году есть и факт, и план.
  function canPlan(y) { var n = 0; while (n < 12 && monthStatus(y, n) === "fact") n++; return n > 0 && n < 12; }
  routes.analysis = function () {
    fitCharts();
    var y = ui.anYear || ui.year;
    var a = E.monthly(state, y), t = a.total, ms = a.months;
    var prevY = String(Number(y) - 1), prev = state.years[prevY] ? E.monthly(state, prevY) : null;
    var html = tpl("<div class='page-head'><div><h1>Анализ {y}</h1><div class='sub'>Все суммы в €, расходы — плюсом. Рубли — по курсу {rate} ₽/€.</div></div>{!chips}</div>",
      { y: y, rate: String(state.settings.rate).replace(".", ","), chips: Plan.yearChips(y, true) });
    function delta(cur, pr, invert) {
      if (!prev || !pr) return "";
      var d = (cur - pr) / Math.abs(pr);
      var good = invert ? d < 0 : d > 0;
      return tpl("<span class='{c}'>{s}{v}% к {y}</span>", { c: Math.abs(d) < 0.02 ? "" : good ? "pos" : "", s: d > 0 ? "+" : "−", v: Math.abs(Math.round(d * 100)), y: prevY });
    }
    var segAt = [], mark = function (k) { segAt.push([k, html.length]); };
    mark("kpis");
    // доля сбережений — крупно над главами, в KPI не повторяем; вместо неё — самый дорогой месяц (AnalysisV4)
    var bi = -1; ms.forEach(function (m, i) { if (monthStatus(y, i) === "fact" && (bi < 0 || m.total > ms[bi].total)) bi = i; });
    var topKpi = bi < 0 ? "" : Plan.kpi("Самый дорогой", eur(rnd(ms[bi].total), { dec: 0 }), E.MONTHS[bi]);
    html += "<div class='kpis'>" +
      Plan.kpi("Доходы за год", eur(rnd(t.income), { dec: 0 }), delta(t.income, prev && prev.total.income)) +
      Plan.kpi("Расходы за год", eur(rnd(t.total), { dec: 0 }), delta(t.total, prev && prev.total.total, true)) +
      Plan.kpi("На жизнь в месяц", eur(rnd(t.living / 12), { dec: 0 }), "без налогов, соцстраха, бухгалтерии") +
      topKpi + // esc-ok: Plan.kpi собирает через tpl()
      "</div>" + (yearMixNote(y) ? tpl("<p class='small muted kpi-note'>Итоги года: {n}.</p>", { n: yearMixNote(y) }) : "");
    mark("capKpi");
    html += "<div class='kpis'>" + Plan.kpi("Капитал на конец года", t.cap === null || t.cap === undefined ? "—" : eur(rnd(t.cap), { dec: 0 }), t.dcap ? tpl("за год {!t}", { t: trendHtml(t.dcap) }) : "") + "</div>";
    mark("cats");
    html += spendCatsCard(y);
    var e100 = function (arr) { return arr.map(function (v) { return v / 100; }); };
    var fmtE = function (v) { return E.eur(Math.round(v * 100), { dec: 0 }); };
    var mst = E.MONTHS.map(function (_, m) { return monthStatus(y, m); });
    mark("inc");
    html += "<div class='card'><h2>Доходы и расходы</h2>" + C.bars({ labels: E.MONTHS, short: E.MONTHS_SHORT, fmt: fmtE, title: "Доходы и расходы по месяцам", status: mst,
      series: [{ name: "Доходы", color: "var(--series-1)", values: e100(ms.map(function (m) { return m.income; })) }, { name: "Расходы", color: "var(--series-2)", values: e100(ms.map(function (m) { return m.total; })) }] }) + "</div>";
    mark("blocks");
    html += "<div class='card section'><h2>Расходы по блокам</h2>" + C.bars({ labels: E.MONTHS, short: E.MONTHS_SHORT, fmt: fmtE, stacked: true, title: "Расходы по блокам", status: mst,
      series: [{ name: "Базовые", color: "var(--series-1)", values: e100(ms.map(function (m) { return m.base; })) },
        { name: "Периодические", color: "var(--series-2)", values: e100(ms.map(function (m) { return m.periodic; })) },
        { name: "Подписки ES", color: "var(--series-3)", values: e100(ms.map(function (m) { return m.subs_es; })) },
        { name: "Подписки RU", color: "var(--series-4)", values: e100(ms.map(function (m) { return m.subs_ru; })) }] }) + "</div>";
    mark("capPre");
    // капитал за все годы
    var capLabels = [], capVals = [], capShort = [], marks = [], capPlanFrom = null;
    years().forEach(function (yy) {
      var r = E.compute(state, yy);
      marks.push({ i: capLabels.length, label: yy });
      for (var m = 0; m < 12; m++) {
        capLabels.push(E.MONTHS[m] + " " + yy + (state.years[yy].archived ? "" : Number(yy) > new Date().getFullYear() || (Number(yy) === new Date().getFullYear() && m > new Date().getMonth()) ? " (план)" : ""));
        capShort.push(E.MONTHS_SHORT[m]);
        if (capPlanFrom === null && monthStatus(yy, m) !== "fact") capPlanFrom = capLabels.length - 1;
        var v = r.capMonth[m]; capVals.push(v === null || v === undefined ? null : v / 100);
      }
    });
    mark("cap");
    html += "<div class='card section'><h2>Капитал на конец месяца</h2>" + C.line({ labels: capLabels, short: capShort, values: capVals, marks: marks, fmt: fmtE, title: "Капитал по месяцам", planFrom: capPlanFrom }) + "</div>";

    mark("tables");
    // таблица по месяцам
    var rowsDef = [["Доходы", "income"], ["Базовые расходы", "base"], ["Периодические", "periodic"], ["Подписки ES", "subs_es"], ["Подписки RU (в €)", "subs_ru"],
      ["Расходы итого", "total", 1], ["Доходы − расходы", "net", 1], ["Отложено в накопления", "saved"], ["Капитал на конец месяца", "cap", 1], ["Изменение капитала", "dcap"], ["Доля сбережений", "rate"]];
    html += tpl("<div class='section'><h2>По месяцам</h2><div class='tbl-wrap'><table class='t'><thead><tr><th></th>{!ths}<th class='n'>Год</th></tr></thead><tbody>",
      { ths: E.MONTHS_SHORT.map(function (m) { return tpl("<th class='n'>{m}</th>", { m: m }); }).join("") });
    rowsDef.forEach(function (d) {
      var k = d[1];
      var cell = function (v) {
        if (v === null || v === undefined) return "<td class='n'></td>";
        if (k === "rate") return tpl("<td class='n'>{v}</td>", { v: pct(v) });
        return tpl("<td class='n {c}'>{v}</td>", { c: k === "net" ? sign(v) : k === "dcap" ? tone(v) : "", v: E.fmt(rnd(v)) });
      };
      html += tpl("<tr class='{c}'><td>{name}</td>{!cells}</tr>", { c: d[2] ? "total" : "", name: d[0], cells: ms.map(function (m) { return cell(m[k]); }).join("") + cell(t[k]) });
    });
    html += "</tbody></table></div></div>";

    mark("tables2");
    // категории год к году
    var ys = years().filter(function (yy) { return Math.abs(Number(yy) - Number(y)) <= 2; });
    var tots = {}; ys.forEach(function (yy) { tots[yy] = E.categoryTotals(state, yy); });
    var list = state.categories.filter(function (c) { return c.block !== "income" && c.block !== "savings"; })
      .map(function (c) { return { c: c, v: ys.map(function (yy) { return tots[yy][c.id] || 0; }) }; })
      .filter(function (x) { return x.v.some(function (v) { return Math.abs(v) >= 100; }); });
    var yi = ys.indexOf(y);
    list.sort(function (a, b) { return b.v[yi] - a.v[yi]; });
    var totalY = list.reduce(function (s, x) { return s + Math.max(0, x.v[yi]); }, 0);
    html += tpl("<div class='section'><h2>Категории год к году</h2><div class='tbl-wrap'><table class='t'><thead><tr><th>Категория</th>{!ths}{!diff}<th class='n'>Доля {y}</th></tr></thead><tbody>", {
      ths: ys.map(function (yy) { return tpl("<th class='n'>{y}</th>", { y: yy }); }).join(""),
      diff: yi > 0 ? tpl("<th class='n'>{y} − {p}</th>", { y: y, p: ys[yi - 1] }) : "", y: y });
    list.forEach(function (x) {
      var d = yi > 0 ? x.v[yi] - x.v[yi - 1] : null;
      html += tpl("<tr><td>{name}{!badge}</td>{!cells}{!diff}<td class='n'>{share}</td></tr>", {
        name: x.c.name, badge: x.c.mandatory ? " <span class='badge'>обяз.</span>" : "",
        cells: x.v.map(function (v) { return tpl("<td class='n'>{v}</td>", { v: Math.abs(v) >= 100 ? E.fmt(rnd(v)) : "" }); }).join(""),
        diff: yi > 0 ? tpl("<td class='n {c}'>{v}</td>", { c: d < -10000 ? "pos" : "", v: Math.abs(d) >= 100 ? E.fmt(rnd(d), { plus: true }) : "" }) : "",
        share: totalY ? pct(Math.max(0, x.v[yi]) / totalY, 1) : "" });
    });
    html += "</tbody></table></div></div>";
    mark("end");
    html = anChapters(html, segAt, y, a, prev);
    $main.innerHTML = html;
    bindAnV4(y, ms);
    var ps = document.getElementById("anFact");
    if (ps) ps.onclick = function () { ui.anFact = !ui.anFact; var sy = scrollY; render(); scrollTo(0, sy); var b = document.getElementById("anFact"); if (b) b.focus({ preventScroll: true }); };
    $main.querySelectorAll("[data-anch]").forEach(function (l) { l.onclick = function (e) { e.preventDefault(); var t = document.getElementById("anch-" + l.dataset.anch); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }; });
    bindSpendCats();
    Plan.bindYearChips(function (yy) { ui.anYear = yy; render(); });
    if (!RO() && people.some(function (p) { return p.theirLevel !== "hidden"; })) familyOverview(y);
  };

  // v4 (AnalysisV4, 14 дек): «Анализ» как в макете — главы-вопросы, в каждой один белый лист с разделителями.
  // Карточки из старой раскладки остаются: категории за период и обе таблицы (таблицы — свёрнутыми строками).
  // ширина графиков: на телефоне 318, на компьютере — под реальную ширину листа и в 1,3 раза крупнее (15 дек: «малюсенькие палочки»)
  var AW = 318, AK = 1;
  function fitCharts() {
    AW = 318; AK = 1;
    if (window.innerWidth < 1000 || !$main) return { AW: AW, AK: AK };
    var cs = getComputedStyle($main), cw = $main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 40;
    if (cw > 400) { AK = 1.3; AW = Math.round(Math.min(cw, 1000) / AK); }
    return { AW: AW, AK: AK };
  }
  // на широком экране главы стоят парами: график рисуем под свою колонку (span из 12) — выше и крупнее, а не полосой на весь экран (15 дек)
  var TALL = 0;
  function fitTwo() { fitCol(6); return { AW: AW, AK: AK }; }
  function fitCol(span) {
    fitCharts(); TALL = 0;
    if (window.innerWidth < 1000 || !$main) return;
    var cs = getComputedStyle($main), cw = $main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), u = (cw - 220) / 12;
    AK = 1.2; TALL = 1; AW = Math.round((span * u + (span - 1) * 20 - 48) / AK);
  }
  function bwOf(slot, d) { return AK === 1 ? d : Math.round(Math.min(slot * 0.55, d * 1.7)); }
  var MPREP = function (i) { return ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"][i]; };
  function f1(n) { return String(Math.round(n * 10) / 10); }
  function capF(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function kLbl(c) { var v = Math.abs(c) / 100000; return (c < 0 ? "−" : "") + (v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10).replace(".", ",")) + "k"; }
  function andList(a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " и " + a[a.length - 1] : a[0] || ""; }
  // Когда это было, без перечня всех месяцев (21 дек): «каждый месяц», «с марта по июнь», «в мае и июле» (до трёх), «7 месяцев из 11».
  // list — номера месяцев по возрастанию, all — сколько месяцев сравнивали
  function monthsSay(list, all) {
    var n = list.length;
    if (n > 3 && n === all) return "каждый месяц";
    if (n > 2 && list[n - 1] - list[0] === n - 1) return "с " + E.MONTHS_GEN[list[0]] + " по " + E.MONTHS[list[n - 1]];
    return n <= 3 ? "в " + andList(list.map(MPREP)) : n + " " + plural(n, "месяц", "месяца", "месяцев") + " из " + all;
  }
  // столбик со скруглённым дальним концом (база — ось, конец — вверх или вниз)
  function barP(x, w, base, end, r) {
    var h = Math.abs(end - base); if (h < 0.6) return "";
    r = Math.min(r, h, w / 2); var s = end < base ? 1 : -1;
    return "M" + f1(x) + "," + f1(base) + " V" + f1(end + s * r) + " Q" + f1(x) + "," + f1(end) + " " + f1(x + r) + "," + f1(end) +
      " H" + f1(x + w - r) + " Q" + f1(x + w) + "," + f1(end) + " " + f1(x + w) + "," + f1(end + s * r) + " V" + f1(base) + " Z";
  }
  function hatchDef(id) { return "<defs><pattern id='" + id + "' width='5' height='5' patternUnits='userSpaceOnUse' patternTransform='rotate(45)'><rect width='2.2' height='5' class='an-hatch'/></pattern></defs>"; } // esc-ok: SVG из чисел, констант и esc()
  function axT(x, y, t, anchor, strong) { return "<text x='" + f1(x) + "' y='" + f1(y) + "' class='an-ax" + (strong ? " on" : "") + "' text-anchor='" + (anchor || "middle") + "'>" + esc(t) + "</text>"; } // esc-ok: SVG из чисел, констант и esc()

  // доля сбережений — кольцо: полный круг = 20% доходов. Больше — лента идёт поверх себя градиентом от светлого к основному цвету
  function ringSvg(rate) {
    var v = Math.max(0, Math.min(399, rate / 0.2 * 100));
    var arc = function (len, cls) { return "<circle cx='120' cy='120' r='92' fill='none' class='" + cls + "' stroke-width='16' stroke-linecap='round' pathLength='100' stroke-dasharray='" + f1(Math.min(len, 99.9)) + " 100' transform='rotate(-90 120 120)'/>"; }; // esc-ok: SVG из чисел и констант
    var g = "<circle cx='120' cy='120' r='92' fill='none' class='an-trkc' stroke-width='16'/>";
    if (v <= 100) g += v > 0.3 ? arc(v, "an-valc") : "";
    else {
      // лента без шва: видны последние 360° — от светлого сразу за хвостиком до основного цвета на хвостике.
      // Отдельную дугу поверх ровного круга не рисуем: нужен именно непрерывный градиент (решение 14 и 15 дек)
      var rest = v % 100 || 100, endA = rest / 100 * 360, N = 120, P = function (deg) { var r0 = (deg - 90) * Math.PI / 180; return f1(120 + 92 * Math.cos(r0)) + " " + f1(120 + 92 * Math.sin(r0)); };
      for (var si = 0; si < N; si++) {
        var a0 = endA - 360 + si * 360 / N, a1 = a0 + 360 / N + (si < N - 1 ? 0.6 : 0), mix = Math.round(28 + 72 * si / (N - 1));
        g += "<path d='M " + P(a0) + " A 92 92 0 0 1 " + P(a1) + "' fill='none' stroke-width='16' style='stroke:color-mix(in srgb, var(--accent) " + mix + "%, var(--surface))'/>"; // esc-ok: SVG из чисел
      }
      var ang = (endA - 90) * Math.PI / 180, tx = -Math.sin(ang), ty = Math.cos(ang);
      g += "<circle cx='" + f1(120 + 92 * Math.cos(ang)) + "' cy='" + f1(120 + 92 * Math.sin(ang)) + "' r='8' class='an-ringtip' style='filter:drop-shadow(" + f1(tx * 4) + "px " + f1(ty * 4) + "px 3px rgba(0,0,0,.3))'/>"; // esc-ok: SVG из чисел
    }
    return "<svg class='an-ring' viewBox='0 0 240 240' aria-hidden='true'>" + g + "</svg>"; // esc-ok: SVG из чисел и констант
  }

  // Расходы больше доходов — это ещё не нехватка: налоги за прошлый год, отпуск платятся из денег с прошлых месяцев.
  // Слово «не хватит» здесь не писать (21 дек). true — «в обращении» весь месяц не уходит в минус, значит, разницу есть чем покрыть.
  function monthCovered(y, m) { return Math.min.apply(null, E.compute(state, y).base.slice(m * 5, m * 5 + 5)) >= 0; }
  // остаток по месяцам: доходы − расходы; план заштрихован; выбранный месяц обведён, его цифры — под графиком
  function residualHtml(y, ms, sel) {
    fitCol(6);
    var st = ms.map(function (_, i) { return monthStatus(y, i); });
    var nets = ms.map(function (m) { return m.income || m.total ? m.income - m.total : null; });
    var pmax = Math.max.apply(null, nets.map(function (v) { return Math.max(0, v || 0); }).concat([1])), nmax = Math.max.apply(null, nets.map(function (v) { return Math.max(0, -(v || 0)); }));
    var top = 12, bot = nmax ? 138 : 152, zero = top + (bot - top) * pmax / (pmax + nmax), k = (bot - top) / (pmax + nmax), slot = AW / 12, bw = bwOf(AW / 12, 21);
    var g = hatchDef("anHtR") + "<line x1='0' x2='" + AW + "' y1='" + f1(zero) + "' y2='" + f1(zero) + "' class='an-zero'/>"; // esc-ok: SVG из чисел, констант и esc()
    nets.forEach(function (v, i) {
      var x = i * slot + (slot - bw) / 2, plan = st[i] !== "fact";
      var tt = v === null ? "" : capF(E.MONTHS[i]) + (v < 0 ? ": расходы больше доходов на " : plan ? ": останется " : ": осталось ") + eur(rnd(Math.abs(v)));
      var end = v === null ? zero : zero - v * k, p = v === null ? "" : barP(x, bw, zero, end, 4);
      g += "<g class='an-hit' data-anm='" + i + "'><title>" + esc(tt) + "</title><rect x='" + f1(i * slot) + "' y='0' width='" + f1(slot) + "' height='160' fill='transparent'/>" + // esc-ok: SVG из чисел, констант и esc()
        (p ? "<path d='" + p + "' class='" + (v < 0 ? "an-neg" : "an-pos") + "'/>" + (plan ? "<path d='" + p + "' fill='url(#anHtR)'/>" : "") : "") + // esc-ok: SVG из чисел, констант и esc()
        (i === sel && v !== null ? "<rect x='" + f1(x - 3) + "' y='" + f1(Math.min(zero, end) - 3) + "' width='" + (bw + 6) + "' height='" + f1(Math.abs(end - zero) + 6) + "' rx='6' class='an-sel'/>" : "") + "</g>"; // esc-ok: SVG из чисел, констант и esc()
      if (v !== null && v <= -5000) g += axT(x + bw / 2, end + 12, kLbl(v)).replace("an-ax", "an-ax an-negt");
      g += axT(i * slot + slot / 2, 174, E.MONTHS[i].charAt(0), "middle", i === sel);
    });
    var m = ms[sel], v = nets[sel], planSel = st[sel] !== "fact";
    var tip = v === null ? "" : tpl("<div class='an-tip'><b>{mn}:</b> {a} {i}, {b} {o}, {lbl} <b class='num'>{n}</b>{after}</div>", {
      mn: capF(E.MONTHS[sel]), a: planSel ? "придёт" : "пришло", b: planSel ? "уйдёт" : "ушло", i: eur(rnd(m.income)), o: eur(rnd(m.total)), lbl: v < 0 ? "это больше на" : planSel ? "останется" : "осталось", n: eur(rnd(Math.abs(v))),
      after: v < 0 && monthCovered(y, sel) ? ". Разницу " + (planSel ? "покроют" : "покрыли") + " деньги с\u00a0прошлых месяцев." : "" });
    return "<svg viewBox='0 0 " + AW + " 178' width='100%' height='" + Math.round(178 * AK) + "' role='img' aria-label='Остаток по месяцам'>" + g + "</svg>" + tip; // esc-ok: SVG из чисел, констант и esc()
  }

  // капитал на конец месяца: этот год или 2 года; факт — линия с заливкой, план — пунктир
  function capChartSvg(ys, low) {
    fitCol(window.innerWidth < 1180 ? 6 : 7);
    var yb = TALL ? (low ? 164 : 232) : 118;
    var pts = [];
    ys.forEach(function (yy) { var r = E.compute(state, yy); for (var m = 0; m < 12; m++) { var v = r.capMonth[m]; if (v !== null && v !== undefined) pts.push({ yy: yy, m: m, v: v, fact: monthStatus(yy, m) === "fact" }); } });
    if (pts.length < 2) return "";
    var lo = Math.min.apply(null, pts.map(function (p) { return p.v; })), hi = Math.max.apply(null, pts.map(function (p) { return p.v; }));
    var steps = [100000, 200000, 250000, 500000, 1000000, 2000000, 2500000, 5000000, 10000000], step = steps[steps.length - 1];
    for (var s = 0; s < steps.length; s++) if ((hi - lo) / steps[s] <= 3) { step = steps[s]; break; }
    var y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step; if (y1 === y0) y1 = y0 + step;
    var X = function (i) { return 32 + (AW - 38) * i / (pts.length - 1); }, Y = function (v) { return yb - (yb - 18) * (v - y0) / (y1 - y0); };
    var g = "";
    for (var t = y0; t <= y1 + 1; t += step) g += "<line x1='0' x2='" + AW + "' y1='" + f1(Y(t)) + "' y2='" + f1(Y(t)) + "' class='an-grid'/>" + axT(0, Y(t) - 4, kLbl(t), "start"); // esc-ok: SVG из чисел, констант и esc()
    pts.forEach(function (p, i) { if (i && p.m === 0) g += "<line x1='" + f1(X(i)) + "' x2='" + f1(X(i)) + "' y1='14' y2='" + yb + "' class='an-yr'/>"; if (p.m === 0) g += axT(X(i), yb + 18, "янв " + p.yy, i ? "middle" : "start"); }); // esc-ok: SVG из чисел, констант и esc()
    g += axT(X(pts.length - 1), yb + 18, E.MONTHS_SHORT[pts[pts.length - 1].m], "end");
    var lastF = -1; pts.forEach(function (p, i) { if (p.fact) lastF = i; });
    var fx = pts.slice(0, lastF + 1).map(function (p, i) { return f1(X(i)) + "," + f1(Y(p.v)); });
    if (fx.length > 1) g += "<polygon points='" + f1(X(0)) + "," + yb + " " + fx.join(" ") + " " + f1(X(lastF)) + "," + yb + "' class='an-area'/><polyline points='" + fx.join(" ") + "' class='an-line'/>"; // esc-ok: SVG из чисел, констант и esc()
    if (lastF < pts.length - 1) g += "<polyline points='" + pts.slice(Math.max(0, lastF)).map(function (p, i) { return f1(X(i + Math.max(0, lastF))) + "," + f1(Y(p.v)); }).join(" ") + "' class='an-line plan'/>";
    if (lastF >= 0) g += "<circle cx='" + f1(X(lastF)) + "' cy='" + f1(Y(pts[lastF].v)) + "' r='4' class='an-now'/>"; // esc-ok: SVG из чисел, констант и esc()
    pts.forEach(function (p, i) { g += "<g class='an-pt'><title>" + esc(capF(E.MONTHS[p.m]) + " " + p.yy + (p.fact ? ": капитал " : ": капитал будет ") + eur(rnd(p.v))) + "</title><circle cx='" + f1(X(i)) + "' cy='" + f1(Y(p.v)) + "' r='3' fill='transparent'/></g>"; }); // esc-ok: SVG из чисел и esc()
    return "<svg viewBox='0 0 " + AW + " " + (yb + 22) + "' width='100%' height='" + Math.round((yb + 22) * AK) + "' role='img' aria-label='Капитал на конец месяца'>" + g + "</svg>"; // esc-ok: SVG из чисел, констант и esc()
  }

  // шкала с ориентиром: band — зона ориентира, bar — значение
  function meterHtml(name, valTxt, v, lo, hi, max, small, ok) {
    var w = function (x) { return Math.max(0, Math.min(100, x / max * 100)); };
    return tpl("<div class='an-mt'><div class='an-mt-h'><span>{n}</span><b class='num'>{v}</b></div><div class='an-mt-tr'>{!band}<i class='bar' style='width:{bw}%'></i></div><small>{!ok}{s}</small></div>", {
      n: name, v: valTxt, bw: f1(w(v)), s: small, ok: ok ? "<span class='an-ok'>✓ </span>" : "",
      band: lo === null ? "" : tpl("<i class='band' style='left:{l}%;width:{w}%'></i>", { l: f1(w(lo)), w: f1(w(hi) - w(lo)) }) });
  }

  // расходы по блокам: базовые · периодические · подписки; план заштрихован
  function blocksSvg(y, ms) {
    fitCol(6);
    var y0 = TALL ? 156 : 118;
    var tot = ms.map(function (m) { return (m.base || 0) + (m.periodic || 0) + (m.subs_es || 0) + (m.subs_ru || 0); }), mx = Math.max.apply(null, tot.concat([1]));
    var slot = AW / 12, bw = bwOf(AW / 12, 21), k = (y0 - 14) / mx, g = hatchDef("anHtB");
    ms.forEach(function (m, i) {
      var x = i * slot + (slot - bw) / 2, yb = y0, segs = [["an-pos", m.base || 0], ["an-s2", m.periodic || 0], ["an-ink", (m.subs_es || 0) + (m.subs_ru || 0)]].filter(function (s) { return s[1] > 0; });
      var parts = "", yTop = yb;
      segs.forEach(function (s, j) {
        var h = s[1] * k, last = j === segs.length - 1, y2 = yb - h;
        parts += last ? "<path d='" + barP(x, bw, yb, y2, 3.5) + "' class='" + s[0] + "'/>" : "<rect x='" + f1(x) + "' y='" + f1(y2 + 1) + "' width='" + bw + "' height='" + f1(Math.max(0, h - 1)) + "' class='" + s[0] + "'/>"; // esc-ok: SVG из чисел, констант и esc()
        yb = y2; yTop = y2;
      });
      if (monthStatus(y, i) !== "fact" && tot[i]) parts += "<rect x='" + f1(x) + "' y='" + f1(yTop) + "' width='" + bw + "' height='" + f1(y0 - yTop) + "' fill='url(#anHtB)'/>"; // esc-ok: SVG из чисел, констант и esc()
      g += "<g><title>" + esc(capF(E.MONTHS[i]) + ": базовые " + eur(rnd(m.base || 0)) + ", периодические " + eur(rnd(m.periodic || 0)) + ", подписки " + eur(rnd((m.subs_es || 0) + (m.subs_ru || 0)))) + "</title>" + parts + "</g>" + axT(x + bw / 2, y0 + 18, E.MONTHS[i].charAt(0)); // esc-ok: SVG из чисел, констант и esc()
    });
    return "<svg viewBox='0 0 " + AW + " " + (y0 + 22) + "' width='100%' height='" + Math.round((y0 + 22) * AK) + "' role='img' aria-label='Расходы по блокам'>" + g + "</svg>"; // esc-ok: SVG из чисел, констант и esc()
  }

  // разница с планом по неделям за год: выше, неделю можно нажать — её цифры под графиком
  function weeksHtml(r, y, lastW, sel) {
    fitCol(aheadData(y) ? 6 : 12); // без главы «Что впереди» недели занимают всю ширину
    var idx = []; for (var i = 0; i <= lastW; i++) idx.push(i);
    var vals = idx.map(function (w) { return r.fact[w] === null ? null : r.diff[w]; });
    var pmax = Math.max.apply(null, vals.map(function (v) { return Math.max(0, v || 0); }).concat([1])), nmax = Math.max.apply(null, vals.map(function (v) { return Math.max(0, -(v || 0)); }));
    var top = 18, bot = 128, zero = top + (bot - top) * pmax / (pmax + nmax), k = (bot - top) / (pmax + nmax), slot = AW / idx.length, bw = Math.max(3, Math.min(16, slot - 1.5));
    var hi = -1, lo = -1; vals.forEach(function (v, j) { if (v === null) return; if (v > 0 && (hi < 0 || v > vals[hi])) hi = j; if (v < 0 && (lo < 0 || v < vals[lo])) lo = j; });
    var g = "<line x1='0' x2='" + AW + "' y1='" + f1(zero) + "' y2='" + f1(zero) + "' class='an-zero'/>"; // esc-ok: SVG из чисел
    vals.forEach(function (v, j) {
      var x = j * slot + (slot - bw) / 2, mark = "";
      if (v === null) mark = "<rect x='" + f1(x) + "' y='" + f1(zero - 1.5) + "' width='" + f1(bw) + "' height='3' rx='1.5' class='an-miss'/>"; // esc-ok: SVG из чисел
      else {
        var end = zero - v * k; if (Math.abs(end - zero) < 3) end = zero - (v < 0 ? -3 : 3);
        mark = "<path d='" + barP(x, bw, zero, end, Math.min(4, bw / 2)) + "' class='" + (v < 0 ? "an-neg" : "an-pos") + "'/>"; // esc-ok: SVG из чисел и констант
        if (j === sel) mark += "<rect x='" + f1(x - 2.5) + "' y='" + f1(Math.min(zero, end) - 2.5) + "' width='" + f1(bw + 5) + "' height='" + f1(Math.abs(end - zero) + 5) + "' rx='4' class='an-sel'/>"; // esc-ok: SVG из чисел
        if (j === hi || j === lo) mark += axT(x + bw / 2, v < 0 ? end + 13 : end - 6, (v > 0 ? "+" : "") + E.fmt(Math.round(v / 100) * 100, { whole: true }), "middle", true); // esc-ok: axT экранирует
      }
      g += "<g class='an-hit' data-anw='" + j + "'><rect x='" + f1(j * slot) + "' y='0' width='" + f1(slot) + "' height='150' fill='transparent'/>" + mark + "</g>"; // esc-ok: SVG из чисел и собранных выше кусков
    });
    idx.forEach(function (w, j) { if (j === 0 || r.weeks[w].month !== r.weeks[idx[j - 1]].month) g += axT(j * slot + slot / 2, 161, E.MONTHS[r.weeks[w].month - 1].charAt(0), j === 0 ? "start" : "middle"); }); // esc-ok: axT экранирует
    var v = vals[sel];
    var tip = sel < 0 ? "" : v === null ? tpl("<div class='an-tip'><b>{w}:</b> сверки не было</div>", { w: shortWeek(y, idx[sel]) }) :
      tpl("<div class='an-tip'><b>{w}:</b> {how} <b class='num'>{a}</b></div>", { w: shortWeek(y, idx[sel]), how: Math.abs(v) < 100 ? "факт равен плану" : v > 0 ? "факт больше плана на" : "факт меньше плана на", a: Math.abs(v) < 100 ? "" : eur(rnd(Math.abs(v))) });
    return "<svg viewBox='0 0 " + AW + " 165' width='100%' height='" + Math.round(165 * AK) + "' role='img' aria-label='Разница с планом по неделям'>" + g + "</svg>" + tip; // esc-ok: SVG и tip собраны выше
  }

  // план на 12 месяцев вперёд: дорогие месяцы тёмные, пунктир — обычный месяц (медиана)
  function aheadData(y) {
    var now = E.todayISO(), cy = Number(now.slice(0, 4)), cm = Number(now.slice(5, 7)) - 1;
    if (Number(y) !== cy) return null;
    var out = [], cache = {};
    for (var i = 0; i < 12; i++) {
      var mi = cm + i, yy = String(cy + Math.floor(mi / 12)), m = mi % 12;
      if (!state.years[yy]) break;
      cache[yy] = cache[yy] || E.monthly(state, yy).months;
      out.push({ yy: yy, m: m, v: cache[yy][m].total || 0 });
    }
    if (out.length < 4) return null;
    var sorted = out.map(function (o) { return o.v; }).sort(function (a, b) { return a - b; }), med = sorted[Math.floor(sorted.length / 2)];
    out.forEach(function (o) { o.peak = o.v > med * 1.2; });
    return { list: out, med: med };
  }
  function aheadSvg(d) {
    fitCol(6);
    var y0 = TALL ? 143 : 118;
    var mx = Math.max.apply(null, d.list.map(function (o) { return o.v; }).concat([1])), slot = AW / d.list.length, bw = bwOf(AW / d.list.length, 21), k = (y0 - 26) / mx, g = "";
    d.list.forEach(function (o, i) {
      var x = i * slot + (slot - bw) / 2, end = y0 - o.v * k;
      g += "<g><title>" + esc(capF(E.MONTHS[o.m]) + " " + o.yy + ": расходы " + eur(rnd(o.v))) + "</title><path d='" + barP(x, bw, y0, end, 4) + "' class='" + (o.peak ? "an-ink" : "an-plan") + "'/></g>"; // esc-ok: SVG из чисел, констант и esc()
      if (o.peak) g += axT(x + bw / 2, end - 5, kLbl(o.v), "middle", true);
      g += axT(x + bw / 2, y0 + 18, E.MONTHS[o.m].charAt(0), "middle", o.peak);
    });
    var ym = y0 - d.med * k;
    g += "<line x1='0' x2='" + AW + "' y1='" + f1(ym) + "' y2='" + f1(ym) + "' class='an-med'/>"; // esc-ok: SVG из чисел, констант и esc()
    return "<svg viewBox='0 0 " + AW + " " + (y0 + 22) + "' width='100%' height='" + Math.round((y0 + 22) * AK) + "' role='img' aria-label='Расходы по плану на 12 месяцев'>" + g + "</svg>"; // esc-ok: SVG из чисел, констант и esc()
  }

  function anChapters(html, segAt, y, a, prev) {
    var seg = {}; segAt.forEach(function (m, i) { seg[m[0]] = html.slice(m[1], i + 1 < segAt.length ? segAt[i + 1][1] : html.length); });
    var g = function (k) { return seg[k] || ""; }, t = a.total, ms = a.months, prevY = String(Number(y) - 1);
    var fact = ms.map(function (m, i) { return monthStatus(y, i) === "fact" ? i : -1; }).filter(function (i) { return i >= 0; });
    var lastFact = fact.length ? fact[fact.length - 1] : -1;
    var mn = function (list) { return andList(list.map(function (i) { return E.MONTHS[i]; })); };
    var nMon = function (n) { return n + " " + plural(n, "месяц", "месяца", "месяцев"); };
    var pctS = function (x) { return Math.round(x * 100) + "%"; };

    // ---- доля сбережений ----
    // кольцо слушается своего тогла «Только факт»
    function heroHtml(inc, out) {
    var planned = !basisF && planLeft.length > 0, saved = inc - out, rate = inc ? saved / inc : null;
    var toRing = 0.2 * inc - saved;
    return rate === null || rate === undefined ? "" : tpl("<div class='an-ringw'>{!ring}<span class='an-rv num'>{r}</span></div><div class='an-sv'><small>{v}</small><b class='num'>{s}</b>{!more}</div><div class='an-hr'></div>", {
      ring: ringSvg(rate), r: pctS(Math.max(0, rate)), v: planned ? (saved >= 0 ? "К концу года отложишь" : "Уйдёт больше, чем придёт, на") : saved >= 0 ? "Отложила" : "Потратила больше, чем пришло, на", s: eur(rnd(Math.abs(saved))),
            more: rate < 0.2 && toRing > 0 ? tpl("<small>до 20% не хватает <span class='nw'>{v}</span></small>", { v: eur(rnd(toRing)) }) : rate >= 0.2 ? "<small>это больше 20% доходов :)</small>" : "" });
    }

    // ---- 1. хватает ли дохода ----
    var fm = fact.reduce(function (o, i) { o.inc += ms[i].income; o.out += ms[i].total; return o; }, { inc: 0, out: 0 });
    // база для «Хватает ли дохода?»: с планом — прошедшие месяцы + план на остальные; без плана — только прошедшие
    var allM = ms.map(function (m, i) { return m.income || m.total ? i : -1; }).filter(function (i) { return i >= 0; });
    var planLeft = allM.filter(function (i) { return fact.indexOf(i) < 0; });
    var basisF = canPlan(y) && !!ui.anFact, bm = basisF ? fact : allM;
    var sumOf = function (rows, list, k) { return list.reduce(function (s0, i) { return s0 + ((rows[i] && rows[i][k]) || 0); }, 0); };
    var bInc = sumOf(ms, bm, "income"), bOut = sumOf(ms, bm, "total");
    var pInc = prev ? sumOf(prev.months, bm, "income") : 0, pOut = prev ? sumOf(prev.months, bm, "total") : 0;
    var span = function (list) { return !list.length ? "" : list.length === 1 ? E.MONTHS[list[0]] : E.MONTHS_SHORT[list[0]] + "–" + E.MONTHS_SHORT[list[list.length - 1]]; };
    var basisNote = "Какая часть доходов " + (basisF || !planLeft.length ? "осталась" : "останется") + " за " + (basisF ? span(fact) : "год") + ". Хорошая цель\u00a0— 10–20%, полный круг\u00a0— это 20%.";
    function dl(cur, pr, spend) {
      if (!prev || !pr) return "";
      var d = (cur - pr) / Math.abs(pr), bad = spend ? d > 0.02 : d < -0.02;
      return tpl("<small class='{c}'>{a} {v}% к {y}</small>", { c: bad ? "an-bad" : "", a: d >= 0 ? "↗" : "↘", v: Math.abs(Math.round(d * 100)), y: prevY });
    }
    var bi = -1; bm.forEach(function (i) { if (bi < 0 || ms[i].total > ms[bi].total) bi = i; });
    var kp = tpl("<div class='an-kp'>{!hero}<div><small>Доходы</small><b class='num'>{inc}</b>{!dinc}</div><div><small>Расходы</small><b class='num'>{out}</b>{!dout}</div><div class='an-hr an-hr2'></div>" +
      "<div><small>Расходы в месяц</small><b class='num'>{liv}</b><small>в среднем</small></div>{!top}</div>", {
        hero: heroHtml(bInc, bOut), inc: eur(rnd(bInc)), dinc: dl(bInc, pInc), out: eur(rnd(bOut)), dout: dl(bOut, pOut, true), liv: eur(rnd(fact.length ? fm.out / fact.length : bm.length ? bOut / bm.length : 0)),
        top: bi < 0 ? "" : tpl("<div><small>Самый дорогой</small><b class='num'>{v}</b><small>{m}</small></div>", { v: eur(rnd(ms[bi].total)), m: E.MONTHS[bi] }) });
    var planSw = canPlan(y) ? tpl("<button type='button' class='an-plansw' id='anFact' role='switch' aria-checked='{c}'><span>Только факт</span><i aria-hidden='true'></i></button>", { c: ui.anFact ? "true" : "false" }) : "";
    var sel = ui.anSel !== undefined && ui.anSel !== null && ms[ui.anSel] ? ui.anSel : Math.max(0, lastFact);
    var ch1;
    var posN = allM.filter(function (i2) { return ms[i2].income - ms[i2].total >= 0; }), bestM = -1;
    allM.forEach(function (i2) { if (bestM < 0 || ms[i2].income - ms[i2].total > ms[bestM].income - ms[bestM].total) bestM = i2; });
    var lead1b = !allM.length ? "" : "Доходы минус расходы. Нажми на месяц, чтобы увидеть его цифры.";
    var ch1b = tpl("<div class='an-sh'><div id='anRes'>{!res}</div></div>", { res: residualHtml(y, ms, sel) });

    // ---- 2. растёт ли капитал + запас ----
    var dcap = t.dcap || 0;
    // год не закончен — сначала факт (на конец последнего сверенного месяца), потом план; «вырос» о плане не говорим
    var capEnd0 = ms[11] && ms[11].cap, dFact = lastFact >= 0 && lastFact < 11 && capEnd0 !== null && capEnd0 !== undefined && ms[lastFact].cap !== null ? ms[lastFact].cap - (capEnd0 - dcap) : null;
    var lead2 = (dFact !== null ? (dFact >= 0 ? "Да, с начала года вырос на " : "Пока нет: с начала года уменьшился на ") + eur(rnd(Math.abs(dFact))) + ". К концу года будет " + eur(rnd(capEnd0)) + "." :
      lastFact < 0 ? "За год " + (dcap >= 0 ? "вырастет на " : "уменьшится на ") + eur(rnd(Math.abs(dcap))) + "." :
      (dcap >= 0 ? "Да, за год вырос на " : "Нет, за год уменьшился на ") + eur(rnd(Math.abs(dcap))) + ".");
    var ys = years().filter(function (yy) { return Number(yy) <= Number(y); }), two = ys.length > 1 && !ui.anCapOne; // «Этот год | 2 года»: вся история с каждым годом сжимала бы график (15 дек)
    var capYs = ys.slice(two ? -2 : -1);
    var capNow = lastFact >= 0 ? ms[lastFact].cap : t.cap;
    var cs = capNow === null || capNow === undefined ? ["—", ""] : (function (s) { var i = s.lastIndexOf(","); return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i)]; })(eur(rnd(capNow)));
    var avgOut = fact.length ? fm.out / fact.length : 0, cushion = avgOut > 0 && capNow ? capNow / avgOut : null, goal = 6;
    var cushH = cushion === null ? "" : "<div class='an-hr'></div>" + meterHtml("На сколько хватит денег", String(Math.round(cushion * 10) / 10).replace(".", ",") + " " + plural(Math.floor(cushion) === cushion ? cushion : 2, "месяц", "месяца", "месяцев"),
      cushion, 3, goal, Math.max(8, Math.ceil(cushion)), "Если доходов не будет, а тратить как обычно\u00a0— " + eur(rnd(avgOut)) + " в\u00a0месяц. " +
      (cushion >= goal ? "Цель\u00a0—\u00a0" + goal + "\u00a0месяцев, уже есть\u00a0:)" : "До цели в " + goal + " месяцев не хватает " + eur(rnd(goal * avgOut - capNow)) + "."), false);
    var ch2 = tpl("<div class='an-sh'><div class='an-shh'><h3>Капитал по месяцам</h3>{!seg}</div><p class='an-bign num'>{a}<span class='c'>{b}</span></p><p class='an-note'>{note}</p>{!chart}{!cush}</div>", {
      seg: ys.length > 1 ? tpl("<span class='an-seg'><button type='button' data-ancap='1' class='{a}' aria-pressed='{pa}'>Этот год</button><button type='button' data-ancap='0' class='{b}' aria-pressed='{pb}'>2 года</button></span>", { a: two ? "" : "on", b: two ? "on" : "", pa: two ? "false" : "true", pb: two ? "true" : "false" }) : "",
      a: cs[0], b: cs[1], note: "все твои деньги на конец " + (lastFact >= 0 ? E.MONTHS_GEN[lastFact] : "года"),
      chart: capChartSvg(capYs, !!cushH), cush: cushH }); // запас денег считается от капитала — поэтому здесь
    ch1 = tpl("<div class='an-sh'>{!kp}</div>", { kp: kp });

    // ---- 3. куда уходят деньги ----
    var yoy = [], ups = [], downs = [], gr = prev && prev.total.total > 0 ? Math.round((t.total / prev.total.total - 1) * 100) : null;
    var lead3 = !t.total ? "" : (planLeft.length ? "За год уйдёт " : "За год ушло ") + eur(rnd(t.total)) + (gr === null ? "." : gr === 0 ? ", как и в " + prevY + "." : ", на " + Math.abs(gr) + "% " + (gr > 0 ? "больше" : "меньше") + ", чем в " + prevY + ".");
    if (state.years[prevY]) {
      var ta = E.categoryTotals(state, y), tb = E.categoryTotals(state, prevY);
      state.categories.forEach(function (c) {
        if (c.block === "income" || c.block === "savings") return;
        var cur = ta[c.id] || 0, pr = tb[c.id] || 0, d = cur - pr;
        if (pr > 0 && Math.abs(d) >= 10000 && Math.abs(d / pr) >= 0.15) yoy.push({ c: c, d: d, p: d / pr, cur: cur, pr: pr });
      });
      ups = yoy.filter(function (x) { return x.d > 0; }).sort(function (p, q) { return q.d - p.d; }).slice(0, 4);
      downs = yoy.filter(function (x) { return x.d < 0; }).sort(function (p, q) { return p.d - q.d; }).slice(0, 4);
      yoy = ups.concat(downs);
    }
    // два коротких списка вместо полосок и процентов; по нажатию — суммы за оба года
    var yoyL = function (h, list) {
      return !list.length ? "" : tpl("<p class='an-sub'>{h}</p>{!rows}", { h: h, rows: list.map(function (x) {
        return tpl("<div class='an-dv' data-dvt='{t}'><span>{n}</span><b class='num'>{v}</b></div>", { n: x.c.name, v: eur(rnd(x.d), { plus: true }), t: y + ": " + eur(rnd(x.cur)) + " · " + prevY + ": " + eur(rnd(x.pr)) });
      }).join("") });
    };
    var yoyH = !yoy.length ? "" : tpl("<div class='an-part an-yoy'>{!up}{!down}</div>", {
      up: yoyL("Тратишь больше", ups), down: yoyL("Тратишь меньше", downs) });
    // структура года — доли от всего дохода: «Остаётся» — тот же процент, что в кольце «Доля сбережений»
    var strH = "";
    if (bInc > 0 && window.BudgetInsights) {
      var joy = 0, rc0 = E.compute(state, y).cells, inB = {}; bm.forEach(function (i) { inB[i] = 1; });
      state.categories.forEach(function (c) {
        if (c.block === "income" || c.block === "savings" || c.mandatory || !rc0[c.id] || !window.BudgetInsights.isJoy(c)) return;
        var v = 0; for (var w0 = 0; w0 < 60; w0++) { var x0 = rc0[c.id][w0]; if (x0 && inB[Math.floor(w0 / 5)]) v -= x0.cents; }
        joy += c.currency === "RUB" ? v / (state.settings.rate || 1) : v;
      });
      var pSv = Math.max(0, Math.round((bInc - bOut) / bInc * 100)), pJoy = Math.round(joy / bInc * 100), pAll = Math.max(100, Math.round(bOut / bInc * 100));
      var parts = [["Жильё, еда, счета, налоги", pAll - pJoy - pSv, "an-pos-b"], ["Траты на радость", pJoy, "an-s2-b"], ["Остаётся", pSv, "an-s3-b"]];
      strH = tpl("<div class='an-part'><h3>На что уходит доход</h3><div class='an-st' aria-hidden='true'>{!bar}</div>{!rows}</div>", {
        bar: parts.map(function (p) { return tpl("<i class='{c}' style='flex-grow:{w}'></i>", { c: p[2], w: p[1] }); }).join(""),
        rows: parts.map(function (p) { return tpl("<div class='an-str'><i class='{c}' aria-hidden='true'></i><span>{n}</span><b class='num'>{v}%</b></div>", { c: p[2], n: p[0], v: p[1] }); }).join("") });
    }
    // расходы по блокам + короткий вывод
    var bases = fact.map(function (i) { return ms[i].base || 0; }), avgB = bases.reduce(function (s2, v) { return s2 + v; }, 0) / (bases.length || 1);
    var cv = bases.length > 2 ? Math.sqrt(bases.reduce(function (s2, v) { return s2 + (v - avgB) * (v - avgB); }, 0) / bases.length) / (avgB || 1) : 1;
    var pers = ms.map(function (m) { return m.periodic || 0; }), pSorted = pers.slice().sort(function (p, q) { return p - q; }), pMed = pSorted[6];
    var pPeaks = pers.map(function (v, i) { return v > pMed * 1.6 && v > 30000 ? i : -1; }).filter(function (i) { return i >= 0; }).slice(0, 3);
    var bNote = (cv < 0.12 ? "Базовые почти не меняются. " : "") + (pPeaks.length ? "Периодических больше всего " + monthsSay(pPeaks, 12) + "." : "");
    var chB = tpl("<div class='an-sh'>{!svg}<div class='an-lg'><span><i class='an-pos-b'></i>базовые</span><span><i class='an-s2-b'></i>периодические</span><span><i class='an-ink-b'></i>подписки</span></div></div>", { svg: blocksSvg(y, ms) });
    var ch3 = tpl("<div class='an-sh an-sh-cats'>{!cats}</div>", { cats: g("cats") });
    if (!yoyH) strH = strH.replace(/<h3>[^<]*<\/h3>/, "");
    // годовое — отдельной карточкой: «Неделя / Месяц / Год» слева на него не влияет (15 дек)
    var ch3y = !yoyH && !strH ? "" : tpl("<div class='an-sh an-sh-year'>{!yoy}{!str}</div>", { yoy: yoyH, str: strH });

    // ---- 4. совпадает ли план с жизнью ----
    // у архивного года (из таблицы) сверок по неделям нет — главы тоже нет; раньше «Анализ» за такой год не открывался
    var r = E.compute(state, y), wNow = E.weekOfDate(E.todayISO()), lastW = !r.fact || String(y) > E.todayISO().slice(0, 4) ? -1 : wNow && String(wNow.year) === String(y) ? wNow.idx - 1 : r.weeks.length - 1;
    var dn = []; for (var i = 0; i <= lastW; i++) if (r.fact[i] !== null) dn.push(Math.abs(r.diff[i]));
    var lead4 = "";
    // факт и план по сверкам: медиана отклонения и сколько раз факт был выше / ниже (порог — как в Сверке)
    var limD = Math.abs(state.settings.diffAlert || -5000), nUp = 0, nDn = 0, sumD = 0;
    for (var q4 = 0; q4 <= lastW; q4++) if (r.fact[q4] !== null) sumD += r.diff[q4];
    for (q4 = 0; q4 <= lastW; q4++) if (r.fact[q4] !== null && Math.abs(r.diff[q4]) > limD) { if (r.diff[q4] > 0) nUp++; else nDn++; }
    // простыми словами и со знаком; медиана убрана — Катя не поняла «±» (15 дек)
    if (dn.length) lead4 = Math.abs(sumD) <= limD ? "Да, за год деньги на счетах почти совпали с планом." :
      "За год на счетах на " + eur(rnd(Math.abs(sumD))) + (sumD > 0 ? " больше" : " меньше") + ", чем по\u00a0плану.";
    var lastRw = -1; for (var w2 = 0; w2 <= lastW; w2++) if (r.fact[w2] !== null) lastRw = w2;
    var wsel = ui.anWk !== undefined && ui.anWk !== null && ui.anWk <= lastW ? ui.anWk : lastRw;
    var wk = lastW >= 0 ? { html: weeksHtml(r, y, lastW, wsel) } : null;
    var ch4 = !wk ? "" : tpl("<div class='an-sh'><h3>Насколько факт отличался от плана</h3><div id='anWk'>{!w}</div><div class='an-lg'><span><i class='an-pos-b'></i>больше: {u}</span><span><i class='an-neg-b'></i>меньше: {d}</span><span>почти точно: {z}</span></div></div>", { w: wk.html, u: nUp, d: nDn, z: dn.length - nUp - nDn });

    // ---- 5. что впереди ----
    var ad = aheadData(y), lead5 = "", ch5 = "";
    if (ad) {
      var peaks = ad.list.filter(function (o) { return o.peak; });
      if (peaks.length) {
        var lastPk = ad.list.indexOf(peaks[peaks.length - 1]), extra = peaks.reduce(function (s2, o) { return s2 + o.v - ad.med; }, 0);
        var per = Math.ceil(extra / Math.max(1, lastPk) / 1000) * 10;
        var top5 = peaks.reduce(function (p, o) { return o.v > p.v ? o : p; });
        lead5 = (peaks.length > 3 ? "Дорогих месяцев впереди\u00a0— " + peaks.length + ", самый дорогой\u00a0— " + E.MONTHS[top5.m] : capF(andList(peaks.map(function (o) { return E.MONTHS[o.m]; }))) + (peaks.length === 1 ? " — дорогой месяц" : " — дорогие месяцы")) + ". Если откладывать с " + E.MONTHS_GEN[ad.list[0].m] + " по " + E.fmt(per * 100, { whole: true }) + "\u00a0€ в\u00a0месяц, " + (peaks.length === 1 ? "он пройдёт" : "они пройдут") + " спокойно.";
      } else lead5 = "Дорогих месяцев в ближайший год нет.";
      ch5 = tpl("<div class='an-sh'>{!svg}<p class='an-note'>Расходы на год вперёд. Пунктир — обычный месяц: {m}.</p></div>", { svg: aheadSvg(ad), m: eur(rnd(ad.med)) });
    }

    // ---- таблицы: свёрнутые строки ----
    var strip = function (s) { return s.replace(/<h2>[^<]*<\/h2>/, ""); };
    var tables = tpl("<div class='an-sh an-tbls'><details class='an-lr'><summary><span class='an-lrt'><b>По месяцам</b><small>доходы, расходы, остаток, капитал</small></span><span class='an-car' aria-hidden='true'>▾</span></summary>{!a}</details>" +
      "<details class='an-lr'><summary><span class='an-lrt'><b>Категории год к году</b><small>{yy}, разница и доля</small></span><span class='an-car' aria-hidden='true'>▾</span></summary>{!b}</details></div>", {
        a: strip(g("tables")), b: strip(g("tables2")), yy: (function () { var l = years().filter(function (x) { return Math.abs(Number(x) - Number(y)) <= 2; }); return l.length > 1 ? l[0] + "–" + l[l.length - 1] : l[0]; })() });

    var chap = [
      ["cap", "Капитал", "Растёт ли капитал?", lead2, ch2],
      ["inc", "Сбережения", "Доля сбережений", basisNote, ch1],
      ["mon", "Месяцы", "Остаток по месяцам", lead1b, ch1b],
      ["blk", "Расходы", "Расходы по месяцам", bNote.trim(), chB],
      ["cat", "Траты", "Куда уходят деньги?", lead3, ch3],
      ["yr", "Год к году", yoyH ? "Что изменилось с " + prevY + " года" : "На что уходит доход", yoyH ? (planLeft.length ? "Сравниваю годы целиком, " + y + "\u00a0— вместе с\u00a0планом." : "Сравниваю годы целиком.") : "", ch3y],
      ["pl", "План и жизнь", "Совпадает ли план с жизнью?", lead4, ch4],
      ["fw", "Впереди", "Что впереди?", lead5, ch5],
      ["tb", "Таблицы", "Таблицы", "", tables]
    ].filter(function (c) { return c[4]; });
    var body = chap.map(function (c) { return tpl("<section class='an-ch' id='anch-{k}'>{!top}{!lead}{!b}</section>", { k: c[0], top: tpl("<div class='an-chtop'><h2 class='an-chh'>{h}</h2>{!sw}</div>", { h: c[2], sw: c[0] === "inc" ? planSw : c[0] === "fw" ? "<a class='an-lk' href='#year'>Открыть план</a>" : "" }), lead: c[3] ? tpl("<p class='an-lead'>{l}</p>", { l: c[3] }) : "", b: c[4] }); });
    body.splice(body.length - 1, 0, "<div id='family'></div>");
    var foot = tpl("<p class='an-foot'>Суммы в €, расходы плюсом. Рубли по курсу <span class='nw'>{r} ₽/€.</span></p>", { r: String(state.settings.rate).replace(".", ",") });
    // чипы-навигация убраны: внизу страницы до них не дотянуться, глава читается подряд
    return html.slice(0, segAt[0][1]) + tpl("<div class='an-g{c}'>{!b}</div>", { c: ch4 && ch5 ? " two" : "", b: body.join("") }) + foot;
  }
  // клики внутри «Анализа»: месяц на «Остатке», 2 года / все на капитале
  function bindAnV4(y, ms) {
    bindTips($main);
    var box = document.getElementById("anRes");
    function bindRes() {
      if (!box) return;
      box.querySelectorAll("[data-anm]").forEach(function (gm) { gm.onclick = function () { ui.anSel = Number(gm.dataset.anm); box.innerHTML = residualHtml(y, ms, ui.anSel); bindRes(); }; });
    }
    bindRes();
    var wb = document.getElementById("anWk");
    function bindWk() {
      if (!wb) return;
      wb.querySelectorAll("[data-anw]").forEach(function (gw) { gw.onclick = function () { ui.anWk = Number(gw.dataset.anw); var r = E.compute(state, y), wn = E.weekOfDate(E.todayISO()), lw = wn && String(wn.year) === String(y) ? wn.idx - 1 : r.weeks.length - 1; wb.innerHTML = weeksHtml(r, y, lw, ui.anWk); bindWk(); }; }); // esc-ok: weeksHtml собран через tpl() и числа
    }
    bindWk();
    $main.querySelectorAll("[data-ancap]").forEach(function (b) { b.onclick = function () { ui.anCapOne = b.dataset.ancap === "1"; var sy = scrollY; render(); scrollTo(0, sy); }; });
  }
  // Семейный обзор: мои цифры + итоги партнёра (если она их открыла)
  function familyOverview(y) {
    var vis = people.filter(function (p) { return p.theirLevel !== "hidden"; });
    Promise.all(vis.map(function (p) { return Store.loadSummaryOf(p.userId).then(function (r) { return { p: p, s: r && r.data }; }).catch(function () { return { p: p, s: null }; }); }))
      .then(function (list) {
        var box = document.getElementById("family");
        if (!box) return;
        var mine = E.monthly(myState, y).total;
        var cols = [{ name: (Store.user() && Store.user().name) || "Я", t: mine }];
        list.forEach(function (x) { if (x.s && x.s.years && x.s.years[y]) cols.push({ name: x.p.name, t: x.s.years[y].total, hidden: x.s.hasPrivate }); });
        if (cols.length < 2) return;
        var rows = [["Доходы", "income"], ["Расходы", "total"], ["Отложено в накопления", "saved"], ["Капитал на конец года", "cap"], ["Изменение капитала", "dcap"]];
        var html = tpl("<section class='an-ch'><div class='an-chtop'><h2 class='an-chh'>Наши финансы</h2><a class='an-lk' href='#us'>Наши итоги</a></div><p class='an-lead'>Обе за {y} год, суммы в евро.</p><div class='an-sh an-fam'><div class='tbl-wrap'><table class='an-tbl'><thead><tr><th></th>{!ths}<th class='n'>Вместе</th></tr></thead><tbody>", {
          y: y, ths: cols.map(function (c) { return tpl("<th class='n'>{n}{h}</th>", { n: c.name, h: c.hidden ? " *" : "" }); }).join("") });
        var whole = function (v) { return E.fmt(Math.round(v / 100) * 100); }; // без центов: три колонки чисел на телефоне
        rows.forEach(function (r) {
          var sum = 0, any = false;
          var tds = cols.map(function (c) { var v = c.t[r[1]]; if (v !== null && v !== undefined) { sum += v; any = true; } return tpl("<td class='n'>{v}</td>", { v: v === null || v === undefined ? "—" : whole(v) }); }).join("");
          html += tpl("<tr><td>{name}</td>{!tds}<td class='n'><b>{sum}</b></td></tr>", { name: r[0], tds: tds, sum: any ? whole(sum) : "—" });
        });
        html += "</tbody></table></div>" + (cols.some(function (c) { return c.hidden; }) ? "<p class='small muted'>* есть скрытые личные категории — в итоги не входят.</p>" : "") + "</div></section>";
        box.innerHTML = html; box.className = "on";
      });
  }

  // ===== ИТОГИ: один месяц на выбор, что можно сделать (с кнопкой), что получилось, список для плана =====
  // Цифры месяца: их же показывает окно «Итог месяца» на Главной
  function monthHtml(y, m) {
    var INS = window.BudgetInsights, nb = INS.month(state, y, m, insightCtx()).numbers, past = monthStatus(y, m) === "fact", more = INS.monthTop(state, y, m);
    var cell = function (l, v) { return tpl("<div><small>{l}</small><b class='num'>{v}</b></div>", { l: l, v: v }); };
    var rowsH = more.map(function (x) {
      return tpl("<button type='button' class='it-row' data-itw='{w}'><span><b>{n}</b><small>обычно {a}</small></span><span class='num'>{v}</span><span class='arr' aria-hidden='true'>›</span></button>", { w: x.w, n: capF(x.c.name), a: eur(rnd(x.avg)), v: eur(rnd(x.v)) });
    }).join("");
    return tpl("<div class='it-n3'>{!c}</div>{!cap}{!top}", {
      c: cell(past ? "Пришло" : "Придёт", eur(rnd(nb.income))) + cell(past ? "Ушло" : "Уйдёт", eur(rnd(nb.total))) + cell(nb.net < 0 ? "Больше на" : past ? "Осталось" : "Останется", eur(rnd(Math.abs(nb.net)))),
      cap: nb.cap === null || nb.cap === undefined ? "" : tpl("<div class='it-cap'><span>Капитал на конец месяца{!d}</span><b class='num'>{v}</b></div>", { v: eur(rnd(nb.cap)),
        d: nb.dcap === null ? "" : tpl("<small>{t}</small>", { t: Math.abs(nb.dcap) < 100 ? "не изменился" : (nb.dcap > 0 ? (past ? "вырос на " : "вырастет на ") : past ? "уменьшился на " : "уменьшится на ") + eur(rnd(Math.abs(nb.dcap))) }) }),
      top: rowsH ? tpl("<p class='an-sub'>Больше обычного</p>{!r}", { r: rowsH }) : "" });
  }
  function openWeek(y, w) { ui.year = String(y); ui.week = w; go("#year"); }
  function bindMonth(root, y) { root.querySelectorAll("[data-itw]").forEach(function (b) { b.onclick = function () { closeModal(); openWeek(y, Number(b.dataset.itw)); }; }); }

  routes.insights = function () {
    var y = String(ui.year), t = E.todayISO(), res = window.BudgetInsights.personal(state, y, insightCtx()), set = state.settings, ro = RO();
    var cur = t.slice(0, 4) === y, lastM = cur ? Math.max(0, Number(t.slice(5, 7)) - 2) : y < t.slice(0, 4) ? 11 : 0;
    var m = ui.itM && ui.itM.y === y ? ui.itM.m : lastM, hid = set.todoHidden || {}, arch = !!state.years[y].archived;
    var chips = E.MONTHS.map(function (n, i) {
      return tpl("<button type='button' data-itm='{i}' class='{c}' aria-pressed='{p}' aria-label='{f}'>{n}</button>", { i: i, c: (i === m ? "on" : "") + (monthStatus(y, i) === "fact" ? "" : " next"), p: i === m ? "true" : "false", f: n, n: E.MONTHS_SHORT[i] });
    }).join("");
    var out = tpl("<div class='page-head'>{!ch}</div><div class='it-g'><div><section class='an-ch it-m'><div class='an-chtop'><h2 class='an-chh'>{mn}</h2>{!op}</div><div class='an-sh'><div class='it-mm'>{!chips}</div>{!b}</div></section>", {
      ch: Plan.yearChips(y, true), mn: capF(E.MONTHS[m]), op: arch ? "" : "<button type='button' class='an-lk' id='itOpen'>Открыть в плане</button>", chips: chips, b: monthHtml(y, m) });

    if (res.good.length) out += tpl("<section class='an-ch it-good'><h2 class='an-chh'>Что получилось</h2><div class='an-sh'>{!r}</div></section>", {
      r: res.good.map(function (c) { return tpl("<div class='it-line'><b>{h}</b><p>{p}</p></div>", { h: c.h, p: c.p }); }).join("") });
    out += "</div><div>";

    // список для плана следующего года: отмечаем галочкой, строка открывает нужное место
    var plan = activeYears().filter(function (x) { return Number(x) > Number(y) && String(x) > t.slice(0, 4); })[0], chk = [], done = {}, planH = "", IN_CHK = {};
    if (plan && !ro && cur) {
      var ids = {}; res.good.concat(res.improve, res.info).forEach(function (c) { ids[c.id] = 1; });
      done = (set.planChk && set.planChk[plan]) || {};
      chk = [["rec", "Аренда, подписки, зарплата", "recurring"],
        ids.volatile && ["vol", "Бонус и крипта: заложить скромнее", "year"],
        ids.mandatory && ["tax", "Налоги: заложить на весь год", "year"],
        (ids.family || ids.heavy) && ["fam", "Праздники и дорогие месяцы", "year"],
        ids.coverage && ["food", "Еда и развлечения", "year"],
        ids.reserve && ["res", "Сколько откладывать каждый месяц", "recurring"]].filter(Boolean);
      IN_CHK = { volatile: 1, mandatory: 1, coverage: 1 };
      var left = chk.filter(function (q) { return !done[q[0]]; }).length;
      planH = tpl("<section class='an-ch it-plan'><h2 class='an-chh'>Проверить план на {y}</h2><p class='an-lead'>{l}</p><div class='an-sh'>{!r}</div></section>", { y: plan, l: left ? "Отмечай, что уже посмотрела." : "Всё проверено.",
        r: chk.map(function (q, i) { return tpl("<div class='it-chk'><label><input type='checkbox' data-itc='{k}'{!c}><span>{n}</span></label><button type='button' class='an-lk' data-itp='{i}' aria-label='Открыть: {n}'>Открыть</button></div>", { k: q[0], c: done[q[0]] ? " checked" : "", n: q[1], i: i }); }).join("") });
    }
    // что можно сделать: только то, у чего есть кнопка; × — больше не показывать
    var todo = ro || arch ? [] : (res.todo || []).filter(function (c) { return c.act && !IN_CHK[c.id] && !hid["ins:" + y + ":" + c.id]; });
    if (!ro && !arch) out += tpl("<section class='an-ch it-todo'><h2 class='an-chh'>Что можно сделать</h2><div class='an-sh'>{!r}</div></section>", {
      r: todo.length ? todo.map(function (c, i) {
        return tpl("<div class='it-do'><b>{h}</b><p>{p}</p><button type='button' class='btn' data-itd='{i}'>{l}</button><button type='button' class='it-x' data-itx='{i}' aria-label='Убрать «{h}»'>×</button></div>", { h: c.h, p: c.p, i: i, l: c.actLabel || "Открыть" });
      }).join("") : "<p class='it-ok'>Сейчас всё в порядке, делать ничего не нужно.</p>" });

    $main.innerHTML = out + planH + "</div></div>"; // esc-ok: части собраны через tpl()

    var keep = function () { var sy = scrollY; render(); scrollTo(0, sy); };
    $main.querySelectorAll("[data-itm]").forEach(function (b) { b.onclick = function () { ui.itM = { y: y, m: Number(b.dataset.itm) }; keep(); var f = $main.querySelector("[data-itm='" + b.dataset.itm + "']"); if (f) f.focus({ preventScroll: true }); }; });
    bindMonth($main, y);
    var op = $main.querySelector("#itOpen"); if (op) op.onclick = function () { openWeek(y, m * 5); };
    $main.querySelectorAll("[data-itd]").forEach(function (b) { b.onclick = function () { var c = todo[Number(b.dataset.itd)]; if (c.act === "year") return openWeek(c.yy || y, c.wk || 0); if (c.act === "recon") { ui.recWeek = null; ui.recStep = null; } else ui.year = String(c.yy || y); go("#" + c.act); }; });
    $main.querySelectorAll("[data-itx]").forEach(function (b) { b.onclick = function () { var c = todo[Number(b.dataset.itx)]; set.todoHidden = set.todoHidden || {}; set.todoHidden["ins:" + y + ":" + c.id] = "forever"; var sy = scrollY; changed(false, "Пункт скрыт"); scrollTo(0, sy); toast("Скрыто"); }; });
    $main.querySelectorAll("[data-itc]").forEach(function (b) { b.onchange = function () { set.planChk = set.planChk || {}; set.planChk[plan] = set.planChk[plan] || {}; if (b.checked) set.planChk[plan][b.dataset.itc] = 1; else delete set.planChk[plan][b.dataset.itc]; var sy = scrollY; changed(false, "Отметка изменена"); scrollTo(0, sy); }; });
    $main.querySelectorAll("[data-itp]").forEach(function (b) { b.onclick = function () { ui.year = String(plan); ui.week = 0; go("#" + chk[Number(b.dataset.itp)][2]); }; });
    Plan.bindYearChips(function (yy) { ui.year = yy; render(); });
  };
  routes.months = function () { location.replace("#insights"); };

  // «На что уходят деньги» — личные траты по категориям за неделю, месяц или год; ↑↓ — к тому же периоду прошлого года
  function spendCatsCard(y) {
    var pp = periodPick("an", y), weeks = pp.weeks;
    var rate = state.settings.rate || 1;
    function sums(yy) {
      if (!state.years[yy]) return null;
      var r = E.compute(state, yy), out = {};
      state.categories.forEach(function (c) {
        if (c.block === "income" || c.block === "savings" || !r.cells[c.id]) return;
        var t = 0; weeks.forEach(function (w) { var x = r.cells[c.id][w]; if (x && x.cents < 0) t -= x.cents; });
        if (c.currency === "RUB") t = Math.round(t / rate);
        if (t > 0) out[c.id] = t;
      });
      return out;
    }
    var a = sums(y), ids = Object.keys(a).sort(function (p, q) { return a[q] - a[p]; });
    var tot = ids.reduce(function (s2, k) { return s2 + a[k]; }, 0), mx = a[ids[0]] || 1, all = !!ui.anAll, top = window.innerWidth >= 1000 ? 10 : 8, shown = all ? ids : ids.slice(0, top);
    var cname = function (id) { var c = state.categories.find(function (x) { return x.id === id; }); return c ? c.name : id; };
    var navH = pp.nav(tpl("{tot}", { tot: eur(rnd(tot), { dec: 0 }) }));
    var html = tpl("<div class='card section an-cats' data-pcard='an' data-py='{y}'><div class='an-head'>{!seg}</div>{!nav}", {
      y: y, seg: pp.seg, nav: navH });
    html += ids.length ? "<div class='ut-cats'>" + shown.map(function (id) {
      var v = a[id];
      return tpl("<div class='uc-row'><span class='uc-n'>{name}</span><span class='uc-v'>{v}</span><span class='uc-track'><i style='width:{w}%'></i></span></div>", { name: cname(id), v: eur(rnd(v), { dec: 0 }), w: Math.max(3, Math.round(v / mx * 100)) });
    }).join("") + "</div>" : "<p class='muted per-empty'>За этот период трат нет.</p>";
    html += "<div class='an-cfoot'>" + (ids.length > top ? tpl("<button type='button' class='linkish an-lk' id='anAll'>{t}</button>", { t: all ? "Свернуть" : "Показать ещё " + (ids.length - top) }) : "");
    html += tpl("<details class='ut-how'><summary>Как считается</summary><ul class='small muted'><li>Расходы из плана за период: то, что запланировано, и то, что уже внесено фактом. Доходы и накопления не входят.</li>" +
      "<li>Рубли — по курсу {rate} ₽/€.</li></ul></details></div></div>", { rate: String(rate).replace(".", ",") });
    return html;
  }
  function bindSpendCats() {
    bindPeriods($main);
    var al = $main.querySelector("#anAll"); if (al) al.onclick = function () { ui.anAll = !ui.anAll; render(); };
  }
  // нажатие на график: берём ближайший по горизонтали элемент с подписью <title>, подпись — под графиком.
  // Графики со своей логикой нажатия (остаток, недели) не трогаем.
  function resetTips(except) {
    document.querySelectorAll("svg.an-act").forEach(function (svg) {
      if (svg === except) return;
      svg.classList.remove("an-act");
      svg.querySelectorAll(".an-on").forEach(function (g) { g.classList.remove("an-on"); });
      var t = svg.nextElementSibling; if (t && t.dataset.gen) t.parentNode.removeChild(t);
    });
  }
  function dvClose() { document.querySelectorAll(".an-dv-tip").forEach(function (t) { t.parentNode.removeChild(t); }); document.querySelectorAll(".an-dv.on").forEach(function (r) { r.classList.remove("on"); }); }
  function bindTips(root) {
    // нажатие мимо графика — все графики снова в общем виде
    if (!bindTips.doc) { bindTips.doc = true; document.addEventListener("click", function (ev) { var hit = ev.target.closest && ev.target.closest("svg.an-tap"); resetTips(hit); if (!(ev.target.closest && ev.target.closest(".an-dv"))) dvClose(); }); }
    // строки «Что изменилось»: нажатие — суммы за оба года под строкой, ещё нажатие или мимо — убрать
    root.querySelectorAll(".an-dv[data-dvt]").forEach(function (row) {
      row.onclick = function () {
        var was = row.classList.contains("on"); dvClose(); if (was) return;
        row.classList.add("on");
        var tip = document.createElement("div");
        tip.className = "an-tip an-dv-tip"; tip.textContent = row.dataset.dvt; // без названия — оно в строке, на которую нажала
        row.parentNode.insertBefore(tip, row.nextSibling);
      };
    });
    root.querySelectorAll(".an-sh svg[role='img']").forEach(function (svg) {
      if (svg.querySelector("[data-anm],[data-anw]")) return;
      var gs = Array.prototype.filter.call(svg.querySelectorAll("g"), function (g) { return g.firstElementChild && g.firstElementChild.tagName.toLowerCase() === "title"; });
      if (!gs.length) return;
      svg.classList.add("an-tap");
      svg.addEventListener("click", function (ev) {
        var best = null, bd = 1e9;
        gs.forEach(function (g) { var r = g.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - ev.clientX); if (d < bd) { bd = d; best = g; } });
        if (!best) return;
        if (best.classList.contains("an-on")) { svg.classList.add("an-act"); resetTips(); return; } // второе нажатие на тот же месяц — снять выбор
        gs.forEach(function (g) { g.classList.toggle("an-on", g === best); });
        svg.classList.add("an-act");
        var tip = svg.nextElementSibling;
        if (!tip || !tip.classList.contains("an-tip")) { tip = document.createElement("div"); tip.className = "an-tip"; tip.dataset.gen = "1"; svg.parentNode.insertBefore(tip, svg.nextSibling); }
        var t = best.firstElementChild.textContent, i = t.indexOf(":"), b = document.createElement("b");
        tip.textContent = "";
        b.textContent = i > 0 ? t.slice(0, i + 1) : t; tip.appendChild(b);
        if (i > 0) tip.appendChild(document.createTextNode(t.slice(i + 1)));
      });
    });
  }
  // помощники графиков v4 — их же рисует «Мы → Наши итоги»
  // ширина окна перешла порог телефон/компьютер или заметно поменялась — перерисовать графики под неё
  var fitW = window.innerWidth, fitT = null;
  window.addEventListener("resize", function () {
    clearTimeout(fitT);
    fitT = setTimeout(function () {
      var w = window.innerWidth, h = (location.hash || "").replace("#", "");
      if ((w >= 1000) === (fitW >= 1000) && Math.abs(w - fitW) < 80) return;
      fitW = w;
      if (/^(analysis|insights|shared|ustotals|us)/.test(h)) render();
    }, 250);
  });
  window.AnV4 = { ringSvg: ringSvg, bindTips: bindTips, AW: AW, fit: fitTwo, bwOf: function (slot, d) { return bwOf(slot, d); }, f1: f1, barP: barP, axT: axT, kLbl: kLbl, hatchDef: hatchDef, capF: capF, andList: andList, monthsSay: monthsSay, MPREP: MPREP, meterHtml: meterHtml };
  window.MonthSum = { html: monthHtml, bind: bindMonth };
})();
