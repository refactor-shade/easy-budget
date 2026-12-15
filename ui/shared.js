/* Easy Budget — общие траты: «Общие», «в личный план», «Мы», ввод траты как в Splitwise. */
(function () {
  "use strict";
  // ===== ОБЩИЕ → ЛИЧНЫЙ ПЛАН =====
  function logOpts() {
    // по умолчанию — с начала прошлого месяца
    var set = state.settings, t = new Date(), pm = t.getMonth() || 12, py = t.getMonth() ? t.getFullYear() : t.getFullYear() - 1;
    var since = set.sharedLogSince || (py + "-" + (pm < 10 ? "0" : "") + pm + "-01");
    return { since: since, min: set.sharedLogMin || 4000, handled: set.sharedLog || {}, map: set.sharedMap || {}, utilCat: set.utilCat || S.utilityCat(state) };
  }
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
  function toLogCount() {
    if (!sh || RO()) return 0;
    var o = logOpts(), c = sharedForCalc();
    return S.toLog(state, c, o).filter(function (x) { return !x.maybe; }).length + S.coverageGaps(state, c, o).length;
  }


  // Плановая сумма категории за месяц недели w (без того, что уже внесено фактом из общих)
  function monthPlan(y, catId, w) {
    var r = E.compute(state, y), m0 = Math.floor(w / 5) * 5, t = 0;
    for (var k = m0; k < m0 + 5; k++) { var c = r.cells[catId] && r.cells[catId][k]; if (c && !/из общих/.test(c.note || "")) t -= c.cents; }
    return t > 0 ? t : 0;
  }
  function replacedSoFar(y, catId, w) {
    var r = E.compute(state, y), m0 = Math.floor(w / 5) * 5, t = 0;
    for (var k = m0; k < m0 + 5; k++) { var c = r.cells[catId] && r.cells[catId][k]; if (c && /из общих/.test(c.note || "")) t -= c.cents; }
    return t;
  }
  // Заменить план месяца фактом: плановые недели месяца — в 0, неделя счёта — сумма из общих
  function replaceWithFact(y, catId, w, share, desc) {
    var r = E.compute(state, y), m0 = Math.floor(w / 5) * 5;
    for (var k = m0; k < m0 + 5; k++) {
      var c = r.cells[catId] && r.cells[catId][k];
      if (k !== w && c && !/из общих/.test(c.note || "")) E.setEntry(state, y, catId, String(k), "0", "план заменён фактом из общих");
    }
    var cur = r.cells[catId] && r.cells[catId][w], base = cur && /из общих/.test(cur.note || "") ? -cur.cents : 0;
    var note = (cur && /из общих/.test(cur.note || "") ? cur.note.replace(/ \(из общих\)$/, "") + ", " : "") + desc + " (из общих)";
    E.setEntry(state, y, catId, String(w), String(-(base + share) / 100), note);
  }

  // Строка «По категориям за месяц»: траты месяца, с какими строками плана сравниваю, довписать / не учитывать
  // категория одной общей траты: у вас обеих, похожие дальше пойдут туда же; с отменой
  function setSharedCat(e, c) {
    var prev = e.cat, prevL = sh.learned[S.norm(e.desc)];
    e.cat = c; if (c !== "Прочее") learn(e.desc, c);
    Store.updateShared(e.id, { category: c }).catch(function (err) { toast("Не сохранилось: " + err.message + ". Проверь связь"); });
    pushUndo({ label: c === "Прочее" ? "«" + e.desc + "» — оставила в «Прочем»" : "«" + e.desc + "» → " + catLabel(c) + ". Похожие буду относить сюда же", revert: function () {
      e.cat = prev; if (c !== "Прочее") learn(e.desc, prevL || null);
      return Store.updateShared(e.id, { category: prev || null });
    } });
  }
  function tlRowSheet(x, ty, tm, rr) {
    var set = state.settings, calc = sharedForCalc(), mName = E.MONTHS[tm] + " " + ty;
    var exps = calc.expenses.filter(function (e) { return e.kind === "expense" && e.date.slice(0, 4) === ty && Number(e.date.slice(5, 7)) - 1 === tm && x.cats.indexOf(S.catOf(e, calc.learned)) >= 0 && (!x.only || x.only(e)); })
      .sort(function (a, b) { return b.share - a.share; });

    var picked = x.pids.slice(), over = x.over, skipK = ty + "-" + tm + ":" + x.key;
    // выбранные строки — первыми, чтобы сразу было видно, с чем сравниваю
    var opts = cats().filter(function (c) { return !c.archived && c.block !== "income" && c.block !== "savings"; })
      .sort(function (a, b) { return (picked.indexOf(b.id) >= 0) - (picked.indexOf(a.id) >= 0); });
    // у каждой траты — своя категория: из «Прочего» (и из любой другой) можно разнести по одной, а не только всю группу сразу
    var expLi = function (e) { return tpl("<li><span>{d} · {desc}</span><b>{v}</b><button type='button' class='linkish tl-rc' data-rc='{id}' aria-label='Другая категория для «{desc}»'>{l} ▾</button></li>", {
      d: e.date.slice(8, 10) + "." + e.date.slice(5, 7), desc: e.desc, v: E.eur(S.toEur(e.share, e.currency, e.date, set)), id: e.id, l: x.key === "Прочее" ? "в категорию" : "другая" }); };
    var tg = function (id, label, on, attr) { return tpl("<button type='button' class='tg{on}' {a}='{id}'>{l}</button>", { on: on ? " on" : "", a: attr, id: id, l: (on ? "✓ " : "") + label }); };
    modal(tpl("<div class='m-body tl-sheet'><h2>{c} · {m}</h2><div class='tl-nums'><span>общие <b>{share}</b></span><span>в плане <b id='tlPlan'>{plan}</b></span></div><ul class='tl-exps'>{!first}</ul>{!more}" +
      "<div class='tl-cmp small'><span class='muted' id='tlPre'>Сравниваю с </span><span id='tlNames'></span> <button type='button' class='linkish' id='tlEdit'>изменить</button></div>" +
      "<div class='tg-row tl-pick' hidden>{!pick}</div><div id='tlActs'></div><button type='button' class='linkish small tl-skip' data-act='skip'>{skip}</button></div>" +
      "<div class='m-foot'><button class='btn ghost' data-act='cancel'>Закрыть</button><button class='btn primary' data-act='ok' hidden>Сохранить</button></div>", {
        c: x.c, m: E.MONTHS[tm], share: E.eur(rnd(x.share), { dec: 0 }), plan: E.eur(rnd(x.plan), { dec: 0 }), first: exps.slice(0, 3).map(expLi).join(""),
        more: exps.length > 3 ? tpl("<details class='tl-more'><summary class='small'>ещё {n}</summary><ul class='tl-exps'>{!li}</ul></details>", { n: exps.length - 3, li: exps.slice(3, 30).map(expLi).join("") }) : "",
        pick: opts.map(function (c) { return tg(c.id, c.name, picked.indexOf(c.id) >= 0, "data-pk"); }).join(""),
        skip: set.tlSkip && set.tlSkip[skipK] ? "Снова учитывать этот месяц" : "Не учитывать в этом месяце" }), function (m) {
      var pick0 = picked.slice().sort().join();
      var names = function () {
        m.querySelector("#tlPre").textContent = picked.length ? "Сравниваю с " : "Строка плана не выбрана";
        m.querySelector("#tlNames").textContent = picked.map(function (id) { return "«" + catName(id) + "»"; }).join(", ");
        var ed = m.querySelector("#tlEdit"); if (!picked.length && m.querySelector(".tl-pick").hidden) ed.textContent = "выбрать";
        // «Сохранить» нужна, только если поменяла строки для сравнения
        var dirty = picked.slice().sort().join() !== pick0;
        m.querySelector("[data-act=ok]").hidden = !dirty; m.querySelector("[data-act=cancel]").textContent = dirty ? "Отмена" : "Закрыть";
      };
      names();
      m.querySelector("#tlEdit").onclick = function () { var pk = m.querySelector(".tl-pick"); pk.hidden = !pk.hidden; this.textContent = pk.hidden ? (picked.length ? "изменить" : "выбрать") : "свернуть"; };
      var planNow = function () { var p = 0; if (rr) picked.forEach(function (pid) { if (!rr.cells[pid]) return; for (var w = tm * 5; w < tm * 5 + 5; w++) { var c = rr.cells[pid][w]; if (c) p -= c.cents; } }); return p; };
      // куда довписать, если строк для сравнения несколько: выбор; для «Жильё и счета» по умолчанию — строка коммуналки
      var utilId = set.utilCat || S.utilityCat(state), target = null;
      var acts = function () {
        var gap = x.share - planNow(), box = m.querySelector("#tlActs");
        m.querySelector("#tlPlan").textContent = E.eur(rnd(planNow()), { dec: 0 }); names();
        if (picked.indexOf(target) < 0) target = x.key === "Жильё и счета" && picked.indexOf(utilId) >= 0 ? utilId : picked[0];
        var can = picked.length && gap >= 500 && rr;
        box.innerHTML = (can && picked.length > 1 ? tpl("<div class='small muted tl-tgt-h'>Довписать в строку</div><div class='tg-row tl-tgt'>{!b}</div>", { b: picked.map(function (id) { return tg(id, catName(id), id === target, "data-tgt"); }).join("") }) : "") +
          (can ? tpl("<button type='button' class='btn tl-fill-btn' data-act='fill'>Довписать {v} в «{c}»</button>", { v: E.eur(rnd(gap), { dec: 0 }), c: catName(target) }) :
          picked.length && gap < 500 ? "<p class='small pos tl-okmsg'>В плане хватает ✓</p>" : "");
        box.querySelectorAll("[data-tgt]").forEach(function (b) { b.onclick = function () { target = b.dataset.tgt; acts(); }; });
        var f = box.querySelector("[data-act=fill]");
        if (f) f.onclick = function () {
          saveMap();
          // по неделям месяца: где твоя доля общих больше плана — туда (где деньги ушли), а не в текущую неделю
          var pw = [0, 0, 0, 0, 0], plw = [0, 0, 0, 0, 0];
          exps.forEach(function (e) { var k = E.weekOfDate(e.date); if (k && String(k.year) === ty) pw[k.idx % 5] += S.toEur(e.share, e.currency, e.date, set); });
          if (rr) picked.forEach(function (pid) { for (var q = 0; q < 5; q++) { var c0 = rr.cells[pid] && rr.cells[pid][tm * 5 + q]; if (c0 && c0.cents < 0) plw[q] -= c0.cents; } });
          var parts = S.spreadGap(pw, plw, gap);
          parts.forEach(function (pt) { addToCell(ty, target, tm * 5 + pt.i, String(pt.cents / 100), "общие сверх плана"); });
          closeModal(); changed(); toast("Довписала " + parts.map(function (pt) { return E.eur(pt.cents, { dec: 0 }) + " · " + shortWeek(ty, tm * 5 + pt.i); }).join(", ") + " в «" + catName(target) + "»");
        };
      };
      var saveMap = function () {
        if (x.kind) { set.coverage = set.coverage || {}; set.coverage[x.kind] = picked.slice(); }
        else { set.sharedCompare = set.sharedCompare || {}; set.sharedCompare[x.key] = picked.slice(); }
      };
      m.querySelectorAll("[data-pk]").forEach(function (b) {
        b.onclick = function () { var id = b.dataset.pk, i = picked.indexOf(id); if (i >= 0) picked.splice(i, 1); else picked.push(id); var on = i < 0; b.classList.toggle("on", on); b.textContent = (on ? "✓ " : "") + catName(id); acts(); };
      });
      acts();
      m.querySelector("[data-act=cancel]").onclick = closeModal;
      m.querySelector("[data-act=ok]").onclick = function () { saveMap(); closeModal(); changed(); toast("Сохранено"); };
      m.querySelector("[data-act=skip]").onclick = function () { set.tlSkip = set.tlSkip || {}; if (set.tlSkip[skipK]) delete set.tlSkip[skipK]; else set.tlSkip[skipK] = 1; closeModal(); changed(); };
      // после выбора — обратно в это же окно: разносить «Прочее» по одной трате подряд
      m.querySelectorAll("[data-rc]").forEach(function (b) {
        b.onclick = function () {
          var e = sh.expenses.find(function (q) { return q.id === b.dataset.rc; }); if (!e) return;
          catPicker(S.catOf(e, calc.learned), function (c) {
            setSharedCat(e, c); render();
            var t2 = tologCatRows(ty, tm), x2 = t2.rows.find(function (r) { return r.key === x.key; });
            if (x2) tlRowSheet(x2, ty, tm, t2.rr);
          });
        };
      });
    });
  }

  // Коммуналка: план против факта из общих (свет, вода, газ)
  function utilitiesCard() {
    var set = state.settings, y = E.todayISO().slice(0, 4), yr = state.years[y];
    if (!sh || !yr || yr.archived) return { html: "", bind: function () {} };
    var ucat = set.utilCat || S.utilityCat(state), r = E.compute(state, y), nowM = Number(E.todayISO().slice(5, 7)) - 1;
    var bills = sh.expenses.filter(function (e) { return e.date.slice(0, 4) === y && S.isUtility(e, sh.learned); });
    if (!bills.length) return { html: "", bind: function () {} };
    var fact = [], paid = [], plan = [], firstM = 12;
    for (var m = 0; m < 12; m++) {
      fact[m] = 0; paid[m] = 0; plan[m] = 0;
      if (ucat) for (var w = m * 5; w < m * 5 + 5; w++) { var x = r.cells[ucat][w]; if (x) plan[m] -= x.cents; }
    }
    // счёт часто покрывает несколько месяцев: период — обычный промежуток между счетами этого вида
    var kind = function (e) { var d = (e.desc || "").toLowerCase(); return /gas|газ/.test(d) ? "gas" : /agua|water|вод/.test(d) ? "water" : /electr|luz|свет|электр/.test(d) ? "el" : "other"; };
    var allBills = sh.expenses.filter(function (e) { return S.isUtility(e, sh.learned); }), period = {};
    ["gas", "water", "el", "other"].forEach(function (k) {
      var ds = allBills.filter(function (e) { return kind(e) === k; }).map(function (e) { return new Date(e.date).getTime(); }).sort(function (a, b) { return a - b; });
      var gaps = []; for (var i = 1; i < ds.length; i++) gaps.push((ds[i] - ds[i - 1]) / 864e5);
      gaps.sort(function (a, b) { return a - b; });
      var med = gaps.length ? gaps[Math.floor(gaps.length / 2)] : (k === "gas" || k === "water" ? 60 : 30);
      period[k] = Math.max(1, Math.min(3, Math.round(med / 30)));
    });
    bills.forEach(function (e) {
      var m = Number(e.date.slice(5, 7)) - 1, v = S.toEur(e.share, e.currency, e.date, set), p = period[kind(e)];
      paid[m] += v;
      for (var j = 0; j < p; j++) { var mm = m - j; if (mm >= 0) { fact[mm] += v / p; if (mm < firstM) firstM = mm; } }
    });
    var past = []; for (m = firstM; m < nowM; m++) past.push(m);
    var last6 = past.slice(-6), avg = last6.length ? Math.round(last6.reduce(function (t, m) { return t + fact[m]; }, 0) / last6.length) : 0;
    // план считает, когда деньги ушли со счёта (так сходится Сверка) — и сравниваем с тем же: оплачено в этом месяце
    var firstPaid = 12; for (m = 0; m < 12; m++) if (paid[m]) { firstPaid = m; break; }
    var start = Math.min(firstPaid, past.length ? past[0] : 12), shown = []; for (m = start; m <= nowM; m++) shown.push(m);
    var IN_M = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];
    var listIn = function (ms) { var w = ms.map(function (x) { return IN_M[x]; }); return w.length > 1 ? w.slice(0, -1).join(", ") + " и " + w[w.length - 1] : w[0]; };
    var gapsU = shown.filter(function (m) { return ucat && paid[m] - plan[m] >= 500; });
    var overU = shown.filter(function (m) { return ucat && m < nowM && plan[m] - paid[m] >= 500; }); // в плане больше, чем ушло (прошлые месяцы)
    var c0 = function (v) { return E.fmt(v); };
    // среднее — по закончившимся месяцам (текущий ещё идёт)
    var done = shown.filter(function (m) { return m < nowM; });
    var avgOf = function (arr) { return done.length ? E.fmt(done.reduce(function (t, m) { return t + arr[m]; }, 0) / done.length) : "—"; };
    var row = function (label, cells, avgCell) { return tpl("<tr><td>{l}</td>{!cells}{!avg}</tr>", { l: label, cells: cells, avg: avgCell }); };
    var table = shown.length ? tpl("<div class='tbl-wrap tbl-scroll'><table class='t'><thead><tr><th></th>{!ths}<th class='n'>в среднем</th></tr></thead><tbody>{!r1}{!r2}</tbody></table></div>", {
      ths: shown.map(function (m) { return tpl("<th class='n'>{m}</th>", { m: E.MONTHS_SHORT[m] }); }).join(""),
      r1: row("В плане", shown.map(function (m) { return tpl("<td class='n{w}'>{v}</td>", { w: overU.indexOf(m) >= 0 ? " warn-c" : "", v: c0(plan[m]) }); }).join(""), tpl("<td class='n muted'>{v}</td>", { v: avgOf(plan) })),
      r2: row("Ушло со счёта", shown.map(function (m) { var d = paid[m] - plan[m]; return tpl("<td class='n {c}'>{v}</td>", { c: d >= 500 ? "neg" : "", v: c0(paid[m]) }); }).join(""), tpl("<td class='n'><b>{v}</b></td>", { v: avgOf(paid) })) }) : "";
    var acts = ucat && (gapsU.length || past.length) ? tpl("<details class='an-lr util-fix'{!op}><summary><span class='an-lrt'><b>Поправить план</b><small>довписать, поставить среднее или заменить счетами</small></span><span class='an-car' aria-hidden='true'>▾</span></summary><div class='util-acts'>{!gaps}{!avg}{!fact}</div></details>", { op: gapsU.length && ui.utilFixOpen !== false ? " open" : "", // свернула — остаётся свёрнутым при смене месяца
      gaps: gapsU.map(function (m) { return tpl("<button type='button' class='btn' data-ugap='{m}'>Довписать {v} в {mn}</button>", { m: m, v: E.eur(rnd(paid[m] - plan[m]), { dec: 0 }), mn: E.MONTHS[m] }); }).join(""),
      avg: past.length && avg ? tpl("<button type='button' class='btn' id='ucAvg'>Поставить {v} в месяц на будущее</button>", { v: E.eur(avg, { dec: 0 }) }) : "",
      fact: past.length ? tpl("<button type='button' class='btn' id='ucFact'>Заменить план за {a}–{b}</button>", { a: E.MONTHS_SHORT[past[0]], b: E.MONTHS_SHORT[past[past.length - 1]] }) : "" }) : "";
    // v4: глава с коротким лидом; кнопки — свёрнуты в одну строку «Поправить план»
    var html = tpl("<section class='an-ch util-card' id='tlc-util'><h2 class='an-chh'>Коммуналка</h2><p class='an-lead'>Твоя доля счетов за свет, воду, газ и страховку{line} — рядом с тем, что ушло со счёта.</p><div class='an-sh'>{!pick}{!table}{!note}{!acts}</div></section>", {
      line: ucat ? " в строке «" + catName(ucat) + "»" : "", table: table, acts: acts,
      pick: ucat ? "" : tpl("<div class='hint small'>Не нашла строку плана для коммуналки — выбери её: <select id='ucSel'><option value=''>…</option>{!o}</select></div>", { o: catOptions(null, function (c) { return c.block !== "income" && c.block !== "savings"; }) }),
      note: !gapsU.length && !overU.length && shown.length && ucat ? "<p class='an-note'>План совпадает с тем, что ушло со счёта ✓</p>" : "" });
    function bind() {
      var fx = $main.querySelector(".util-fix"); if (fx) fx.addEventListener("toggle", function () { ui.utilFixOpen = fx.open; });
      $main.querySelectorAll("[data-ugap]").forEach(function (b) {
        b.onclick = function () {
          var mm = Number(b.dataset.ugap), d = rnd(paid[mm] - plan[mm]);
          // в неделю последнего счёта этого месяца — там, где деньги и ушли
          // по неделям месяца: где ушло больше, чем в плане, — туда и довписываем (там, где деньги ушли)
          var pw = [0, 0, 0, 0, 0], plw = [0, 0, 0, 0, 0];
          bills.forEach(function (e) { var k = E.weekOfDate(e.date); if (k && String(k.year) === y && Math.floor(k.idx / 5) === mm) pw[k.idx % 5] += S.toEur(e.share, e.currency, e.date, set); });
          for (var q = 0; q < 5; q++) { var x0 = r.cells[ucat][mm * 5 + q]; plw[q] = x0 && x0.cents < 0 ? -x0.cents : 0; }
          var parts = S.spreadGap(pw, plw, paid[mm] - plan[mm]);
          parts.forEach(function (pt) { addToCell(y, ucat, mm * 5 + pt.i, String(pt.cents / 100), "счета из общих"); });
          changed(); toast("Довписала " + parts.map(function (pt) { return E.eur(pt.cents, { dec: 0 }) + " · " + shortWeek(y, mm * 5 + pt.i); }).join(", ") + " в «" + catName(ucat) + "»");
        };
      });
      var sel = $main.querySelector("#ucSel"); if (sel) sel.onchange = function () { if (sel.value) { set.utilCat = sel.value; changed(); } };
      var bf = $main.querySelector("#ucFact");
      if (bf) bf.onclick = function () {
        askConfirm("Заменить «" + catName(ucat) + "» за " + E.MONTHS_SHORT[past[0]] + "–" + E.MONTHS_SHORT[past[past.length - 1]] + " реальными счетами из «Общих»? Суммы встанут в те недели, когда счёт оплачен (так верно считаются деньги в обращении); в остальные недели этих месяцев — 0.", "Заменить", function () {
          set.sharedLog = set.sharedLog || {};
          past.forEach(function (m) {
            for (var w = m * 5; w < m * 5 + 5; w++) {
              var inWeek = bills.filter(function (e) { var k = E.weekOfDate(e.date); return k && k.idx === w; });
              var sum = inWeek.reduce(function (t, e) { return t + S.toEur(e.share, e.currency, e.date, set); }, 0);
              var had = r.cells[ucat][w];
              if (sum) E.setEntry(state, y, ucat, String(w), String(-Math.round(sum) / 100), inWeek.map(function (e) { return e.desc; }).join(", ") + " (из общих)");
              else if (had) E.setEntry(state, y, ucat, String(w), "0", "счетов не было");
              inWeek.forEach(function (e) { set.sharedLog[e.id] = "added"; });
            }
          });
          changed(); toast("План коммуналки за прошедшие месяцы = счета");
        });
      };
      var ba = $main.querySelector("#ucAvg");
      if (ba) ba.onclick = function () {
        var fromM = nowM + 1;
        if (fromM > 11) { toast("В этом году будущих месяцев не осталось — поставь сумму в плане следующего года"); return; }
        // неделя месяца, в которую коммуналка стоит в плане чаще всего
        var cnt = [0, 0, 0, 0, 0, 0];
        for (var w = 0; w < 60; w++) if (r.cells[ucat][w]) cnt[w % 5 + 1]++;
        var wim = String(cnt.indexOf(Math.max.apply(null, cnt)) || 2);
        askConfirm("С " + E.MONTHS_GEN[fromM] + " коммуналка в плане — " + E.eur(avg, { dec: 0 }) + " в месяц (" + wim + "-я неделя), одной регулярной тратой. Суммы, вписанные вручную в будущие недели, уберу. Прошлые месяцы не тронутся.", "Поставить", function () {
          var fromISO = y + "-" + (fromM < 9 ? "0" : "") + (fromM + 1) + "-01";
          yr.recurring = (yr.recurring || []).map(function (ru) { if (ru.catId === ucat && (!ru.to || ru.to >= fromISO)) { if (ru.from && ru.from >= fromISO) return null; ru.to = E.addDays(fromISO, -1); } return ru; }).filter(Boolean);
          yr.recurring.push({ id: E.uid("r"), catId: ucat, expr: String(-avg / 100), cents: -avg, weeks: wim, from: fromISO, to: null });
          var en = (yr.entries || {})[ucat] || {};
          Object.keys(en).forEach(function (k) { if (Number(k) >= fromM * 5) delete en[k]; });
          changed(); toast("Коммуналка на будущее: " + E.eur(avg, { dec: 0 }) + " в месяц");
        });
      };
    }
    return { html: html, bind: bind, gaps: gapsU.map(function (m) { return { m: m, eur: rnd(paid[m] - plan[m]) }; }) };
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
    // интернет и связь (Lowi) — отдельной строкой: в «Жильё и счета» и в коммуналку не идут, сравниваются со своей строкой плана
    var netShare = 0, mine = function (e) { return S.toEur(e.share, e.currency, e.date, set); };
    calc.expenses.forEach(function (e) { if (e.date.slice(0, 4) === ty && Number(e.date.slice(5, 7)) - 1 === tm && S.isNetBill(e, calc.learned)) netShare += mine(e); });
    if (netShare) {
      var hz = catRows.find(function (x) { return x.key === "Жильё и счета"; }) || (function () { var x0 = { key: "Жильё и счета", c: catLabel("Жильё и счета"), cats: ["Жильё и счета"], share: (msh.byCat["Жильё и счета"] || [])[tm] || 0, pids: S.planCatsFor(state, "Жильё и счета") }; x0.plan = planOf(x0.pids); return x0; })();
      hz.share -= netShare; hz.only = function (e) { return !S.isNetBill(e, calc.learned); };
      var npick = (set.sharedCompare || {}).net;
      var npids = npick ? npick.filter(function (id) { return state.categories.some(function (c) { return c.id === id; }); }) :
        state.categories.filter(function (c) { return !c.archived && c.block !== "income" && c.block !== "savings" && c.currency !== "RUB" && /интернет|internet|lowi|связь|phone|телефон/i.test(c.name); }).map(function (c) { return c.id; });
      catRows = catRows.filter(function (x) { return x !== hz; });
      if (hz.share >= 1000) catRows.push(hz);
      if (netShare >= 1000) catRows.push({ key: "net", c: "Интернет и связь", cats: ["Жильё и счета"], only: function (e) { return S.isNetBill(e, calc.learned); }, share: netShare, plan: planOf(npids), pids: npids });
      catRows.sort(function (a2, b2) { return (b2.kind ? 1 : 0) - (a2.kind ? 1 : 0) || b2.share - a2.share; });
    }
    catRows.forEach(function (x) { x.skip = !!(set.tlSkip || {})[skipKey(x.key)]; x.over = rr && x.pids.length && x.share > x.plan ? x.share - x.plan : 0; });
    return { rows: catRows, rr: rr, msh: msh };
  }
  routes.tolog = function () {
    if (!sh || RO()) { location.hash = "#shared"; return; }
    var set = state.settings, o = logOpts(), calc = sharedForCalc();
    set.sharedLog = set.sharedLog || {}; set.sharedMap = set.sharedMap || {};
    var list = S.toLog(state, calc, o), gaps = S.coverageGaps(state, calc, o);
    var fresh = list.filter(function (x) { return !x.maybe; }), maybe = list.filter(function (x) { return x.maybe; });
    // по категориям за месяц: твоя доля общих рядом с суммой в личном плане
    var ty = E.todayISO().slice(0, 4), tm = ui.tologM !== undefined ? ui.tologM : tologDefM();
    var tcr = tologCatRows(ty, tm), catRows = tcr.rows, rr = tcr.rr, msh = tcr.msh;
    // v4: как остальные экраны — главы с коротким лидом и одним белым листом; переключатель месяца — внутри своей главы
    var iss = usPlanIssueParts();
    var html = tpl("<div class='tl-head'><h1>Общие траты в личном плане</h1><p class='an-lead'>{t}</p>{!list}</div>", {
      t: iss.n > 1 ? "Стоит проверить " + iss.n + ":" : iss.n ? "Стоит проверить:" : "Всё заметное из общих уже в личном плане. Ниже — как общие траты соотносятся с планом по месяцам.",
      list: iss.n ? "<ul class='tl-iss'>" + iss.parts.map(function (p) { return tpl("<li><button type='button' class='linkish tl-go' data-tlgo='{a}'>{t}</button></li>", p); }).join("") + "</ul>" : "" });
    var monthNav = tpl("<div class='tl-month'><button type='button' class='round-btn' data-tm='-1' aria-label='Предыдущий месяц'>‹</button><b>{m} {y}</b><button type='button' class='round-btn' data-tm='1' aria-label='Следующий месяц'>›</button></div>", { m: E.MONTHS[tm][0].toUpperCase() + E.MONTHS[tm].slice(1), y: ty });
    function row(x) {
      var e = x.e;
      return tpl("<li class='lg' data-id='{id}'><div class='lg-main'><b>{desc}</b><span class='small muted'>{date} · {cat} · всего {cost}{maybe}</span></div><div class='lg-val'>{share}<span class='small muted'>твоя доля</span></div>" +
        "<div class='lg-act'><select data-lc aria-label='Категория личного плана'><option value=''>категория…</option>{!opts}</select>" +
        "<button class='btn sm primary' data-la='add'>Внести</button><button class='btn sm' data-la='had'>Уже есть</button><button class='btn sm ghost' data-la='skip'>Не нужно</button></div></li>", {
          id: e.id, desc: e.desc, date: e.date.slice(8, 10) + "." + e.date.slice(5, 7), cat: x.sharedCat, cost: E.fmt(e.cost, { cur: e.currency === "EUR" ? "€" : e.currency, dec: 0 }),
          maybe: x.maybe ? " · в плане уже есть " + E.eur(-x.maybe.cents, { dec: 0 }) + " в " + shortWeek(x.year, x.maybe.week) : "", share: E.eur(x.share),
          opts: catOptions(x.catId, function (c) { return c.block !== "income" && c.block !== "savings"; }) });
    }
    html += fxMissingHtml();
    var uc = utilitiesCard(), B = { fresh: "", gaps: "", maybe: "", cats: "", util: "" };
    var funOver = !!rr && catRows.some(function (x) { return !x.skip && x.pids.length && x.share - x.plan >= 500; });
    if (fresh.length) B.fresh = tpl("<section class='an-ch' id='tlc-fresh'><h2 class='an-chh'>Нет в плане · {n}</h2><p class='an-lead'>За все месяцы. Выбери категорию и нажми «Внести» — или «Уже есть».</p><div class='an-sh'><ul class='lg-list'>{!li}</ul></div></section>", { n: fresh.length, li: fresh.map(row).join("") });
    if (gaps.length) B.gaps = tpl("<section class='an-ch' id='tlc-gaps'><h2 class='an-chh'>Выше плана</h2><p class='an-lead'>Кафе, рестораны и такси из общих считаются в развлечениях.</p><div class='an-sh'><ul class='lg-list'>{!li}</ul></div></section>", { li: gaps.map(function (g) {
      var to = (set.coverage || {})[g.kind] && set.coverage[g.kind][0];
      return tpl("<li class='lg' data-gap='{key}'><div class='lg-main'><b>{what} · {m} {y}</b><span class='small muted'>{sub}: общие {sh} (твоя доля) при личном плане {pl}</span></div>" +
        "<div class='lg-val neg'>+{gap}</div><div class='lg-act'><button class='btn sm primary' data-ga='add'>Довписать {gap}{to}</button><button class='btn sm ghost' data-ga='skip'>Не нужно</button></div></li>", {
          key: g.key, what: g.kind === "fun" ? "Развлечения" : "Еда домой", m: E.MONTHS[g.month - 1], y: g.year, sub: g.kind === "fun" ? "события, кафе, рестораны, такси" : "продукты и доставка",
          sh: E.eur(rnd(g.shared), { dec: 0 }), pl: E.eur(rnd(g.personal), { dec: 0 }), gap: E.eur(rnd(g.gap), { dec: 0 }), to: to ? " в «" + catName(to) + "»" : " в план" });
    }).join("") });
    if (maybe.length) B.maybe = tpl("<div class='an-sh tl-maybe'><details class='an-lr'><summary><span class='an-lrt'><b>Похоже, уже учтено · {n}</b><small>в той категории в тот месяц уже есть сумма не меньше</small></span><span class='an-car' aria-hidden='true'>▾</span></summary>" +
      "<button class='btn sm' id='allHad'>Да, всё это уже учтено</button><ul class='lg-list'>{!li}</ul></details></div>", { n: maybe.length, li: maybe.map(row).join("") });
    // обзор по категориям, коммуналка и настройки — ниже, после того, что нужно сделать
    var pnames = function (ids) { return ids.map(function (id) { return "«" + catName(id) + "»"; }).join(", "); };
    B.cats = tpl("<section class='an-ch' id='tlc-cats'><h2 class='an-chh'>По категориям</h2><div class='an-sh tl-cats'>{!nav}{!rows}</div></section>", { nav: monthNav, rows: catRows.length ? catRows.map(function (x, i) {
      var ok = x.skip || x.share < 1000 || (x.plan > 0 && x.share <= x.plan + 500), none = !x.skip && !x.plan && x.share >= 1000; // до 5 € сверху — не считаем «выше плана»
      var badge = x.skip ? "<span class='muted small'>не учитываю</span>" : ok ? "<span class='pos'>✓</span>" : none ? "<span class='warn'>нет в плане</span>" : "<span class='warn'>выше плана</span>";
      return tpl("<button type='button' class='tl-row{none}' data-tlrow='{i}'><div class='tl-top'><b>{c}{!sub}</b>{!badge}<span class='arr'>›</span></div>{!track}<div class='small muted'>общие {share}{line}</div></button>", {
        none: none ? " none" : "", i: i, c: x.c, badge: badge, share: E.eur(rnd(x.share), { dec: 0 }),
        sub: x.sub ? tpl(" <span class='small muted' style='font-weight:400'>· {s}</span>", { s: x.sub }) : "",
        track: x.plan ? tpl("<div class='tl-track'><i style='width:{w}%'></i></div>", { w: Math.min(100, Math.round(x.share / x.plan * 100)) }) : "",
        line: x.plan ? " из плана " + E.eur(rnd(x.plan), { dec: 0 }) + " · " + pnames(x.pids) : x.pids.length ? " · в " + pnames(x.pids) + " на этот месяц 0 €" : " · строка плана не выбрана" });
    }).join("") : "<p class='an-note'>В этом месяце заметных общих трат пока нет.</p>" });
    B.util = uc.html; uc.html = "";
    // сначала то, что требует действия, потом спокойные блоки
    html += B.fresh + B.gaps + (iss.cats ? B.cats : "") + (iss.util ? B.util : "") + B.maybe + (iss.cats ? "" : B.cats) + (iss.util ? "" : B.util);
    html += tpl("<details class='tl-opts small'><summary>Какие траты проверять ›</summary><div class='row' style='margin-top:8px'><label class='small muted'>с <input type='date' id='lgSince' value='{since}'></label><label class='small muted'>доля от <input id='lgMin' inputmode='decimal' value='{min}' style='width:64px'> €</label></div></details>", { since: o.since, min: o.min / 100 });
    html += uc.html;
    $main.innerHTML = html;
    uc.bind(); bindFxMissing();
    $main.querySelectorAll("[data-tlgo]").forEach(function (b) { b.onclick = function () { var t = document.getElementById(b.dataset.tlgo); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }; });
    $main.querySelectorAll("[data-tlrow]").forEach(function (b) { b.onclick = function () { tlRowSheet(catRows[Number(b.dataset.tlrow)], ty, tm, rr); }; });
    $main.querySelectorAll("[data-tm]").forEach(function (b) { b.onclick = function () { var v = (ui.tologM !== undefined ? ui.tologM : tologDefM()) + Number(b.dataset.tm); ui.tologM = Math.max(0, Math.min(11, v)); render(); }; });
    $main.querySelector("#lgSince").onchange = function (e) { set.sharedLogSince = e.target.value; changed(); };
    $main.querySelector("#lgMin").onchange = function (e) { var v = Number(String(e.target.value).replace(",", ".")); if (v > 0) { set.sharedLogMin = Math.round(v * 100); changed(); } };
    $main.querySelectorAll("li[data-id]").forEach(function (li) {
      var x = list.find(function (q) { return q.e.id === li.dataset.id; });
      li.querySelectorAll("[data-la]").forEach(function (b) {
        b.onclick = function () {
          var a = b.dataset.la;
          if (a === "add") {
            var cat = li.querySelector("[data-lc]").value;
            if (!cat) { toast("Выбери категорию"); li.querySelector("[data-lc]").focus(); return; }
            if (x.sharedCat !== "Прочее") set.sharedMap[x.sharedCat] = cat;
            var planned = monthPlan(x.year, cat, x.week);
            var finish = function (how) {
              if (how === "replace") replaceWithFact(x.year, cat, x.week, x.share, x.e.desc);
              else addToCell(x.year, cat, x.week, String(x.share / 100), x.e.desc + " (общая)");
              set.sharedLog[x.e.id] = "added"; changed();
              toast((how === "replace" ? "План заменён фактом" : "Добавлено") + " в «" + catName(cat) + "» · " + shortWeek(x.year, x.week));
            };
            if (!planned) return finish("add");
            var mName = E.MONTHS[Math.floor(x.week / 5)];
            modal(tpl("<div class='m-body'><h2>В плане уже есть {planned}</h2><p class='muted' style='margin:6px 0 0'>«{cat}» на {m} уже запланирована. Как внести {share} — {desc}?</p>" +
              "<div class='rem-opts'><button class='rem-opt' data-how='replace'><span><b>Заменить план фактом</b><small>за {m} будет {repl} — плановые суммы этого месяца обнулятся</small></span></button>" +
              "<button class='rem-opt' data-how='add'><span><b>Добавить сверху</b><small>за {m} будет {sum} — если это отдельная трата</small></span></button></div></div>" +
              "<div class='m-foot'><button class='btn ghost' data-act='x'>Отмена</button></div>", {
                planned: E.eur(planned, { dec: 0 }), cat: catName(cat), m: mName, share: E.eur(x.share), desc: x.e.desc, repl: E.eur(x.share + replacedSoFar(x.year, cat, x.week)), sum: E.eur(planned + x.share) }), function (m) {
              m.querySelector("[data-act=x]").onclick = closeModal;
              m.querySelectorAll("[data-how]").forEach(function (bb) { bb.onclick = function () { closeModal(); finish(bb.dataset.how); }; });
            });
            return;
          }
          set.sharedLog[x.e.id] = a; changed();
        };
      });
    });
    var ah = $main.querySelector("#allHad"); if (ah) ah.onclick = function () { maybe.forEach(function (x) { set.sharedLog[x.e.id] = "had"; }); changed(); toast("Отмечено"); };
    $main.querySelectorAll("li[data-gap]").forEach(function (li) {
      var g = gaps.find(function (q) { return q.key === li.dataset.gap; });
      li.querySelectorAll("[data-ga]").forEach(function (b) {
        b.onclick = function () {
          if (b.dataset.ga === "add") {
            var cat = (set.coverage && set.coverage[g.kind] && set.coverage[g.kind][0]) || defaultCat();
            addToCell(g.year, cat, (g.month - 1) * 5 + 4, String(rnd(g.gap) / 100), "общие сверх плана");
            toast("Довписала " + E.eur(rnd(g.gap), { dec: 0 }) + " в «" + catName(cat) + "»");
          }
          set.sharedLog[g.key] = b.dataset.ga; changed();
        };
      });
    });
  };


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
    out.share = tpl("<details class='an-lr'><summary><span class='an-lrt'><b>Таблица по месяцам</b><small>твоя доля, € · {y}</small></span><span class='an-car' aria-hidden='true'>▾</span></summary><div class='tbl-wrap tbl-scroll'><table class='t'><thead><tr><th>Категория</th>{!ths}<th class='n'>Год</th></tr></thead><tbody>{!rows}<tr class='total'><td>Итого</td>{!tot}<td class='n'>{t}</td></tr></tbody></table></div></details>", {
      y: y, ths: ths, rows: rows, tot: colTot.map(function (v) { return td(E.fmt(rnd(v))); }).join(""), t: E.fmt(rnd(colTot.reduce(function (a, b) { return a + b; }, 0))) });
    return out;
  }
  // что стоит проверить на экране «Общие траты в личном плане» — одно и то же для счётчика в «Мы» и для строки на самом экране
  function tologDefM() { return Math.max(0, Number(E.todayISO().slice(5, 7)) - 2); } // последний полный месяц
  function usPlanIssueParts() {
    var nowM = tologDefM(), tcr = tologCatRows(E.todayISO().slice(0, 4), nowM), o = logOpts(), calc = sharedForCalc();
    var over = tcr.rows.filter(function (x) { return !x.skip && x.pids.length && x.share - x.plan >= 500; });
    var noPlan = tcr.rows.filter(function (x) { return !x.skip && !x.plan && x.share >= 1000 && x.key !== "Прочее"; });
    var fresh = S.toLog(state, calc, o).filter(function (x) { return !x.maybe; }).length, cg = S.coverageGaps(state, calc, o).length;
    var ug = (utilitiesCard().gaps || []).map(function (g) { return g.m; });
    var IN = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];
    var parts = [], mIn = IN[nowM];
    if (fresh) parts.push({ t: fresh + " " + plural(fresh, "трата не в плане", "траты не в плане", "трат не в плане"), a: "tlc-fresh" });
    if (cg) parts.push({ t: "еда или развлечения выше плана: " + cg + " " + plural(cg, "месяц", "месяца", "месяцев"), a: "tlc-gaps" });
    if (over.length) parts.push({ t: over.map(function (x) { return x.c.toLowerCase(); }).join(", ") + " — выше плана в " + mIn, a: "tlc-cats" });
    if (noPlan.length) parts.push({ t: noPlan.map(function (x) { return x.c.toLowerCase(); }).join(", ") + " — нет строки в плане", a: "tlc-cats" });
    // месяцы не перечисляем: они в таблице и в кнопках «Довписать…» прямо в блоке
    if (ug.length) parts.push({ t: "коммуналка: " + ug.length + " " + plural(ug.length, "месяц", "месяца", "месяцев") + " выше плана", a: "tlc-util" });
    return { n: parts.length, parts: parts, cats: !!(over.length || noPlan.length), util: !!ug.length };
  }
  function usPlanIssues() { return usPlanIssueParts().n; }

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
    var V = window.AnV4, fit = V.fit(), AW = fit.AW, AK = fit.AK, f1 = V.f1, prevY = String(Number(y) - 1), today = E.todayISO(), curY = today.slice(0, 4) === y;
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
    var dips = [], upsA = []; for (i = 1; i <= lastF; i++) if (capArr[i] !== null && capArr[i - 1] !== null) { if (capArr[i] < capArr[i - 1]) dips.push(i); else if (capArr[i] > capArr[i - 1]) upsA.push({ i: i, d: capArr[i] - capArr[i - 1] }); }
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
      dips.forEach(function (k) { g += "<circle cx='" + f1(X(k)) + "' cy='" + f1(Y(capArr[k])) + "' r='4' class='an-dip'/>"; }); // esc-ok: SVG из чисел
      rises.forEach(function (k) { g += "<circle cx='" + f1(X(k)) + "' cy='" + f1(Y(capArr[k])) + "' r='4' class='an-rise'/>"; }); // esc-ok: SVG из чисел
      g += V.axT(X(pts[0].i), Y(pts[0].v) - 9, V.kLbl(pts[0].v), "start");
      if (lastF >= 0) g += "<circle cx='" + f1(X(lastF)) + "' cy='" + f1(Y(capArr[lastF])) + "' r='4' class='an-now'/>" + V.axT(X(lastF), Y(capArr[lastF]) - 10, V.kLbl(capArr[lastF]), lastF > 9 ? "end" : "middle", true); // esc-ok: SVG из чисел, axT экранирует
      for (var k = 0; k < 12; k++) g += V.axT(X(k), 136, E.MONTHS[k].charAt(0), "middle"); // esc-ok: axT экранирует
      pts.forEach(function (p) { g += "<g class='an-pt'><title>" + esc(V.capF(E.MONTHS[p.i]) + ": " + (both ? "капитал вместе " : "капитал ") + eur(rnd(p.v)) + (p.i > lastF ? " по плану" : "")) + "</title><circle cx='" + f1(X(p.i)) + "' cy='" + f1(Y(p.v)) + "' r='3' fill='transparent'/></g>"; }); // esc-ok: SVG из чисел и esc()
      return "<svg viewBox='0 0 " + AW + " 140' width='100%' height='" + Math.round(140 * AK) + "' role='img' aria-label='Капитал по месяцам'>" + g + "</svg>"; // esc-ok: SVG собран выше
    }
    var inc = tot("income"), out = tot("total"), savedT = inc - out;
    var sharedY = 0; spendEx.forEach(function (e) { if (e.date.slice(0, 4) === y) sharedY += toE(e); });
    var capNoteTxt = (rises.length ? "Сильнее всего рос в " + V.andList(rises.map(V.MPREP)) + ". " : "") + (dips.length ? "Проседал в " + V.andList(dips.map(V.MPREP)) + ". " : "") + (curY && lastF >= 0 && lastF < 11 ? V.capF(E.MONTHS[lastF + 1]) + (lastF + 1 < 11 ? " — декабрь" : "") + " по плану." : "");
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
    var lead1 = capMe === null ? "" : (both ? "Капитал вместе " : "Капитал ") + (curY ? (dcap >= 0 ? "к концу года вырастет на " : "к концу года уменьшится на ") : (dcap >= 0 ? "за год вырос на " : "за год уменьшился на ")) + eur(rnd(Math.abs(dcap))) + (curY ? ", если всё пойдёт по плану." : ".");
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
    var note2 = (medP ? "Пунктир — обычный месяц " + prevY + ", около " + eur(rnd(medP)) + ". " : "") + (curY ? V.capF(E.MONTHS[nowIdx]) + " ещё идёт." : "");
    var b2 = !hasY ? "" : "<h3>Общие траты по месяцам</h3>" + spendBars() + (note2 ? tpl("<p class='an-note'>{t}</p>", { t: note2 }) : ""); // esc-ok: SVG из чисел
    if (b2 && both) {
      // как семья: общие целиком + личное на жизнь сверх своей доли в общих, в среднем за закончившиеся месяцы
      var fm = Math.max(1, Math.min(12, nowIdx)), shT = 0, shMe = 0;
      spendEx.forEach(function (e) { if (e.date.slice(0, 4) !== y || Number(e.date.slice(5, 7)) > fm) return; shT += toE(e); shMe += S.toEur(e.share, e.currency, e.date, state.settings); });
      var liv = function (src) { var t = 0; for (var m = 0; m < fm; m++) t += src.months[m].living || 0; return t / fm; };
      var oMe = liv(mine) - shMe / fm, oTh = liv(theirs) - (shT - shMe) / fm;
      var kv = function (l, v, c) { return tpl("<div class='kv{c}'><span>{l}</span><b class='num'>{v}</b></div>", { c: c ? " " + c : "", l: l, v: eur(rnd(v)) }); };
      b2 += tpl("<details class='an-lr'><summary><span class='an-lrt'><b>Как семья, в месяц</b><small>общие целиком и личное сверх своей доли · {p}</small></span><span class='an-car' aria-hidden='true'>▾</span></summary>{!rows}</details>", {
        p: fm === 12 ? "весь год" : "янв–" + E.MONTHS_SHORT[fm - 1], rows: kv("Общие траты", shT / fm) + kv(meName + " сверх общих", oMe) + kv(pName + " сверх общих", oTh) + kv("Итого как семья", shT / fm + oMe + oTh, "ut-total") });
    }
    var out2 = chap("sp", "Сколько тратим вдвоём?", lead2, b2);

    // ---- 3. на что уходят общие деньги ----
    var per = ui.usCatPer === "month" ? "month" : "year", cm = curY ? nowIdx : 11, md = today.slice(5);
    var inPer = function (d, yy) { if (d.slice(0, 4) !== yy) return false; if (per === "month") return Number(d.slice(5, 7)) - 1 === cm; return !curY || d.slice(5) <= md; };
    var byCat = {}, prevCat = {}, catTot = 0;
    spendEx.forEach(function (e) { var v; if (inPer(e.date, y)) { v = toE(e); byCat[catKey(e)] = (byCat[catKey(e)] || 0) + v; catTot += v; } else if (inPer(e.date, prevY)) prevCat[catKey(e)] = (prevCat[catKey(e)] || 0) + toE(e); });
    var cats2 = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; }), mxC = byCat[cats2[0]] || 1;
    var trOf = function (c) { var v = byCat[c], pv = prevCat[c]; return pv ? (v > pv * 1.15 ? "↑" : v < pv * 0.85 ? "↓" : "") : ""; };
    var cRow = function (c) {
      var tr = trOf(c);
      return tpl("<div class='uc-row'><span class='uc-n'>{!ic}<span>{n}</span></span><span class='uc-v'>{v}</span><span class='uc-tr {c}'>{tr}<span class='vh'>{srt}</span></span><span class='uc-track'><i style='width:{w}%'></i></span></div>", {
        ic: catIcon(c), n: catLabel(c), v: eur(rnd(byCat[c])), c: tr === "↑" ? "up" : tr ? "down" : "", tr: tr, w: Math.max(3, Math.round(byCat[c] / mxC * 100)), srt: tr ? (tr === "↑" ? " больше, чем в " : " меньше, чем в ") + prevY : "" });
    };
    var ups = cats2.slice(0, 6).filter(function (c) { return trOf(c) === "↑"; }).map(function (c) { return catLabel(c).toLowerCase(); });
    var lead3 = cats2.length ? "Больше всего — на " + catLabel(cats2[0]).toLowerCase() + "." + (ups.length ? " Больше, чем в " + prevY + ": " + V.andList(ups) + "." : "") : "";
    var b3 = "";
    if (hasY) {
      b3 = tpl("<div class='ut-hh'><h3>По категориям</h3><span class='an-seg'><button type='button' data-ucp='month' class='{a}'>Месяц</button><button type='button' data-ucp='year' class='{b}'>Год</button></span></div><p class='an-note an-note0'>{p} · всего {t} · обе доли</p>", {
        a: per === "month" ? "on" : "", b: per === "year" ? "on" : "", p: per === "month" ? V.capF(E.MONTHS[cm]) + (curY ? ", пока идёт" : "") : (curY ? "С начала года" : "За " + y), t: eur(rnd(catTot)) });
      b3 += cats2.length ? "<div class='ut-cats'>" + cats2.slice(0, 6).map(cRow).join("") + "</div>" + (cats2.length > 6 ? tpl("<details class='ut-more'><summary>Ещё {n}</summary><div class='ut-cats'>{!r}</div></details>", { n: cats2.length - 6 + " " + plural(cats2.length - 6, "категория", "категории", "категорий"), r: cats2.slice(6).map(cRow).join("") }) : "") : "<p class='muted'>За этот период общих трат нет.</p>"; // esc-ok: строки собраны через tpl()
      // твоя доля по категориям — за тот же период, одной строкой; таблица по месяцам — свёрнута
      var shc = sharedForCalc(), byShare = {};
      (shc.expenses || []).forEach(function (e) { if (e.kind === "settlement" || e.kind === "refund" || !inPer(String(e.date), y)) return; var c = e.kind === "batch" && !e.cat ? "Сводные суммы" : S.catOf(e, shc.learned); byShare[c] = (byShare[c] || 0) + S.toEur(e.share, e.currency, e.date, state.settings); });
      var shr = Object.keys(byShare).filter(function (c) { return byShare[c] >= 100; }).sort(function (a, b) { return byShare[b] - byShare[a]; });
      var tb = usTables(y);
      b3 += hr + tpl("<h3>Твоя доля по категориям</h3><p class='an-note an-note0'>то, что из общих трат приходится на тебя</p>{!rows}{!tbl}", { tbl: tb.share, rows: shr.length ? shr.slice(0, 5).map(function (c) { return tpl("<div class='kv'><span>{n}</span><b class='num'>{v}</b></div>", { n: catLabel(c), v: eur(rnd(byShare[c])) }); }).join("") : "<p class='an-note'>За этот период твоей доли нет.</p>" });
    }
    var out3 = chap("na", "На что уходят общие деньги?", lead3, b3);

    // ---- 4. расчёты между нами ----
    var out4 = "";
    if (sh) {
      var balV = S.balance(sh.expenses).EUR || 0;
      var sets = sh.expenses.filter(function (e) { return e.kind === "settlement"; }).map(function (e) { return e.date; }).sort(), lastS = sets.length ? sets[sets.length - 1] : null;
      var after = spendEx.filter(function (e) { return (!lastS || e.date > lastS) && e.date <= today; }).map(function (e) { return e.date; }).sort();
      var days = after.length ? Math.round((new Date(today + "T12:00:00") - new Date(after[0] + "T12:00:00")) / 864e5) : 0;
      var lead4 = Math.abs(balV) < 100 ? "Вы в расчёте." : days > 0 ? "Долг копится уже " + days + " " + plural(days, "день", "дня", "дней") + "." : "";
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
      out4 = chap("rs", "Расчёты между нами", lead4, b4);
    }

    // «Общие траты есть в плане?» здесь не повторяем — это экран «Общие траты в личном плане»
    var out5 = "";

    // ---- 6. выводы про нас: по одному — что получилось, что улучшить, шаг ----
    var out6 = "";
    if (sh) {
      var tres = window.BudgetInsights.together(sh.expenses, { today: today, learned: sh.learned, partnerName: pName, toLog: toLogCount(), toEur: toE });
      if (both) {
        var cc = { h: "Капитал вместе за " + y + ": " + eur(rnd(dcap), { plus: true }), p: meName + " " + eur(rnd(mine.total.dcap || 0), { plus: true }) + ", " + pName + " " + eur(rnd(theirs.total.dcap || 0), { plus: true }) };
        if (dcap >= 0) tres.good = [cc].concat(tres.good); else tres.improve = [cc].concat(tres.improve);
      }
      // без повторов: долг, траты в месяц, кто платил и сверка с планом — уже в главах выше
      var SKIP = { bal: 1, total: 1, payer: 1, tolog: 1, neutral: 1 }, keep = function (c) { return !SKIP[c.id]; };
      var gd = tres.good.filter(keep), im = tres.improve.filter(keep), nx = im.filter(function (c) { return c.next; })[0];
      var items = [];
      if (gd[0]) items.push(["✅", gd[0]]);
      if (im[0]) items.push(["💡", im[0]]);
      if (nx) items.push(["👉", { h: nx.next }]);
      if (items.length) out6 = chap("vy", "Выводы про нас", "", items.map(function (it) {
        var c = it[1];
        return tpl("<div class='ut-cl'><span class='ut-ce' aria-hidden='true'>{e}</span><div><b>{h}</b>{!p}{!act}</div></div>", { e: it[0], h: c.h, p: c.p ? tpl("<small>{p}</small>", { p: c.p }) : "",
          act: c.act ? tpl("<button type='button' class='linkish ut-act' data-iact='{a}'>{l} ›</button>", { a: c.act, l: c.actLabel || "Открыть" }) : "" });
      }).join(""));
    }
    html += out1 + out2 + out3 + out4 + out5 + out6;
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
    var html = tpl("<div class='m-body ob'><h2>Из чего складывается {v}</h2><p class='small muted' style='margin:2px 0 12px'>В обращении на {wk} — деньги на картах и в наличке, без накоплений.</p>", { v: eur(rnd(r.base[w]), { dec: 0 }), wk: shortWeek(y, w) });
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
      var titles = { income: "Доходы по плану", spend: "Расходы по плану", savings: "Переводы в накопления" };
      html += tpl("<p class='small muted' style='margin:14px 0 6px'>С тех пор по плану{p}</p>", { p: from === w ? " (" + shortWeek(y, w) + ")" : ": " + shortWeek(y, from) + " — " + shortWeek(y, w) });
      ["income", "spend", "savings"].forEach(function (g) {
        var list = (groups[g] || []).sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
        if (!list.length) return;
        var tot = list.reduce(function (t, x) { return t + x.v; }, 0); // все строки, без «остальное (N)»
        html += tpl("<details class='ob-sec ob-det'><summary class='ob-row head'><span>{t}</span><b class='{c}'>{v}</b></summary>{!rows}</details>", { t: titles[g] + " · " + list.length, v: eur(tot, { plus: true }), c: tot > 0 ? "pos" : "", rows: list.map(function (x) { return obRow("sub", x.n, eur(x.v, { plus: true })); }).join("") });
      });
    }
    html += tpl("<div class='ob-row total'><span>В обращении на {wk}</span><b>{v}</b></div>", { wk: shortWeek(y, w), v: eur(r.base[w]) }) +
      (r.fact[w] === null ? "<p class='small muted' style='margin:10px 0 0'>Это расчёт: сверка покажет, сколько на самом деле.</p>" : "") + "</div>" +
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
  routes.other = function () {
    if (!sh || RO()) { location.hash = "#shared"; return; }
    var y = E.todayISO().slice(0, 4), all = ui.otherAll, list = otherToSort(all ? null : y), older = all ? 0 : otherToSort(null).length - list.length;
    var top = topSharedCats(6), partner = partnerName();
    // v4: список; нужное — перенести в категорию, остальное одной кнопкой оставить в «Прочем»
    var html = "<div class='tl-head'><h1>Разобрать «Прочее»</h1><p class='an-lead'>Траты, которые я не узнала по названию. Перенеси нужные в категорию — остальные можно оставить в «Прочем».</p></div>";
    var trN = list.filter(function (e) { return S.looksLikeTransfer(e.desc, spaceNames()); }).length;
    // похожие на переводы: что это и какие именно — раскрывается, подтверждение одной кнопкой
    var trL = list.filter(function (e) { return S.looksLikeTransfer(e.desc, spaceNames()); });
    if (trL.length > 1) html += tpl("<div class='an-sh oth-tr'><details class='an-lr'><summary><span class='an-lrt'><b>{n} {w} похожи на переводы между вами</b><small>деньги, которые вы перекинули друг другу, — не расходы</small></span><span class='an-car' aria-hidden='true'>▾</span></summary>" +
      "<ul class='oth-trl'>{!li}</ul><p class='an-note an-note0'>Сними галочку с тех, что не переводы. Отмеченные уйдут из расходов, а долг между вами останется верным.</p><button type='button' class='btn ut-settle-btn' id='othAllTr'>Это переводы · {n}</button></details></div>", {
        n: trL.length, w: plural(trL.length, "трата", "траты", "трат"),
        li: trL.map(function (e) { return tpl("<li><label class='oth-trc'><input type='checkbox' data-trid='{id}' checked><span>{d}</span><b class='num'>{v}</b></label></li>", { id: e.id, d: (e.desc || "без описания") + " · " + Number(e.date.slice(8, 10)) + " " + E.MONTHS_SHORT[Number(e.date.slice(5, 7)) - 1], v: E.fmt(e.cost, { cur: e.currency === "EUR" ? "€" : e.currency }) }); }).join("") });
    if (!list.length) html += tpl("<p class='tl-ok'>✓ {t}</p>", { t: all ? "В «Прочем» ничего не осталось." : "За " + y + " всё разобрано." });
    else html += tpl("<div class='an-sh oth-sh'><ul class='oth-list2'>{!li}</ul></div>{!more}<button type='button' class='btn oth-keepall' id='othKeepAll'>Остальное оставить в «Прочем»</button>", {
      more: list.length > 60 ? "<p class='an-note oth-older'>Показаны первые 60 — разберёшь их, появятся следующие.</p>" : "",
      li: list.slice(0, 60).map(function (e) {
        var tr = S.looksLikeTransfer(e.desc, spaceNames());
        return tpl("<li class='oth-r'><span class='oth-m'><b>{desc}</b><small>{date} · {who} · {cost}{tr}</small></span><button type='button' class='oth-mv' data-oid='{id}'>В категорию</button></li>", {
          id: e.id, desc: e.desc || "без описания", cost: E.fmt(e.cost, { cur: e.currency === "EUR" ? "€" : e.currency }),
          date: Number(e.date.slice(8, 10)) + " " + E.MONTHS_SHORT[Number(e.date.slice(5, 7)) - 1], who: e.paidByMe ? "ты" : partner, tr: tr ? " · похоже на перевод" : "" });
      }).join("") });
    var nSeen = Object.keys(state.settings.otherSeen || {}).length;
    if (nSeen) html += tpl("<button type='button' class='linkish oth-older' id='othSeen'>Оставленные в «Прочем»: {n} · вернуть в список</button>", { n: nSeen });
    if (older) html += tpl("<button type='button' class='linkish oth-older' id='othAll'>Показать и старые · {n} ›</button>", { n: older });
    $main.innerHTML = html;
    var ob = $main.querySelector("#othAll"); if (ob) ob.onclick = function () { ui.otherAll = true; render(); };
    // выбрать категорию: сохраняем у вас обеих и запоминаем для похожих
    function setCat(e, c) { setSharedCat(e, c); render(); }
    function setTransfer(e) {
      var prev = e.kind; e.kind = "refund";
      Store.updateShared(e.id, { kind: "refund" }).catch(function (err) { toast("Не сохранилось: " + err.message); });
      render();
      pushUndo({ label: "«" + e.desc + "» — перевод между вами, в расходы не идёт", revert: function () { e.kind = prev; return Store.updateShared(e.id, { kind: prev }); } });
    }
    // трату берём заново в момент нажатия: общие траты могли перезагрузиться из облака, и старая копия уже не на экране
    $main.querySelectorAll("[data-oid]").forEach(function (btn) {
      btn.onclick = function () {
        var e = sh.expenses.find(function (x) { return x.id === btn.dataset.oid; });
        if (!e) return;
        var rest = sharedCats().filter(function (c) { return top.indexOf(c) < 0 && c !== "Прочее"; });
        var chip = function (c) { return tpl("<button type='button' class='chip' data-pc='{c}'>{l}</button>", { c: c, l: catLabel(c) }); };
        modal(tpl("<div class='m-body'><h2>{d}</h2><p class='muted' style='margin:2px 0 14px'>{date} · {cost}</p><div class='oth-cats'>{!top}</div>{!rest}" +
          "<div class='oth-sec2'><button type='button' class='linkish' data-tr='1'>Это перевод между нами</button></div></div>" +
          "<div class='m-foot'><button class='btn ghost' data-act='x'>Отмена</button></div>", {
            d: e.desc || "без описания", date: dayGen(e.date), cost: E.fmt(e.cost, { cur: e.currency === "EUR" ? "€" : e.currency }), top: top.map(chip).join(""),
            rest: rest.length ? tpl("<details class='oth-all'><summary>Все категории</summary><div class='oth-cats'>{!c}</div></details>", { c: rest.map(chip).join("") }) : "" }), function (m) {
          m.querySelector("[data-act=x]").onclick = closeModal;
          m.querySelectorAll("[data-pc]").forEach(function (b) { b.onclick = function () { closeModal(); setCat(e, b.dataset.pc); }; });
          m.querySelector("[data-tr]").onclick = function () { closeModal(); setTransfer(e); };
        });
      };
    });
    var ka = $main.querySelector("#othKeepAll");
    if (ka) ka.onclick = function () {
      var ids = list.slice(0, 60).map(function (e) { return e.id; }), seen = state.settings.otherSeen = state.settings.otherSeen || {};
      ids.forEach(function (id) { seen[id] = 1; });
      changed(false, ids.length + " " + plural(ids.length, "трата осталась", "траты остались", "трат осталось") + " в «Прочем»");
    };
    var sv = $main.querySelector("#othSeen"); if (sv) sv.onclick = function () { state.settings.otherSeen = {}; changed(false, "Вернула в список"); };
    var allTr = $main.querySelector("#othAllTr");
    if (allTr) $main.querySelectorAll("[data-trid]").forEach(function (c) { c.onchange = function () { var k = $main.querySelectorAll("[data-trid]:checked").length; allTr.textContent = "Это переводы · " + k; allTr.disabled = !k; }; });
    if (allTr) allTr.onclick = function () {
      // только отмеченные галочкой
      var ids = [].slice.call($main.querySelectorAll("[data-trid]:checked")).map(function (c) { return c.dataset.trid; }), prev = {};
      if (!ids.length) return;
      ids.forEach(function (id) { var e = sh.expenses.find(function (x) { return x.id === id; }); if (!e) return; prev[id] = e.kind; e.kind = "refund"; Store.updateShared(id, { kind: "refund" }).catch(function (err) { toast("Не сохранилось: " + err.message); }); });
      render();
      pushUndo({ label: ids.length + " " + plural(ids.length, "трата отмечена", "траты отмечены", "трат отмечено") + " как переводы между вами", revert: function () {
        return Promise.all(ids.map(function (id) { var e = sh.expenses.find(function (x) { return x.id === id; }); if (e) e.kind = prev[id] || "expense"; return Store.updateShared(id, { kind: prev[id] || "expense" }); }));
      } });
    };
  };

  function catPicker(current, onPick) {
    var list = sharedCats();
    modal(tpl("<div class='m-body'><h2>Категория</h2><div class='chips cat-grid'>{!chips}<button class='chip add' data-pc-new='1'>+ своя категория</button></div></div><div class='m-foot'><button class='btn ghost' data-act='x'>Отмена</button></div>", {
      chips: list.map(function (c) { return tpl("<button class='chip{on}' data-pc='{c}'>{l}</button>", { on: c === current ? " on" : "", c: c, l: catLabel(c) }); }).join("") }), function (m) {
      m.querySelector("[data-act=x]").onclick = closeModal;
      m.querySelectorAll("[data-pc]").forEach(function (b) { b.onclick = function () { closeModal(); onPick(b.dataset.pc); }; });
      m.querySelector("[data-pc-new]").onclick = function () {
        var n = (prompt("Название новой категории общих трат (например, «Животные»)") || "").trim();
        if (!n) return;
        sh.space.settings.customCats = (sh.space.settings.customCats || []).concat([n]);
        Store.saveSpaceSettings(sh.space.id, sh.space.settings).catch(function () {});
        closeModal(); onPick(n);
      };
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
    var html = sideNote + invite + tpl("<div class='card us-bal'><div class='ub-tx'><div class='small muted'>{who}</div><div class='ub-sum num'>{s0}<span class='c'>{s1}</span></div>{!more}</div>{!btn}</div>", {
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
    var nowM = Number(E.todayISO().slice(5, 7)) - 1, tl = toLogCount();
    // всё, что показывает экран «Общие траты и твой план»: траты не в плане, строки выше плана или без плана, коммуналка
    var nIssAll = RO() ? 0 : usPlanIssues();
    if (nIssAll) {
      // кнопка перехода — без подробностей: они на самом экране
      var nIss = nIssAll;
      html += tpl("<a class='us-plan' href='#tolog'><span><b>Сверить с личным планом</b><span class='small muted'>{n} {w} проверить</span></span><span class='arr'>›</span></a>", { n: nIss, w: plural(nIss, "пункт стоит", "пункта стоит", "пунктов стоит") });
    }
    // вход на экран сравнения есть всегда, даже когда всё учтено
    else if (!RO()) html += "<a class='us-plan us-plan-ok' href='#tolog'><span><b>Сверить с личным планом</b><span class='small muted'>всё заметное уже учтено ✓</span></span><span class='arr'>›</span></a>";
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

    html += "<div class='us-foot small'><button class='linkish' id='shWhy'>Как считаются общие траты</button> · <button class='linkish' id='shExport'>Скачать CSV</button> · <label class='linkish'>Импорт из Splitwise<input type='file' id='swFile' accept='.csv,text/csv' hidden></label></div>";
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
          pushUndo({ label: "«" + e.desc + "» → " + c + ". Похожие траты буду относить сюда же", revert: function () {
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
        pushUndo({ label: to === "refund" ? "«" + e.desc + "» — перевод между вами, в расходы не идёт" : "«" + e.desc + "» снова трата", revert: function () { e.kind = prev; return Store.updateShared(e.id, { kind: prev }); } });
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
        "<label class='f'>Кто переводит<select id='stW'>{!who}</select></label>{!curSel}<label class='f'>Сумма, <span id='stSign'>{sign}</span><input type='text' id='stA' value='{sum}' autofocus></label>" +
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
  function expenseSheet(existing, pre) {
    var partner = sh.partner ? sh.partner.name : "Партнёр", meName = sh.me.name;
    var o = function (v, l, sel) { return tpl("<option value='{v}'{!s}>{l}</option>", { v: v, l: l, s: sel ? " selected" : "" }); };
    var d = existing ? {
      desc: existing.desc, cost: existing.cost, currency: existing.currency, cat: existing.cat || (existing.kind === "batch" ? "Сводные суммы" : S.catOf(existing, sh.learned)),
      date: existing.date, method: existing.method || "card", note: existing.note || "", paidByMe: existing.paidByMe, kind: existing.kind,
      mode: existing.split ? existing.split.mode : (existing.share * 2 === existing.cost || Math.abs(existing.share * 2 - existing.cost) <= 1 ? "equal" : "exact"),
      values: existing.split ? existing.split.values : { me: existing.share, partner: existing.cost - existing.share },
    } : Object.assign({ desc: "", cost: 0, currency: "EUR", cat: "Продукты", date: E.todayISO(), method: "card", note: "", paidByMe: true, kind: "expense", mode: "equal", values: {} }, pre || {});
    var catTouched = !!existing || !!(pre && pre.cat), pane = "main";
    function money(c) { return E.fmt(c, { cur: d.currency === "EUR" ? "€" : d.currency, dec: 2 }); }
    function split() {
      if (d.mode === "full") return { me: d.paidByMe ? 0 : d.cost, partner: d.paidByMe ? d.cost : 0, error: null };
      return S.computeSplit(d.cost, d.mode, d.values);
    }
    function summary() {
      var sp = split(), payer = d.paidByMe ? "я" : partner;
      if (d.mode === "equal") return "Платил(а) " + payer + ", поровну";
      if (d.mode === "full") return d.paidByMe ? "Платила я, всё на " + partner : "Платила " + partner + ", всё на мне";
      var names = { exact: "точными суммами", percent: "по процентам", shares: "по долям", adjust: "с поправкой" };
      return "Платил(а) " + payer + ", " + names[d.mode] + (sp.error ? " ⚠" : "");
    }
    function owesLine(paidByMe, mode) {
      var c = d.cost || 0, sp = mode === "full" ? { me: paidByMe ? 0 : c, partner: paidByMe ? c : 0 } : S.computeSplit(c, "equal");
      return paidByMe ? tpl("<span class='pos'>{p} должна тебе {v}</span>", { p: partner, v: money(sp.partner) }) : tpl("<span class='neg'>Ты должна {p} {v}</span>", { p: nameDative(partner), v: money(sp.me) });
    }
    function draw() {
      var html;
      if (pane === "main") {
        html = tpl("<div class='sheet-head'><button class='btn ghost' data-act='cancel'>Отмена</button><b>{title}</b><button class='btn ghost save' data-act='save'>Сохранить</button></div>" +
          "<div class='m-body sheet-body'><div class='with'>С тобой: <span class='chip on'>{p}</span></div>" +
          "<label class='big-field'><span class='ic'>✎</span><input id='exDesc' placeholder='Описание' value='{desc}' autocomplete='off'></label>" +
          "<label class='big-field amount'><select id='exCur' aria-label='Валюта'>{!cur}</select><input id='exCost' inputmode='decimal' placeholder='0,00' value='{cost}'></label>" +
          "<div class='center'><button class='btn split-pill' data-act='split'>{sum}</button></div>" +
          "<div class='sheet-meta'><label class='f'>Дата<input type='date' id='exDate' value='{date}' max='{today}'></label><label class='f'>Категория<select id='exCat'>{!cats}</select></label>" +
          "<label class='f'>Способ<select id='exMethod'>{!meth}</select></label><label class='f' style='grid-column:1/-1'>Заметка<input id='exNote' value='{note}' placeholder='необязательно'></label></div>{!ed}</div>", {
            title: existing ? "Трата" : "Новая трата", p: partner, desc: d.desc, cost: d.cost ? String(d.cost / 100).replace(".", ",") : "", sum: summary(), date: d.date, today: E.todayISO(), note: d.note,
            cur: ["EUR", "RUB", "USD", "GEL"].map(function (c) { return tpl("<option{!s}>{c}</option>", { s: c === d.currency ? " selected" : "", c: c }); }).join(""),
            cats: sharedCats().map(function (c) { return o(c, catLabel(c), c === d.cat); }).join(""),
            meth: o("card", "карта", d.method !== "cash") + o("cash", "наличные", d.method === "cash"),
            ed: existing ? tpl("<div class='row' style='margin-top:14px'><label class='row small'><input type='checkbox' id='exRefund'{!on}> это возврат долга — в расходы не пойдёт</label><span class='spacer'></span><button class='btn ghost danger' data-act='delete'>Удалить</button></div>", { on: d.kind === "refund" ? " checked" : "" }) : "" });
      } else if (pane === "quick") {
        var opts = [["me", "equal", "Платила я, поровну"], ["me", "full", "Платила я, всё на " + partner], ["partner", "equal", "Платила " + partner + ", поровну"], ["partner", "full", "Платила " + partner + ", всё на мне"]];
        html = tpl("<div class='sheet-head'><button class='btn ghost' data-act='back'>‹ Назад</button><b>Как делим?</b><span style='width:70px'></span></div><div class='sheet-body'>{!opts}<div class='center' style='padding:16px'><button class='btn' data-act='more'>Больше вариантов</button></div></div>", {
          opts: opts.map(function (x, i) {
            var on = (x[0] === "me") === d.paidByMe && d.mode === x[1];
            return tpl("<button class='opt{on}' data-q='{i}'><span><b>{t}</b><br>{!owes}</span>{!chk}</button>", { on: on ? " on" : "", i: i, t: x[2], owes: owesLine(x[0] === "me", x[1]), chk: on ? "<span class='check'>✓</span>" : "" });
          }).join("") });
        pane_opts = opts;
      } else {
        var modes = [["equal", "=", "Поровну"], ["exact", "1,23", "Точные суммы"], ["percent", "%", "Проценты"], ["shares", "▥", "Доли"], ["adjust", "+/−", "Поправка"]];
        var m = d.mode === "full" ? "exact" : d.mode;
        if (d.mode === "full") { d.mode = "exact"; d.values = { me: d.paidByMe ? 0 : d.cost, partner: d.paidByMe ? d.cost : 0 }; }
        var sp = split(), unit = { exact: "€", percent: "%", shares: "доли", adjust: "+ €" }[m];
        var hint = { equal: "Сумма делится пополам.", exact: "Укажи, сколько точно должен каждый.", percent: "Проценты в сумме — 100%.", shares: "Например, 2 ночи → 2 доли.", adjust: "Укажи, кто должен больше; остальное — поровну." }[m];
        function inVal(who) {
          var v = (d.values || {})[who];
          if (v === undefined || v === null || v === "") return "";
          return (m === "exact" || m === "adjust") ? String(v / 100).replace(".", ",") : String(v).replace(".", ",");
        }
        html = tpl("<div class='sheet-head'><button class='btn ghost' data-act='quick'>‹ Назад</button><b>Деление</b><button class='btn ghost save' data-act='done'>Готово</button></div><div class='sheet-body'>" +
          "<div class='row' style='justify-content:center;margin-bottom:12px'>Платил(а): <div class='seg'><button data-payer='me' class='{a}'>{me}</button><button data-payer='partner' class='{b}'>{p}</button></div></div>" +
          "<div class='modes'>{!modes}</div><p class='center small muted'><b>{mname}</b><br>{hint}</p>{!people}<div class='split-foot {err}'>{foot}</div></div>", {
            a: d.paidByMe ? "on" : "", b: !d.paidByMe ? "on" : "", me: meName, p: partner, mname: modes.find(function (x) { return x[0] === m; })[2], hint: hint,
            err: sp.error ? "neg" : "", foot: sp.error ? sp.error : "✓ " + money(d.cost) + " распределено",
            modes: modes.map(function (x) { return tpl("<button data-mode='{0}' class='{on}' title='{2}'>{1}</button>", { 0: x[0], 1: x[1], 2: x[2], on: x[0] === m ? "on" : "" }); }).join(""),
            people: [["me", meName], ["partner", partner]].map(function (p) {
              return tpl("<div class='person'><div><b>{n}</b><div class='small muted'>{v}</div></div>{!inp}</div>", { n: p[1], v: money(sp[p[0]]),
                inp: m === "equal" ? "" : tpl("<label class='row'>{plus}<input class='pv' data-who='{who}' inputmode='decimal' placeholder='0' value='{val}'><span class='small muted'>{unit}</span></label>", { plus: m === "adjust" ? "+" : "", who: p[0], val: inVal(p[0]), unit: unit }) });
            }).join("") });
      }
      modal(html, bind);
    }
    var pane_opts = null;
    function readMain(m) {
      if (!m.querySelector("#exDesc")) return true;
      d.desc = m.querySelector("#exDesc").value.trim();
      try { d.cost = E.exprCents(m.querySelector("#exCost").value) || 0; } catch (err) { toast("Ошибка в сумме"); return false; }
      d.currency = m.querySelector("#exCur").value; d.date = m.querySelector("#exDate").value; d.cat = m.querySelector("#exCat").value;
      d.method = m.querySelector("#exMethod").value; d.note = m.querySelector("#exNote").value.trim();
      var rf = m.querySelector("#exRefund"); if (rf) d.kind = rf.checked ? "refund" : (d.kind === "refund" ? "expense" : d.kind);
      return true;
    }
    function bind(m) {
      m.classList.add("sheet");
      var q = function (sel) { return m.querySelector(sel); };
      if (q("[data-act=cancel]")) q("[data-act=cancel]").onclick = closeModal;
      var desc = q("#exDesc");
      if (desc) {
        if (!existing) setTimeout(function () { desc.focus(); }, 40);
        desc.addEventListener("input", function () { if (!catTouched) q("#exCat").value = S.guessCategory(desc.value, null, sh.learned); });
        q("#exCat").addEventListener("change", function () { catTouched = true; });
        q("#exCost").addEventListener("input", function () { try { d.cost = E.exprCents(q("#exCost").value) || 0; q("[data-act=split]").textContent = summary(); } catch (err) {} });
      }
      if (q("[data-act=split]")) q("[data-act=split]").onclick = function () { if (!readMain(m)) return; pane = "quick"; draw(); };
      if (q("[data-act=back]")) q("[data-act=back]").onclick = function () { pane = "main"; draw(); };
      if (q("[data-act=quick]")) q("[data-act=quick]").onclick = function () { pane = "quick"; draw(); };
      if (q("[data-act=more]")) q("[data-act=more]").onclick = function () { pane = "more"; draw(); };
      m.querySelectorAll("[data-q]").forEach(function (b) {
        b.onclick = function () { var o = pane_opts[Number(b.dataset.q)]; d.paidByMe = o[0] === "me"; d.mode = o[1]; d.values = {}; pane = "main"; draw(); };
      });
      m.querySelectorAll("[data-payer]").forEach(function (b) { b.onclick = function () { d.paidByMe = b.dataset.payer === "me"; draw(); }; });
      m.querySelectorAll("[data-mode]").forEach(function (b) {
        b.onclick = function () {
          d.mode = b.dataset.mode;
          d.values = d.mode === "percent" ? { me: 50, partner: 50 } : d.mode === "shares" ? { me: 1, partner: 1 } : d.mode === "exact" ? { me: Math.round(d.cost / 2), partner: d.cost - Math.round(d.cost / 2) } : {};
          draw();
        };
      });
      m.querySelectorAll(".pv").forEach(function (inp) {
        inp.addEventListener("change", function () {
          var raw = inp.value.trim(), v;
          try { v = raw === "" ? 0 : E.evalExpr(raw); } catch (err) { toast("Ошибка: " + err.message); return; }
          d.values = d.values || {};
          d.values[inp.dataset.who] = (d.mode === "exact" || d.mode === "adjust") ? Math.round(v * 100) : v;
          // точные суммы: второй получает остаток автоматически, если его ещё не трогали
          if (d.mode === "exact") { var other = inp.dataset.who === "me" ? "partner" : "me"; if (!inp.dataset.both) d.values[other] = d.cost - d.values[inp.dataset.who]; }
          if (d.mode === "percent") { var o2 = inp.dataset.who === "me" ? "partner" : "me"; d.values[o2] = Math.round((100 - v) * 100) / 100; }
          draw();
        });
      });
      if (q("[data-act=done]")) q("[data-act=done]").onclick = function () {
        var sp = split(); if (sp.error) { toast(sp.error); return; }
        pane = "main"; draw();
      };
      if (q("[data-act=delete]")) q("[data-act=delete]").onclick = function () {
        askConfirm("Удалить «" + existing.desc + "» у обоих?", "Удалить", function () {
          var row = (sh.rows || []).find(function (r) { return r.id === existing.id; });
          closeModal(); Store.deleteShared(existing.id).then(loadShared).then(function () {
            render();
            if (row) pushUndo({ label: "Трата «" + existing.desc + "» удалена", revert: function () { return Store.insertShared([row]).then(loadShared); } });
          });
        });
      };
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
    draw();
  }

  function covRow(label, cov, k) { return tpl("<tr><td>{l}</td>{!cells}</tr>", { l: label, cells: cov.map(function (c) { return tpl("<td class='n'>{v}</td>", { v: c[k] ? E.fmt(rnd(c[k])) : "" }); }).join("") }); }

  // для других экранов — только это; остальное внутри модуля
  window.Us = { catIcon: catIcon, toLogCount: toLogCount, obrBreakdown: obrBreakdown, capBreakdown: capBreakdown, catLabel: catLabel, sharedCats: sharedCats, expenseSheet: expenseSheet };
})();
