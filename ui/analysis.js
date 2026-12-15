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
      ["Расходы итого", "total", 1], ["  на жизнь (без налогов)", "living"], ["Доходы − расходы", "net", 1], ["Отложено в накопления", "saved"], ["Капитал на конец месяца", "cap", 1], ["Изменение капитала", "dcap"], ["Доля сбережений", "rate"]];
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
  function bwOf(slot, d) { return AK === 1 ? d : Math.round(Math.min(slot * 0.55, d * 1.7)); }
  var MPREP = function (i) { return ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"][i]; };
  function f1(n) { return String(Math.round(n * 10) / 10); }
  function capF(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function kLbl(c) { var v = Math.abs(c) / 100000; return (c < 0 ? "−" : "") + (v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10).replace(".", ",")) + "k"; }
  function andList(a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " и " + a[a.length - 1] : a[0] || ""; }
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

  // остаток по месяцам: доходы − расходы; план заштрихован; выбранный месяц обведён, его цифры — под графиком
  function residualHtml(y, ms, sel) {
    var st = ms.map(function (_, i) { return monthStatus(y, i); });
    var nets = ms.map(function (m) { return m.income || m.total ? m.income - m.total : null; });
    var pmax = Math.max.apply(null, nets.map(function (v) { return Math.max(0, v || 0); }).concat([1])), nmax = Math.max.apply(null, nets.map(function (v) { return Math.max(0, -(v || 0)); }));
    var top = 12, bot = nmax ? 138 : 152, zero = top + (bot - top) * pmax / (pmax + nmax), k = (bot - top) / (pmax + nmax), slot = AW / 12, bw = bwOf(AW / 12, 21);
    var g = hatchDef("anHtR") + "<line x1='0' x2='" + AW + "' y1='" + f1(zero) + "' y2='" + f1(zero) + "' class='an-zero'/>"; // esc-ok: SVG из чисел, констант и esc()
    nets.forEach(function (v, i) {
      var x = i * slot + (slot - bw) / 2, plan = st[i] !== "fact";
      var tt = v === null ? "" : capF(E.MONTHS[i]) + (plan ? " (по плану)" : "") + ": осталось " + eur(rnd(v));
      var end = v === null ? zero : zero - v * k, p = v === null ? "" : barP(x, bw, zero, end, 4);
      g += "<g class='an-hit' data-anm='" + i + "'><title>" + esc(tt) + "</title><rect x='" + f1(i * slot) + "' y='0' width='" + f1(slot) + "' height='160' fill='transparent'/>" + // esc-ok: SVG из чисел, констант и esc()
        (p ? "<path d='" + p + "' class='" + (v < 0 ? "an-neg" : "an-pos") + "'/>" + (plan ? "<path d='" + p + "' fill='url(#anHtR)'/>" : "") : "") + // esc-ok: SVG из чисел, констант и esc()
        (i === sel && v !== null ? "<rect x='" + f1(x - 3) + "' y='" + f1(Math.min(zero, end) - 3) + "' width='" + (bw + 6) + "' height='" + f1(Math.abs(end - zero) + 6) + "' rx='6' class='an-sel'/>" : "") + "</g>"; // esc-ok: SVG из чисел, констант и esc()
      if (v !== null && v < 0) g += axT(x + bw / 2, end + 12, kLbl(v)).replace("an-ax", "an-ax an-negt");
      g += axT(i * slot + slot / 2, 174, E.MONTHS[i].charAt(0), "middle", i === sel);
    });
    var m = ms[sel], v = nets[sel], planSel = st[sel] !== "fact";
    var tip = v === null ? "" : tpl("<div class='an-tip'><b>{mn}{pl}:</b> пришло {i}, ушло {o}, {lbl} <b class='num'>{n}</b></div>", {
      mn: capF(E.MONTHS[sel]), pl: planSel ? " по плану" : "", i: eur(rnd(m.income)), o: eur(rnd(m.total)), lbl: v < 0 ? "не хватило" : "осталось", n: eur(rnd(Math.abs(v))) });
    var planM = st.map(function (s, i) { return s !== "fact" && nets[i] !== null ? i : -1; }).filter(function (i) { return i >= 0; });
    var note = planM.length ? "Заштриховано — по плану." : ""; // одна общая подпись, без перечня месяцев
    return "<svg viewBox='0 0 " + AW + " 178' width='100%' height='" + Math.round(178 * AK) + "' role='img' aria-label='Остаток по месяцам'>" + g + "</svg>" + tip + (note ? tpl("<p class='an-note'>{n}</p>", { n: note }) : ""); // esc-ok: SVG из чисел, констант и esc()
  }

  // капитал на конец месяца: этот год или 2 года; факт — линия с заливкой, план — пунктир; просадки — кружки
  function capChartSvg(ys) {
    var pts = [];
    ys.forEach(function (yy) { var r = E.compute(state, yy); for (var m = 0; m < 12; m++) { var v = r.capMonth[m]; if (v !== null && v !== undefined) pts.push({ yy: yy, m: m, v: v, fact: monthStatus(yy, m) === "fact" }); } });
    if (pts.length < 2) return "";
    // первую точку графика сравниваем с декабрём года перед ней
    var bY = String(Number(ys[0]) - 1), bV = state.years[bY] ? E.compute(state, bY).capMonth[11] : null;
    var was = function (i) { return i ? pts[i - 1].v : bV === undefined ? null : bV; };
    var lo = Math.min.apply(null, pts.map(function (p) { return p.v; })), hi = Math.max.apply(null, pts.map(function (p) { return p.v; }));
    var steps = [100000, 200000, 250000, 500000, 1000000, 2000000, 2500000, 5000000, 10000000], step = steps[steps.length - 1];
    for (var s = 0; s < steps.length; s++) if ((hi - lo) / steps[s] <= 3) { step = steps[s]; break; }
    var y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step; if (y1 === y0) y1 = y0 + step;
    var X = function (i) { return 6 + (AW - 12) * i / (pts.length - 1); }, Y = function (v) { return 118 - 100 * (v - y0) / (y1 - y0); };
    var g = "";
    for (var t = y0; t <= y1 + 1; t += step) g += "<line x1='0' x2='" + AW + "' y1='" + f1(Y(t)) + "' y2='" + f1(Y(t)) + "' class='an-grid'/>" + axT(0, Y(t) - 4, kLbl(t), "start"); // esc-ok: SVG из чисел, констант и esc()
    pts.forEach(function (p, i) { if (i && p.m === 0) g += "<line x1='" + f1(X(i)) + "' x2='" + f1(X(i)) + "' y1='14' y2='118' class='an-yr'/>"; if (p.m === 0) g += axT(X(i), 136, "янв " + p.yy, i ? "middle" : "start"); }); // esc-ok: SVG из чисел, констант и esc()
    g += axT(X(pts.length - 1), 136, E.MONTHS_SHORT[pts[pts.length - 1].m], "end");
    var lastF = -1; pts.forEach(function (p, i) { if (p.fact) lastF = i; });
    var fx = pts.slice(0, lastF + 1).map(function (p, i) { return f1(X(i)) + "," + f1(Y(p.v)); });
    if (fx.length > 1) g += "<polygon points='" + f1(X(0)) + ",118 " + fx.join(" ") + " " + f1(X(lastF)) + ",118' class='an-area'/><polyline points='" + fx.join(" ") + "' class='an-line'/>"; // esc-ok: SVG из чисел, констант и esc()
    if (lastF < pts.length - 1) g += "<polyline points='" + pts.slice(Math.max(0, lastF)).map(function (p, i) { return f1(X(i + Math.max(0, lastF))) + "," + f1(Y(p.v)); }).join(" ") + "' class='an-line plan'/>";
    // заметный рост: до трёх самых больших приростов за последний показанный год — зелёные точки
    var ups = []; pts.forEach(function (p, i) { if (was(i) !== null && p.fact && p.yy === ys[ys.length - 1] && p.v > was(i)) ups.push({ i: i, d: p.v - was(i) }); });
    var upMed = ups.map(function (u) { return u.d; }).sort(function (a, b) { return a - b; })[ups.length >> 1] || 0;
    ups.filter(function (u) { return u.d >= upMed * 1.5; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 3).forEach(function (u) {
      var p = pts[u.i]; g += "<circle cx='" + f1(X(u.i)) + "' cy='" + f1(Y(p.v)) + "' r='4' class='an-rise'/>"; // esc-ok: SVG из чисел
    });
    pts.forEach(function (p, i) {
      if (was(i) !== null && p.fact && p.yy === ys[ys.length - 1] && p.v < was(i)) g += "<circle cx='" + f1(X(i)) + "' cy='" + f1(Y(p.v)) + "' r='4' class='an-dip'><title>" + esc(capF(E.MONTHS[p.m]) + " " + p.yy + ": капитал уменьшился до " + eur(rnd(p.v))) + "</title></circle>"; // esc-ok: SVG из чисел, констант и esc()
    });
    if (lastF >= 0) g += "<circle cx='" + f1(X(lastF)) + "' cy='" + f1(Y(pts[lastF].v)) + "' r='4' class='an-now'/>"; // esc-ok: SVG из чисел, констант и esc()
    pts.forEach(function (p, i) { g += "<g class='an-pt'><title>" + esc(capF(E.MONTHS[p.m]) + " " + p.yy + ": капитал " + eur(rnd(p.v)) + (p.fact ? "" : " по плану")) + "</title><circle cx='" + f1(X(i)) + "' cy='" + f1(Y(p.v)) + "' r='3' fill='transparent'/></g>"; }); // esc-ok: SVG из чисел и esc()
    return "<svg viewBox='0 0 " + AW + " 140' width='100%' height='" + Math.round(140 * AK) + "' role='img' aria-label='Капитал на конец месяца'>" + g + "</svg>"; // esc-ok: SVG из чисел, констант и esc()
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
    var tot = ms.map(function (m) { return (m.base || 0) + (m.periodic || 0) + (m.subs_es || 0) + (m.subs_ru || 0); }), mx = Math.max.apply(null, tot.concat([1]));
    var slot = AW / 12, bw = bwOf(AW / 12, 21), k = 104 / mx, g = hatchDef("anHtB");
    ms.forEach(function (m, i) {
      var x = i * slot + (slot - bw) / 2, yb = 118, segs = [["an-pos", m.base || 0], ["an-blue", m.periodic || 0], ["an-amber", (m.subs_es || 0) + (m.subs_ru || 0)]].filter(function (s) { return s[1] > 0; });
      var parts = "", yTop = yb;
      segs.forEach(function (s, j) {
        var h = s[1] * k, last = j === segs.length - 1, y2 = yb - h;
        parts += last ? "<path d='" + barP(x, bw, yb, y2, 3.5) + "' class='" + s[0] + "'/>" : "<rect x='" + f1(x) + "' y='" + f1(y2 + 1) + "' width='" + bw + "' height='" + f1(Math.max(0, h - 1)) + "' class='" + s[0] + "'/>"; // esc-ok: SVG из чисел, констант и esc()
        yb = y2; yTop = y2;
      });
      if (monthStatus(y, i) !== "fact" && tot[i]) parts += "<rect x='" + f1(x) + "' y='" + f1(yTop) + "' width='" + bw + "' height='" + f1(118 - yTop) + "' fill='url(#anHtB)'/>"; // esc-ok: SVG из чисел, констант и esc()
      g += "<g><title>" + esc(capF(E.MONTHS[i]) + ": базовые " + eur(rnd(m.base || 0)) + ", периодические " + eur(rnd(m.periodic || 0)) + ", подписки " + eur(rnd((m.subs_es || 0) + (m.subs_ru || 0)))) + "</title>" + parts + "</g>" + axT(x + bw / 2, 136, E.MONTHS[i].charAt(0)); // esc-ok: SVG из чисел, констант и esc()
    });
    return "<svg viewBox='0 0 " + AW + " 140' width='100%' height='" + Math.round(140 * AK) + "' role='img' aria-label='Расходы по блокам'>" + g + "</svg>"; // esc-ok: SVG из чисел, констант и esc()
  }

  // разница с планом по неделям за год: выше, неделю можно нажать — её цифры под графиком
  function weeksHtml(r, y, lastW, sel) {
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
    idx.forEach(function (w, j) { if (j === 0 || r.weeks[w].month !== r.weeks[idx[j - 1]].month) g += axT(j * slot + slot / 2, 150, E.MONTHS[r.weeks[w].month - 1].charAt(0), j === 0 ? "start" : "middle"); }); // esc-ok: axT экранирует
    var v = vals[sel];
    var tip = sel < 0 ? "" : v === null ? tpl("<div class='an-tip'><b>{w}:</b> сверки не было</div>", { w: shortWeek(y, idx[sel]) }) :
      tpl("<div class='an-tip'><b>{w}:</b> на счетах {how} <b class='num'>{a}</b></div>", { w: shortWeek(y, idx[sel]), how: Math.abs(v) < 100 ? "ровно по плану" : v > 0 ? "больше плана на" : "меньше плана на", a: Math.abs(v) < 100 ? "" : eur(rnd(Math.abs(v))) });
    return "<svg viewBox='0 0 " + AW + " 154' width='100%' height='" + Math.round(154 * AK) + "' role='img' aria-label='Разница с планом по неделям'>" + g + "</svg>" + tip; // esc-ok: SVG и tip собраны выше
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
    var mx = Math.max.apply(null, d.list.map(function (o) { return o.v; }).concat([1])), slot = AW / d.list.length, bw = bwOf(AW / d.list.length, 21), k = 92 / mx, g = "";
    d.list.forEach(function (o, i) {
      var x = i * slot + (slot - bw) / 2, end = 118 - o.v * k;
      g += "<g><title>" + esc(capF(E.MONTHS[o.m]) + " " + o.yy + ": по плану " + eur(rnd(o.v))) + "</title><path d='" + barP(x, bw, 118, end, 4) + "' class='" + (o.peak ? "an-ink" : "an-plan") + "'/></g>"; // esc-ok: SVG из чисел, констант и esc()
      if (o.peak) g += axT(x + bw / 2, end - 5, kLbl(o.v), "middle", true);
      g += axT(x + bw / 2, 136, E.MONTHS[o.m].charAt(0), "middle", o.peak);
    });
    var ym = 118 - d.med * k;
    g += "<line x1='0' x2='" + AW + "' y1='" + f1(ym) + "' y2='" + f1(ym) + "' class='an-med'/>"; // esc-ok: SVG из чисел, констант и esc()
    return "<svg viewBox='0 0 " + AW + " 140' width='100%' height='" + Math.round(140 * AK) + "' role='img' aria-label='Расходы по плану на 12 месяцев'>" + g + "</svg>"; // esc-ok: SVG из чисел, констант и esc()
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
    return rate === null || rate === undefined ? "" : tpl("<section class='an-hero2'><div class='an-ringw'>{!ring}<span class='an-rv num'>{r}</span></div><p class='an-hs'>полный круг — 20% доходов</p><p class='an-ht'>{v} <b class='num'>{s}</b></p>{!more}</section>", {
      ring: ringSvg(rate), r: pctS(Math.max(0, rate)), v: planned ? (saved >= 0 ? "К концу года отложишь" : "По плану уйдёт больше, чем придёт, на") : saved >= 0 ? "Отложила" : "Потратила больше, чем пришло, на", s: eur(rnd(Math.abs(saved))),
            more: rate < 0.2 && toRing > 0 ? tpl("<p class='an-hs2'>До 20% не хватает <span class='num'>{v}</span></p>", { v: eur(rnd(toRing)) }) : rate >= 0.2 ? "<p class='an-hs2'>Это больше 20% доходов :)</p>" : "" });
    }

    // ---- 1. хватает ли дохода ----
    var fm = fact.reduce(function (o, i) { o.inc += ms[i].income; o.out += ms[i].total; return o; }, { inc: 0, out: 0 });
    // база для «Хватает ли дохода?»: с планом — прошедшие месяцы + план на остальные; без плана — только прошедшие
    var allM = ms.map(function (m, i) { return m.income || m.total ? i : -1; }).filter(function (i) { return i >= 0; });
    var planLeft = allM.filter(function (i) { return fact.indexOf(i) < 0; });
    var basisF = canPlan(y) && !!ui.anFact, bm = basisF ? fact : allM;
    var sumOf = function (rows, list, k) { return list.reduce(function (s0, i) { return s0 + ((rows[i] && rows[i][k]) || 0); }, 0); };
    var bInc = sumOf(ms, bm, "income"), bOut = sumOf(ms, bm, "total"), bLiv = sumOf(ms, bm, "living");
    var pInc = prev ? sumOf(prev.months, bm, "income") : 0, pOut = prev ? sumOf(prev.months, bm, "total") : 0;
    var minus = bm.filter(function (i) { return ms[i].income - ms[i].total < 0; });
    var span = function (list) { return !list.length ? "" : list.length === 1 ? E.MONTHS[list[0]] : E.MONTHS_SHORT[list[0]] + "–" + E.MONTHS_SHORT[list[list.length - 1]]; };
    var basisNote = basisF ? "Сколько осталось от доходов за " + span(fact) + "." : !planLeft.length ? "Сколько осталось от доходов за год." : !fact.length ? "Сколько останется от доходов за год по плану." :
      "Сколько останется от доходов за год. " + capF(span(planLeft)) + " — по плану.";
    var lead1 = !bm.length ? "" : (basisF ? "За " + nMon(fact.length) + " пришло " + (bInc >= bOut ? "больше" : "меньше") + ", чем ушло. " :
      planLeft.length ? "За год по плану придёт " + (bInc >= bOut ? "больше" : "меньше") + ", чем уйдёт. " : "За год пришло " + (bInc >= bOut ? "больше" : "меньше") + ", чем ушло. ") +
      (!minus.length ? "Ни одного месяца в минусе." : minus.length <= 3 ? "В минусе " + "только " + mn(minus) + "." : "В минусе " + nMon(minus.length) + ".");
    function dl(cur, pr, spend) {
      if (!prev || !pr) return "";
      var d = (cur - pr) / Math.abs(pr), bad = spend ? d > 0.02 : d < -0.02;
      return tpl("<small class='{c}'>{a} {v}% к {y}</small>", { c: bad ? "an-bad" : "", a: d >= 0 ? "↗" : "↘", v: Math.abs(Math.round(d * 100)), y: prevY });
    }
    var bi = -1; bm.forEach(function (i) { if (bi < 0 || ms[i].total > ms[bi].total) bi = i; });
    var kp = tpl("<div class='an-kp'><div><small>Доходы</small><b class='num'>{inc}</b>{!dinc}</div><div><small>Расходы</small><b class='num'>{out}</b>{!dout}</div>" +
      "<div><small>На жизнь в месяц</small><b class='num'>{liv}</b><small>без налогов и соцстраха</small></div>{!top}</div>", {
        inc: eur(rnd(bInc)), dinc: dl(bInc, pInc), out: eur(rnd(bOut)), dout: dl(bOut, pOut, true), liv: eur(rnd(bm.length ? bLiv / bm.length : 0)),
        top: bi < 0 ? "" : tpl("<div><small>Самый дорогой</small><b class='num'>{v}</b><small>{m}{p}</small></div>", { v: eur(rnd(ms[bi].total)), m: E.MONTHS[bi], p: fact.indexOf(bi) < 0 ? ", по плану" : "" }) });
    var hero = heroHtml(bInc, bOut); // период уже назван в подзаголовке главы
    var planSw = canPlan(y) ? tpl("<button type='button' class='an-plansw' id='anFact' role='switch' aria-checked='{c}'><span>Только факт</span><i aria-hidden='true'></i></button>", { c: ui.anFact ? "true" : "false" }) : "";
    kp = hero + kp; // esc-ok: hero и kp собраны через tpl()
    var sel = ui.anSel !== undefined && ui.anSel !== null && ms[ui.anSel] ? ui.anSel : Math.max(0, lastFact);
    var ch1 = tpl("<div class='an-sh'>{!kp}</div>", { kp: kp });
    var posN = allM.filter(function (i2) { return ms[i2].income - ms[i2].total >= 0; }), bestM = -1;
    allM.forEach(function (i2) { if (bestM < 0 || ms[i2].income - ms[i2].total > ms[bestM].income - ms[bestM].total) bestM = i2; });
    var lead1b = allM.length ? "Доходы минус расходы. Нажми на месяц — покажу цифры." : "";
    var ch1b = tpl("<div class='an-sh'><div id='anRes'>{!res}</div></div>", { res: residualHtml(y, ms, sel) });

    // ---- 2. растёт ли капитал + запас ----
    var dcap = t.dcap || 0, dips = fact.filter(function (i) { return (ms[i].dcap || 0) < 0; });
    // год не закончен — сначала факт (на конец последнего сверенного месяца), потом план; «вырос» о плане не говорим
    var capEnd0 = ms[11] && ms[11].cap, dFact = lastFact >= 0 && lastFact < 11 && capEnd0 !== null && capEnd0 !== undefined && ms[lastFact].cap !== null ? ms[lastFact].cap - (capEnd0 - dcap) : null;
    var lead2 = (dFact !== null ? (dFact >= 0 ? "Да, с начала года вырос на " : "Пока нет: с начала года уменьшился на ") + eur(rnd(Math.abs(dFact))) + ". За весь год по плану " + eur(rnd(dcap), { plus: true }) + "." :
      lastFact < 0 ? "За год по плану " + eur(rnd(dcap), { plus: true }) + "." :
      (dcap >= 0 ? "Да, за год вырос на " : "Нет, за год уменьшился на ") + eur(rnd(Math.abs(dcap))) + ".");
    var ys = years().filter(function (yy) { return Number(yy) <= Number(y); }), two = ys.length > 1 && !ui.anCapOne; // «Этот год | 2 года»: вся история с каждым годом сжимала бы график (15 дек)
    var capYs = ys.slice(two ? -2 : -1);
    var capNow = lastFact >= 0 ? ms[lastFact].cap : t.cap, capEnd = ms[11] && ms[11].cap;
    var cs = capNow === null || capNow === undefined ? ["—", ""] : (function (s) { var i = s.lastIndexOf(","); return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i)]; })(eur(rnd(capNow)));
    var avgOut = fact.length ? fm.out / fact.length : 0, cushion = avgOut > 0 && capNow ? capNow / avgOut : null, goal = 6;
    var cushH = cushion === null ? "" : "<div class='an-hr'></div>" + meterHtml("На сколько хватит денег", String(Math.round(cushion * 10) / 10).replace(".", ",") + " " + plural(Math.floor(cushion) === cushion ? cushion : 2, "месяц", "месяца", "месяцев"),
      cushion, 3, goal, Math.max(8, Math.ceil(cushion)), "Если доходов не будет, а тратить как обычно — " + eur(rnd(avgOut)) + " в месяц. " +
      (cushion >= goal ? "Цель — " + goal + " месяцев, уже есть :)" : "До цели в " + goal + " месяцев не хватает " + eur(rnd(goal * avgOut - capNow)) + "."), false);
    var ch2 = tpl("<div class='an-sh'><div class='an-shh'><h3>Капитал по месяцам</h3>{!seg}</div><p class='an-bign num'>{a}<span class='c'>{b}</span></p><p class='an-note'>{note}</p>{!chart}{!dips}{!cush}</div>", {
      seg: ys.length > 1 ? tpl("<span class='an-seg'><button type='button' data-ancap='1' class='{a}' aria-pressed='{pa}'>Этот год</button><button type='button' data-ancap='0' class='{b}' aria-pressed='{pb}'>2 года</button></span>", { a: two ? "" : "on", b: two ? "on" : "", pa: two ? "false" : "true", pb: two ? "true" : "false" }) : "",
      a: cs[0], b: cs[1], note: "все твои деньги" + (lastFact >= 0 ? " на конец " + E.MONTHS_GEN[lastFact] : lastFact < 0 ? " на конец года по плану" : "") + (lastFact >= 0 && lastFact < 11 && capEnd ? " · к концу года по плану " + eur(rnd(capEnd)) : ""),
      chart: capChartSvg(capYs), cush: cushH, dips: dips.length ? tpl("<p class='an-note'>{t}</p>", { t: "Красные точки — капитал уменьшился, зелёные — заметно вырос." }) : "" });

    // ---- 3. куда уходят деньги ----
    var yoy = [], lead3 = "";
    if (state.years[prevY]) {
      var ta = E.categoryTotals(state, y), tb = E.categoryTotals(state, prevY);
      state.categories.forEach(function (c) {
        if (c.block === "income" || c.block === "savings") return;
        var cur = ta[c.id] || 0, pr = tb[c.id] || 0, d = cur - pr;
        if (pr > 0 && Math.abs(d) >= 10000 && Math.abs(d / pr) >= 0.15) yoy.push({ c: c, d: d, p: d / pr, cur: cur, pr: pr });
      });
      var ups = yoy.filter(function (x) { return x.d > 0; }).sort(function (p, q) { return q.d - p.d; }).slice(0, 3);
      var downs = yoy.filter(function (x) { return x.d < 0; }).sort(function (p, q) { return p.d - q.d; }).slice(0, 3);
      yoy = ups.concat(downs);
      var q = function (x) { return "«" + x.c.name + "»"; };
      lead3 = ups.length ? "Больше, чем в " + prevY + ": " + ups.slice(0, 2).map(q).join(", ") + "." + (downs.length ? " Меньше: " + q(downs[0]) + "." : "") : downs.length ? "Меньше, чем в " + prevY + ": " + downs.slice(0, 2).map(q).join(", ") + "." : "";
    }
    var mxd = Math.max.apply(null, yoy.map(function (x) { return Math.abs(x.d); }).concat([1]));
    var yoyH = !yoy.length ? "" : tpl("<div class='an-hr'></div><h3>Что изменилось с {p} года</h3><p class='an-note an-note0'>{per}</p><div class='an-dv-ax'><span>← тратишь меньше</span><span>тратишь больше →</span></div>{!rows}", {
      p: prevY, per: canPlan(y) ? "Весь год с планом. Только заметное." : "Только заметное.", rows: yoy.map(function (x) {
        var w = Math.abs(x.d) / mxd * 50;
        // по нажатию — абсолютные суммы
        return tpl("<div class='an-dv' data-dvt='{t}'><div class='an-dv-h'>{!ic}<span class='an-dv-n'>{n}</span><b class='num {c}'>{v}</b><small>{pc}</small></div><div class='an-dv-tr'><i class='{c2}' style='left:{l}%;width:{w}%'></i></div></div>", {
          ic: Us.catIcon(x.c.name), n: x.c.name, c: x.d > 0 ? "an-bad" : "an-good", v: eur(rnd(x.d), { plus: true }), pc: (x.p > 0 ? "+" : "−") + Math.abs(Math.round(x.p * 100)) + "%",
          c2: x.d > 0 ? "an-neg-b" : "an-pos-b", l: f1(x.d > 0 ? 50 : 50 - w), w: f1(w), t: y + ": " + eur(rnd(x.cur)) + " · " + prevY + ": " + eur(rnd(x.pr)) });
      }).join("") });
    // структура года — доли от дохода после налогов и соцстраха
    var strH = "";
    var afterTax = (t.income || 0) - (t.mandatory || 0);
    if (afterTax > 0 && window.BudgetInsights) {
      var tc = E.categoryTotals(state, y), joy = 0, fixed = 0;
      state.categories.forEach(function (c) { if (c.block === "income" || c.block === "savings" || c.mandatory) return; var v = tc[c.id] || 0; if (window.BudgetInsights.isJoy(c)) joy += v; else fixed += v; });
      var sv = afterTax - joy - fixed;
      var rm = function (name, v, lo, hi) {
        var p = v / afterTax, inside = p >= lo && p <= hi;
        return meterHtml(name, pctS(p), p * 100, lo * 100, hi * 100, 70, "обычно " + Math.round(lo * 100) + "–" + Math.round(hi * 100) + "%" + (inside ? "" : p < lo ? ", у тебя меньше" : ", у тебя больше"), inside);
      };
      strH = tpl("<div class='an-hr'></div><h3>На что уходит доход</h3><p class='an-note an-note0'>{per}Доход — уже без налогов, соцстраха и бухгалтерии.</p>", { per: canPlan(y) ? "Весь год с планом. " : "" }) +
        rm("Жильё, счета, еда и остальное", fixed, 0.5, 0.6) + rm("Остаётся", Math.max(0, sv), 0.1, 0.2) + // esc-ok: SVG из чисел, констант и esc()
        rm("Траты на радость", joy, 0.2, 0.35); // esc-ok: SVG из чисел, констант и esc()
    }
    // расходы по блокам + короткий вывод
    var bases = fact.map(function (i) { return ms[i].base || 0; }), avgB = bases.reduce(function (s2, v) { return s2 + v; }, 0) / (bases.length || 1);
    var cv = bases.length > 2 ? Math.sqrt(bases.reduce(function (s2, v) { return s2 + (v - avgB) * (v - avgB); }, 0) / bases.length) / (avgB || 1) : 1;
    var pers = ms.map(function (m) { return m.periodic || 0; }), pSorted = pers.slice().sort(function (p, q) { return p - q; }), pMed = pSorted[6];
    var pPeaks = pers.map(function (v, i) { return v > pMed * 1.6 && v > 30000 ? i : -1; }).filter(function (i) { return i >= 0; }).slice(0, 3);
    var bNote = (cv < 0.12 ? "Базовые почти не меняются. " : "") + (pPeaks.length ? "Периодических больше всего в " + andList(pPeaks.map(MPREP)) + "." : "");
    var blkH = tpl("<div class='an-hr'></div><h3>Расходы по месяцам</h3>{!svg}<div class='an-lg'><span><i class='an-pos-b'></i>базовые</span><span><i class='an-blue-b'></i>периодические</span><span><i class='an-amber-b'></i>подписки ES и RU</span></div>{!note}", {
      svg: blocksSvg(y, ms), note: bNote ? tpl("<p class='an-note'>{n}</p>", { n: bNote.trim() }) : "" });
    var ch3 = "<div class='an-sh an-sh-cats'>" + g("cats") + yoyH + strH + blkH + "</div>"; // esc-ok: SVG из чисел, констант и esc()

    // ---- 4. совпадает ли план с жизнью ----
    // у архивного года (из таблицы) сверок по неделям нет — главы тоже нет; раньше «Анализ» за такой год не открывался
    var r = E.compute(state, y), wNow = E.weekOfDate(E.todayISO()), lastW = !r.fact || String(y) > E.todayISO().slice(0, 4) ? -1 : wNow && String(wNow.year) === String(y) ? wNow.idx - 1 : r.weeks.length - 1;
    var dn = []; for (var i = 0; i <= lastW; i++) if (r.fact[i] !== null) dn.push(Math.abs(r.diff[i]));
    dn.sort(function (p, q) { return p - q; });
    var med = dn.length ? dn[Math.floor(dn.length / 2)] : null;
    var cnt = lastW >= 0 ? Home.reconCount(y, r) : { all: 0, done: 0 }, nCal = cnt.all, nDone = cnt.done; // календарные недели, тот же счёт, что в Сверке
    var lead4 = lastW >= 0 ? "Сверено " + nDone + " " + plural(nDone, "неделя", "недели", "недель") + " из " + nCal + "." + (med !== null ? " Обычная разница с планом — " + eur(rnd(med)) + "." : "") : "";
    var lastRw = -1; for (var w2 = 0; w2 <= lastW; w2++) if (r.fact[w2] !== null) lastRw = w2;
    var wsel = ui.anWk !== undefined && ui.anWk !== null && ui.anWk <= lastW ? ui.anWk : lastRw;
    var wk = lastW >= 0 ? { html: weeksHtml(r, y, lastW, wsel) } : null;
    var ch4 = !wk ? "" : tpl("<div class='an-sh'><h3>Разница с планом по неделям</h3><div id='anWk'>{!w}</div><div class='an-lg'><span><i class='an-pos-b'></i>на счетах больше плана</span><span><i class='an-neg-b'></i>меньше</span><span><i class='an-miss-b'></i>не сверяла</span></div><p class='an-note'>Нажми на неделю — покажу разницу.</p></div>", { w: wk.html });

    // ---- 5. что впереди ----
    var ad = aheadData(y), lead5 = "", ch5 = "";
    if (ad) {
      var peaks = ad.list.filter(function (o) { return o.peak; });
      if (peaks.length) {
        var lastPk = ad.list.indexOf(peaks[peaks.length - 1]), extra = peaks.reduce(function (s2, o) { return s2 + o.v - ad.med; }, 0);
        var per = Math.ceil(extra / Math.max(1, lastPk) / 1000) * 10;
        lead5 = capF(andList(peaks.map(function (o) { return E.MONTHS[o.m]; }))) + (peaks.length === 1 ? " — дорогой месяц" : " — дорогие месяцы") + ". Если откладывать с " + E.MONTHS_GEN[ad.list[0].m] + " по " + E.fmt(per * 100, { whole: true }) + " € в месяц, " + (peaks.length === 1 ? "он пройдёт" : "они пройдут") + " спокойно.";
      } else lead5 = "Дорогих месяцев в ближайший год нет.";
      ch5 = tpl("<div class='an-sh'><h3>Расходы по плану: {per}</h3>{!svg}<p class='an-note'>Пунктир — обычный месяц: {m}.</p><a class='btn an-btn2' href='#year'>Открыть план ›</a></div>", { svg: aheadSvg(ad), m: eur(rnd(ad.med)), per: E.MONTHS[ad.list[0].m] + " " + ad.list[0].yy + " — " + E.MONTHS[ad.list[ad.list.length - 1].m] + " " + ad.list[ad.list.length - 1].yy });
    }

    // ---- таблицы: свёрнутые строки ----
    var strip = function (s) { return s.replace(/<h2>[^<]*<\/h2>/, ""); };
    var tables = tpl("<div class='an-sh an-tbls'><details class='an-lr'><summary><span class='an-lrt'><b>По месяцам</b><small>доходы, расходы, остаток, капитал{mix}</small></span><span class='an-car' aria-hidden='true'>▾</span></summary>{!a}</details>" +
      "<details class='an-lr'><summary><span class='an-lrt'><b>Категории год к году</b><small>{yy}{per}, разница и доля</small></span><span class='an-car' aria-hidden='true'>▾</span></summary>{!b}</details></div>", {
        a: strip(g("tables")), b: strip(g("tables2")), yy: (function () { var l = years().filter(function (x) { return Math.abs(Number(x) - Number(y)) <= 2; }); return l.length > 1 ? l[0] + "–" + l[l.length - 1] : l[0]; })(), per: canPlan(y) ? ", весь год с планом" : "", mix: canPlan(y) ? ", весь год с планом" : "" });

    var chap = [
      ["cap", "Капитал", "Растёт ли капитал?", lead2, ch2],
      ["inc", "Сбережения", "Доля сбережений", basisNote, ch1],
      ["mon", "Месяцы", "Остаток по месяцам", lead1b, ch1b],
      ["cat", "Траты", "Куда уходят деньги?", lead3, ch3],
      ["pl", "План и жизнь", "Совпадает ли план с жизнью?", lead4, ch4],
      ["fw", "Впереди", "Что впереди?", lead5, ch5],
      ["tb", "Таблицы", "Таблицы", "", tables]
    ].filter(function (c) { return c[4]; });
    var body = chap.map(function (c) { return tpl("<section class='an-ch' id='anch-{k}'>{!top}{!lead}{!b}</section>", { k: c[0], top: tpl(c[0] === "inc" && planSw ? "<div class='an-chtop'><h2 class='an-chh'>{h}</h2>{!sw}</div>" : "<h2 class='an-chh'>{h}</h2>", { h: c[2], sw: planSw }), lead: c[3] ? tpl("<p class='an-lead'>{l}</p>", { l: c[3] }) : "", b: c[4] }); });
    body.splice(body.length - 1, 0, "<div id='family'></div>");
    var foot = tpl("<p class='an-foot'>Суммы в €, расходы плюсом. Рубли по курсу {r} ₽/€.</p>", { r: String(state.settings.rate).replace(".", ",") });
    // чипы-навигация убраны: внизу страницы до них не дотянуться, глава читается подряд
    return html.slice(0, segAt[0][1]) + body.join("") + foot;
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
        var rows = [["Доходы", "income"], ["Расходы", "total"], ["На жизнь (без налогов)", "living"], ["Отложено в накопления", "saved"], ["Капитал на конец года", "cap"], ["Изменение капитала", "dcap"]];
        var html = tpl("<section class='an-ch'><h2 class='an-chh'>Наши финансы</h2><p class='an-lead'>Суммы в евро. Подробный разбор — во вкладке «Мы».{pl}</p><div class='an-sh an-fam'><div class='tbl-wrap'><table class='an-tbl'><thead><tr><th></th>{!ths}<th class='n'>Вместе</th></tr></thead><tbody>", {
          pl: canPlan(y) ? " Здесь всегда весь год, с планом." : "", ths: cols.map(function (c) { return tpl("<th class='n'>{n}{h}</th>", { n: c.name, h: c.hidden ? " *" : "" }); }).join("") });
        var whole = function (v) { return E.fmt(Math.round(v / 100) * 100); }; // без центов: три колонки чисел на телефоне
        rows.forEach(function (r) {
          var sum = 0, any = false;
          var tds = cols.map(function (c) { var v = c.t[r[1]]; if (v !== null && v !== undefined) { sum += v; any = true; } return tpl("<td class='n'>{v}</td>", { v: v === null || v === undefined ? "—" : whole(v) }); }).join("");
          html += tpl("<tr><td>{name}</td>{!tds}<td class='n'><b>{sum}</b></td></tr>", { name: r[0], tds: tds, sum: any ? whole(sum) : "—" });
        });
        html += "</tbody></table></div>" + (cols.some(function (c) { return c.hidden; }) ? "<p class='small muted'>* есть скрытые личные категории — в итоги не входят.</p>" : "") + "<a class='btn an-btn2' href='#us'>Наши итоги ›</a></div></section>";
        box.innerHTML = html;
      });
  }

  // ===== ВЫВОДЫ =====
  routes.insights = function () {
    fitCharts();
    var curY = ui.year, res = window.BudgetInsights.personal(state, curY, insightCtx());
    // вопросы к плану следующего года — только те, что относятся к найденному
    var plan = activeYears().filter(function (y) { return Number(y) > Number(curY); })[0], q = [];
    if (plan) {
      var ids = {}; res.good.concat(res.improve, res.info).forEach(function (c) { ids[c.id] = 1; });
      q.push("Регулярные суммы (аренда, коммуналка, подписки) — актуальны?");
      if (ids.volatile) q.push("Бонус и крипта: заложить их скромнее?");
      if (ids.mandatory) q.push("Налоги и соцстрах — заложен полный год?");
      if (ids.family || ids.heavy) q.push("Праздники семьи и дорогие месяцы — откладывать заранее?");
      if (ids.coverage) q.push("Еда и развлечения — оставить или поправить?");
      if (ids.idle) q.push("Деньги в обращении — часть под процент?");
      if (ids.reserve) q.push("Отложить столько, чтобы хватило на 6 месяцев без доходов?");
    }
    var after = q.length ? tpl("<div class='card' style='margin-top:12px'><h3 style='margin:0 0 8px'>Решить для плана {plan}</h3><ol class='muted' style='margin:0;padding-left:20px'>{!li}</ol></div>",
      { plan: plan, li: q.map(function (x) { return tpl("<li>{x}</li>", { x: x }); }).join("") }) : "";
    var mp = monthsPart(curY);
    var html = tpl("<div class='page-head'>{!chips}</div><section class='an-ch'><h2 class='an-chh'>Итоги месяцев</h2>{!mh}</section>" +
      "<section class='an-ch'><h2 class='an-chh'>Выводы за {y}</h2><p class='an-lead'>{sub} Считаются сами из плана, сверок и общих трат.</p>", {
      y: curY, mh: mp.html, sub: res.plan ? "По плану: год ещё не начался." : "Сначала — что получилось, потом — что можно улучшить и один шаг вперёд.", chips: Plan.yearChips(curY, false) });
    html += sandwichHtml(res, { after: after }) + "</section>";
    $main.innerHTML = html;
    mp.bind();
    bindInsights($main);
    Plan.bindYearChips(function (yy) { ui.year = yy; render(); });
  };

  // ===== ИТОГИ МЕСЯЦЕВ: последний закрытый месяц подробно, остальные — строками =====
  function monthSummaryHtml(ms, open) {
    var nb = ms.numbers, li = function (z, mk, h, p) { return tpl("<li class='{z}'><span class='mk' aria-hidden='true'>{mk}</span><span><b>{h}</b>{p}</span></li>", { z: z, mk: mk, h: h, p: p ? " " + p : "" }); };
    return tpl("<div class='ms-nums4'><div><span>доходы</span><b class='pos'>{inc}</b></div><div><span>расходы</span><b>{tot}</b></div>" +
      "<div><span>осталось</span><b>{!net}</b></div><div><span>капитал</span><b>{!cap}</b></div></div><ul class='ms-list'>{!items}</ul>", {
        inc: eur(rnd(nb.income), { dec: 0 }), tot: eur(rnd(nb.total), { dec: 0 }), net: trendHtml(nb.net), cap: nb.dcap === null ? "—" : trendHtml(nb.dcap),
        items: ms.good.map(function (c) { return li("good", "✓", c.h, c.p); }).join("") + ms.improve.map(function (c) { return li("improve", "↗", c.h, c.p); }).join("") + (ms.next ? li("next", "→", ms.next, "") : "") });
  }
  // «Итоги»: «Итоги месяцев» и «Мои выводы» — одна вкладка; эта часть — месяцы
  function monthsPart(y) {
    var INS = window.BudgetInsights;
    var t = E.todayISO(), curY = t.slice(0, 4), curM = Number(t.slice(5, 7)) - 1;
    var lastM = String(y) === curY ? curM - 1 : String(y) < curY ? 11 : -1;
    var html = "";
    if (lastM < 0) return { html: tpl("<p class='an-note an-note0'>Здесь появятся итоги, когда закончится первый месяц {y} года.</p>", { y: y }), bind: function () {} };
    var first = INS.month(state, y, lastM, insightCtx());
    html += tpl("<section class='card ms-open'><div class='row'><h2 style='margin:0'>{m}</h2><span class='spacer'></span></div>{!sum}</section>", { m: E.MONTHS[lastM][0].toUpperCase() + E.MONTHS[lastM].slice(1), sum: monthSummaryHtml(first) });
    if (lastM > 0) {
      html += "<section class='card ms-rows'>";
      for (var m = lastM - 1; m >= 0; m--) {
        var nb = INS.month(state, y, m, insightCtx()).numbers;
        html += tpl("<button type='button' class='ms-row' data-mm='{m}'><span class='ms-tx'><b>{name}</b><small>расходы {tot} · осталось {net}</small></span><span class='ms-cap {c}'>{cap}</span><span class='arr'>›</span></button>", {
          m: m, name: E.MONTHS[m][0].toUpperCase() + E.MONTHS[m].slice(1), tot: eur(rnd(nb.total), { dec: 0 }), net: eur(rnd(nb.net), { dec: 0, plus: true }),
          c: tone(nb.dcap || 0), cap: nb.dcap === null ? "" : eur(rnd(nb.dcap), { dec: 0, plus: true }) });
      }
      html += "</section>";
    }
    return { html: html, bind: function () {
    $main.querySelectorAll("[data-mm]").forEach(function (b) {
      b.onclick = function () {
        var m = Number(b.dataset.mm), ms = INS.month(state, y, m, insightCtx());
        modal(tpl("<div class='m-body month-sum'><h2>Итог месяца: {m}</h2>{!sum}</div><div class='m-foot'><span class='spacer'></span><button class='btn primary' data-act='ok'>Понятно</button></div>", { m: E.MONTHS[m], sum: monthSummaryHtml(ms) }), function (md) { md.querySelector("[data-act=ok]").onclick = closeModal; });
      };
    });
  } };
  }
  routes.months = function () { location.replace("#insights"); };

  // «На что уходят деньги» — личные траты по категориям за неделю, месяц или год; ↑↓ — к тому же периоду прошлого года
  function spendCatsCard(y) {
    var pp = periodPick("an", y), weeks = pp.weeks;
    var rate = state.settings.rate || 1, prevY = String(Number(y) - 1);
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
    var a = sums(y), b = sums(prevY), ids = Object.keys(a).sort(function (p, q) { return a[q] - a[p]; });
    var tot = ids.reduce(function (s2, k) { return s2 + a[k]; }, 0), mx = a[ids[0]] || 1, all = !!ui.anAll, shown = all ? ids : ids.slice(0, 8);
    var cname = function (id) { var c = state.categories.find(function (x) { return x.id === id; }); return c ? c.name : id; };
    var navH = pp.nav(tpl("всего {tot} · по плану и внесённым тратам", { tot: eur(rnd(tot), { dec: 0 }) }));
    var html = tpl("<div class='card section an-cats' data-pcard='an' data-py='{y}'><div class='an-head'><h2>По категориям</h2>{!seg}</div>{!nav}", {
      y: y, seg: pp.seg, nav: navH });
    html += ids.length ? "<div class='ut-cats'>" + shown.map(function (id) {
      var v = a[id], pv = b && b[id], tr = pv ? (v > pv * 1.15 ? "↑" : v < pv * 0.85 ? "↓" : "") : "";
      return tpl("<div class='uc-row'><span class='uc-n'>{!ic}<span>{name}</span></span><span class='uc-v'>{v}</span><span class='uc-tr {c}'{!title}>{tr}<span class='vh'>{srt}</span></span>" +
        "<span class='uc-track'><i style='width:{w}%'></i></span></div>", {
          ic: Us.catIcon(cname(id)), name: cname(id), v: eur(rnd(v), { dec: 0 }), c: tr === "↑" ? "up" : tr ? "down" : "", tr: tr, srt: tr ? (tr === "↑" ? " больше, чем в " : " меньше, чем в ") + prevY : "", w: Math.max(3, Math.round(v / mx * 100)),
          title: tr ? tpl(" title='{t}, чем в {y}'", { t: tr === "↑" ? "больше" : "меньше", y: prevY }) : "" });
    }).join("") + "</div>" + (ids.length > 8 ? tpl("<button type='button' class='btn ghost sm more' id='anAll'>{t}</button>", { t: all ? "Свернуть" : "Все категории · ещё " + (ids.length - 8) }) : "")
      : "<p class='muted per-empty'>За этот период трат нет.</p>";
    html += tpl("<details class='ut-how'><summary>Как считается</summary><ul class='small muted'><li>Расходы из плана за период: то, что запланировано, и то, что уже внесено фактом. Доходы и накопления не входят.</li>" +
      "<li>Рубли — по курсу {rate} ₽/€.</li><li>↑ / ↓ — больше или меньше, чем за тот же период {y}, если разница больше 15%.</li></ul></details></div>", { rate: String(rate).replace(".", ","), y: prevY });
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
  window.AnV4 = { ringSvg: ringSvg, bindTips: bindTips, AW: AW, fit: fitCharts, bwOf: function (slot, d) { return bwOf(slot, d); }, f1: f1, barP: barP, axT: axT, kLbl: kLbl, hatchDef: hatchDef, capF: capF, andList: andList, MPREP: MPREP, meterHtml: meterHtml };
})();
