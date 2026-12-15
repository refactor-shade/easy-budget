/* Easy Budget — экран «Главная» и календарь сверок. */
(function () {
  "use strict";
  // ===== ГЛАВНАЯ =====
  function greeting() { var h = new Date().getHours(); return h < 5 ? "Доброй ночи" : h < 12 ? "Доброе утро" : h < 18 ? "Добрый день" : "Добрый вечер"; }

  routes.home = function () {
    var d = defaultYearWeek(), y = d.year, w = d.week;
    var r = E.compute(state, y), wk = r.weeks[w], mon = E.monthly(state, y).months[wk.month - 1];
    var today = new Date(), t = E.todayISO();
    var dateLine = today.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
    var minV = Infinity, minW = w;
    for (var i = w; i < 60; i++) if (r.base[i] < minV) { minV = r.base[i]; minW = i; }
    var lastRec = -1; for (i = w; i >= 0; i--) if (r.fact[i] !== null) { lastRec = i; break; }
    var prevEnd = (wk.month - 1) * 5 - 1, capFrom = prevEnd >= 0 ? r.cap[prevEnd] : r.startCap, dCap = r.cap[w] - capFrom;
    var name = myName(), ro = RO();

    // что сделать
    var todo = [];
    if (!ro) {
      var fw = finishedWeek(), fr = fw ? E.compute(state, fw.year) : null;
      var missed = 0; if (fw) for (var mi = fw.week; mi >= 0 && fr.fact[mi] === null; mi--) missed++;
      // незаконченная сверка — первым пунктом
      var rd = myState && myState.recDraft, rdk = rd ? rd.key.split(":") : null;
      if (rd) todo.unshift({ k: "warn", ic: "✓", h: (rd.editing ? "Правка сверки за " : "Сверка за ") + shortWeek(rdk[0], Number(rdk[1])) + " не закончена", p: "Остатки в черновике — в бюджете их пока нет. Открой и нажми «Завершить» или удали черновик.", act: "recdraft", rw: { year: rdk[0], week: Number(rdk[1]) } });
      if (fw && fr.fact[fw.week] === null && !(rd && rd.key === fw.year + ":" + fw.week)) todo.push({ ic: "✓", h: "Сверка за " + shortWeek(fw.year, fw.week), p: missed > 1 && missed < 60 ? "Не сверено недель: " + missed + ". Хватит сверить последнюю." : "Впиши остатки — пара минут.", act: "recon", rw: fw });
      // остаток вписан из «Налички» / «Общих», а там с тех пор поменялось — то же, что карточка «Цифры поменялись» в Сверке
      var drWeeks = [];
      if (rd) drWeeks.push({ year: rdk[0], week: Number(rdk[1]), draft: true });
      if (fw && !(rd && rd.key === fw.year + ":" + fw.week)) drWeeks.push({ year: fw.year, week: fw.week });
      drWeeks.forEach(function (q) {
        var st0 = state, dr = [];
        try { if (q.draft) useDraft(q.year, q.week); dr = window.Plan && Plan.reconDrift ? Plan.reconDrift(q.year, q.week) : []; } finally { state = st0; }
        if (!dr.length) return;
        todo.push({ ic: "↻", h: "Цифры в сверке поменялись", rw: { year: q.year, week: q.week }, act: "recdrift",
          p: dr.map(function (x) { return x.a.name.replace(/\s*\((?:NET|в ФАКТ)[^)]*\)/i, "") + ": " + eur(x.was) + " → " + eur(x.now); }).join("; ") + ". Обнови сверку за " + shortWeek(q.year, q.week) + " или оставь как есть." });
      });
      // дело «Расхождение …» убрано: вывод уже разобран на шаге «Проверка», на Главной его всю неделю не держим
      var yrH = state.years[y], planEmpty = !(yrH.recurring || []).length && !Object.keys(yrH.entries || {}).some(function (k) { return Object.keys(yrH.entries[k]).length; });
      if (planEmpty) todo.unshift({ ic: "↻", h: "Заполнить план на " + y, p: "Начни с того, что повторяется: зарплата, аренда, подписки. Один раз — и суммы встанут во все недели.", act: "recurring" });
      var nLog = Us.toLogCount();
      if (nLog) todo.push({ ic: "⇄", h: nLog + " " + plural(nLog, "общая трата", "общие траты", "общих трат") + " не в личном плане", p: nLog === 1 ? "Внеси её в свой план одной кнопкой или отметь, что она там уже есть." : "Внеси их в свой план одной кнопкой или отметь, что уже есть.", act: "tolog" });
      if (!state.settings.reminder) todo.push({ setup: "напоминание о сверке", ic: "◷", h: "Поставить напоминание о сверке", p: Store.mode === "cloud" ? "Уведомление на телефон или событие в календаре раз в неделю — чтобы не забывать." : "Событие в календаре раз в неделю — чтобы не забывать.", act: "reminder" });
      else if (Store.mode === "cloud" && !state.settings.reminder.push && !state.settings.reminder.off && window.BudgetPush && window.BudgetPush.supported() && !reminderPushAsked()) todo.push({ setup: "напоминание уведомлением", ic: "◷", h: "Напоминание о сверке — уведомлением", p: "Теперь можно получать его прямо на телефон, а не только в календаре.", act: "reminder" });
      if (installHintNeeded()) todo.push({ setup: "значок на экране «Домой»", ic: "⊕", h: "Добавить Easy Budget на экран «Домой»", p: "Откроется как приложение, без адресной строки, и сможет присылать напоминания.", act: "install" });
      if (minV < 0) todo.push({ k: "warn", ic: "↗", h: "Самый низкий остаток — " + eur(rnd(minV), { dec: 0 }) + ", " + shortWeek(y, minW), p: "Остаток уходит в минус. Можно сдвинуть крупные траты или переложить из накоплений.", act: "year" });
      var fxm = missingFx();
      if (fxm.length) todo.push({ k: "warn", ic: "€", h: "Нет курса для " + fxm.map(function (x) { return x.cur; }).join(", "), p: "Общие траты в этих валютах не входят в итоги. Нажми — укажу, где вписать курс.", act: "fixfx" });
      var fxd = window.BudgetFx ? BudgetFx.drift(state.settings) : [];
      if (fxd.length) todo.push({ ic: "€", h: "Курс " + fxd.map(function (x) { return FX_SIGN[x.cur]; }).join(" и ") + " сдвинулся", p: "Было → сегодня, за\u00A01\u00A0€: " + fxd.map(function (x) { return FX_SIGN[x.cur] + "\u00A0" + fxNum(x.mine) + "\u00A0→\u00A0" + fxNum(x.now); }).join(" · ") + ". Нажми, чтобы обновить.", act: "fx" });
      if (!sh) todo.push({ ic: "⇄", h: "Подключить общие траты", p: "Траты на двоих: кто сколько заплатил и кто кому должен, как в Splitwise.", act: "shared" });
      else {
        if (sh.partner && !sh.partner.userId && Store.mode === "cloud") todo.push({ ic: "✉", h: partnerName() + " ещё не вошла", p: "Пришли ей ссылку на сайт — пусть войдёт с " + (sh.partner.email || "своим email") + ", пространство подключится само.", act: "shared", id: "invite" });
        // долг в евро — от 50 €; в других валютах — любой ненулевой (их легко не заметить)
        var balAll = S.balance(sh.expenses), bal = balAll.EUR || 0, owe = function (v, cur) { return v > 0 ? partnerName() + " должна тебе " + E.fmt(v, { cur: cur }) : "Ты должна " + nameDative(partnerName()) + " " + E.fmt(-v, { cur: cur }); };
        var otherCur = Object.keys(balAll).filter(function (k) { return k !== "EUR" && Math.abs(balAll[k]) >= 1; });
        if (Math.abs(bal) >= 5000 || otherCur.length) todo.push({ ic: "€", h: Math.abs(bal) >= 5000 ? owe(bal, "€") : owe(balAll[otherCur[0]], curSign(otherCur[0])),
          p: (Math.abs(bal) >= 5000 ? otherCur : otherCur.slice(1)).map(function (k) { return "Ещё: " + owe(balAll[k], curSign(k)).replace(/^Ты/, "ты") + ". "; }).join("") + "Рассчитаться в «Мы».", act: "shared", id: "debt" });
      }
      var ny = String(Number(y) + 1);
      if (wk.month >= 10 && !state.years[ny]) todo.push({ ic: "▦", h: "Пора набросать план на " + ny, p: "Создай его на экране «Год» — регулярные траты перенесутся сами.", act: "year", id: "plan:" + ny });
      var lastFile = state.settings.lastFileBackupAt ? new Date(state.settings.lastFileBackupAt).getTime() : 0, daysFile = Math.floor((Date.now() - lastFile) / 864e5);
      if (daysFile >= 7 && state.settings.tourDone) todo.push({ setup: "бэкап в файл", ic: "⤓", h: "Сохранить бэкап в файл", p: (lastFile ? "Последний — " + daysFile + " дн. назад. " : "") + "Excel-файл со всем бюджетом: положи в iCloud или Google Drive — и данные у тебя, что бы ни случилось.", act: "backup" });
      if (!state.settings.tourDone) todo.push({ setup: "знакомство", ic: "?", h: "Пройти знакомство — 1 минута", p: "Что такое «в обращении», зачем сверка и где что лежит.", act: "tour" });
    }

    // план недели
    var items = [], tin = 0, tout = 0;
    cats().forEach(function (c) {
      var cell = r.cells[c.id][w]; if (!cell) return;
      var v = c.currency === "RUB" ? 0 : cell.cents;
      if (c.block !== "savings") { if (v > 0) tin += v; else tout += v; }
      items.push({ c: c, cell: cell });
    });
    items.sort(function (a, b) { return Math.abs(b.cell.cents) - Math.abs(a.cell.cents); });

    // «Итог месяца» — строка в «Что сделать», подробности по нажатию
    var INS = window.BudgetInsights;
    var due = !ro ? INS.monthDue(state, E.todayISO()) : null, ms = null;
    if (due && state.settings.monthSeen !== due.key) {
      ms = INS.month(state, due.year, due.month);
      var nb0 = ms.numbers, sh0 = nb0.income > 0 ? nb0.net / nb0.income : null; // доля, оставшаяся от доходов
      todo.unshift({ ic: "◷", h: "Итог " + E.MONTHS_GEN[due.month] + " готов", p: (nb0.dcap === null ? "" : "Капитал " + eur(rnd(nb0.dcap), { dec: 0, plus: true }) + ", ") + (sh0 === null ? "посмотри, как прошёл месяц" : "осталось " + pct(sh0) + " доходов") /* pct(): настоящий минус «−11%», не дефис */, act: "month" });
    }

    // скрытые пункты: про конкретную неделю/месяц — навсегда, остальные — на неделю
    todo.sort(function (a, b) { return (b.act === "recdraft") - (a.act === "recdraft"); }); // незаконченная сверка — всегда первой
    var hid = state.settings.todoHidden || {}, tNow = E.todayISO();
    todo.forEach(function (x) { x.key = (x.id || x.act) + (x.rw ? ":" + x.rw.year + ":" + x.rw.week : "") + (x.act === "month" && due ? ":" + due.key : ""); });
    // закрыть можно любое дело, кроме сверки (у неё своя карточка) и предупреждений (минус, нет курса): они уходят, когда всё исправлено
    var canHide = function (x) { return x.k !== "warn" && x.act !== "recon" && x.act !== "recdraft"; };
    todo = todo.filter(function (x) { if (!canHide(x)) return true; var u = hid[x.key]; return !u || (u !== "forever" && u <= tNow); });
    // настройка (напоминание, «Домой», бэкап, знакомство) — одним пунктом в конце: в «Что сделать» остаются деньги
    var setupTodo = todo.filter(function (x) { return x.setup; });
    if (setupTodo.length > 1) {
      var sNames = setupTodo.map(function (x) { return x.setup; }), su = hid.setup;
      todo = todo.filter(function (x) { return !x.setup; });
      if (!su || (su !== "forever" && su <= tNow)) todo.push({ ic: "⚙\uFE0E", h: "Настроить до конца · " + setupTodo.length + " " + plural(setupTodo.length, "пункт", "пункта", "пунктов"),
        p: sNames[0].charAt(0).toUpperCase() + sNames[0].slice(1) + ", " + sNames.slice(1).join(", ") + " — по минуте на каждый.", act: "setup", key: "setup" });
    }
    // неделя на карточке: можно листать ‹ ›
    var hw = Math.max(0, Math.min(59, w + (ui.homeWeekOff || 0)));
    if (hw !== w) {
      items = []; tin = 0; tout = 0;
      cats().forEach(function (c) {
        var cell = r.cells[c.id][hw]; if (!cell) return;
        var v = c.currency === "RUB" ? 0 : cell.cents;
        if (c.block !== "savings") { if (v > 0) tin += v; else tout += v; }
        items.push({ c: c, cell: cell });
      });
      items.sort(function (a, b) { return Math.abs(b.cell.cents) - Math.abs(a.cell.cents); });
    }
    // сверка — своя карточка; в списке «Ещё дела» — остальные дела (до 3), полный список — «Все дела»
    var REC_ACT = { recon: 1, recdraft: 1 };
    var rest = todo.filter(function (x) { return !REC_ACT[x.act]; });
    var todoShown = rest.slice(0, 3);
    var hideBtn = function (x, j, d) { return canHide(x) ? tpl("<button type='button' class='td-x' data-{d}='{j}' aria-label='Скрыть «{h}»'>×</button>", { d: d, j: j, h: x.h }) : ""; };
    var TD_EMOJI = { recdrift: "🔄", shared: "🤝", tolog: "🧾", fx: "💱", fixfx: "💱", month: "📅", setup: "⚙️", year: "🗓️", tour: "👋", reminder: "⏰", install: "📲", backup: "💾" };
    var tdEmoji = function (x) { return /в личном плане/.test(x.h) ? "🧾" : x.k === "warn" ? "⚠️" : TD_EMOJI[x.act] || "•"; };

    // сумма: целая часть крупно, копейки и знак валюты — мельче и серым
    var split = function (s) { var i = s.lastIndexOf(","); if (i < 0) i = s.search(/ ?[^\d\s ]+$/); return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i)]; };
    var qb = function (key, label) { return tpl("<button type='button' class='q-btn hm-q' data-explain='{k}' aria-label='{l}'>?</button>", { k: key, l: label }); };

    var html = tpl("<div class='home hm{c}'>", { c: ui.homeSeen ? " static" : "" }); ui.homeSeen = true;
    html += tpl("<header class='home-head hm-head'><div class='home-top'><div class='hm-date'><div class='home-date'>{d}</div>{!s}</div>", {
        d: dateLine.charAt(0).toUpperCase() + dateLine.slice(1), s: ui.syncAt ? tpl("<div class='hm-sync'><i aria-hidden='true'></i>обновлено в {t}</div>", { t: ui.syncAt }) : "" }) +
      "<div class='home-act'><button type='button' class='icon-btn sync' data-sync id='homeSync' aria-label='Обновить'><svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'><path d='M20 11a8 8 0 1 0-2.3 5.7'/><path d='M20 4v7h-7'/></svg></button>" +
      "<a class='icon-btn' href='#settings' aria-label='Настройки'><svg width='19' height='19' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><circle cx='12' cy='12' r='3'/><path d='M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'/></svg></a></div></div>" +
      tpl("<h1>{g}{n}</h1></header>", { g: greeting(), n: name && !ro ? ", " + name : "" });

    // главный блок: в обращении, самая низкая точка — одной строкой, капитал
    var obrS = split(eur(rnd(r.base[w]))), lowLine;
    if (minV < 0) lowLine = tpl("<a class='hm-low bad' href='#year' data-go='year' data-gw='{gw}'>По плану {wk} будет минус: {v}. Можно сдвинуть крупную трату ›</a>", { gw: minW, wk: shortWeek(y, minW), v: eur(rnd(minV)) });
    else lowLine = ""; // 14 дек: пока всё в порядке, блок молчит; строка — только если неделя по плану уходит в минус
    var monNom = E.MONTHS[wk.month - 1];
    html += tpl("<section class='card hm-hero' aria-label='Деньги'><span class='hm-wash' aria-hidden='true'></span>" +
      "<div class='hm-lbl'>В обращении на {to}{!qObr}</div>" +
      "<button type='button' class='hm-big num' data-ob='1' aria-label='Из чего складывается сумма в обращении'>{w0}<span class='c'>{w1}</span></button>" +
      "{!low}" +
      "<div class='hm-capital'><span class='hm-lbl'>Капитал</span><div class='hm-capl'><button type='button' class='hm-capv num' data-capb='1' aria-label='Из чего складывается капитал'>{cap}</button><span class='hm-capd'>{!dcap} за {mon}</span></div></div></section>", {
        qObr: qb("obr", "Что такое «в обращении»"), to: dayGen(wk.to), w0: obrS[0], w1: obrS[1],
        low: lowLine, cap: eur(rnd(r.cap[w])), mon: monNom, dcap: trendHtml(dCap) });

    html += "<div class='hm-grid'>";
    // ---- сверка: черновик / пора сверить / всё сверено ----
    var recState = null;
    if (!ro) {
      var rdNow = myState && myState.recDraft, fw2 = finishedWeek(), fr2 = fw2 ? E.compute(state, fw2.year) : null;
      if (rdNow) {
        var rk = rdNow.key.split(":"), ry = rk[0], rwk = Number(rk[1]);
        var accsAll = (myState.accounts || []).filter(function (a) { return !a.archived && a.kind !== "info" && E.accountActive(a, E.compute(myState, ry).weeks[rwk]); });
        var typed = rdNow.typed || null, doneIds = accsAll.filter(function (a) { var v = typed ? typed["recForm:" + a.id] : undefined; return typed ? v !== undefined && String(v).trim() !== "" : true; });
        var left = accsAll.filter(function (a) { return doneIds.indexOf(a) < 0; }).map(function (a) { return a.name; });
        var at = rdNow.at ? new Date(rdNow.at) : null, atIso = at ? at.toISOString().slice(0, 10) : "";
        var atTxt = at ? (atIso === E.todayISO() ? "сегодня" : dayGen(atIso)) + " в " + at.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) : "";
        var nAll = accsAll.length || 1, nDone = doneIds.length;
        recState = "draft";
        html += tpl("<section class='card hm-rec' aria-labelledby='hmRecH'><h2 id='hmRecH'>{t} за {wk}</h2><p class='hm-sub'>{at}Черновик сохранён.</p>" +
          "<div class='hm-row hm-prog-h'><span class='hm-lbl'>Вписано счетов</span><b class='num'>{d} из {n}</b></div>" +
          "<div class='hm-prog' role='progressbar' aria-label='Вписано счетов' aria-valuemin='0' aria-valuemax='{n}' aria-valuenow='{d}'><span style='width:{pc}%'></span></div>" +
          "<p class='hm-lbl hm-gap'>{left}</p><button type='button' class='btn primary hm-cta' data-rec='draft'>Продолжить сверку</button></section>", {
            t: rdNow.editing ? "Правка сверки" : "Сверка", wk: shortWeek(ry, rwk), at: atTxt ? "Начата " + atTxt + ". " : "", d: nDone, n: accsAll.length, pc: (nDone / nAll * 100).toFixed(1),
            left: left.length ? "Осталось " + (left.length > 3 ? left.slice(0, 3).join(", ") + " и ещё " + (left.length - 3) : left.slice(0, -1).join(", ") + (left.length > 1 ? " и " : "") + left[left.length - 1]) + "." : "Все счета вписаны — осталось проверить и завершить." });
      } else {
        var recLast = -1; for (var ri = w; ri >= 0; ri--) if (r.fact[ri] !== null) { recLast = ri; break; }
        var need = fw2 && fr2.fact[fw2.week] === null;
        var endW = need && String(fw2.year) === String(y) ? fw2.week : Math.max(recLast, Math.min(w, need ? w : w)), fromW = Math.max(0, endW - 15), sq = "";
        for (var qi = fromW; qi <= endW; qi++) sq += rcCell(y, qi, r, false);
        var foot, doneLine = null;
        if (need) {
          recState = "due";
          // подпись про пропущенные недели убрана: кнопка поднимается, первый экран телефона не теряем
          foot = "<div class='hm-gap'></div>" +
            tpl("<button type='button' class='btn primary hm-cta' data-rec='due'>Сверить {wk}</button>", { wk: shortWeek(fw2.year, fw2.week) });
        } else {
          recState = "done";
          var dd = fw2 ? fr2.diff[fw2.week] : null, nxt = E.addDays(wk.to, 1), nd = new Date(nxt + "T12:00:00");
          var wd = nd.toLocaleDateString("ru-RU", { weekday: "long" }), prep = /^вт/.test(wd) ? "во " : "в ";
          // после сверки — только факт, без советов: «7–13 декабря: −N € к плану»
          doneLine = dd === null ? null : Math.abs(rnd(dd)) < 100 ? tpl("{wk}: сошлось с планом :)", { wk: shortWeek(fw2.year, fw2.week) }) :
            tpl("{wk}: <b class='num {c}'>{v}</b> к плану", { wk: shortWeek(fw2.year, fw2.week), c: dd > 0 ? "pos" : "neg", v: eur(rnd(dd), { plus: true }) });
          foot = tpl("<p class='hm-lbl hm-gap hm-last'>Следующая сверка — <span class='nw'>{p}{wd}, {day}.</span></p>", { p: prep, wd: wd, day: dayGen(nxt) });
        }
        // подпись под «Сверки»: после сверки — строка-факт (собрана tpl), иначе текст через esc()
        var lastHtml = doneLine !== null ? doneLine : recLast >= 0 ? esc("Последняя — " + shortWeek(y, recLast) + ", " + RS_TEXT[reconStatus(y, recLast, r)] + "." + (Object.keys(state.years[y].recon || {}).length < 4 ? " Нажми на неделю, чтобы поправить." : "")) : "Сверок ещё не было. Первая — это пара минут.";
        html += tpl("<section class='card hm-rec' aria-labelledby='hmRecH'><div class='hm-row'><h2 id='hmRecH'>Сверки</h2><button type='button' class='linkish hm-all' data-rec='hist'>Все сверки</button></div>" +
          "<p class='hm-sub'>{!last}</p><div class='hm-sq' style='--n:{n}'>{!sq}</div><div class='hm-cap hm-row'><span>{from}</span><span>{to}</span></div>" +
          "{!foot}</section>", {
            last: lastHtml,
            sq: sq, n: endW - fromW + 1, from: E.MONTHS[r.weeks[fromW].month - 1], to: shortWeek(y, endW), foot: foot });
      }
      // ---- остальные дела ----
      if (rest.length) {
        html += tpl("<section class='card hm-todo' aria-labelledby='hmTodoH'><div class='hm-row'><h2 id='hmTodoH' class='hm-todo-h'>{t}</h2>{!all}</div><ul class='hm-tl'>{!li}</ul></section>", {
          t: recState === "draft" ? "Пока сверка не закончена" : "Ещё дела",
          li: todoShown.map(function (x, j) { return tpl("<li class='{k}'><button type='button' data-todo='{j}'><span class='e' aria-hidden='true'>{e}</span><span>{h}</span>{!go}</button>{!x}</li>", { k: x.k || "", j: j, e: tdEmoji(x), h: x.h, go: canHide(x) ? "" : "<span class='go' aria-hidden='true'>›</span>", x: hideBtn(x, j, "th") }); }).join(""),
          all: todo.length > todoShown.length ? tpl("<button type='button' class='linkish hm-all' id='todoAll' aria-label='Все дела, {n}'>Все {n}</button>", { n: todo.length }) : "" });
      } else if (recState === "done") html += "<p class='hm-ok hm-lbl'>Всё сделано. Можно ничего не трогать до следующей недели.</p>";
    }

    // наличка: карманы и вход в историю
    var cs = state.cash;
    if (cs && cs.pockets && cs.pockets.length) {
      var cb = K.balances(cs, Cash.cashLines()), cps = cs.pockets.filter(function (p) { return !p.archived; }).sort(function (a, b) { return a.sort - b.sort; });
      var cTot = split(eur(Cash.cashEurTotal()));
      html += tpl("<a class='card a-cash hm-cash' href='#cash'><span class='hm-row'><h2>Наличка</h2><span class='hm-all'>История</span></span><span class='hm-mid num'>{t0}<span class='c'>{t1}</span></span><span class='sr-only'>{line}</span>" +
        "<span class='hm-tiles'>{!tiles}</span></a>", {
          t0: cTot[0], t1: cTot[1],
          line: cps.slice(0, 3).map(function (p) { return p.name + ": " + E.fmt(cb[p.id] || 0, { cur: Cash.pocketCur(p.id), dec: 0 }); }).join(" · ") + (cps.length > 3 ? " · ещё " + (cps.length - 3) : ""),
          tiles: cps.slice(0, 4).map(function (p) { return tpl("<span class='hm-tile'><small>{n}</small><b class='num'>{v}</b></span>", { n: p.name, v: E.fmt(cb[p.id] || 0, { cur: Cash.pocketCur(p.id) }) }); }).join("") });
    } else if (!ro) {
      // учёт налички ещё не начат — вход в раздел, иначе его не найти
      html += "<a class='card a-cash a-cash-new hm-cash' href='#cash'><h2>Наличка</h2><span class='hm-sub'>Сколько где лежит наличными — минута, чтобы начать.</span>" +
        "<span class='hm-more'>Завести кошелёк и конверты ›</span></a>";
    }

    // последнее внесённое — вход в «История записей» с Главной (иначе его не найти)
    function lastLoggedHtml() {
      if (ro) return "";
      var all = [];
      Object.keys(state.years).forEach(function (yy) { (state.years[yy].log || []).forEach(function (l) { all.push(l); }); });
      if (!all.length) return "<a class='hm-all' href='#log'>История записей</a>";
      var l = all.sort(function (p, q) { return (q.ts || 0) - (p.ts || 0); })[0], c = state.categories.find(function (x) { return x.id === l.cat; });
      return tpl("<a class='wk-log' href='#log'><span><span class='muted'>Внесла {d}:</span> {n} <b class='wk-log-v num'>{v}</b></span><span class='hm-all'>История</span></a>", {
        n: l.note || (c ? c.name : ""), v: eur(Math.abs(l.cents)), d: l.date === E.todayISO() ? "сегодня" : dayGen(l.date) });
    }
    // неделя
    var open = !!ui.homeWeekOpen, shown = open ? items : items.slice(0, 5);
    html += tpl("<section class='card a-week hm-week'><div class='wk-head'><button type='button' class='round-btn' data-hw='-1' aria-label='Предыдущая неделя'>‹</button>" +
      "<div class='wk-title'><h2>План на {wk}</h2><div class='hm-sub'>{!sum}</div></div><button type='button' class='round-btn' data-hw='1' aria-label='Следующая неделя'>›</button></div>{!list}<div class='hm-wfoot'>{!more}{!last}</div></section>", {
        wk: shortWeek(y, hw), last: lastLoggedHtml(), sum: [tin ? tpl("доходы <span class='num pos'>{v}</span>", { v: eur(tin) }) : "", tout ? tpl("расходы <span class='num'>{v}</span>", { v: eur(-tout) }) : ""].filter(Boolean).join(", "),
        list: items.length ? "<ul class='plan-list'>" + shown.map(function (x) {
          return tpl("<li><span class='name'>{n}</span><span class='val num {c}'>{v}</span></li>", { n: x.c.name, c: tone(x.cell.cents), v: E.fmt(x.cell.cents, { cur: cur(x.c), plus: x.cell.cents > 0 }) });
        }).join("") + "</ul>" : "<p class='empty'>На эту неделю ничего не запланировано.</p>",
        more: items.length > 5 && !open ? tpl("<button type='button' class='linkish hm-all' id='hwMore'>Показать ещё {n}</button>", { n: items.length - 5 }) : "" });

    // месяц
    var monthName = E.MONTHS[wk.month - 1];
    html += tpl("<button type='button' class='card a-month hm-month' data-go='year' aria-label='{m}: доходы {inc}, расходы {tot}, в накопления {sav}. Открыть год'><span class='hm-row'><h2>{m}</h2><span class='hm-all'>Весь год</span></span><span class='hm-sub'>неделя {wim} из 5</span>" +
      "<span class='hm-mbar' aria-hidden='true'>{!bar}</span><span class='hm-m3'><span><small>Доходы</small><b class='num pos'>{inc}</b></span><span><small>Расходы</small><b class='num'>{tot}</b></span><span><small>В накопления</small><b class='num'>{sav}</b></span></span></button>", {
        m: monthName[0].toUpperCase() + monthName.slice(1), wim: wk.wim, inc: eur(rnd(mon.income)), tot: eur(rnd(mon.total)), sav: eur(rnd(mon.saved)),
        bar: [1, 2, 3, 4, 5].map(function (n) { return tpl("<i class='{c}'></i>", { c: n < wk.wim ? "past" : n === wk.wim ? "now" : "" }); }).join("") });
    html += "</div>";

    html += "<p class='home-help small muted'>Впервые здесь или что-то непонятно? <a href='#help'>Как это работает</a></p></div>";
    $main.innerHTML = html;
    // на компьютере — две независимые колонки, без пустот между строками: слева сверка, дела, наличка; справа план недели и под ним месяц, как на телефоне (15 дек)
    var hg = $main.querySelector(".hm-grid");
    if (hg) [[".hm-rec", ".hm-todo", ".hm-cash"], [".hm-week", ".hm-month"]].forEach(function (sel) {
      var col = document.createElement("div"); col.className = "hm-col";
      sel.forEach(function (q) { var el = hg.querySelector(":scope > " + q); if (el) col.appendChild(el); });
      if (col.children.length) hg.appendChild(col);
    });

    $main.querySelectorAll("[data-hw]").forEach(function (b) { b.onclick = function () { ui.homeWeekOff = (ui.homeWeekOff || 0) + Number(b.dataset.hw); ui.homeWeekOpen = false; render(); }; });
    var hm = $main.querySelector("#hwMore"); if (hm) hm.onclick = function () { ui.homeWeekOpen = true; render(); };
    function monthModal() {
      var nb = ms.numbers, mn = E.MONTHS[due.month];
      var li = function (z, mk, h, p) { return tpl("<li class='{z}'><span class='mk' aria-hidden='true'>{mk}</span><span><b>{h}</b>{p}</span></li>", { z: z, mk: mk, h: h, p: p ? " " + p : "" }); };
      modal(tpl("<div class='m-body month-sum'><h2>Итог месяца: {mn}</h2>{!plan}<div class='ms-nums'><div><span class='muted small'>доходы</span><b class='pos'>{inc}</b></div><div><span class='muted small'>расходы</span><b>{tot}</b></div>" +
        "<div><span class='muted small'>осталось</span><b>{!net}</b></div><div><span class='muted small'>капитал</span><b>{!cap}</b></div></div><ul>{!items}</ul></div>" +
        "<div class='m-foot'><a class='btn ghost' href='#insights'>Все выводы</a><button class='btn primary' data-act='seen'>Прочитано</button></div>", {
          mn: mn, plan: due.recon ? "" : "<p class='small muted' style='margin:0'>Без сверки в конце месяца — цифры по плану.</p>",
          inc: eur(rnd(nb.income), { dec: 0 }), tot: eur(rnd(nb.total), { dec: 0 }), net: trendHtml(nb.net), cap: nb.dcap === null ? "—" : trendHtml(nb.dcap),
          items: ms.good.map(function (c) { return li("good", "✓", c.h, c.p); }).join("") + ms.improve.map(function (c) { return li("improve", "↗", c.h, c.p); }).join("") + (ms.next ? li("next", "→", ms.next, "") : "") }), function (m) {
        m.querySelector("[data-act=seen]").onclick = function () { state.settings.monthSeen = due.key; closeModal(); changed(); };
      });
    }
    $main.querySelectorAll("[data-go]").forEach(function (el) { el.onclick = function () { ui.year = y; ui.week = el.dataset.gw ? Number(el.dataset.gw) : w; go("#" + el.dataset.go); }; });
    // закрыть дело (×) — на Главной и в «Все дела»; ошиблась — «Отменить» в полоске внизу
    function hideTodo(x) {
      var forever = /:/.test(x.key);
      state.settings.todoHidden = state.settings.todoHidden || {};
      state.settings.todoHidden[x.key] = forever ? "forever" : E.addDays(E.todayISO(), 7);
      changed(false, "Пункт скрыт"); toast(forever ? "Скрыто" : "Скрыто на неделю");
    }
    function allTodoModal() {
      modal(tpl("<div class='m-body hm-alltd'><h2>Все дела</h2><ul class='todo-list'>{!list}</ul></div>", {
        list: todo.map(function (x, j) {
          return tpl("<li class='{k}'><button type='button' class='td-main' data-ta='{j}'><span class='tx'><b>{h}</b><span>{p}</span></span><span class='arr' aria-hidden='true'>›</span></button>{!x}</li>", {
            k: x.k || "", j: j, h: x.h, p: x.p || "",
            x: hideBtn(x, j, "tah") });
        }).join("") }), function (m) {
        m.querySelectorAll("[data-ta]").forEach(function (el) { el.onclick = function () { closeModal(); runTodo(todo[Number(el.dataset.ta)]); }; });
        m.querySelectorAll("[data-tah]").forEach(function (el) { el.onclick = function (e) { e.stopPropagation(); closeModal(); hideTodo(todo[Number(el.dataset.tah)]); }; });
      });
    }
    var ta = $main.querySelector("#todoAll"); if (ta) ta.onclick = allTodoModal;
    function setupModal() {
      modal(tpl("<div class='m-body'><h2>Настроить до конца</h2><ul class='todo-list'>{!list}</ul></div>", {
        list: setupTodo.map(function (x, j) { return tpl("<li><button type='button' class='td-main' data-su='{j}'><span class='ic' aria-hidden='true'>{ic}</span><span class='tx'><b>{h}</b><span>{p}</span></span><span class='arr' aria-hidden='true'>›</span></button></li>", { j: j, ic: x.ic, h: x.h, p: x.p }); }).join("") }), function (m) {
        m.querySelectorAll("[data-su]").forEach(function (b) { b.onclick = function () { closeModal(); runTodo(setupTodo[Number(b.dataset.su)]); }; });
      });
    }
    $main.querySelectorAll("[data-th]").forEach(function (el) { el.onclick = function () { hideTodo(todoShown[Number(el.dataset.th)]); }; });
    $main.querySelectorAll("[data-todo]").forEach(function (el) {
      el.onclick = function () { runTodo(todoShown[Number(el.dataset.todo)]); };
    });
    function runTodo(td) {
        var a = td.act;
        if (a === "setup") return setupModal();
        if (a === "tour") return Help.showTour(0);
        if (a === "month") return monthModal();
        if (a === "reminder") { try { localStorage.setItem("eb:pushAsked", "1"); } catch (e) { /* ок */ } return reminderModal(); }
        if (a === "install") return installModal();
        if (a === "fx") return askFx();
        if (a === "fixfx") return go("#settings", function () { ui.setSec = "money"; render(); window.scrollTo(0, 0); });
        if (a === "backup") { Settings.backupDownload(); return render(); }
        if (a === "recdraft") { ui.recWeek = td.rw; ui.recStep = 2; return go("#recon"); }
        if (a === "recdrift") { ui.recWeek = td.rw; ui.recStep = null; return go("#recon"); }
        if (a === "recon") ui.recWeek = td.rw || { year: y, week: w };
        ui.year = y; ui.week = w; go("#" + a);
    }
    var hs = $main.querySelector("#homeSync"); if (hs) hs.onclick = refreshAll;
    // карточка сверки: кнопка, «Все сверки», нажатие на неделю — открыть её сверку
    $main.querySelectorAll("[data-rec]").forEach(function (el) {
      el.onclick = function () {
        var k = el.dataset.rec;
        if (k === "draft") { var d = todo.find(function (x) { return x.act === "recdraft"; }); if (d) return runTodo(d); ui.recWeek = null; ui.recStep = null; return go("#recon"); }
        if (k === "due") { var fwd = finishedWeek(); ui.recWeek = fwd || { year: y, week: w }; ui.recStep = null; return go("#recon"); }
        ui.recWeek = null; ui.recStep = 3; go("#recon");
      };
    });
    $main.querySelectorAll(".hm-sq .rc[data-rw]").forEach(function (el) {
      if (el.classList.contains("future")) return;
      el.onclick = function () { ui.recWeek = { year: y, week: Number(el.dataset.rw) }; ui.recStep = null; go("#recon"); };
    });
    $main.querySelectorAll("[data-q]").forEach(function (el) {
      el.onclick = function () {
        var q = el.dataset.q; ui.year = y; ui.week = w;
        if (q === "spend") spendModal();
        else if (q === "shared") go("#shared", function () { var b = document.getElementById("addExpBtn"); if (b) b.click(); });
        else if (q === "cash") Plus.plusSheet("cash");
        else { ui.recWeek = finishedWeek() || { year: y, week: w }; go("#recon"); }
      };
    });
    $main.querySelectorAll("[data-explain]").forEach(function (el) { el.onclick = function () { Help.explain(el.dataset.explain); }; });
    $main.querySelectorAll("[data-ob]").forEach(function (b) { b.onclick = function () { Us.obrBreakdown(y, w); }; });
    $main.querySelectorAll("[data-capb]").forEach(function (b) { b.onclick = function () { Us.capBreakdown(y, w); }; });
    if (!ro && !state.settings.tourDone && !ui.tourShown) { ui.tourShown = true; setTimeout(function () { Help.showTour(0); }, 350); }
  };


  // ===== КАЛЕНДАРЬ СВЕРОК =====
  // Цвет — по размеру расхождения, плавно: красный тем гуще, чем сильнее минус; зелёный — чем сильнее плюс
  function reconStatus(y, w, r) {
    if (r.fact[w] !== null) {
      var lim = Math.abs(state.settings.diffAlert || -5000) || 5000, t = r.diff[w] / lim;
      return t <= -6 ? "n4" : t <= -3 ? "n3" : t <= -1 ? "n2" : t < -0.3 ? "n1" : t <= 0.3 ? "z" : t <= 1 ? "p1" : t <= 3 ? "p2" : "p3";
    }
    if (draftOf(y, w)) return "draft";
    if (isNow(y, w)) return "now";
    return weekDone(y, w) ? "miss" : "future";
  }
  var RS_TEXT = { n4: "сильно меньше плана", n3: "заметно меньше плана", n2: "меньше плана — за порогом", n1: "чуть меньше плана", z: "точно по плану",
    p1: "чуть больше плана", p2: "больше плана", p3: "сильно больше плана", miss: "сверки не было", draft: "сверка не закончена", now: "идёт сейчас", future: "впереди" };
  function rcCell(y, w, r, sel) {
    var st = reconStatus(y, w, r), d = r.diff[w];
    var txt = E.weekTitle(Number(y), w) + " — " + RS_TEXT[st] + (d !== null ? ": " + E.eur(rnd(d), { dec: 0, plus: true }) : "");
    return tpl("<button class='rc {st}{sel}' data-rw='{w}' data-tip='{t}' data-cap='{t}' aria-label='{t}'></button>", { st: st, sel: sel ? " sel" : "", w: w, t: txt });
  }
  // Сколько недель сверено — один счёт для Сверки и Анализа. Календарные недели (пн–вс), а не строки плана:
  // неделя на стыке месяцев — одна, в году их не больше 52–53 (решение 14 дек)
  function reconCount(y, r) {
    var wNow = E.weekOfDate(E.todayISO()), lastW = wNow && String(wNow.year) === String(y) ? wNow.idx - 1 : r.weeks.length - 1;
    var monOf = function (iso) { var d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.toISOString().slice(0, 10); }, all = {}, done = {};
    for (var i = 0; i <= lastW; i++) {
      var wk = r.weeks[i]; if (!wk || !wk.days) continue;
      for (var dd = new Date(wk.from + "T12:00:00"); dd.toISOString().slice(0, 10) <= wk.to; dd.setDate(dd.getDate() + 1)) { var mk = monOf(dd.toISOString().slice(0, 10)); all[mk] = 1; if (r.fact[i] !== null) done[mk] = 1; }
    }
    return { all: Object.keys(all).length, done: Object.keys(done).length };
  }
  function reconCalendar(y, compact, selW) {
    var r = E.compute(state, y), cells = "";
    if (compact) {
      var now = (E.weekOfDate(E.todayISO()) || {}).idx, end = String(new Date().getFullYear()) === String(y) ? now : 59, from = Math.max(0, end - 19); // до 20 недель: строка заполняется, лишние прячет CSS
      for (var i = end; i >= from; i--) cells += rcCell(y, i, r, false); // новые первыми: полоска идёт справа налево
      return tpl("<div class='rc-strip'>{!cells}</div>", { cells: cells });
    }
    var head = E.MONTHS_SHORT.map(function (m) { return tpl("<span>{m}</span>", { m: m }); }).join("");
    for (var wim = 0; wim < 5; wim++) for (var m = 0; m < 12; m++) cells += rcCell(y, m * 5 + wim, r, m * 5 + wim === selW);
    var cnt = reconCount(y, r);
    return tpl("<div class='rc-wrap'><div class='rc-head'>{!head}</div><div class='rc-grid'>{!cells}</div></div><div class='rc-cap small muted' id='rcCap'>{cap}</div>" +
      "<div class='rc-legend small'><span class='rc-sc'><span>меньше</span><span class='rc-scale'>{!scale}</span><span>больше плана</span></span>" +
      "<span class='rc-sep'><i class='rc miss'></i>пропущена</span><span class='muted'>сверено {done} {wn} из {all}</span></div>", {
        head: head, cells: cells, done: cnt.done, all: cnt.all, wn: plural(cnt.done, "неделя", "недели", "недель"),
        cap: selW !== undefined ? E.weekTitle(Number(y), selW) + " — " + RS_TEXT[reconStatus(y, selW, r)] + (r.diff[selW] !== null ? ": " + E.eur(rnd(r.diff[selW]), { dec: 0, plus: true }) : "") : "",
        scale: ["n4", "n3", "n2", "n1", "z", "p1", "p2", "p3"].map(function (c) { return tpl("<i class='rc {c}'></i>", { c: c }); }).join("") });
  }

  // для других экранов — только это; остальное внутри модуля
  window.Home = { reconStatus: reconStatus, RS_TEXT: RS_TEXT, reconCalendar: reconCalendar, reconCount: reconCount };
})();
