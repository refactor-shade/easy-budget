/* Easy Budget — общие траты: «Общие», «в личный план», «Мы», ввод траты как в Splitwise. */
(function () {
  "use strict";
  // значок категории в цветном кружке, как в Splitwise
  var CAT_IC = {
    home: "<path d='M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'/>", cart: "<path d='M3 4h2l2.4 11h11.2L21 7H6.2'/><circle cx='9' cy='20' r='1.3'/><circle cx='17' cy='20' r='1.3'/>",
    cup: "<path d='M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z'/><path d='M17 10h2a2 2 0 0 1 0 4h-2'/>", plane: "<path d='M2 16l20-8-4 12-5-4-3 3v-5l9-7'/>",
    gift: "<path d='M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0'/>", star: "<path d='m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z'/>",
    car: "<path d='M4 16V11l2-5h12l2 5v5M4 16h16M7 16v2M17 16v2'/>", heart: "<path d='M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z'/>",
    doc: "<path d='M7 3h7l4 4v14H7zM14 3v4h4'/>", box: "<path d='M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10'/>", shirt: "<path d='M8 4 4 7l2 3 2-1v11h8V9l2 1 2-3-4-3a4 4 0 0 1-8 0z'/>",
    child: "<circle cx='12' cy='7' r='3'/><path d='M6 21v-3a6 6 0 0 1 12 0v3'/>", swap: "<path d='M4 8h14l-3-3M20 16H6l3 3'/>", dot: "<circle cx='12' cy='12' r='3'/>",
    // 14 дек: вместо крошечной точки у «прочих» категорий — бирка; связь и подписки — своя иконка
    tag: "<path d='M3 12V4h8l10 10-8 8z'/><circle cx='7.5' cy='8.5' r='1.2'/>", wifi: "<path d='M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0'/><circle cx='12' cy='19' r='.8'/>",
  };
  var CAT_STYLE = [
    [/жиль|счет|квартир|аренд|utilit|коммун/i, "home", "#e3ecf7", "#2c5a8f"], [/продукт/i, "cart", "#e6f0ea", "#2f6f4f"], [/кафе|ресторан|доставк/i, "cup", "#f7ebe0", "#9a5520"],
    [/путеш/i, "plane", "#e5eef3", "#2d6278"], [/подар|праздн/i, "gift", "#f6e7ee", "#94406a"], [/развлеч|событ|концерт|кино|театр|музык|хобби/i, "star", "#efe9f7", "#5f4a96"], [/интернет|связь|телефон|мобил|подписк/i, "wifi", "#e6f2f1", "#2e6b66"],
    [/такси|транспорт|проезд|bicing/i, "car", "#eef0e4", "#5b6526"], [/аптек|здоров|уход|медиц|психолог|спорт/i, "heart", "#f8e6e4", "#a3433a"], [/документ|налог|social|seguridad|соцстрах|бухгалт|xolo|страхов|долг|кредит/i, "doc", "#efede7", "#4d4c47"],
    [/дом|дач|быт|уборк|ремонт/i, "box", "#f2ede2", "#7a5d2a"], [/одежд/i, "shirt", "#eaeef6", "#3f5788"], [/ребён|ребен|школ|няня/i, "child", "#f3e6f2", "#8a3f83"],
  ];
  function catIcon(name) {
    var st = name === "__transfer" ? ["", "swap", "#efede7", "#4d4c47"] : CAT_STYLE.find(function (x) { return x[0].test(name || ""); }) || ["", "tag", "#efede7", "#5e6b64"];
    // цвета и путь иконки — из CAT_STYLE / CAT_IC выше (свой код)
    return tpl("<span class='cat-ic' style='background:{bg};color:{fg}' title='{t}'><svg width='17' height='17' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'>{!ic}</svg></span>",
      { bg: st[2], fg: st[3], t: name === "__transfer" ? "перевод" : name || "", ic: CAT_IC[st[1]] });
  }
  // сколько категорий общих не помещается в личный план: прошлый месяц и текущий (Главная, выводы, кнопка в «Мы»)
  function toLogCount() {
    if (!sh || RO()) return 0;
    var ty = E.todayISO().slice(0, 4);
    if (!state.years[ty] || state.years[ty].archived) return 0;
    return tlCheckMonths().reduce(function (n, m) { return n + tologCatRows(ty, m).rows.filter(function (x) { return x.need; }).length; }, 0);
  }
  function tlNowM() { return Number(E.todayISO().slice(5, 7)) - 1; }
  function tlCheckMonths() { var n = tlNowM(); return n ? [n - 1, n] : [0]; }
  var IN_M = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];
  function eurX(v) { return E.eur(Math.round(v)); } // точная сумма: копейки видны, когда они есть

  // категория общей траты (или нескольких одинаковых сразу): у вас обеих, похожие дальше пойдут туда же; одна отмена на всех
  function setSharedCat(e, c, list) {
    var all = list || [e], prev = all.map(function (x) { return x.cat; }), prevL = sh.learned[S.norm(e.desc)], n = all.length > 1 ? " · " + all.length + " " + plural(all.length, "трата", "траты", "трат") : "";
    all.forEach(function (x) { x.cat = c; }); if (c !== "Прочее") learn(e.desc, c);
    Promise.all(all.map(function (x) { return Store.updateShared(x.id, { category: c }); })).catch(function (err) { toast("Не сохранилось: " + err.message + ". Проверь связь"); });
    pushUndo({ label: c === "Прочее" ? "Оставила в «Прочем»" : "В «" + shortCat(c) + "»" + n, revert: function () {
      if (c !== "Прочее") learn(e.desc, prevL || null);
      ui.otherCur = S.norm(e.desc) || "#" + e.id; // вернулась в список — она же и открыта
      return Promise.all(all.map(function (x0, i) { var x = sh.expenses.find(function (z) { return z.id === x0.id; }) || x0; x.cat = prev[i]; return Store.updateShared(x.id, { category: prev[i] || null }); }));
    } });
  }
  function setTransfer(l) {
    var prev = l.map(function (e) { return e.kind; });
    l.forEach(function (e) { e.kind = "refund"; });
    Promise.all(l.map(function (e) { return Store.updateShared(e.id, { kind: "refund" }); })).catch(function (err) { toast("Не сохранилось: " + err.message + ". Проверь связь"); });
    pushUndo({ label: l.length > 1 ? "Отметила " + l.length + " " + plural(l.length, "перевод", "перевода", "переводов") : "Отметила как перевод", revert: function () {
      return Promise.all(l.map(function (e0, i) { var e = sh.expenses.find(function (z) { return z.id === e0.id; }) || e0; e.kind = prev[i]; return Store.updateShared(e.id, { kind: prev[i] }); }));
    } });
  }
  // ===== строка месяца: траты, из которых она сложилась =====
  function tlExps(x, ty, tm) {
    var calc = sharedForCalc();
    return calc.expenses.filter(function (e) { return e.kind === "expense" && e.date.slice(0, 4) === ty && Number(e.date.slice(5, 7)) - 1 === tm && x.cats.indexOf(S.catOf(e, calc.learned)) >= 0 && (!x.only || x.only(e)); });
  }
  // трата уже стоит в плане отдельно (отмечена раньше или внесена в другую строку) — из сравнения её вычитаем
  function tlCounted(x, e) {
    var h = (state.settings.sharedLog || {})[e.id];
    if (h === "had" || h === "skip") return true;
    if (!h || x.kind || x.key === "util") return false;
    var to = (state.settings.sharedMap || {})[x.key];
    return !(to && x.pids.indexOf(to) >= 0);
  }
  // с какими строками плана сравниваем
  function tlSetCompare(x, ids) {
    var set = state.settings;
    if (x.kind) { set.coverage = set.coverage || {}; set.coverage[x.kind] = ids; }
    else if (x.key === "util") set.utilCat = ids[ids.length - 1];
    else { set.sharedCompare = set.sharedCompare || {}; set.sharedCompare[x.key] = ids; }
  }
  // Довписать недостающее: в те недели, когда деньги и ушли; в заметке — сами траты. Возвращает сумму; сохраняет тот, кто вызвал
  function tlFill(x, ty, tm) {
    var set = state.settings, rr = E.compute(state, ty), pw = [0, 0, 0, 0, 0], plw = [0, 0, 0, 0, 0], names = [[], [], [], [], []], cat = ensureCat(tlTarget(x));
    tlExps(x, ty, tm).filter(function (e) { return !tlCounted(x, e); }).sort(function (a, b) { return b.share - a.share; }).forEach(function (e) {
      // границы недель могут уйти в соседний месяц — такая трата остаётся в крайней неделе своего
      var k = E.weekOfDate(e.date), i = k && String(k.year) === ty ? Math.max(0, Math.min(4, k.idx - tm * 5)) : 4;
      pw[i] += S.toEur(e.share, e.currency, e.date, set); if (e.desc && names[i].indexOf(e.desc) < 0) names[i].push(e.desc);
    });
    x.pids.forEach(function (pid) { for (var q = 0; q < 5; q++) { var c0 = rr.cells[pid] && rr.cells[pid][tm * 5 + q]; if (c0 && c0.cents < 0) plw[q] -= c0.cents; } });
    var gap = Math.round(x.gap);
    S.spreadGap(pw, plw, gap).forEach(function (pt) {
      var nm = names[pt.i], note = nm.slice(0, 2).join(", ") + (nm.length > 2 ? " и ещё " + (nm.length - 2) : "");
      addToCell(ty, cat, tm * 5 + pt.i, String(pt.cents / 100), (note ? note + " " : "") + "(общие)");
    });
    if (x.pids.indexOf(cat) < 0) tlSetCompare(x, x.pids.concat([cat]));
    return { cents: gap, cat: cat };
  }
  function tlSkip(x, ty, tm, on) {
    var set = state.settings, k = ty + "-" + tm + ":" + x.key; set.tlSkip = set.tlSkip || {};
    if (on) set.tlSkip[k] = 1;
    else { delete set.tlSkip[k]; if (set.sharedLog && x.covKey) delete set.sharedLog[x.covKey]; }
    changed(false, on ? "Не учитываю в " + IN_M[tm] : "Снова учитываю");
  }
  function tlSpendCats(sel) { return catOptions(sel, function (c) { return c.block !== "income" && c.block !== "savings" && c.currency !== "RUB"; }); }
  // куда довписать: строка, с которой сравниваем, иначе подходящая по названию, иначе «прочее»
  function tlTarget(x) {
    var ok = function (id) { return id && cats().some(function (c) { return c.id === id && !c.archived && c.currency !== "RUB"; }); };
    return [x.pids[0], (state.settings.sharedMap || {})[x.key], x.kind ? null : S.guessPersonalCat(state, x.key)].filter(ok)[0] || otherCat();
  }

  // Коммуналка за год: твоя доля счетов по месяцам и среднее — одно число на экране и в кнопке
  function utilYear(ucat) {
    var set = state.settings, y = E.todayISO().slice(0, 4), r = E.compute(state, y), nowM = tlNowM(), paid = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], first = 12;
    sh.expenses.forEach(function (e) {
      if (e.date.slice(0, 4) !== y || !S.isUtility(e, sh.learned)) return;
      var m = Number(e.date.slice(5, 7)) - 1; paid[m] += S.toEur(e.share, e.currency, e.date, set); first = Math.min(first, m);
    });
    // среднее — по закончившимся месяцам, текущий ещё идёт
    var n = 0, t = 0; for (var m = first; m < nowM; m++) { n++; t += paid[m]; }
    // план на будущее: оставшиеся месяцы года, а в декабре — следующий год
    var fy = nowM < 11 ? y : String(Number(y) + 1), fromM = nowM < 11 ? nowM + 1 : 0, fyr = state.years[fy], next = null;
    if (fyr && !fyr.archived && r.cells[ucat]) {
      var fr = fy === y ? r : E.compute(state, fy); next = 0;
      for (var w = fromM * 5; w < 60; w++) { var c = fr.cells[ucat] && fr.cells[ucat][w]; if (c) next -= c.cents; }
      next = Math.round(next / (12 - fromM));
    }
    return { paid: paid, first: first, avg: n ? Math.round(t / n) : 0, next: next, fy: fy, fromM: fromM, r: r };
  }
  function utilPlanAvg(u, ucat) {
    var fyr = state.years[u.fy], cnt = [0, 0, 0, 0, 0];
    // неделя месяца, в которую коммуналка стоит в плане чаще всего
    for (var w = 0; w < 60; w++) if (u.r.cells[ucat][w] && u.r.cells[ucat][w].cents) cnt[w % 5]++;
    var wim = String(Math.max.apply(null, cnt) ? cnt.indexOf(Math.max.apply(null, cnt)) + 1 : 2);
    askConfirm("Ставить " + eurX(u.avg) + " в месяц с " + E.MONTHS_GEN[u.fromM] + " " + u.fy + "? Это заменит коммуналку в плане до конца " + u.fy + " года. Прошлые месяцы не изменятся.", "Поставить", function () {
      var fromISO = u.fy + "-" + (u.fromM < 9 ? "0" : "") + (u.fromM + 1) + "-01";
      fyr.recurring = (fyr.recurring || []).map(function (ru) { if (ru.catId === ucat && (!ru.to || ru.to >= fromISO)) { if (!u.fromM || (ru.from && ru.from >= fromISO)) return null; ru.to = E.addDays(fromISO, -1); } return ru; }).filter(Boolean);
      fyr.recurring.push({ id: E.uid("r"), catId: ucat, expr: String(-u.avg / 100), cents: -u.avg, weeks: wim, from: fromISO, to: null });
      var en = (fyr.entries || {})[ucat] || {};
      Object.keys(en).forEach(function (k) { if (Number(k) >= u.fromM * 5) delete en[k]; });
      changed(false, "В плане по " + eurX(u.avg));
    }, { danger: false });
  }
  // Строки «По категориям за месяц» (твоя доля общих рядом с планом) — и для экрана, и для ссылки в «Мы»
  function tologCatRows(ty, tm) {
    var set = state.settings, calc = sharedForCalc();
    var msh = S.monthlyShares(calc, set, ty), rr = state.years[ty] ? E.compute(state, ty) : null;
    var covS = set.coverage || {};
    var planOf = function (ids) { var p = 0; if (rr) (ids || []).forEach(function (pid) { var c = state.categories.find(function (x) { return x.id === pid; }); if (!rr.cells[pid] || (c && c.currency === "RUB")) return; for (var w2 = tm * 5; w2 < tm * 5 + 5; w2++) { var x2 = rr.cells[pid][w2]; if (x2) p -= x2.cents; } }); return p; };
    var skipKey = function (key) { return ty + "-" + tm + ":" + key; };
    // еда и развлечения — одной строкой каждая (кафе, рестораны, такси считаются в развлечениях)
    var grp = function (kind, list, label) {
      var share = 0, parts = [];
      list.forEach(function (c) { var v = msh.byCat[c] ? msh.byCat[c][tm] || 0 : 0; share += v; if (v >= 100) parts.push({ "Развлечения и события": "события", "Кафе и рестораны": "кафе", "Такси и транспорт": "такси", "Доставка еды": "доставка" }[c] || catLabel(c).toLowerCase()); });
      var pids = (covS[kind] || []).slice();
      return { key: kind, c: label, cats: list, sub: parts.join(", "), share: share, plan: planOf(pids), pids: pids, kind: kind };
    };
    var catRows = [grp("fun", S.FUN, "Развлечения"), grp("food", S.FOOD, "Еда домой")].concat(Object.keys(msh.byCat).filter(function (c) { return S.FUN.indexOf(c) < 0 && S.FOOD.indexOf(c) < 0; }).map(function (c) {
      var pids = S.planCatsFor(state, c);
      return { key: c, c: catLabel(c), cats: [c], share: msh.byCat[c][tm] || 0, plan: planOf(pids), pids: pids };
    })).filter(function (x) { return x.kind || x.share >= 1000; }).sort(function (a2, b2) { return (b2.kind ? 1 : 0) - (a2.kind ? 1 : 0) || b2.share - a2.share; }); // еда и развлечения — всегда, первыми
    // интернет и связь и коммуналка — своими строками: у каждой своя строка плана, остаток «Жилья» — аренда
    var mine = function (e) { return S.toEur(e.share, e.currency, e.date, set); }, HZ = "Жильё и счета", ucat = set.utilCat || S.utilityCat(state);
    if (ucat && !state.categories.some(function (c) { return c.id === ucat; })) ucat = null;
    var isNet = function (e) { return S.isNetBill(e, calc.learned); }, isUt = function (e) { return !!ucat && S.isUtility(e, calc.learned); };
    var sumOf = function (f) { return calc.expenses.reduce(function (t, e) { return e.date.slice(0, 4) === ty && Number(e.date.slice(5, 7)) - 1 === tm && f(e) ? t + mine(e) : t; }, 0); };
    var netShare = sumOf(isNet), utShare = sumOf(isUt);
    if (netShare || utShare) {
      var hp = S.planCatsFor(state, HZ).filter(function (id) { return !utShare || id !== ucat; }), hs = ((msh.byCat[HZ] || [])[tm] || 0) - netShare - utShare;
      catRows = catRows.filter(function (x) { return x.key !== HZ; });
      if (hs >= 1000) catRows.push({ key: HZ, c: utShare ? "Жильё" : catLabel(HZ), cats: [HZ], only: function (e) { return !isNet(e) && !isUt(e); }, share: hs, plan: planOf(hp), pids: hp });
      if (utShare >= 1000) catRows.push({ key: "util", c: "Коммуналка", cats: [HZ], only: isUt, share: utShare, plan: planOf([ucat]), pids: [ucat] });
      var npick = (set.sharedCompare || {}).net;
      var npids = npick ? npick.filter(function (id) { return state.categories.some(function (c) { return c.id === id; }); }) :
        state.categories.filter(function (c) { return !c.archived && c.block !== "income" && c.block !== "savings" && c.currency !== "RUB" && /интернет|internet|lowi|связь|phone|телефон/i.test(c.name); }).map(function (c) { return c.id; });
      if (netShare >= 1000) catRows.push({ key: "net", c: "Интернет и связь", cats: [HZ], only: isNet, share: netShare, plan: planOf(npids), pids: npids });
    }
    catRows.sort(function (a2, b2) { return (b2.kind ? 1 : 0) - (a2.kind ? 1 : 0) || b2.share - a2.share; });
    var mm2 = (tm < 9 ? "0" : "") + (tm + 1), log = set.sharedLog || {};
    var unsorted = otherToSort(ty).filter(function (e) { return Number(e.date.slice(5, 7)) - 1 === tm; }).length;
    catRows.forEach(function (x) {
      x.covKey = x.kind ? (x.kind === "fun" ? "covfun:" : "cov:") + ty + "-" + mm2 : null;
      x.skip = !!(set.tlSkip || {})[skipKey(x.key)] || (!!x.covKey && log[x.covKey] === "skip");
      x.out = tlExps(x, ty, tm).reduce(function (t, e) { return tlCounted(x, e) ? t + mine(e) : t; }, 0);
      x.gap = x.share - x.out - x.plan;
      // «Прочее» сначала разбирают по категориям, потом сравнивают с планом
      x.sort = x.key === "Прочее" && x.gap >= 500 ? unsorted : 0;
      x.need = !!rr && !x.skip && !x.sort && x.share >= 1000 && x.gap >= 500; // до 5 € сверху не считаем
    });
    return { rows: catRows, rr: rr, msh: msh };
  }
  // Что внутри категории: сколько не хватает, траты, строка плана; у коммуналки — ещё год по месяцам
  function tlDetail(x, ty, tm) {
    var set = state.settings, now = tm === tlNowM(), exps = tlExps(x, ty, tm).sort(function (a, b) { return b.share - a.share; }), one = x.cats.length === 1;
    var html = tpl("<h2>{c}, {m}</h2><p class='q-lead'>{v}, {p}{now}</p>", { c: x.c, m: E.MONTHS[tm], v: eurX(x.share), p: tlPlanT(x), now: now ? ". Месяц ещё идёт" : "" });
    // только когда объясняет разницу: потрачено больше плана, а довписывать нечего или меньше
    if (x.out && x.share - x.plan >= 50) html += tpl("<p class='q-lead'>Учтено отдельно: {v}</p>", { v: eurX(x.out) });
    html += tpl("<div class='q-act'>{!a}{!b}<button type='button' class='q-l' data-skip='{on}'>{s}</button></div>", {
      a: x.sort && !x.skip ? "<a class='q-b' href='#other'>Разобрать</a>" : "",
      b: !x.skip && x.gap >= 500 ? tpl("<button type='button' class='{c}' data-fill='{k}'>Довписать {v}</button>", { c: x.sort ? "q-l" : "q-b", k: x.key, v: eurX(x.gap) }) : "",
      on: x.skip ? "" : "1", s: x.skip ? "Снова учитывать" : "Не учитывать в " + IN_M[tm] });
    var opts = function (e, cn) {
      var cur = S.catOf(e, sh.learned);
      return tpl("<optgroup label='Категория'>{!c}<option value='new'>Своя…</option></optgroup><optgroup label='Или'><option value='{hv}'>{h}</option><option value='tr'>Это перевод между нами</option></optgroup>", {
        c: sharedCats().map(function (c) { return tpl("<option value='c:{c}'{!s}>{l}</option>", { c: c, s: c === cur ? " selected" : "", l: catLabel(c) }); }).join(""),
        hv: cn ? "in" : "had", h: cn ? "Снова считать здесь" : "Уже есть в плане отдельно" });
    };
    if (exps.length) html += tpl("<h3>{t}</h3><ul class='q-ex'>{!li}</ul>", { t: x.key === "util" ? "Счета" : "Траты", li: exps.map(function (e) {
      var cn = tlCounted(x, e);
      return tpl("<li{!off}><span><b>{d}</b><small>{dt}{cat}</small></span><span class='num'>{v}</span><i aria-hidden='true'></i><select data-e='{id}' aria-label='Категория: {d}'>{!o}</select></li>", {
        off: cn ? " class='off'" : "", d: e.desc || "без описания", dt: Number(e.date.slice(8, 10)) + " " + E.MONTHS_SHORT[tm], cat: cn ? ", учтена отдельно" : one ? "" : ", " + shortCat(S.catOf(e, sh.learned)).toLowerCase(),
        v: eurX(S.toEur(e.share, e.currency, e.date, set)), id: e.id, o: opts(e, cn) }); }).join("") });
    if (x.key === "util" && ty === E.todayISO().slice(0, 4)) {
      var u = utilYear(x.pids[0]), ms = [], max = Math.max.apply(null, u.paid) || 1; for (var m = u.first; m <= tlNowM(); m++) ms.push(m);
      if (ms.length > 1) html += tpl("<h3>За год</h3><div class='q-bars'>{!b}</div><p class='q-note'>{t} {!btn}</p>", {
        b: ms.map(function (q) { return tpl("<button type='button' data-tm='{q}'{!on} aria-label='{f}: {v}'>{r}<i style='height:{h}px'></i>{s}</button>", { q: q, on: q === tm ? " class='on'" : "", f: E.MONTHS[q], v: eurX(u.paid[q]), r: Math.round(u.paid[q] / 100), h: Math.max(2, Math.round(u.paid[q] / max * 68)), s: E.MONTHS_SHORT[q].charAt(0) }); }).join(""),
        t: "В среднем " + eurX(u.avg) + " в месяц" + (u.next === null ? "." : u.fy === ty ? ", в плане до конца года " + eurX(u.next) + "." : ", в плане на " + u.fy + " год " + eurX(u.next) + "."),
        btn: u.avg && u.next !== null && Math.abs(u.next - u.avg) >= 100 ? "<button type='button' data-avg>Поставить среднее</button>" : "" });
    }
    var sel = function (id) { return tpl("<select data-pid='{id}' aria-label='Строка плана'>{!rm}{!o}</select>", { id: id || "", rm: id ? (x.pids.length > 1 ? "<option value='rm'>Убрать эту строку</option>" : "") : "<option value=''>Выбери строку плана</option>", o: tlSpendCats(id) }); };
    html += tpl("<h3>{t}</h3><ul class='q-ex'>{!li}{!add}</ul>", { t: x.pids.length > 1 ? "Строки плана" : "Строка плана",
      li: x.pids.map(function (id) { return tpl("<li><span><b>{n}</b></span><i aria-hidden='true'></i>{!s}</li>", { n: catName(id), s: sel(id) }); }).join(""),
      add: x.key === "util" ? "" : tpl("<li class='q-add'><span>{t}</span>{!s}</li>", { t: x.pids.length ? "+ ещё строка" : "Выбрать строку", s: sel(null) }) });
    return html;
  }
  function tlPlanT(x) { return !x.pids.length ? "в плане нет" : x.plan && Math.abs(x.share - x.plan) < 50 ? "в плане столько же" : "в плане " + eurX(x.plan); }
  // Экран месяца: одна строка — одно действие. Подробности — внутри категории: на телефоне отдельным экраном, на компьютере справа
  routes.tolog = function () {
    if (!sh || RO()) { location.hash = "#shared"; return; }
    var ty = E.todayISO().slice(0, 4), nowM = tlNowM();
    if (!state.years[ty]) { $main.innerHTML = tpl("<div class='q'><h1>Общие траты в личном плане</h1><p class='q-cnt'>Плана на {y} год пока нет. Создай его в разделе «План», и сравнение появится здесь.</p></div>", { y: ty }); return; }
    var needIn = function (m) { return tologCatRows(ty, m).rows.filter(function (x) { return x.need; }).length; };
    // открываем прошлый месяц, а если там всё есть — текущий, где есть что довписать; дальше месяц меняется только рукой
    if (ui.tologM === undefined) { var lm = Math.max(0, nowM - 1); ui.tologM = !needIn(lm) && needIn(nowM) ? nowM : lm; }
    var tm = Math.max(0, Math.min(nowM, ui.tologM)), all = tologCatRows(ty, tm).rows;
    var need = all.filter(function (x) { return x.need; }), sortRows = all.filter(function (x) { return !x.need && x.sort && !x.skip; });
    var rows = need.concat(sortRows, all.filter(function (x) { return need.indexOf(x) < 0 && sortRows.indexOf(x) < 0; }));
    var cur = rows.find(function (x) { return x.key === ui.tlCur; }), open = !!cur && ui.tlOpen; cur = cur || rows[0];
    if (!open) ui.tlOpen = false;
    var miss = need.reduce(function (t, x) { return t + Math.round(x.gap); }, 0), other = need.length ? undefined : tlCheckMonths().filter(function (m) { return m !== tm && needIn(m); })[0];
    var wait = function (x) { return tm === nowM && x.plan - x.share >= 50; }; // месяц идёт, могут прийти ещё траты — галочку не ставим
    var sub = function (x) { return x.skip ? "не учитываю" : x.need ? (x.plan || x.pids.length ? "не хватает " + eurX(x.gap) : "нет в плане, " + eurX(x.gap)) : x.sort ? x.sort + " " + plural(x.sort, "трата", "траты", "трат") + " без категории" : (wait(x) ? "пока " : "") + eurX(x.share) + ", " + tlPlanT(x); };
    $main.innerHTML = tpl("<div class='q{op}'><div class='q-h'><h1>Общие траты в личном плане</h1><div class='q-mon'><button type='button' data-tm='{p}'{!pd} aria-label='Предыдущий месяц'>‹</button><span>{m} {y}</span><button type='button' data-tm='{n}'{!nd} aria-label='Следующий месяц'>›</button></div>" +
      "<div class='q-sum'><b>{s}</b>{!all}</div></div>{!fx}<div class='q-two'><div class='q-left'>{!list}</div>{!det}</div></div>", {
        op: open ? " open" : "", p: tm - 1, pd: tm ? "" : " disabled", n: tm + 1, nd: tm < nowM ? "" : " disabled", m: E.MONTHS[tm][0].toUpperCase() + E.MONTHS[tm].slice(1), y: ty,
        s: need.length ? "Не хватает " + eurX(miss) : rows.some(function (x) { return x.share >= 1000; }) ? (sortRows.length ? "Осталось разобрать «Прочее»" : tm === nowM ? "Пока всё есть в плане" : "В плане всё есть ✓") : "Общих трат пока нет",
        all: need.length > 1 ? "<button type='button' class='q-b q-b2' data-fillall>Довписать всё</button>" : other !== undefined ? tpl("<button type='button' class='q-b q-b2' data-tm='{o}'>Проверить {mn}</button>", { o: other, mn: E.MONTHS[other] }) : "",
        fx: fxMissingHtml(),
        list: rows.length ? tpl("<ul class='q-list'>{!li}</ul>", { li: rows.map(function (x) {
          return tpl("<li class='q-r{on}'><button type='button' class='q-o' data-row='{k}'><b>{c}</b><small{!bad}>{s}</small></button>{!act}</li>", { on: x === cur ? " on" : "", k: x.key, c: x.c, bad: x.need ? " class='bad'" : "", s: sub(x),
            act: x.need ? tpl("<button type='button' class='q-b' data-fill='{k}' aria-label='Довписать {c}'>Довписать</button>", { k: x.key, c: x.c }) : x.sort && !x.skip ? "<a class='q-b q-b2' href='#other'>Разобрать</a>" : x.skip || wait(x) ? "" : "<i class='q-ok' aria-hidden='true'>✓</i>" });
        }).join("") }) : "", det: cur ? tpl("<section class='q-d'>{!d}</section>", { d: tlDetail(cur, ty, tm) }) : "" });
    bindFxMissing();
    var rowOf = function (k) { return rows.find(function (x) { return x.key === k; }); };
    $main.querySelectorAll("[data-tm]").forEach(function (b) { b.onclick = function () { var y0 = window.scrollY; ui.tologM = Math.max(0, Math.min(nowM, Number(b.dataset.tm))); render(); window.scrollTo(0, y0); }; });
    $main.querySelectorAll("[data-row]").forEach(function (b) { b.onclick = function () {
      ui.tlCur = b.dataset.row;
      if (!tlWide()) { ui.tlScroll = window.scrollY; ui.tlOpen = true; history.pushState({ tl: 1 }, "", "#tolog"); }
      render(); if (ui.tlOpen) window.scrollTo(0, 0);
    }; });
    $main.querySelectorAll("[data-fill]").forEach(function (b) { b.onclick = function () { var f = tlFill(rowOf(b.dataset.fill), ty, tm); changed(false, eurX(f.cents) + " в «" + catName(f.cat) + "»"); }; });
    var fa = $main.querySelector("[data-fillall]"); if (fa) fa.onclick = function () { need.forEach(function (x) { tlFill(x, ty, tm); }); changed(false, "Довписала " + eurX(miss)); };
    var sk = $main.querySelector("[data-skip]"); if (sk) sk.onclick = function () { tlSkip(cur, ty, tm, !!sk.dataset.skip); };
    var av = $main.querySelector("[data-avg]"); if (av) av.onclick = function () { utilPlanAvg(utilYear(cur.pids[0]), cur.pids[0]); };
    $main.querySelectorAll("[data-pid]").forEach(function (s) { s.onchange = function () {
      var id = s.dataset.pid, v = s.value, ids = cur.pids.slice(); if (!v) return;
      if (id) { if (v === "rm" || ids.indexOf(v) >= 0) ids.splice(ids.indexOf(id), 1); else ids[ids.indexOf(id)] = v; } else if (ids.indexOf(v) < 0) ids.push(v);
      tlSetCompare(cur, ids.map(ensureCat)); changed(false, "Строка плана изменена");
    }; });
    $main.querySelectorAll("[data-e]").forEach(function (s) { s.onchange = function () {
      var e = sh.expenses.find(function (q) { return q.id === s.dataset.e; }), v = s.value, log = state.settings.sharedLog = state.settings.sharedLog || {}; if (!e) return;
      if (v === "had") { log[e.id] = "had"; changed(false, "Учтена отдельно"); }
      else if (v === "in") { delete log[e.id]; changed(false, "Снова считаю здесь"); }
      else if (v === "tr") { setTransfer([e]); render(); }
      else if (v === "new") newSharedCat(function (c) { setSharedCat(e, c); render(); }, render);
      else { setSharedCat(e, v.slice(2)); render(); }
    }; });
  };
  function tlWide() { return window.matchMedia("(min-width: 1000px)").matches; }
  // «назад» с экрана категории (кнопка, жест, браузер) — к списку месяца, на то же место
  window.addEventListener("popstate", function () {
    if (!ui.tlOpen) return;
    ui.tlOpen = false; // ушла на другой экран — там рисует сама смена адреса
    if (location.hash === "#tolog") { render(); window.scrollTo(0, ui.tlScroll || 0); }
  });

  // ===== МЫ: общий бюджет =====
  function loadPartnerData(force) {
    var p = people.find(function (x) { return x.theirLevel === "full" || x.theirLevel === "totals"; }) || people[0];
    if (!p) return Promise.resolve(null);
    if (!force && ui.us && ui.us.id === p.userId && Date.now() - ui.us.at < 120000) return Promise.resolve(ui.us);
    var job = p.theirLevel === "full" ? Store.loadBudgetOf(p.userId).then(function (row) {
      if (!row) return null;
      var st = migrate(row.data); st._ver = 1;
      var yrs = {}; Object.keys(st.years).forEach(function (y) { try { var m = E.monthly(st, y); yrs[y] = { months: m.months, total: m.total, archived: !!st.years[y].archived, capW: BudgetStoreUtil.weekCaps(st, y) }; } catch (e) { /* пропуск */ } });
      return { years: yrs };
    }) : p.theirLevel === "totals" ? Store.loadSummaryOf(p.userId).then(function (row) { return row ? row.data : null; }) : Promise.resolve(null);
    return job.then(function (d) { ui.us = { id: p.userId, name: p.name, level: p.theirLevel, data: d, at: Date.now() }; return ui.us; })
      .catch(function () { ui.us = { id: p.userId, name: p.name, level: "hidden", data: null, at: Date.now() }; return ui.us; });
  }
  // таблицы по месяцам для «Наших итогов» (были под лентой общих трат; 14 дек — живут в итогах, как в макете)
  function usTables(y) {
    var calc = sharedForCalc(), ms = S.monthlyShares(calc, myState.settings, y), out = { share: "", cov: "" };
    var catsUsed = S.SHARED_CATS.filter(function (c) { return ms.byCat[c] && ms.byCat[c].some(function (v) { return Math.abs(v) >= 50; }); });
    var ths = E.MONTHS_SHORT.map(function (m) { return tpl("<th class='n'>{m}</th>", { m: m }); }).join(""), td = function (v, cls) { return tpl("<td class='n{c}'>{v}</td>", { c: cls ? " " + cls : "", v: v }); };
    var colTot = new Array(12).fill(0), rows = "";
    catsUsed.forEach(function (c) {
      var t = 0, cells = ms.byCat[c].map(function (v, i) { t += v; colTot[i] += v; return td(Math.abs(v) >= 50 ? E.fmt(rnd(v)) : ""); }).join("");
      rows += tpl("<tr><td>{n}</td>{!cells}<td class='n'><b>{t}</b></td></tr>", { n: catLabel(c), cells: cells, t: E.fmt(rnd(t)) });
    });
    out.share = tpl("<details class='an-lr'><summary><span class='an-lrt'><b>Твоя доля по месяцам</b><small>таблица за {y} год</small></span><span class='an-car' aria-hidden='true'>▾</span></summary><div class='tbl-wrap tbl-scroll'><table class='t'><thead><tr><th>Категория</th>{!ths}<th class='n'>Год</th></tr></thead><tbody>{!rows}<tr class='total'><td>Итого</td>{!tot}<td class='n'>{t}</td></tr></tbody></table></div></details>", {
      y: y, ths: ths, rows: rows, tot: colTot.map(function (v) { return td(E.fmt(rnd(v))); }).join(""), t: E.fmt(rnd(colTot.reduce(function (a, b) { return a + b; }, 0))) });
    return out;
  }

  routes.us = function () {
    if (RO()) { switchTo("me"); return; }
    // Данные партнёра грузятся один раз; дальше экран рисуется сразу, а свежие данные подтягиваются в фоне
    // (раньше каждая перерисовка — например, смена периода — снова показывала «Собираю…», и страница прыгала)
    if (!ui.usTried) {
      $main.innerHTML = "<p class='loading'>Собираю общий бюджет…</p>";
      ui.usTried = true;
      loadPartnerData(true).then(function () { if (location.hash === "#us") render(); });
      return;
    }
    if (ui.us && Date.now() - ui.us.at > 120000 && !ui.usBusy) {
      var was = JSON.stringify(ui.us.data); ui.usBusy = true;
      loadPartnerData(true).then(function (u) {
        ui.usBusy = false;
        if (location.hash === "#us" && JSON.stringify(u && u.data) !== was) { var sy = window.scrollY; render(); window.scrollTo(0, sy); }
      });
    }
    var pd = ui.us && ui.us.data, pName = (ui.us && ui.us.name) || (sh && sh.partner ? sh.partner.name : "партнёр"), meName = myName() || "Я";
    var ys = activeYears(), y = ui.usYear && ys.indexOf(ui.usYear) >= 0 ? ui.usYear : (ys.indexOf(E.todayISO().slice(0, 4)) >= 0 ? E.todayISO().slice(0, 4) : ys[ys.length - 1]);
    var mine = E.monthly(state, y), theirs = pd && pd.years && pd.years[y], both = !!theirs;
    var nowM = String(new Date().getFullYear()) === y ? new Date().getMonth() : 11;
    var sum = function (k, m) { var a = mine.months[m][k] || 0, b = both ? (theirs.months[m][k] || 0) : 0; return a + b; };
    var tot = function (k) { return (mine.total[k] || 0) + (both ? (theirs.total[k] || 0) : 0); };
    // капитал — на конец ЭТОЙ недели, как на «Главной»; раньше брался конец месяца, и в него попадал весь план месяца (11 дек).
    // Прошлые годы и архив — на конец года. Партнёр со старой версией (нет capW) — на конец месяца, с пометкой
    var wNow = E.weekOfDate(E.todayISO()), wi = wNow && String(wNow.year) === y && !state.years[y].archived ? wNow.idx : null;
    var rMe = wi !== null ? E.compute(state, y) : null;
    var capMe = wi !== null && rMe.cap ? rMe.cap[wi] : mine.months[nowM].cap;
    var themW = both && wi !== null && theirs.capW && theirs.capW[wi] !== null && theirs.capW[wi] !== undefined;
    var capThem = both ? (themW ? theirs.capW[wi] : theirs.months[nowM].cap) : null;
    var capWhen = wi !== null ? dayGen(rMe.weeks[wi].to) : "конец " + E.MONTHS_GEN[nowM];
    var capNote = both && wi !== null && !themW ? " · у " + nameGen(pName) + " — на конец " + E.MONTHS_GEN[nowM] : ""; 
    var html = tpl("<div class='page-head'><div class='chips'>{!chips}</div></div>", { chips: ys.map(function (x) { return tpl("<button class='chip{on}' data-uy='{y}'>{y}</button>", { on: x === y ? " on" : "", y: x }); }).join("") });
    if (!both) html += tpl("<div class='hint' style='margin:0 0 14px'>{t} Пока — твои цифры и общие траты.</div>", {
      t: ui.us ? pName + " пока не открыла свой бюджет" + (ui.us.data ? " за " + y : "") + ". В её «Настройках → Мы и доступ» можно открыть итоги или весь бюджет." : "Цифры на двоих появятся, когда партнёр войдёт в приложение и откроет доступ к своему бюджету." });
    html += fxMissingHtml();
    var months = nowM + 1;
    // v4: «Наши итоги» по макету UsTotalsV4 — главы-вопросы, в каждой один белый лист, без чипов-навигации
    var V = window.AnV4, fit = V.fit(6), AW = fit.AW, AK = fit.AK, f1 = V.f1, prevY = String(Number(y) - 1), today = E.todayISO(), curY = today.slice(0, 4) === y;
    var spendEx = sh ? sh.expenses.filter(function (e) { return e.kind === "expense" || e.kind === "batch"; }) : [];
    var toE = function (e) { return S.toEur(e.cost, e.currency, e.date, state.settings); };
    var catKey = function (e) { return e.kind === "batch" && !e.cat ? "Сводные суммы" : S.catOf(e, sh.learned); };
    var hasY = spendEx.some(function (e) { return e.date.slice(0, 4) === y; });
    var nowIdx = curY ? Number(today.slice(5, 7)) - 1 : 12; // месяцы до nowIdx уже закончились
    var chap = function (k, h, lead, body) {
      return body ? tpl("<section class='an-ch' id='uch-{k}'><h2 class='an-chh'>{h}</h2>{!lead}<div class='an-sh'>{!b}</div></section>", { k: k, h: h, lead: lead ? tpl("<p class='an-lead'>{t}</p>", { t: lead }) : "", b: body }) : "";
    };
    var big = function (v) { var t = eur(v), i = t.lastIndexOf(","); return tpl("<div class='ub-sum num'>{a}<span class='c'>{b}</span></div>", { a: i < 0 ? t : t.slice(0, i), b: i < 0 ? "" : t.slice(i) }); };
    var hr = "<div class='an-hr'></div>";
    var med = function (a) { a = a.slice().sort(function (p, q) { return p - q; }); if (!a.length) return 0; var h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
    var i;

    // ---- 1. сколько у нас вместе ----
    var capAll = (capMe || 0) + (capThem || 0), pMe = both && capAll > 0 ? Math.max(0, Math.min(100, Math.round((capMe || 0) / capAll * 100))) : 100;
    var capArr = mine.months.map(function (m, k) { var b = both ? theirs.months[k].cap : 0; return m.cap === null || m.cap === undefined ? null : m.cap + (b || 0); });
    var lastF = -1; for (i = 0; i < 12; i++) if (monthStatus(y, i) === "fact" && capArr[i] !== null) lastF = i;
    var dips = [], upsA = [], capCmp = 0; for (i = 1; i <= lastF; i++) if (capArr[i] !== null && capArr[i - 1] !== null) { capCmp++; if (capArr[i] < capArr[i - 1]) dips.push(i); else if (capArr[i] > capArr[i - 1]) upsA.push({ i: i, d: capArr[i] - capArr[i - 1] }); }
    // заметный рост: до трёх самых больших приростов
    var upMed = upsA.map(function (u) { return u.d; }).sort(function (a, b) { return a - b; })[upsA.length >> 1] || 0;
    var rises = upsA.filter(function (u) { return u.d >= upMed * 1.5; }).sort(function (a, b) { return b.d - a.d; }).slice(0, 3).map(function (u) { return u.i; }).sort(function (a, b) { return a - b; });
    var dcap = (mine.total.dcap || 0) + (both ? theirs.total.dcap || 0 : 0);
    function capLine() {
      var pts = []; capArr.forEach(function (v, k) { if (v !== null) pts.push({ i: k, v: v }); });
      if (pts.length < 2) return "";
      var lo = Math.min.apply(null, pts.map(function (p) { return p.v; })), hi = Math.max.apply(null, pts.map(function (p) { return p.v; })), pad = (hi - lo) * 0.15 || 100000;
      var X = function (k) { return 8 + (AW - 16) * k / 11; }, Y = function (v) { return 112 - 88 * (v - lo + pad) / (hi - lo + 2 * pad); }, P = function (p) { return f1(X(p.i)) + "," + f1(Y(p.v)); };
      var fact = pts.filter(function (p) { return p.i <= lastF; }), plan = pts.filter(function (p) { return p.i >= Math.max(0, lastF); }), g = "";
      if (fact.length > 1) g += "<polygon points='" + f1(X(fact[0].i)) + ",118 " + fact.map(P).join(" ") + " " + f1(X(lastF)) + ",118' class='an-area'/><polyline points='" + fact.map(P).join(" ") + "' class='an-line'/>"; // esc-ok: SVG из чисел
      if (plan.length > 1) g += "<polyline points='" + plan.map(P).join(" ") + "' class='an-line plan'/>"; // esc-ok: SVG из чисел
      g += V.axT(X(pts[0].i) - 8, Y(pts[0].v) - 12, V.kLbl(pts[0].v), "start");
      if (lastF >= 0) g += "<circle cx='" + f1(X(lastF)) + "' cy='" + f1(Y(capArr[lastF])) + "' r='4' class='an-now'/>" + V.axT(X(lastF), Y(capArr[lastF]) - 10, V.kLbl(capArr[lastF]), lastF > 9 ? "end" : "middle", true); // esc-ok: SVG из чисел, axT экранирует
      for (var k = 0; k < 12; k++) g += V.axT(X(k), 136, E.MONTHS[k].charAt(0), "middle"); // esc-ok: axT экранирует
      pts.forEach(function (p) { g += "<g class='an-pt'><title>" + esc(V.capF(E.MONTHS[p.i]) + ": " + (both ? "капитал вместе " : "капитал ") + (p.i > lastF ? "будет " : "") + eur(rnd(p.v))) + "</title><circle cx='" + f1(X(p.i)) + "' cy='" + f1(Y(p.v)) + "' r='3' fill='transparent'/></g>"; }); // esc-ok: SVG из чисел и esc()
      return "<svg viewBox='0 0 " + AW + " 140' width='100%' height='" + Math.round(140 * AK) + "' role='img' aria-label='Капитал по месяцам'>" + g + "</svg>"; // esc-ok: SVG собран выше
    }
    var inc = tot("income"), out = tot("total"), savedT = inc - out;
    var sharedY = 0; spendEx.forEach(function (e) { if (e.date.slice(0, 4) === y) sharedY += toE(e); });
    var capNoteTxt = (rises.length ? "Сильнее всего рос " + V.monthsSay(rises, capCmp) + ". " : "") + (dips.length ? "Снижался " + V.monthsSay(dips, capCmp) + ". " : "");
    var b1 = tpl("<small class='muted'>{t}</small>{!sum}<p class='small muted ut-when'>на {w}{n}</p>{!bar}", {
      t: both ? "Капитал вместе" : "Капитал", sum: capMe === null ? "—" : big(rnd(capAll)), w: capWhen, n: capNote,
      bar: both ? tpl("<div class='ut-bar'><i style='width:{a}%'></i><i style='width:{b}%'></i></div><div class='ut-leg'><span><b class='d1'>●</b> {me} {cm}</span><span><b class='d2'>●</b> {p} {cp}</span></div>", {
        a: pMe, b: 100 - pMe, me: meName, cm: eur(rnd(capMe || 0)), p: pName, cp: eur(rnd(capThem || 0)) }) : "" });
    var cl = capLine();
    if (cl) b1 += hr + "<h3>Капитал по месяцам</h3>" + cl + (capNoteTxt ? tpl("<p class='an-note'>{t}</p>", { t: capNoteTxt }) : ""); // esc-ok: cl — SVG из чисел
    b1 += hr + tpl("<div class='an-kp'><div><small>{d}</small><b class='num'>{inc}</b></div><div><small>{r}</small><b class='num'>{out}</b></div>" +
      "<div><small>Отложили</small><b class='num'>{sv}</b><small>{svp}</small></div>{!sh}</div>", {
        d: both ? "Доходы вдвоём" : "Доходы", r: both ? "Расходы вдвоём" : "Расходы", inc: eur(rnd(inc)), out: eur(rnd(out)), sv: eur(rnd(savedT)), svp: inc > 0 ? Math.round(savedT / inc * 100) + "% дохода" : "",
        sh: hasY ? tpl("<div><small>Общие траты</small><b class='num'>{v}</b><small>{s}</small></div>", { v: eur(rnd(sharedY)), s: both && out > 0 ? Math.round(sharedY / out * 100) + "% всех расходов" : "обе доли целиком" }) : "" });
    var lead1 = capMe === null ? "" : (both ? "Капитал вместе " : "Капитал ") + (curY ? (dcap >= 0 ? "к концу года вырастет на " : "к концу года уменьшится на ") : (dcap >= 0 ? "за год вырос на " : "за год уменьшился на ")) + eur(rnd(Math.abs(dcap))) + ".";
    var out1 = chap("vm", "Сколько у нас вместе?", lead1, b1);

    // ---- 2. сколько тратим вдвоём (общие траты по месяцам) ----
    var mS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], mP = mS.slice();
    spendEx.forEach(function (e) { var yy = e.date.slice(0, 4), m = Number(e.date.slice(5, 7)) - 1; if (yy === y) mS[m] += toE(e); else if (yy === prevY) mP[m] += toE(e); });
    var full = []; for (i = 0; i < Math.min(12, nowIdx); i++) if (mS[i] > 0) full.push(i);
    var medY = med(full.map(function (k) { return mS[k]; })), medP = med(mP.filter(function (v) { return v > 0; }));
    var peak = -1; full.forEach(function (k) { if (peak < 0 || mS[k] > mS[peak]) peak = k; }); if (peak >= 0 && mS[peak] < medY * 1.2) peak = -1;
    function spendBars() {
      var mx = Math.max.apply(null, mS.concat([medP, 1])), slot = AW / 12, bw = V.bwOf(AW / 12, 16), k = 92 / mx, g = V.hatchDef("utHt");
      for (var m = 0; m < 12; m++) {
        var x = m * slot + (slot - bw) / 2, v = mS[m], end = 118 - v * k;
        if (m <= nowIdx && v > 0) g += "<g><title>" + esc(V.capF(E.MONTHS[m]) + ": " + eur(rnd(v)) + (m === nowIdx ? ", месяц ещё идёт" : "")) + "</title><path d='" + V.barP(x, bw, 118, end, 4) + "' " + (m === nowIdx ? "fill='url(#utHt)'" : "class='" + (m === peak ? "an-ink" : "an-pos") + "'") + "/></g>"; // esc-ok: SVG из чисел и esc()
        if (m === peak) g += V.axT(x + bw / 2, end - 5, V.kLbl(v), "middle", true); // esc-ok: axT экранирует
        g += V.axT(x + bw / 2, 136, E.MONTHS[m].charAt(0), "middle", m === peak); // esc-ok: axT экранирует
      }
      if (medP) g += "<line x1='0' x2='" + AW + "' y1='" + f1(118 - medP * k) + "' y2='" + f1(118 - medP * k) + "' class='an-med'/>"; // esc-ok: SVG из чисел
      return "<svg viewBox='0 0 " + AW + " 140' width='100%' height='" + Math.round(140 * AK) + "' role='img' aria-label='Общие траты по месяцам'>" + g + "</svg>"; // esc-ok: SVG собран выше
    }
    var dPct = medP && medY ? Math.round((medY / medP - 1) * 100) : 0;
    var lead2 = !full.length ? "" : "Обычно около " + eur(rnd(medY)) + " в месяц" + (Math.abs(dPct) >= 5 ? ", на " + Math.abs(dPct) + "% " + (dPct > 0 ? "больше" : "меньше") + ", чем в " + prevY : "") + "." + (peak >= 0 ? " Дорогим вышел " + E.MONTHS[peak] + "." : "");
    var note2 = (medP ? "Пунктир — обычный месяц " + prevY + ", около " + eur(rnd(medP)) + ". " : "");
    var b2 = !hasY ? "" : "<h3>Общие траты по месяцам</h3>" + spendBars() + (note2 ? tpl("<p class='an-note'>{t}</p>", { t: note2 }) : ""); // esc-ok: SVG из чисел
    if (b2 && both) {
      // как семья: общие целиком + остальные расходы каждой сверх своей доли в общих, в среднем за закончившиеся месяцы
      var fm = Math.max(1, Math.min(12, nowIdx)), shT = 0, shMe = 0;
      spendEx.forEach(function (e) { if (e.date.slice(0, 4) !== y || Number(e.date.slice(5, 7)) > fm) return; shT += toE(e); shMe += S.toEur(e.share, e.currency, e.date, state.settings); });
      var liv = function (src) { var t = 0; for (var m = 0; m < fm; m++) t += src.months[m].total || 0; return t / fm; };
      var oMe = liv(mine) - shMe / fm, oTh = liv(theirs) - (shT - shMe) / fm;
      var kv = function (l, v, c) { return tpl("<div class='kv{c}'><span>{l}</span><b class='num'>{v}</b></div>", { c: c ? " " + c : "", l: l, v: eur(rnd(v)) }); };
      b2 += tpl("<details class='an-lr'><summary><span class='an-lrt'><b>Все расходы на двоих</b><small>общие и личные, в среднем в месяц</small></span><span class='an-car' aria-hidden='true'>▾</span></summary>{!rows}</details>", {
        rows: kv("Общие траты", shT / fm) + kv("Личные: " + meName, oMe) + kv("Личные: " + pName, oTh) + kv("Всего", shT / fm + oMe + oTh, "ut-total") });
    }
    var out2 = chap("sp", "Сколько тратим вдвоём?", lead2, b2);

    // ---- 3. на что уходят общие деньги ----
    var per = ui.usCatPer === "month" ? "month" : "year", cm = curY ? nowIdx : 11, md = today.slice(5);
    var inPer = function (d, yy) { if (d.slice(0, 4) !== yy) return false; if (per === "month") return Number(d.slice(5, 7)) - 1 === cm; return !curY || d.slice(5) <= md; };
    var byCat = {}, prevCat = {}, byShare = {}, catTot = 0;
    spendEx.forEach(function (e) { var v; if (inPer(e.date, y)) { v = toE(e); byShare[catKey(e)] = (byShare[catKey(e)] || 0) + S.toEur(e.share, e.currency, e.date, state.settings); byCat[catKey(e)] = (byCat[catKey(e)] || 0) + v; catTot += v; } else if (inPer(e.date, prevY)) prevCat[catKey(e)] = (prevCat[catKey(e)] || 0) + toE(e); });
    var cats2 = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; }), mxC = byCat[cats2[0]] || 1;
    var trOf = function (c) { var v = byCat[c], pv = prevCat[c]; return pv ? (v > pv * 1.15 ? "↑" : v < pv * 0.85 ? "↓" : "") : ""; };
    var cRow = function (c) {
      var tr = trOf(c);
      return tpl("<div class='uc-row'><span class='uc-n'>{!ic}<span>{n}<small>{sb}</small></span></span><span class='uc-v'>{v}</span><span class='uc-track'><i style='width:{w}%'></i></span></div>", {
        ic: catIcon(c), n: catLabel(c), sb: "твоя доля " + eur(rnd(byShare[c] || 0)) + (tr ? (tr === "↑" ? ", больше, чем в " : ", меньше, чем в ") + prevY : ""), v: eur(rnd(byCat[c])), w: Math.max(3, Math.round(byCat[c] / mxC * 100)) });
    };
    var ups = cats2.slice(0, 6).filter(function (c) { return trOf(c) === "↑"; }).map(function (c) { return catLabel(c).toLowerCase(); });
    var lead3 = cats2.length ? "Больше всего — на " + catLabel(cats2[0]).toLowerCase() + "." + (ups.length ? " Больше, чем в " + prevY + ": " + V.andList(ups) + "." : "") : "";
    var b3 = "";
    if (hasY) {
      b3 = tpl("<div class='ut-hh'><h3>По категориям</h3><span class='an-seg'><button type='button' data-ucp='month' class='{a}'>Месяц</button><button type='button' data-ucp='year' class='{b}'>Год</button></span></div><p class='an-note an-note0'>{p}, всего {t}</p>", {
        a: per === "month" ? "on" : "", b: per === "year" ? "on" : "", p: per === "month" ? V.capF(E.MONTHS[cm]) + (curY ? ", пока идёт" : "") : (curY ? "С начала года" : "За " + y), t: eur(rnd(catTot)) });
      b3 += cats2.length ? "<div class='ut-cats'>" + cats2.slice(0, 6).map(cRow).join("") + "</div>" + (cats2.length > 6 ? tpl("<details class='ut-more'><summary>Ещё {n}</summary><div class='ut-cats'>{!r}</div></details>", { n: cats2.length - 6 + " " + plural(cats2.length - 6, "категория", "категории", "категорий"), r: cats2.slice(6).map(cRow).join("") }) : "") : "<p class='muted'>За этот период общих трат нет.</p>"; // esc-ok: строки собраны через tpl()
      b3 += usTables(y).share; // esc-ok: таблица собрана через tpl()
    }
    var out3 = chap("na", "На что уходят общие деньги?", lead3, b3);

    // ---- 4. расчёты между нами ----
    var out4 = "";
    if (sh) {
      var balV = S.balance(sh.expenses).EUR || 0;
      var sets = sh.expenses.filter(function (e) { return e.kind === "settlement"; }).map(function (e) { return e.date; }).sort(), lastS = sets.length ? sets[sets.length - 1] : null;
      var lead4 = Math.abs(balV) < 100 ? "Вы в расчёте." : ""; // дней долга не считаем: перевод мог закрыть его не целиком
      var b4 = tpl("<div class='us-bal ut-bal'><div class='ub-tx'><div class='small muted'>{who}</div>{!sum}</div>{!btn}</div><p class='an-note'>{last}</p>", {
        who: Math.abs(balV) < 100 ? "Баланс" : balV > 0 ? pName + " должна тебе" : "Ты должна " + nameDative(pName), sum: big(Math.abs(balV)),
        btn: Math.abs(balV) >= 100 && !RO() ? "<button type='button' class='btn ut-settle-btn' data-iact='settle'>Рассчитаться</button>" : "",
        last: lastS ? "Последний расчёт — " + dayGen(lastS) + (lastS.slice(0, 4) !== today.slice(0, 4) ? " " + lastS.slice(0, 4) : "") + "." : "Расчётов ещё не было." });
      var pMe2 = 0, pAll2 = 0; spendEx.forEach(function (e) { if (e.date.slice(0, 4) !== y) return; var v = toE(e); pAll2 += v; if (e.paidByMe) pMe2 += v; });
      if (pAll2 > 0) {
        var pp = Math.round(pMe2 / pAll2 * 100);
        b4 += hr + tpl("<h3>Кто платил за общее в {y}</h3><div class='ut-bar' style='margin-top:12px'><i style='width:{a}%'></i><i style='width:{b}%'></i></div><div class='ut-leg'><span><b class='d1'>●</b> ты {a}%</span><span><b class='d2'>●</b> {p} {b}%</span></div>" +
          "<p class='an-note'>Ты заплатила {vm}, {p} — {vp}. Это кто платил, а не кто больше вложил: разницу выравнивает долг.</p>", { y: y, a: pp, b: 100 - pp, p: pName, vm: eur(rnd(pMe2)), vp: eur(rnd(pAll2 - pMe2)) });
      }
      // траты не пополам — про расчёты, а не про перемены; смотрим последние 90 дней
      var oddC = curY ? window.BudgetInsights.together(sh.expenses, { today: today, learned: sh.learned, partnerName: pName, toLog: 0, toEur: toE }).improve.find(function (c) { return c.id === "split"; }) : null;
      if (oddC) b4 += hr + tpl("<div class='it-line'><b>{h}</b><p>{p}</p><button type='button' class='btn' data-iact='{a}'>{l}</button></div>", { h: oddC.h, p: oddC.p, a: oddC.act, l: oddC.actLabel });
      out4 = chap("rs", "Расчёты между нами", lead4, b4);
    }

    // «Общие траты есть в плане?» здесь не повторяем — это экран «Общие траты в личном плане»

    // ---- 6. что изменилось: те же месяцы прошлого года, два коротких списка, «было» и «стало» сразу на виду ----
    var out6 = "", mCh = Math.min(12, nowIdx);
    if (sh && mCh > 0) {
      var cA = {}, cB = {}, mB = {}, nB = 0;
      spendEx.forEach(function (e) {
        var yy = e.date.slice(0, 4), c = catKey(e); if ((yy !== y && yy !== prevY) || Number(e.date.slice(5, 7)) > mCh) return;
        if (yy === prevY && !mB[e.date.slice(5, 7)]) { mB[e.date.slice(5, 7)] = 1; nB++; }
        if (c === "Прочее" || c === "Сводные суммы") return;
        var o = yy === y ? cA : cB; o[c] = (o[c] || 0) + toE(e);
      });
      // часть прошлого года лежит в «Прочем»: говорим об этом одной фразой, разбирать старое не просим,
      // а категории, которых там не записано, не сравниваем — траты могли остаться в «Прочем»
      var othB = spendEx.reduce(function (t, e) { return e.date.slice(0, 4) === prevY && Number(e.date.slice(5, 7)) <= mCh && catKey(e) === "Прочее" ? t + toE(e) : t; }, 0), rough = othB >= 10000;
      // заметная перемена: от 100 € и от 15%, как в «Анализе»
      var chg = Object.keys(Object.assign({}, cA, cB)).map(function (c) { return { c: c, a: cA[c] || 0, b: cB[c] || 0, d: (cA[c] || 0) - (cB[c] || 0) }; }).filter(function (x) { return Math.abs(x.d) >= 10000 && Math.abs(x.d) >= x.b * 0.15 && (x.b || !rough); });
      var chL = function (h, sign) {
        var l = chg.filter(function (x) { return x.d * sign > 0; }).sort(function (p, q) { return Math.abs(q.d) - Math.abs(p.d); }).slice(0, 4);
        return !l.length ? "" : tpl("<h3>{h}</h3><ul class='us-chg'>{!r}</ul>", { h: h, r: l.map(function (x) {
          return tpl("<li>{!ic}<b>{n}</b><span class='num'>{v}</span><small><span>{t}</span> <span>{t2}</span></small></li>", { ic: catIcon(x.c), n: catLabel(x.c), v: eur(rnd(x.d), { plus: true }),
            t: x.b ? "было " + eur(rnd(x.b)) + "," : "в " + prevY + " не записано,", t2: x.a ? "стало " + eur(rnd(x.a)) : "в " + y + " не записано" }); }).join("") });
      };
      var bUp = chL("Тратим больше", 1), bDn = chL("Тратим меньше", -1);
      // прошлый год внесён не целиком — сравнение было бы неправдой, раздела нет
      if (nB >= Math.max(1, mCh - 1)) out6 = chap("vy", "Что изменилось с " + prevY + " года", (mCh === 12 ? "Сравниваю годы целиком." : mCh === 1 ? "Сравниваю январь с январём." : "Сравниваю январь\u00a0— " + E.MONTHS[mCh - 1] + " с теми же месяцами.") + (rough ? " Примерно: за " + prevY + " год " + eur(rnd(othB)) + " остались в «Прочем»." : ""), bUp + (bUp && bDn ? hr : "") + bDn);
    }
    html += "<div class='us-g'><div>" + out1 + out4 + out6 + "</div><div>" + out2 + out3 + "</div></div>"; // esc-ok: главы собраны через chap() и tpl()
    if (ui.us && ui.us.level === "full") html += "<div class='section row'><button class='btn' id='openPartner'>Открыть её бюджет целиком</button></div>";
    html += "<p class='an-foot'>Суммы в €. Общие траты — целиком, обе доли.</p>";
    $main.innerHTML = html;
    $main.querySelectorAll("[data-uch]").forEach(function (a) { a.onclick = function (e) { e.preventDefault(); var t = document.getElementById("uch-" + a.dataset.uch); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }; });
    $main.querySelectorAll("[data-uy]").forEach(function (b) { b.onclick = function () { ui.usYear = b.dataset.uy; render(); }; });
    var op = $main.querySelector("#openPartner"); if (op) op.onclick = function () { switchTo(ui.us.id); location.hash = "#home"; };
    bindInsights($main); bindFxMissing(); V.bindTips($main);
    $main.querySelectorAll("[data-ucp]").forEach(function (b) { b.onclick = function () { ui.usCatPer = b.dataset.ucp; var sy = window.scrollY; render(); window.scrollTo(0, sy); }; });
    $main.querySelectorAll(".ut-cap [data-explain]").forEach(function (q) { q.onclick = function () { Help.explain(q.dataset.explain); }; });
  };


  // Из чего складывается сумма «в обращении» на неделю w
  function obrBreakdown(y, w) {
    var r = E.compute(state, y), yr = state.years[y], L = -1;
    for (var i = w; i >= 0; i--) if (r.fact[i] !== null) { L = i; break; }
    // строка разбивки: подпись и сумма — текст; head — жирная сумма
    var obRow = function (cls, label, val, bcls) { return cls === "head" ? tpl("<div class='ob-row head'><span>{l}</span><b class='{c}'>{v}</b></div>", { l: label, v: val, c: bcls || "" }) : tpl("<div class='ob-row {c}'><span>{l}</span><span>{v}</span></div>", { c: cls, l: label, v: val }); };
    var html = tpl("<div class='m-body ob'><h2>Из чего складывается {v}</h2><p class='small muted' style='margin:2px 0 12px'>Карты и наличка на {d}, без накоплений.</p>", { v: eur(rnd(r.base[w]), { dec: 0 }), d: dayGen(r.weeks[w].to) });
    var startV;
    if (L >= 0) {
      startV = r.fact[L];
      var accRows = state.accounts.filter(function (a) { var e = (yr.recon[L] || {})[a.id]; return e && e.cents !== null && E.accountActive(a, r.weeks[L]); })
        .map(function (a) { var c = yr.recon[L][a.id].cents, ac = E.accCur(a); return { n: a.name + (ac !== "EUR" ? " · " + E.fmt(c, { dec: 0, cur: ac === "RUB" ? "₽" : "$" }) : ""), v: rnd(E.accToEur(state, a, c)) }; }).filter(function (x) { return x.v; }).sort(function (a, b) { return b.v - a.v; });
      html += tpl("<details class='ob-sec ob-det'><summary class='ob-row head'><span>Сверка {wk}</span><b>{v}</b></summary>{!rows}</details>", { wk: shortWeek(y, L), v: eur(startV), rows: accRows.map(function (x) { return obRow("sub", x.n, eur(x.v)); }).join("") });
    } else {
      startV = r.start ? r.start.obr : 0;
      html += tpl("<div class='ob-sec'><div class='ob-row head'><span>Старт года</span><b>{v}</b></div><div class='ob-row sub'><span>Сверок в {y} ещё не было — считаю от остатка на 1 января</span><span></span></div></div>", { v: eur(startV), y: y });
    }
    if (w > L) {
      var from = L + 1, groups = {};
      state.categories.forEach(function (c) {
        if (c.currency === "RUB") return;
        var sum = 0;
        for (var k = from; k <= w; k++) { var x = r.cells[c.id][k]; if (x) sum += x.cents; }
        if (!sum) return;
        var g = c.block === "income" ? "income" : c.block === "savings" ? "savings" : "spend";
        (groups[g] = groups[g] || []).push({ n: c.name, v: sum });
      });
      var titles = { income: "Доходы", spend: "Расходы", savings: "Переводы в накопления" };
      html += tpl("<p class='small muted' style='margin:14px 0 6px'>По плану {p}</p>", { p: from === w ? "на " + shortWeek(y, w) : "с " + dayGen(r.weeks[from].from) + " по " + dayGen(r.weeks[w].to) });
      ["income", "spend", "savings"].forEach(function (g) {
        var list = (groups[g] || []).sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
        if (!list.length) return;
        var tot = list.reduce(function (t, x) { return t + x.v; }, 0); // все строки, без «остальное (N)»
        html += tpl("<details class='ob-sec ob-det'><summary class='ob-row head'><span>{t}</span><b class='{c}'>{v}</b></summary>{!rows}</details>", { t: titles[g] + " · " + list.length, v: eur(tot, { plus: true }), c: tot > 0 ? "pos" : "", rows: list.map(function (x) { return obRow("sub", x.n, eur(x.v, { plus: true })); }).join("") });
      });
    }
    html += tpl("<div class='ob-row total'><span>В обращении</span><b>{v}</b></div></div>", { v: eur(r.base[w]) }) +
      "<div class='m-foot'><button class='btn ghost' data-act='def'>Что такое «в обращении»</button><button class='btn primary' data-act='ok'>Понятно</button></div>";
    modal(html, function (m) { m.querySelector("[data-act=ok]").onclick = closeModal; m.querySelector("[data-act=def]").onclick = function () { Help.explain("obr"); }; });
  }

  // Капитал: из чего складывается на неделю w и как изменился за месяц и с начала года
  function capBreakdown(y, w) {
    var r = E.compute(state, y), rw = r.rows, rate = state.settings.rate || 1, usdRate = (state.settings.fx && state.settings.fx.USD) || 1.08;
    var wk = r.weeks[w], prevEnd = (wk.month - 1) * 5 - 1, capFrom = prevEnd >= 0 ? r.cap[prevEnd] : r.startCap;
    var rub = rw.card_rub[w] + rw.dep_rub[w] + rw.inv_rub[w];
    var parts = [
      ["В обращении", r.base[w], "карты и наличка"],
      ["Накопительный счёт", rw.sav[w]], ["Инвестиции", rw.inv[w]], ["Отложенная наличка", rw.cash[w]],
      ["Рубли", rub / rate, E.fmt(rnd(rub), { cur: "₽", dec: 0 }) + " по курсу " + (Math.round(rate * 100) / 100).toString().replace(".", ",")],
      ["Доллары", rw.usd[w] / usdRate, E.fmt(rnd(rw.usd[w]), { cur: "$", dec: 0 })],
    ].filter(function (p) { return Math.round(p[1] / 100); });
    var dM = r.cap[w] - capFrom, dY = r.cap[w] - r.startCap;
    var html = tpl("<div class='m-body ob'><h2>Из чего складывается {cap}</h2><p class='small muted' style='margin:2px 0 12px'>Капитал на {wk}</p><div class='ob-sec'>{!parts}</div>" +
      "<div class='ob-row total'><span>Капитал</span><b>{cap}</b></div><div class='ob-sec' style='margin-top:14px'><div class='ob-row'><span>С начала {mon}</span><b>{!dM}</b></div>" +
      "<div class='ob-row'><span>С начала {y} года</span><b>{!dY}</b></div></div><a class='linkish small cb-more' href='#analysis'>Капитал по месяцам — в «Анализе» ›</a></div>" +
      "<div class='m-foot'><button class='btn ghost' data-act='def'>Что такое капитал</button><button class='btn primary' data-act='ok'>Понятно</button></div>", {
        cap: eur(rnd(r.cap[w]), { dec: 0 }), wk: shortWeek(y, w), mon: E.MONTHS_GEN[wk.month - 1], y: y, dM: trendHtml(dM), dY: trendHtml(dY),
        parts: parts.map(function (p) { return tpl("<div class='ob-row'><span>{n}{!sm}</span><span>{v}</span></div>", { n: p[0], sm: p[2] ? tpl(" <small class='muted'>{s}</small>", { s: p[2] }) : "", v: eur(rnd(p[1]), { dec: 0 }) }); }).join("") });
    modal(html, function (m) {
      m.querySelector("[data-act=ok]").onclick = closeModal;
      m.querySelector("[data-act=def]").onclick = function () { Help.explain("cap"); };
      m.querySelector(".cb-more").onclick = function () { closeModal(); };
    });
  }

  // ===== ОБЩИЕ ТРАТЫ =====
  function sharedSetup() {
    var cloud = Store.mode === "cloud", meName = (Store.user() && Store.user().name) || "";
    $main.innerHTML = "<div class='page-head'><div><h1>Общие траты</h1><div class='sub'>Общее пространство для двоих: траты, доли, баланс «кто кому должен».</div></div></div>" +
      "<div class='card' style='max-width:560px'><h2>Создать общее пространство</h2>" +
      (cloud ? "<p class='muted' style='margin-top:-4px'>Партнёру ничего настраивать не нужно: пусть откроет этот сайт и войдёт с email, который ты укажешь.</p>" : "") +
      tpl("<form id='spForm' class='form-grid'><label class='f'>Моё имя<input name='me' value='{n}' required></label>", { n: meName }) +
      "<label class='f'>Имя партнёра<input name='partner' required placeholder='Саша'></label>" +
      (cloud ? "<label class='f' style='grid-column:1/-1'>Email партнёра (для входа)<input type='email' name='email' required placeholder='sasha@…'></label>" : "") +
      "<button class='btn primary' type='submit'>Создать</button></form></div>";
    $main.querySelector("#spForm").onsubmit = function (e) {
      e.preventDefault();
      var f = e.target;
      Store.createSpace("Общие траты", f.me.value.trim(), f.partner.value.trim(), f.email ? f.email.value.trim() : "")
        .then(loadShared).then(loadPeople).then(function () { profileBar(); render(); toast("Пространство создано"); })
        .catch(function (err) { toast("Не получилось: " + err.message); });
    };
  }

  // своё название для встроенной категории общих трат (данные не переписываются)
  function catLabel(c) { var m = sh && sh.space.settings.catNames; return (m && m[c]) || c; }
  function sharedCats() {
    var custom = (sh && sh.space.settings.customCats) || [], hidden = (sh && sh.space.settings.hiddenCats) || [];
    return S.SHARED_CATS.filter(function (c) { return c !== "Сводные суммы"; }).concat(custom.filter(function (c) { return S.SHARED_CATS.indexOf(c) < 0; })).filter(function (c) { return hidden.indexOf(c) < 0; });
  }
  // ===== РАЗОБРАТЬ «ПРОЧЕЕ» =====
  // Траты, которые попали в «Прочее» сами (приложение не узнало название). Выбранное вручную «Прочее» сюда не попадает
  function otherToSort(year) {
    if (!sh) return [];
    var seen = (state.settings && state.settings.otherSeen) || {}; // «остальное оставить в «Прочем»» — только у тебя, траты не меняются
    return sh.expenses.filter(function (e) { return e.kind === "expense" && !e.cat && !seen[e.id] && S.catOf(e, sh.learned) === "Прочее" && (!year || e.date.slice(0, 4) === year); })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
  // короткое имя категории для кнопок
  function shortCat(c) {
    var m = { "Развлечения и события": "Развлечения", "Кафе и рестораны": "Кафе", "Ребёнок: школа, лагеря": "Ребёнок", "Подарки и праздники": "Подарки", "Аптека, здоровье, уход": "Здоровье",
      "Такси и транспорт": "Транспорт", "Жильё и счета": "Жильё", "Документы и налоги": "Документы", "Твои подписки (личное)": "Подписки", "Доставка еды": "Доставка", "Няня / помощь": "Няня", "Ребёнок: школа": "Ребёнок" };
    var l = catLabel(c); return l !== c ? l : m[c] || c;
  }
  // частые категории — для подсказок
  function topSharedCats(n) {
    var cnt = {};
    sh.expenses.forEach(function (e) { if (e.kind !== "expense") return; var c = S.catOf(e, sh.learned); if (c !== "Прочее" && c !== "Сводные суммы") cnt[c] = (cnt[c] || 0) + 1; });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, n);
  }
  // Одна трата открыта, категории — сразу под ней (на компьютере справа). Выбрала — открылась следующая на том же месте экрана
  routes.other = function () {
    if (!sh || RO()) { location.hash = "#shared"; return; }
    var y = E.todayISO().slice(0, 4), all = ui.otherAll, list = otherToSort(all ? null : y), older = all ? 0 : otherToSort(null).length - list.length;
    // одинаковые траты — одной строкой, крупные сверху: один выбор категории на всю группу (15 дек)
    var gm = {}, groups = [];
    list.forEach(function (e) { var k = S.norm(e.desc) || "#" + e.id; if (!gm[k]) groups.push(gm[k] = { k: k, l: [], sum: 0 }); gm[k].l.push(e); gm[k].sum += S.toEur(e.cost, e.currency, e.date, state.settings) || 0; });
    groups.sort(function (a, b) { return b.sum - a.sum || (a.k < b.k ? -1 : 1); });
    var gCost = function (g) { var c0 = g.l[0].currency, one = g.l.every(function (e) { return e.currency === c0; }); return one ? E.fmt(g.l.reduce(function (s2, e) { return s2 + e.cost; }, 0), { cur: c0 === "EUR" ? "€" : c0 }) : "≈ " + E.eur(rnd(g.sum)); };
    var mo = function (e) { return E.MONTHS_SHORT[Number(e.date.slice(5, 7)) - 1] + (e.date.slice(0, 4) === y ? "" : " " + e.date.slice(0, 4)); };
    var gSub = function (g) {
      var e = g.l[0], a = mo(g.l[g.l.length - 1]), b = mo(e);
      return g.l.length === 1 ? Number(e.date.slice(8, 10)) + " " + b : g.l.length + " " + plural(g.l.length, "трата", "траты", "трат") + ", " + (a === b ? b : a + " — " + b);
    };
    var shown = groups.slice(0, 60), cur = shown.find(function (g) { return g.k === ui.otherCur; }) || shown[0], isTr = function (g) { return S.looksLikeTransfer(g.l[0].desc, spaceNames()); };
    ui.otherCur = cur ? cur.k : null;
    var top = topSharedCats(5), rest = sharedCats().filter(function (c) { return c !== "Прочее" && top.indexOf(c) < 0; });
    var chip = function (c) { return tpl("<button type='button' data-pc='{c}'>{l}</button>", { c: c, l: shortCat(c) }); }, trBtn = "<button type='button' data-tr='1'>Это перевод</button>";
    // телефон: пять частых и «Другая» — системный список со всеми остальными
    var pick = function (g) {
      return tpl("<div class='q-ch'>{!tr}{!top}<label>Другая<i aria-hidden='true'></i><select data-more aria-label='Другая категория'><option value=''>Другая категория</option>{!o}<option value='new'>Своя…</option><option value='tr'>Это перевод между нами</option><option value='keep'>Оставить в «Прочем»</option></select></label></div>", {
        tr: isTr(g) ? trBtn : "", top: top.map(chip).join(""), o: rest.map(function (c) { return tpl("<option value='c:{c}'>{l}</option>", { c: c, l: catLabel(c) }); }).join("") });
    };
    var links = (Object.keys(state.settings.otherSeen || {}).length ? "<button type='button' class='q-l' id='othSeen'>Вернуть оставленные в список</button>" : "") + (older ? "<button type='button' class='q-l' id='othAll'>Показать прошлые годы</button>" : "");
    $main.innerHTML = tpl("<div class='q'><h1>Разобрать «Прочее»</h1><p class='q-cnt'>{t}</p><div class='q-two'><div class='q-left'>{!list}<div class='q-all'>{!keep}{!links}</div></div>{!side}</div></div>", {
      t: cur ? "Осталось " + groups.length + ". Выбери категорию, похожие потом отнесу туда сама." : all ? "Всё разобрано ✓" : "За " + y + " год всё разобрано ✓",
      keep: cur ? "<button type='button' class='q-l' id='othKeepAll'>Остальные оставить в «Прочем»</button>" : "", links: links,
      list: cur ? tpl("<ul class='q-list q-oth'>{!li}</ul>", { li: shown.map(function (g) {
        return tpl("<li class='q-r{on}'><button type='button' class='q-o' data-og='{k}'><b>{d}</b><small>{s}</small></button><span class='num'>{v}</span></li>{!p}", { on: g === cur ? " on" : "", k: g.k, d: g.l[0].desc || "без описания", s: gSub(g), v: gCost(g), p: g === cur ? tpl("<li class='q-pick'>{!p}</li>", { p: pick(g) }) : "" });
      }).join("") }) : "",
      side: cur ? tpl("<section class='q-d'><h2>{d}</h2><p class='q-lead'>{s}, {v}</p><div class='q-grid'>{!tr}{!c}<button type='button' data-pc-new='1'>Своя…</button>{!tr2}<button type='button' data-keep='1'>Оставить в «Прочем»</button></div></section>", {
        d: cur.l[0].desc || "без описания", s: gSub(cur), v: gCost(cur), tr: isTr(cur) ? trBtn : "", tr2: isTr(cur) ? "" : trBtn, c: top.concat(rest).map(chip).join("") }) : "" });
    var rowTop = function () { var el = $main.querySelector(".q-oth .on"); return el ? el.getBoundingClientRect().top : null; };
    // перерисовать, оставив открытую строку там же, где была прошлая; название открытой траты всегда на экране
    var keepAt = function (t0) { render(); var t = rowTop(); if (t0 !== null && t !== null) window.scrollBy(0, t - Math.max(72, t0)); };
    $main.querySelectorAll("[data-og]").forEach(function (b) { b.onclick = function () { var t = b.parentNode.getBoundingClientRect().top; ui.otherCur = b.dataset.og; keepAt(t); }; });
    // траты берём заново в момент нажатия: общие могли перезагрузиться из облака, и старая копия уже не на экране
    var act = function (fn) {
      var l = cur.l.map(function (x0) { return sh.expenses.find(function (x) { return x.id === x0.id; }); }).filter(Boolean), i = shown.indexOf(cur), nx = groups[i + 1] || groups[i - 1], t = rowTop();
      if (!l.length) return;
      ui.otherCur = nx ? nx.k : null; fn(l); keepAt(t);
    };
    var toCat = function (c) { act(function (l) { setSharedCat(l[0], c, l); }); }, own = function () { newSharedCat(toCat, function () { var s = $main.querySelector("[data-more]"); if (s) s.value = ""; }); };
    $main.querySelectorAll("[data-pc]").forEach(function (b) { b.onclick = function () { toCat(b.dataset.pc); }; });
    $main.querySelectorAll("[data-tr]").forEach(function (b) { b.onclick = function () { act(setTransfer); }; });
    $main.querySelectorAll("[data-pc-new]").forEach(function (b) { b.onclick = own; });
    $main.querySelectorAll("[data-keep]").forEach(function (b) { b.onclick = function () { toCat("Прочее"); }; });
    var ms = $main.querySelector("[data-more]"); if (ms) ms.onchange = function () { var v = ms.value; if (v === "new") own(); else if (v === "tr") act(setTransfer); else if (v === "keep") toCat("Прочее"); else if (v) toCat(v.slice(2)); };
    var ob = $main.querySelector("#othAll"); if (ob) ob.onclick = function () { ui.otherAll = true; render(); };
    var ka = $main.querySelector("#othKeepAll"); if (ka) ka.onclick = function () {
      var ids = [].concat.apply([], shown.map(function (g) { return g.l.map(function (e) { return e.id; }); })), seen = state.settings.otherSeen = state.settings.otherSeen || {};
      ids.forEach(function (id) { seen[id] = 1; }); changed(false, "Оставила в «Прочем»: " + ids.length);
    };
    var sv = $main.querySelector("#othSeen"); if (sv) sv.onclick = function () { state.settings.otherSeen = {}; changed(false, "Вернула в список"); };
  };

  // своя категория общих трат — в окне приложения, не в системном
  function newSharedCat(onPick, onCancel) {
    modal("<form class='m-body'><h2>Своя категория</h2><label class='f' style='margin-top:12px'>Название<input type='text' name='n' maxlength='40' autofocus enterkeyhint='done'></label></form><div class='m-foot'><button type='button' class='btn ghost' data-act='x'>Отмена</button><button type='button' class='btn primary' data-act='ok'>Добавить</button></div>", function (m) {
      var f = m.querySelector("form"), done = false, ok = function (ev) {
        if (ev) ev.preventDefault();
        var n = f.n.value.trim(); if (!n) { f.n.focus(); return; }
        done = true;
        var had = sharedCats().find(function (c) { return S.norm(c) === S.norm(n) || S.norm(shortCat(c)) === S.norm(n); });
        if (!had) {
          sh.space.settings.customCats = (sh.space.settings.customCats || []).concat([n]);
          Store.saveSpaceSettings(sh.space.id, sh.space.settings).catch(function (err) { toast("Не сохранилось: " + err.message + ". Проверь связь"); });
        }
        closeModal(); onPick(had || n);
      };
      f.onsubmit = ok; m.querySelector("[data-act=ok]").onclick = ok; m.querySelector("[data-act=x]").onclick = closeModal;
      m.addEventListener("close", function () { if (!done && onCancel) onCancel(); }, { once: true });
    });
  }
  function catPicker(current, onPick) {
    modal(tpl("<div class='m-body'><h2>Категория</h2><div class='chips cat-grid'>{!chips}<button class='chip add' data-pc-new='1'>+ своя категория</button></div></div><div class='m-foot'><button class='btn ghost' data-act='x'>Отмена</button></div>", {
      chips: sharedCats().map(function (c) { return tpl("<button class='chip{on}' data-pc='{c}'>{l}</button>", { on: c === current ? " on" : "", c: c, l: catLabel(c) }); }).join("") }), function (m) {
      m.querySelector("[data-act=x]").onclick = closeModal;
      m.querySelectorAll("[data-pc]").forEach(function (b) { b.onclick = function () { closeModal(); onPick(b.dataset.pc); }; });
      m.querySelector("[data-pc-new]").onclick = function () { closeModal(); setTimeout(function () { newSharedCat(onPick); }, 0); };
    });
  }
  routes.shared = function () {
    if (!sh) return sharedSetup();
    var st = ui.shared, set = myState.settings, learned = sh.learned;
    var partner = sh.partner ? sh.partner.name : "Партнёр", meName = sh.me.name;
    var exps = sh.expenses, calc = sharedForCalc();
    var yrs = {}; exps.forEach(function (e) { yrs[e.date.slice(0, 4)] = 1; });
    var ylist = Object.keys(yrs).sort();
    if (!st.year) st.year = ylist.indexOf(E.todayISO().slice(0, 4)) >= 0 ? E.todayISO().slice(0, 4) : (ylist[ylist.length - 1] || E.todayISO().slice(0, 4));
    if (ylist.indexOf(st.year) < 0) ylist.push(st.year);
    var bal = S.balance(exps);
    var invite = sh.partner && !sh.partner.userId && Store.mode === "cloud"
      ? tpl("<div class='hint small row'><span style='flex:1 1 260px'>{p} ещё не входила. Пусть откроет сайт и войдёт с <b>{email}</b> — пространство подключится само." +
        " Её таблицу можно загрузить заранее — тогда бюджет будет ждать её готовым.</span><label class='btn sm' id='prepPartner'><span>Загрузить её таблицу</span><input type='file' id='prepFile' accept='.xlsx' hidden></label></div>", { p: partner, email: sh.partner.email || "" }) : "";

    // открыт профиль партнёра: лента всё равно с моей стороны — говорим об этом прямо
    var sideNote = RO() ? tpl("<div class='hint small' style='margin:0 0 14px'>Лента — с твоей стороны: «тебе должны» и «ты должна» — про тебя. У {n} в её профиле — наоборот.</div>", { n: nameGen(view.name) }) : "";
    // баланс по каждой валюте: крупно — основной (евро, если по нему есть долг), остальные — строками ниже
    var balK = Object.keys(bal).filter(function (k) { return Math.abs(bal[k]) >= 1; }).sort(function (a, b) { return (b === "EUR") - (a === "EUR"); });
    var sign$ = curSign;
    var whoOwes = function (v) { return v > 0 ? partner + " должна тебе" : "Ты должна " + nameDative(partner); };
    var bv = balK.length ? bal[balK[0]] : 0;
    // крупно — целая часть, копейки и знак валюты — мельче и серым (v4)
    var ubSum = (function (t) { var i = t.lastIndexOf(","); if (i < 0) i = t.search(/\u00A0?[^\d\s\u00A0]+$/); return i < 0 ? [t, ""] : [t.slice(0, i), t.slice(i)]; })(E.fmt(Math.abs(bv), { cur: balK.length ? sign$(balK[0]) : "€", dec: 2 }));
    // на компьютере: лента слева, баланс и ссылки справа (15 дек)
    var html = sideNote + invite + tpl("<div class='sh-g'><div class='sh-r'><div class='card us-bal'><div class='ub-tx'><div class='small muted'>{who}</div><div class='ub-sum num'>{s0}<span class='c'>{s1}</span></div>{!more}</div>{!btn}</div>", {
      who: Math.abs(bv) < 1 ? "Вы в расчёте" : whoOwes(bv), s0: ubSum[0], s1: ubSum[1],
      more: balK.slice(1).map(function (k) { return tpl("<div class='small ub-more'>и ещё <b>{v}</b> — {who}</div>", { v: E.fmt(Math.abs(bal[k]), { cur: sign$(k), dec: 2 }), who: whoOwes(bal[k]).replace(/^Ты/, "ты") }); }).join(""),
      btn: balK.length ? "<button class='btn primary' id='settle'>Рассчитаться</button>" : "" });
    html += fxMissingHtml();
    // трата с датой в будущем — почти всегда опечатка в годе: в ленте её не видно (лента — за один год), а долг наверху она меняет
    var fut = exps.filter(function (e) { return e.date > E.todayISO(); });
    if (fut.length) html += tpl("<div class='hint small' style='margin:0 0 14px'><b>{h}</b> В ленте её не видно, а в долге она есть. Поправь дату:<div class='row' style='margin-top:8px'>{!b}</div></div>", {
      h: fut.length === 1 ? "Трата с датой в будущем." : "Траты с датой в будущем: " + fut.length + ".",
      b: fut.slice(0, 5).map(function (e) { return tpl("<button type='button' class='btn sm' data-open='{id}'>{d} · {desc}</button>", { id: e.id, d: e.date.slice(8, 10) + "." + e.date.slice(5, 7) + "." + e.date.slice(0, 4), desc: e.desc || "без описания" }); }).join("") });
    // общие траты и личный план: текущий месяц. Ссылки «…и твой план» и «Разобрать «Прочее»» — одним листом (v4)
    var linksAt = html.length;
    
    // всё, что показывает экран «Общие траты и твой план»: траты не в плане, строки выше плана или без плана, коммуналка
    var nIssAll = toLogCount();
    if (nIssAll) {
      // кнопка перехода — без подробностей: они на самом экране
      var nIss = nIssAll;
      html += tpl("<a class='us-plan' href='#tolog'><span><b>Сверить с личным планом</b><span class='small muted'>не хватает в плане: {n} {w}</span></span><span class='arr'>›</span></a>", { n: nIss, w: plural(nIss, "категория", "категории", "категорий") });
    }
    // вход на экран сравнения есть всегда, даже когда всё учтено
    else if (!RO()) html += "<a class='us-plan us-plan-ok' href='#tolog'><span><b>Сверить с личным планом</b><span class='small muted'>в плане всё есть ✓</span></span><span class='arr'>›</span></a>";
    // «Прочее», которое приложение не узнало: предложить разобрать
    var nOther = RO() ? 0 : otherToSort(E.todayISO().slice(0, 4)).length;
    if (nOther) html += tpl("<a class='us-plan us-plan-ok' href='#other'><span><b>Разобрать «Прочее»</b><span class='small muted'>{n} {w} за {y} без понятной категории</span></span><span class='arr'>›</span></a>", { n: nOther, w: plural(nOther, "трата", "траты", "трат"), y: E.todayISO().slice(0, 4) });

    if (html.length > linksAt) html = html.slice(0, linksAt) + "<div class='card us-links'>" + html.slice(linksAt) + "</div>"; // esc-ok: куски уже собранного html
    // сколько фильтров включено, кроме года (год виден всегда — в заголовке ленты)
    var nF = (st.month !== "all") + (st.cat !== "all") + (st.kind !== "all") + (st.year !== E.todayISO().slice(0, 4));
    var mlist = ["all"].concat(E.MONTHS_SHORT.map(function (_, i) { return String(i + 1); }));
    var filtered = exps.filter(function (e) {
      if (e.date.slice(0, 4) !== st.year) return false;
      if (st.month !== "all" && Number(e.date.slice(5, 7)) !== Number(st.month)) return false;
      if (st.kind === "transfer" ? (e.kind !== "refund" && e.kind !== "settlement") : (st.kind !== "all" && e.kind !== st.kind)) return false;
      if (st.cat !== "all" && (e.kind === "batch" && !e.cat ? "Сводные суммы" : S.catOf(e, learned)) !== st.cat) return false;
      if (st.q) {
        var q = st.q.toLowerCase().replace(",", "."), hay = ((e.desc || "") + " " + (e.note || "") + " " + (e.cost / 100).toFixed(2) + " " + (e.share / 100).toFixed(2)).toLowerCase();
        if (q.split(/\s+/).some(function (w) { return w && hay.indexOf(w) < 0; })) return false;
      }
      return true;
    }).slice().reverse();
    var o = function (v, l, sel) { return tpl("<option value='{v}'{!s}>{l}</option>", { v: v, l: l, s: sel ? " selected" : "" }); };
    html += "</div><div class='sh-l'>";
    html += tpl("<div class='section us-feed'><div class='row' style='margin-bottom:10px'><input type='search' id='fQ' class='sh-search' placeholder='Поиск: описание, заметка, сумма' value='{q}' aria-label='Поиск по общим тратам'>" +
      "<button type='button' class='btn sh-ftoggle{on}' id='fToggle' aria-expanded='{exp}'>Фильтры{nf}</button>{!add}" +
      "<div class='sh-filters{open}'><select id='fY'>{!ys}</select><select id='fM'>{!ms}</select><select id='fC'><option value='all'>все категории</option>{!cs}</select><select id='fK'>{!ks}</select></div></div>", {
        q: st.q || "", on: st.fopen ? " on" : "", exp: st.fopen ? "true" : "false", nf: nF ? " · " + nF : "", open: st.fopen ? " open" : "",
        add: RO() ? "" : "<button type='button' class='btn primary us-addbtn' id='usAdd'>+ Общая трата</button>",
        ys: ylist.map(function (y) { return tpl("<option{!s}>{y}</option>", { s: y === st.year ? " selected" : "", y: y }); }).join(""),
        ms: mlist.map(function (m) { return o(m, m === "all" ? "все месяцы" : E.MONTHS[Number(m) - 1], m === st.month); }).join(""),
        cs: sharedCats().concat(["Сводные суммы"]).map(function (c) { return o(c, catLabel(c), c === st.cat); }).join(""),
        ks: [["all", "все типы"], ["expense", "траты"], ["batch", "сводные"], ["transfer", "переводы между вами"]].map(function (k) { return o(k[0], k[1], k[0] === st.kind); }).join("") });
    html += tpl("<div class='small muted' style='margin:-2px 0 8px'>{t}</div>", { t: filtered.length ? "Найдено " + filtered.length + (filtered.length > st.limit ? " · показаны последние " + st.limit : "") : "" });
    // лента как в Splitwise: по месяцам, кто платил, кто кому должен — цветом
    var monthG = null, feedHtml = "";
    filtered.slice(0, st.limit).forEach(function (e) {
      var k = e.kind, c$ = e.currency === "EUR" ? "€" : e.currency, mKey = e.date.slice(0, 7);
      if (mKey !== monthG) { monthG = mKey; var mi = Number(mKey.slice(5)) - 1; feedHtml += tpl("<li class='fr-month'>{m} {y}</li>", { m: E.MONTHS[mi][0].toUpperCase() + E.MONTHS[mi].slice(1), y: mKey.slice(0, 4) }); }
      var dd = Number(e.date.slice(8, 10)) + " " + E.MONTHS_SHORT[Number(e.date.slice(5, 7)) - 1], amt, ic, sub;
      if (k === "settlement" || k === "refund") {
        ic = catIcon("__transfer");
        sub = dd + (k === "refund" ? " · возврат" : "") + " · перевод между вами";
        amt = tpl("<span class='fa transfer'>{v}</span>", { v: E.fmt(e.cost, { cur: c$ }) });
      } else {
        var cc = e.kind === "batch" && !e.cat ? "Сводные суммы" : S.catOf(e, learned);
        ic = catIcon(cc);
        sub = dd + " · " + (e.paidByMe ? "ты" : partner) + " · " + E.fmt(e.cost, { cur: c$ }) + (e.method === "cash" ? " · нал" : "");
        // как в Splitwise: мелкая подпись над суммой тем же цветом — «тебе должны» / «ты должна», без «+/−» (это долг, а не доход или расход)
        amt = Math.abs(e.net) < 1 ? "<span class='fa even'>—</span>" : tpl("<span class='fa {c}'><small>{l}</small>{v}</span>", { c: e.net > 0 ? "lent" : "owe", l: e.net > 0 ? "тебе должны" : "ты должна", v: E.fmt(Math.abs(e.net), { cur: c$ }) });
      }
      // title и sub — текст; amt и ic — HTML из своего кода
      var title = (k === "settlement" || k === "refund") ? (e.paidByMe ? "Ты → " + partner : partner + " → тебе") : e.desc || "без описания";
      feedHtml += tpl("<li class='fr' data-open='{id}'>{!ic}<span class='fr-main'><span class='fr-t'>{t}</span><small>{sub}{note}{!pend}</small></span>{!amt}</li>", {
        id: e.id, ic: ic, t: title, sub: sub, note: e.note ? " · " + e.note : "", pend: e.pending ? " · <span class='pend'>не отправлено</span>" : "", amt: amt });
    });
    if (!filtered.length) feedHtml = "<li class='fd-empty muted'>Ничего не найдено.</li>";
    html += tpl("<ul class='feed3 card'>{!li}</ul>{!more}</div>", { li: feedHtml,
      more: filtered.length > st.limit ? tpl("<div class='row' style='margin-top:10px'><button class='btn' id='more'>Показать ещё {n}</button><span class='small muted'>осталось {left}</span></div>", { n: Math.min(50, filtered.length - st.limit), left: filtered.length - st.limit }) : "" });

    html += "<div class='us-foot small'><button class='linkish' id='shWhy'>Как считаются общие траты</button> · <button class='linkish' id='shExport'>Скачать CSV</button> · <label class='linkish'>Импорт из Splitwise<input type='file' id='swFile' accept='.csv,text/csv' hidden></label></div></div></div>";
    $main.innerHTML = html;

    function reloadShared(msg) { return loadShared().then(function () { render(); if (msg) toast(msg); }).catch(function (err) { toast("Ошибка: " + err.message); }); }
    function bindF(id, key) { $main.querySelector(id).onchange = function (e) { st[key] = e.target.value; st.limit = 20; render(); }; }
    $main.querySelector("#fToggle").onclick = function () { st.fopen = !st.fopen; var f = $main.querySelector(".sh-filters"); f.classList.toggle("open", st.fopen); this.classList.toggle("on", st.fopen); this.setAttribute("aria-expanded", st.fopen ? "true" : "false"); };
    $main.querySelector("#shWhy").onclick = function () {
      modal("<div class='m-body'><h2>Как считаются общие траты</h2><p>Каждая трата делится при вводе: поровну, точными суммами, процентами, долями или с поправкой. В расходы каждой попадает только её доля.</p>" +
        "<p>Возврат долга и «Рассчитаться» — это переводы между вами. Они меняют только баланс и в расходы не попадают, иначе покупка посчиталась бы дважды.</p></div>" +
        "<div class='m-foot'><span class='spacer'></span><button class='btn primary' data-act='ok'>Понятно</button></div>", function (m) { m.querySelector("[data-act=ok]").onclick = closeModal; });
    };
    var fq = $main.querySelector("#fQ"), fqT = null;
    fq.oninput = function () { clearTimeout(fqT); fqT = setTimeout(function () { st.q = fq.value.trim(); st.limit = 20; var y0 = window.scrollY; render(); window.scrollTo(0, y0); var n = $main.querySelector("#fQ"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    $main.querySelector("#shExport").onclick = function () {
      var other = partner, rows = [["Дата", "Описание", "Категория", "Тип", "Сумма", "Валюта", "Платил(а)", "Доля " + meName, "Доля " + other, "Способ", "Заметка"]];
      exps.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (e) {
        var type = e.kind === "settlement" || e.kind === "refund" ? "перевод между вами" : e.kind === "batch" ? "сводная" : "трата";
        rows.push([e.date, e.desc || "", type === "трата" || type === "сводная" ? (e.kind === "batch" && !e.cat ? "Сводные суммы" : S.catOf(e, learned)) : "", type,
          (e.cost / 100).toFixed(2).replace(".", ","), e.currency || "EUR", e.paidByMe ? meName : other,
          e.kind === "settlement" ? "" : (e.share / 100).toFixed(2).replace(".", ","), e.kind === "settlement" ? "" : ((e.cost - e.share) / 100).toFixed(2).replace(".", ","),
          e.method === "cash" ? "наличные" : "карта", e.note || ""]);
      });
      Settings.download("obshchie-traty-" + E.todayISO() + ".csv", "\ufeff" + rows.map(function (r) { return r.map(function (x) { x = String(x); return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(";"); }).join("\n"), "text/csv");
      toast("Скачано: " + (rows.length - 1) + " записей");
    };
    bindF("#fY", "year"); bindF("#fM", "month"); bindF("#fC", "cat"); bindF("#fK", "kind"); bindFxMissing();
    var more = $main.querySelector("#more"); if (more) more.onclick = function () { var y0 = window.scrollY; st.limit += 50; render(); window.scrollTo(0, y0); };
    window.sharedAdd = function () { expenseSheet(null); };
    var ua = $main.querySelector("#usAdd"); if (ua) ua.onclick = function () { Plus.plusSheet("shared"); };
    $main.querySelectorAll("[data-open]").forEach(function (el) {
      el.onclick = function () { var e = exps.find(function (x) { return x.id === el.dataset.open; }); if (e) expenseSheet(e); };
    });
    // категория: меняем сразу на экране, сохраняем в фоне, можно отменить
    $main.querySelectorAll("[data-cat]").forEach(function (btn) {
      btn.onclick = function () {
        var e = exps.find(function (x) { return x.id === btn.dataset.cat; }), prev = e.cat, prevLearned = learned[S.norm(e.desc)];
        catPicker(S.catOf(e, learned), function (c) {
          if (c === S.catOf(e, learned)) return;
          e.cat = c; learn(e.desc, c); btn.textContent = c;
          Store.updateShared(e.id, { category: c }).catch(function (err) { toast("Не сохранилось: " + err.message + ". Проверь связь"); });
          pushUndo({ label: "В «" + shortCat(c) + "»", revert: function () {
            e.cat = prev; learn(e.desc, prevLearned || null);
            return Store.updateShared(e.id, { category: prev || null });
          } });
        });
      };
    });
    $main.querySelectorAll("[data-kind]").forEach(function (b) {
      b.onclick = function () {
        var e = exps.find(function (x) { return x.id === b.dataset.kind; }), prev = e.kind, to = b.dataset.to;
        e.kind = to; render();
        Store.updateShared(e.id, { kind: to }).catch(function (err) { toast("Не сохранилось: " + err.message); });
        pushUndo({ label: to === "refund" ? "Отметила как перевод" : "Снова считаю тратой", revert: function () { e.kind = prev; return Store.updateShared(e.id, { kind: prev }); } });
      };
    });
    $main.querySelectorAll("[data-delx]").forEach(function (b) {
      b.onclick = function () {
        askConfirm("Удалить трату у вас обеих? Баланс пересчитается.", "Удалить", function () {
          var row = (sh.rows || []).find(function (r) { return r.id === b.dataset.delx; });
          Store.deleteShared(b.dataset.delx).then(function () { return reloadShared(); }).then(function () {
            if (row) pushUndo({ label: "Трата удалена", revert: function () { return Store.insertShared([row]).then(loadShared); } });
          });
        });
      };
    });
    var pp = $main.querySelector("#prepPartner");
    if (pp) {
      $main.querySelector("#prepFile").onchange = function (e) { preparePartnerBudget(sh.partner.email, partner, e.target.files[0]); e.target.value = ""; };
      Store.pendingFor(sh.partner.email).then(function (r) { if (r && pp.isConnected) pp.querySelector("span").textContent = "Обновить её таблицу · загружена " + new Date(r.created_at).toLocaleDateString("ru-RU"); });
    }
    if ($main.querySelector("#settle")) $main.querySelector("#settle").onclick = function () {
      // валюта расчёта: по умолчанию — основная с долгом; сумма подставляется по выбранной
      var cur0 = balK[0] || "EUR", v = bal[cur0] || 0;
      modal(tpl("<div class='m-body'><h2>Рассчитаться</h2><p class='muted'>Перевод между вами меняет только баланс — в расходы он не попадает.</p><div class='form-grid'>" +
        "<label class='f'>Кто переводит<select id='stW'>{!who}</select></label>{!curSel}<label class='f'><span>Сумма, <span id='stSign'>{sign}</span></span><input type='text' inputmode='decimal' id='stA' value='{sum}'></label>" +
        "<label class='f'>Дата<input type='date' id='stD' value='{d}' max='{d}'></label></div></div>" +
        "<div class='m-foot'><button class='btn ghost' data-act='cancel'>Отмена</button><button class='btn primary' data-act='ok'>Записать</button></div>", {
          who: o("partner", partner + " → мне", v > 0) + o("me", "я → " + partner, v < 0), sum: (Math.abs(v) / 100).toFixed(2).replace(".", ","), d: E.todayISO(), sign: sign$(cur0),
          curSel: balK.length > 1 ? tpl("<label class='f'>Валюта<select id='stC'>{!o}</select></label>", { o: balK.map(function (k) { return o(k, sign$(k) + " · " + E.fmt(Math.abs(bal[k]), { cur: sign$(k), dec: 2 }), k === cur0); }).join("") }) : "" }), function (m) {
        m.querySelector("[data-act=cancel]").onclick = closeModal;
        var cs = m.querySelector("#stC");
        if (cs) cs.onchange = function () {
          var k = cs.value, bv2 = bal[k] || 0;
          m.querySelector("#stA").value = (Math.abs(bv2) / 100).toFixed(2).replace(".", ",");
          m.querySelector("#stSign").textContent = sign$(k);
          m.querySelector("#stW").value = bv2 < 0 ? "me" : "partner";
        };
        m.querySelector("[data-act=ok]").onclick = function () {
          var a; try { a = E.exprCents(m.querySelector("#stA").value); } catch (err) { toast("Ошибка в сумме"); return; }
          if (!a) { toast("Впиши сумму"); return; }
          var who = m.querySelector("#stW").value, cur = cs ? cs.value : cur0;
          var stl = S.makeSettlement(m.querySelector("#stD").value, who === "partner" ? a : -a, cur);
          closeModal();
          Store.insertShared([SU.toRow(stl, sh.meId, sh.partnerId, sh.space.id)]).then(function () { return reloadShared("Расчёт записан"); });
        };
      });
    };
    $main.querySelector("#swFile").onchange = function (e) {
      var file = e.target.files[0]; if (!file) return;
      file.text().then(function (txt) {
        var head = S.parseCSV(txt)[0] || [], cols = head.slice(5).filter(Boolean);
        if (cols.length < 2) { toast("Не похоже на выгрузку Splitwise"); return; }
        var guess = cols.find(function (c) { return S.norm(c).indexOf(S.norm(meName).split(" ")[0]) === 0; }) || cols[0];
        modal(tpl("<div class='m-body'><h2>Импорт из Splitwise</h2><p class='muted'>Какая колонка в выгрузке — ты? Повторные записи не задвоятся.</p><label class='f'>Я в Splitwise<select id='swMe'>{!o}</select></label></div>",
          { o: cols.map(function (c) { return tpl("<option{!s}>{c}</option>", { s: c === guess ? " selected" : "", c: c }); }).join("") }) +
          "<div class='m-foot'><button class='btn ghost' data-act='cancel'>Отмена</button><button class='btn primary' data-act='ok'>Импортировать</button></div>", function (m) {
          m.querySelector("[data-act=cancel]").onclick = closeModal;
          m.querySelector("[data-act=ok]").onclick = function () {
            var res = S.importSplitwise(txt, { myName: m.querySelector("#swMe").value });
            closeModal(); toast("Загружаю " + res.expenses.length + " записей…");
            var rows = res.expenses.map(function (x) { return SU.toRow(x, sh.meId, sh.partnerId, sh.space.id); });
            Store.insertShared(rows).then(function (added) {
              return loadShared().then(function () {
                var b = S.balance(sh.expenses.filter(function (x) { return x.source === "splitwise"; }));
                var okb = Object.keys(res.control).every(function (k) { return Math.abs((b[k] || 0) - res.control[k]) < 2; });
                render(); toast("Добавлено: " + added + (okb ? " · баланс сходится со Splitwise" : " · ⚠ баланс не сходится с Total balance"));
              });
            }).catch(function (err) { toast("Ошибка импорта: " + err.message); });
          };
        });
      });
    };
  };
  // ---------- ввод общей траты как в Splitwise ----------
  function expenseSheet(existing, pre, edit) {
    var partner = sh.partner ? sh.partner.name : "Партнёр", meName = sh.me.name;
    var o = function (v, l, sel) { return tpl("<option value='{v}'{!s}>{l}</option>", { v: v, l: l, s: sel ? " selected" : "" }); };
    var d = existing ? {
      desc: existing.desc, cost: existing.cost, currency: existing.currency, cat: existing.cat || (existing.kind === "batch" ? "Сводные суммы" : S.catOf(existing, sh.learned)),
      date: existing.date, method: existing.method || "card", note: existing.note || "", paidByMe: existing.paidByMe, kind: existing.kind,
      mode: existing.split ? existing.split.mode : (existing.share * 2 === existing.cost || Math.abs(existing.share * 2 - existing.cost) <= 1 ? "equal" : "exact"),
      values: existing.split ? existing.split.values : { me: existing.share, partner: existing.cost - existing.share },
    } : Object.assign({ desc: "", cost: 0, currency: "EUR", cat: "Продукты", date: E.todayISO(), method: "card", note: "", paidByMe: true, kind: "expense", mode: "equal", values: {} }, pre || {});
    var catTouched = !!existing || !!(pre && pre.cat);
    // «не делим» — вся трата на том, кто не платил
    var MODES = [["equal", "поровну"], ["full"], ["exact", "по суммам"], ["percent", "по процентам"], ["shares", "по долям"], ["adjust", "с поправкой"]];
    var who = [["me", meName], ["partner", partner]];
    function money(c) { return E.fmt(c, { cur: d.currency === "EUR" ? "€" : d.currency, dec: 2 }); }
    function split() {
      if (d.mode === "full") return { me: d.paidByMe ? 0 : d.cost, partner: d.paidByMe ? d.cost : 0, error: null };
      var sp = S.computeSplit(d.cost, d.mode, d.values);
      if (!sp.error && (sp.me < 0 || sp.partner < 0)) sp.error = "Доля больше всей суммы";
      return sp;
    }
    var SIGN = { EUR: "€", RUB: "₽", USD: "$", GEL: "₾" };
    function splitHtml() {
      var unit = { exact: SIGN[d.currency] || d.currency, percent: "%", shares: "дол.", adjust: "+" }[d.mode];
      return tpl("{!pay}{!mode}{!ppl}", { pay: xfRow("Платила", d.paidByMe ? "я" : partner, tpl("<select id='exPay' aria-label='Кто платил'>{!o}</select>", { o: [["me", "я"], ["partner", partner]].map(function (x) { return o(x[0], x[1], (x[0] === "me") === d.paidByMe); }).join("") })),
        mode: xfRow("Делим", modeName(d.mode), tpl("<select id='exMode' aria-label='Как делим'>{!o}</select>", { o: MODES.map(function (x) { return o(x[0], modeName(x[0]), x[0] === d.mode); }).join("") })),
        ppl: !unit ? "" : tpl("<div class='xf-ppl'>{!p}</div><p id='exRes' aria-live='polite'></p>", { p: who.map(function (p) {
          return tpl("<label>{n}<span class='xf-val'><input class='pv' data-who='{w}' inputmode='decimal' placeholder='0' value='{v}'><i>{u}</i></span></label>", { n: p[0] === "me" ? "Я" : p[1], w: p[0], v: valShow(p[0]), u: unit });
        }).join("") }) });
    }
    function modeName(k) { return k === "full" ? (d.paidByMe ? "не делим, трата " + nameGen(partner) : "не делим, трата моя") : MODES.find(function (x) { return x[0] === k; })[1]; }
    function valShow(w) {
      var v = (d.values || {})[w];
      if (v === undefined || v === null || v === "") return "";
      return d.mode === "exact" || d.mode === "adjust" ? xfSum(v) || "0" : String(v).replace(".", ",");
    }
    function debt() {
      var sp = split(), v = d.paidByMe ? sp.partner : sp.me;
      return { error: sp.error, none: !v, mine: !d.paidByMe, who: !v ? "Никто никому не должен" : d.paidByMe ? partner + " должна тебе" : "Ты должна " + nameDative(partner), sum: money(v) };
    }
    function drawResult(m) { // только при своих долях: там видно, сходится ли деление
      var el = m.querySelector("#exRes"), r = debt(); if (!el) return;
      el.className = "xf-res" + (r.error ? " err" : ""); el.textContent = r.error || (r.none ? r.who : r.who + " " + r.sum);
    }
    function drawSplit(m) {
      m.querySelector("#exSplit").innerHTML = splitHtml();
      xfBindRows(m.querySelector("#exSplit"));
      m.querySelector("#exPay").onchange = function () { d.paidByMe = this.value === "me"; drawSplit(m); m.querySelector("#exPay").focus(); };
      m.querySelector("#exMode").onchange = function () {
        d.mode = this.value; var half = Math.round(d.cost / 2);
        d.values = d.mode === "percent" ? { me: 50, partner: 50 } : d.mode === "shares" ? { me: 1, partner: 1 } : d.mode === "exact" ? { me: half, partner: d.cost - half } : {};
        drawSplit(m); m.querySelector("#exMode").focus();
      };
      m.querySelectorAll(".pv").forEach(function (inp) {
        inp.oninput = function () {
          var raw = inp.value.trim(), v;
          try { v = raw === "" ? 0 : E.evalExpr(raw); } catch (err) { return; } // формула ещё не дописана
          var w = inp.dataset.who, oth = w === "me" ? "partner" : "me", cents = d.mode === "exact" || d.mode === "adjust";
          d.values = d.values || {}; d.values[w] = cents ? Math.round(v * 100) : v;
          // точные суммы и проценты: второму — остаток
          if (d.mode === "exact") d.values[oth] = d.cost - d.values[w];
          if (d.mode === "percent") d.values[oth] = Math.round((100 - v) * 100) / 100;
          if (d.mode === "exact" || d.mode === "percent") m.querySelector(".pv[data-who=" + oth + "]").value = valShow(oth);
          drawResult(m);
        };
      });
      drawResult(m);
    }
    function view() {
      var r = debt(), how = (d.paidByMe ? "Платила ты, " : "Платила " + partner + ", ") + modeName(d.mode);
      xfView({ title: d.desc || "Без описания", sum: xfSum(d.cost) || "0", sign: SIGN[d.currency] || d.currency, note: d.note,
        meta: xfDate(d.date) + ", " + (d.kind === "refund" ? "возврат долга, не в расходы" : String(catLabel(d.cat)).toLowerCase()) + (d.method === "cash" ? ", наличными" : ""),
        debt: { mine: r.mine && !r.none, how: how, who: r.who, sum: r.none ? "" : r.sum } }, draw, remove);
    }
    function remove() {
      askConfirm("Удалить «" + existing.desc + "» у обоих?", "Удалить", function () {
        var row = (sh.rows || []).find(function (r) { return r.id === existing.id; });
        closeModal(); Store.deleteShared(existing.id).then(loadShared).then(function () {
          render();
          if (row) pushUndo({ label: "Трата удалена", revert: function () { return Store.insertShared([row]).then(loadShared); } });
        });
      });
    }
    function draw() {
      var cats = sharedCats().map(function (c) { return o(c, catLabel(c), c === d.cat && d.kind !== "refund"); }).join("") + (existing ? o("_refund", "возврат долга, не в расходы", d.kind === "refund") : "");
      modal(tpl("<div class='m-body xf'><input class='xf-title' id='exDesc' aria-label='Что это' placeholder='Что это' value='{desc}' autocomplete='off'{!af}>" +
        "<div class='xf-sum ed'><input id='exCost' inputmode='decimal' aria-label='Сумма' placeholder='0' value='{cost}'><span class='xf-cur' id='exCurS'>{sign}</span></div>" +
        "<div class='xf-rows'>{!date}{!cat}<div id='exSplit'></div><button type='button' class='xf-row' id='exMore' aria-expanded='false'><span>Ещё</span><span class='xf-meta'>{more}</span></button>" +
        "<div id='exExtra' hidden>{!meth}{!cur}<label class='xf-row'><span>Заметка</span><input class='xf-notein' id='exNote' placeholder='необязательно' value='{note}'></label></div></div>" +
        "<div class='xf-btns'><button type='button' class='btn primary xf-go' data-act='save'>{ok}</button></div></div>", {
          desc: d.desc, cost: xfSum(d.cost), af: existing ? "" : " autofocus", sign: SIGN[d.currency] || d.currency, ok: existing ? "Сохранить" : "Записать", note: d.note,
          more: (d.method === "cash" ? "наличными" : "картой") + ", валюта, заметка",
          date: xfRow("Дата", xfDate(d.date), tpl("<input type='date' id='exDate' aria-label='Дата' value='{date}' max='{today}'>", { date: d.date, today: E.todayISO() })),
          cat: xfRow("Категория", d.kind === "refund" ? "возврат долга, не в расходы" : catLabel(d.cat), tpl("<select id='exCat' aria-label='Категория'>{!cats}</select>", { cats: cats })),
          meth: xfRow("Чем платили", d.method === "cash" ? "наличными" : "картой", tpl("<select id='exMethod' aria-label='Чем платили'>{!m}</select>", { m: [["card", "картой"], ["cash", "наличными"]].map(function (x) { return o(x[0], x[1], (x[0] === "cash") === (d.method === "cash")); }).join("") })),
          cur: xfRow("Валюта", d.currency, tpl("<select id='exCur' aria-label='Валюта'>{!c}</select>", { c: ["EUR", "RUB", "USD", "GEL"].map(function (c) { return o(c, c, c === d.currency); }).join("") })) }), bind);
    }
    function readMain(m) {
      d.desc = m.querySelector("#exDesc").value.trim();
      try { d.cost = E.exprCents(m.querySelector("#exCost").value) || 0; } catch (err) { toast("Ошибка в сумме"); return false; }
      d.currency = m.querySelector("#exCur").value; d.date = m.querySelector("#exDate").value; var cv = m.querySelector("#exCat").value;
      if (cv === "_refund") d.kind = "refund"; else { d.cat = cv; if (d.kind === "refund") d.kind = "expense"; }
      d.method = m.querySelector("#exMethod").value; d.note = m.querySelector("#exNote").value.trim();
      return true;
    }
    function bind(m) {
      m.classList.add("xf-win"); xfBind(m);
      var q = function (sel) { return m.querySelector(sel); };
      q("#exMore").onclick = function () { this.hidden = true; q("#exExtra").hidden = false; q("#exMethod").focus(); };
      q("#exDesc").addEventListener("input", function () {
        if (catTouched) return;
        q("#exCat").value = S.guessCategory(q("#exDesc").value, null, sh.learned); q("#exCat").parentNode.querySelector(".xf-cl").textContent = catLabel(q("#exCat").value);
      });
      q("#exCat").addEventListener("change", function () { catTouched = true; });
      q("#exCost").addEventListener("input", function () { try { d.cost = E.exprCents(q("#exCost").value) || 0; } catch (err) { return; } drawResult(m); });
      q("#exCur").addEventListener("change", function () { d.currency = q("#exCur").value; q("#exCurS").textContent = SIGN[d.currency]; drawSplit(m); });
      drawSplit(m);
      if (q("[data-act=save]")) q("[data-act=save]").onclick = function () {
        if (!readMain(m)) return;
        if (!d.desc) { toast("Добавь описание"); q("#exDesc").focus(); return; }
        if (!d.cost) { toast("Впиши сумму"); q("#exCost").focus(); return; }
        // общая трата — уже потраченные деньги: в будущем её не бывает (иначе опечатка в годе прячется из ленты, а долг меняет)
        if (!d.date || d.date > E.todayISO()) { toast("У общей траты не может быть даты в будущем"); q("#exDate").focus(); return; }
        var sp = split(); if (sp.error) { toast("Деление: " + sp.error); return; }
        var ex = S.makeExpense({ date: d.date, desc: d.desc, cost: d.cost, currency: d.currency, paidByMe: d.paidByMe, myShare: sp.me, cat: d.cat, method: d.method,
          note: d.note, kind: d.kind === "batch" ? "batch" : d.kind, split: { mode: d.mode, values: d.values || {} } });
        if (d.cat) learn(ex.desc, d.cat);
        var row = SU.toRow(ex, sh.meId, sh.partnerId, sh.space.id);
        var btn = q("[data-act=save]"); btn.disabled = true;
        var job;
        if (existing) { delete row.space_id; delete row.source; delete row.ext_id; job = Store.updateShared(existing.id, row); }
        else job = Store.insertShared([row]);
        job.then(function () { closeModal(); ui.shared.year = d.date.slice(0, 4); return loadShared(); })
          .then(function () { render(); toast(existing ? "Сохранено" : "Трата добавлена"); })
          .catch(function (err) { btn.disabled = false; toast("Не сохранилось: " + err.message); });
      };
    }
    if (existing && !edit) view(); else draw();
  }

  function covRow(label, cov, k) { return tpl("<tr><td>{l}</td>{!cells}</tr>", { l: label, cells: cov.map(function (c) { return tpl("<td class='n'>{v}</td>", { v: c[k] ? E.fmt(rnd(c[k])) : "" }); }).join("") }); }

  // для других экранов — только это; остальное внутри модуля
  window.Us = { catIcon: catIcon, toLogCount: toLogCount, obrBreakdown: obrBreakdown, capBreakdown: capBreakdown, catLabel: catLabel, sharedCats: sharedCats, expenseSheet: expenseSheet };
})();
