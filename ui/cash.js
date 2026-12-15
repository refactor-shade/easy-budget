/* Easy Budget — экран «Наличка». */
(function () {
  "use strict";
  // ===== НАЛИЧКА =====
  function cashState() { state.cash = state.cash || { pockets: [], tx: [], sharedMap: {}, since: null, defaultPocket: null }; return state.cash; }
  function pocketName(id) { if (id === "bank") return "карта"; var p = (state.cash.pockets || []).find(function (x) { return x.id === id; }); return p ? p.name : "—"; }
  function pocketCur(id) { var p = (state.cash.pockets || []).find(function (x) { return x.id === id; }); return p && p.cur === "RUB" ? "₽" : p && p.cur === "USD" ? "$" : "€"; }
  // «Конверт 2 · 120 €» — в списках «откуда / куда»: номера конвертов никто не помнит, а остаток решает, откуда перекладывать
  function pocketLabel(id) {
    if (id === "bank") return "карта"; var v = K.balances(state.cash, cashLines())[id];
    return pocketName(id) + (v === undefined ? "" : " · " + E.fmt(v, { cur: pocketCur(id), dec: v % 100 ? 2 : 0 }));
  }
  // наличные траты из общих: свои — где платила я; в бюджете партнёра — где платила она (иначе её итог не сойдётся с её же пересчётом)
  // открыт бюджет того, с кем у меня общие траты
  function isPartnerView() { return !!(sh && sh.partner && view.who !== "me" && (view.who === sh.partner.userId || view.who === sh.partnerId)); }
  function cashLines() {
    var c = state.cash;
    if (!c || !c.since || !sh) return [];
    if (!RO()) return K.sharedLines(c, sh.expenses);
    // view.who — id аккаунта, а sh.partnerId — id участника общего пространства; сравниваем аккаунт партнёра
    if (!isPartnerView()) return [];
    return K.sharedLines(c, sh.expenses, true);
  }
  function cashToEur(cents, cur) { var fx = state.settings.fx || {}; return cur === "RUB" ? cents / (fx.RUB || state.settings.rate || 95) : cur === "USD" ? cents / (fx.USD || 1.08) : cents; }
  // until — сумма на конец этого дня; at — траты этого же дня, внесённые позже at (мс), не считаем (сверка 14 дек)
  function cashEurTotal(until, at) {
    var c = state.cash; if (!c || !c.pockets.length) return null;
    var keep = function (t) { return !until || t.date < until || (t.date === until && !(at && t.ts && t.ts > at)); };
    var b = until ? K.balances(Object.assign({}, c, { tx: (c.tx || []).filter(keep) }), cashLines().filter(keep)) : K.balances(c, cashLines()), t = 0;
    // только евро-карманы: рубли и доллары видны в своих плитках, в итог € не входят
    c.pockets.filter(function (p) { return !p.archived && (!p.cur || p.cur === "EUR"); }).forEach(function (p) { t += b[p.id] || 0; });
    return Math.round(t);
  }

  // «1 245» + «,50 €» — копейки и валюта мельче, как на Главной
  function splitSum(s) { var i = s.lastIndexOf(","); if (i < 0) i = s.search(/ ?[^\d\s ]+$/); return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i)]; }

  // Экран отвечает на один вопрос — сколько наличных и где. Записать — через «+»; то, что ждёт решения, — одной строкой (14 дек)
  routes.cash = function () {
    var c = cashState(), ro = RO();
    var html = "<div class='page-head cash-head'><h1>Наличка</h1></div>";
    if (!c.pockets.length) {
      if (ro) { $main.innerHTML = html + "<p class='empty'>Учёт налички ещё не начат.</p>"; return; }
      html += "<section class='card cash-setup'><h2>С чего начнём</h2><p class='muted'>Назови кошелёк и конверты и впиши, сколько в них сейчас. Потом можно добавить ещё.</p><form id='cashSetup'>" +
        [["Кошелёк", ""], ["Конверт 1", ""], ["Конверт 2", ""]].map(function (x, i) { return tpl("<div class='cash-row'><input name='n{i}' value='{v}' placeholder='Название' aria-label='Название'><input name='v{i}' inputmode='decimal' placeholder='0 €' aria-label='Сколько сейчас'></div>", { i: i, v: x[0] }); }).join("") +
        "<div id='moreRows'></div><button type='button' class='linkish cash-addrow' id='addRow'>+ ещё один</button><button class='btn primary cash-start' type='submit'>Начать учёт</button></form>" +
        "<p class='small muted cash-setup-note'>Наличные траты из «Мы», где платила ты, потом попадут сюда сами.</p></section>";
      $main.innerHTML = html;
      var n = 3;
      $main.querySelector("#addRow").onclick = function () { $main.querySelector("#moreRows").insertAdjacentHTML("beforeend", tpl("<div class='cash-row'><input name='n{n}' placeholder='Название' aria-label='Название'><input name='v{n}' inputmode='decimal' placeholder='0 €' aria-label='Сколько сейчас'></div>", { n: n })); n++; };
      $main.querySelector("#cashSetup").onsubmit = function (e) {
        e.preventDefault();
        var f = e.target, list = [];
        for (var i = 0; i < n; i++) {
          var nm = f["n" + i] && f["n" + i].value.trim(); if (!nm) continue;
          var v = 0; try { v = E.exprCents(f["v" + i].value || "0") || 0; } catch (err) { toast(nm + ": " + err.message); return; }
          list.push({ id: E.uid("p"), name: nm, cur: "EUR", start: v, sort: list.length + 1 });
        }
        if (!list.length) { toast("Добавь хотя бы кошелёк"); return; }
        c.pockets = list; c.since = E.todayISO(); c.defaultPocket = list[0].id;
        changed(); toast("Учёт налички начат");
      };
      return;
    }
    var lines = cashLines(), bal = K.balances(c, lines), pockets = c.pockets.filter(function (p) { return !p.archived; }).sort(function (a, b) { return a.sort - b.sort; });
    var tot = splitSum(E.eur(cashEurTotal(), { dec: 2 }));
    // рубли и доллары в итог € не входят — говорим, где они, иначе итог выглядит неполным
    var other = pockets.filter(function (p) { return pocketCur(p.id) !== "€" && bal[p.id]; });
    html += tpl("<div class='cash-g'><div><section class='card cash-top'><div class='ct-row'><div class='ct-tx'><span class='ct-lbl'>Всего наличными</span><span class='ct-sum num'>{t0}<span class='c'>{t1}</span></span>{!oth}</div></div>{!btn}<div class='pk-list'>{!tiles}{!add}</div></section>", {
      t0: tot[0], t1: tot[1],
      oth: other.length ? tpl("<span class='ct-oth'>и {o}</span>", { o: other.map(function (p) { return E.fmt(bal[p.id], { cur: pocketCur(p.id) }) + " в «" + p.name + "»"; }).join(", ") }) : "",
      btn: ro ? "" : "<div class='ct-acts'><button type='button' class='btn primary' data-ck='spend'>Потратила</button>" + (pockets.length > 1 ? "<button type='button' class='btn' data-ck='move'>Переложила</button>" : "") + "<button type='button' class='btn' data-ck='in'>Сняла с карты</button></div>",
      tiles: pockets.map(function (p) {
        return tpl("<button type='button' class='pk-r' data-pk='{id}'{!dis}><span>{name}</span><b class='num'>{bal}</b>{!go}</button>", {
          id: p.id, dis: ro ? " disabled" : "", go: ro ? "" : "<span class='arr' aria-hidden='true'>›</span>", name: p.name, bal: E.fmt(bal[p.id] || 0, { cur: pocketCur(p.id) }) });
      }).join(""),
      add: ro ? "" : "<button type='button' class='pk-r pk-new' id='addPocket'>Добавить карман</button>" });

    // то, что ждёт решения: траты от 20 € не в плане и похожие на общие — одной строкой, если есть
    var np = [], sc = [];
    if (!ro) {
      np = cashNotInPlan(E.addDays(E.todayISO(), -60) > c.since ? E.addDays(E.todayISO(), -60) : c.since, E.todayISO());
      sc = sharedCandidates();
      var nw = np.length + sc.length;
      if (nw) html += tpl("<button type='button' class='card cash-wait' id='cashWait'><span class='cw-tx'><b>{t}</b><span class='small muted'>{s}</span></span><span class='arr' aria-hidden='true'>›</span></button>", {
        t: nw + " " + plural(nw, "трата ждёт", "траты ждут", "трат ждут") + " решения",
        s: up1(np.concat(sc).map(function (t) { return t.note || "без описания"; }).join(", ")) });
    }

    // история по дням
    var all = (c.tx || []).map(function (t) { return Object.assign({ own: true }, t); }).concat(lines).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0); });
    var today = E.todayISO(), yday = E.addDays(today, -1), lastD = null;
    var dayT = function (d) { var s = new Date(d + "T12:00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "long" }); return d === today ? "Сегодня" : d === yday ? "Вчера, " + s : s; };
    html += "</div><div><h2 class='cash-h2'>История</h2>" + (all.length ? "<ul class='card cash-hist'>" + all.slice(0, ui.cashLimit || 60).map(function (t) {
      var flow = t.kind === "move" ? pocketName(t.from) + " → " + pocketName(t.to) : t.kind === "in" ? "Карта → " + pocketName(t.to) : t.kind === "out" ? pocketName(t.from) + " → карта" :
        t.kind === "ext" || t.kind === "adjust" ? pocketName(t.to) : pocketName(t.from);
      var sgn = t.kind === "spend" || t.kind === "out" ? -1 : t.kind === "move" ? 0 : 1, v = t.kind === "adjust" ? t.cents : sgn * t.cents;
      var ic = t.kind === "move" ? "⇄" : t.kind === "adjust" ? "=" : v > 0 ? "+" : "−";
      var isRecount = t.kind === "adjust" && /^пересч/i.test(t.note || "");
      if (isRecount) flow = pocketName(t.to);
      var title = isRecount ? "Пересчёт" : t.shared ? tpl("{d} <span class='badge'>общая</span>", { d: up1(t.shared.desc) }) : esc(up1(t.note || (K.KINDS.find(function (k) { return k.id === t.kind; }) || { name: "пересчёт" }).name));
      var head = t.date !== lastD ? tpl("<li class='ch-day'>{d}</li>", { d: dayT(t.date) }) : ""; lastD = t.date;
      // удалить и «не из налички» — в окне записи, не крестиком в строке
      var edAttr = ro ? "" : t.own ? tpl(" ch-edit' data-edtx='{id}' tabindex='0' role='button", { id: t.id }) : t.shared ? tpl(" ch-edit' data-edsh='{id}' tabindex='0' role='button", { id: t.shared.id }) : "";
      return head + tpl("<li class='ch-row{!ed}'><span class='ch-ic' aria-hidden='true'>{ic}</span><span class='ch-tx'><span class='ch-t'>{!title}</span><small>{sub}</small></span><span class='ch-v num {c}'>{v}</span>{!go}</li>", {
        ed: edAttr, go: edAttr ? "<span class='arr' aria-hidden='true'>›</span>" : "", ic: ic, title: title, sub: flow, c: v > 0 ? "pos" : "",
        v: v === 0 ? E.fmt(t.cents, { cur: pocketCur(t.from) }) : E.fmt(v, { cur: pocketCur(t.from || t.to), plus: v > 0 }) });
    }).join("") + "</ul>" + (all.length > (ui.cashLimit || 60) ? "<button class='btn ghost sm cash-more' id='cashMore'>Показать ещё</button>" : "") :
      "<p class='empty'>Пока пусто. Наличные траты из «Мы», где платила ты, появятся здесь сами.</p>") + "</div></div>";
    $main.innerHTML = html;
    var cm = $main.querySelector("#cashMore"); if (cm) cm.onclick = function () { ui.cashLimit = (ui.cashLimit || 60) + 100; render(); };
    if (ro) return;

    var unShared = function (id) { c.sharedMap = c.sharedMap || {}; c.sharedMap[id] = "none"; changed(); toast("Убрала из налички — в общих тратах она осталась"); };
    $main.querySelectorAll("[data-edsh]").forEach(function (li) {
      li.onclick = function () {
        var t = lines.find(function (x) { return x.shared.id === li.dataset.edsh; }); if (!t) return;
        var ex = t.shared, act = pockets.filter(function (p) { return !p.archived || p.id === t.from; });
        modal(tpl("<div class='m-body'><h2>{desc}</h2><p class='small muted' style='margin:2px 0 0'>Общая трата · {date} · {cost}{why}.</p>" +
          "<label class='f' style='margin-top:14px'>Откуда деньги<select id='shP'>{!opts}<option value='none'>не из налички — с карты</option></select></label>" +
          "<p class='small muted' style='margin:10px 0 0'>Сумма, дата и описание — в самой общей трате. <button type='button' class='linkish' data-act='ex'>Изменить общую трату ›</button></p></div>" +
          "<div class='m-foot'><span class='spacer'></span><button class='btn ghost' data-act='x'>Отмена</button><button class='btn primary' data-act='ok'>Сохранить</button></div>", {
            desc: ex.desc, date: ex.date.slice(8, 10) + "." + ex.date.slice(5, 7), cost: E.fmt(ex.cost, { cur: ex.currency && ex.currency !== "EUR" ? ex.currency : "€" }),
            why: ex.method === "cash" ? "" : ". Попала сюда из-за «нал / кеш» в описании",
            opts: act.map(function (p) { return tpl("<option value='{id}'{!s}>{name}</option>", { id: p.id, s: p.id === t.from ? " selected" : "", name: p.name }); }).join("") }), function (m) {
          m.querySelector("[data-act=x]").onclick = closeModal;
          m.querySelector("[data-act=ex]").onclick = function () { Us.expenseSheet(ex, null, true); };
          m.querySelector("[data-act=ok]").onclick = function () {
            var v = m.querySelector("#shP").value; closeModal();
            if (v === "none") { unShared(ex.id); return; }
            c.sharedMap = c.sharedMap || {}; c.sharedMap[ex.id] = v; changed(); toast("Сохранено");
          };
        });
      };
      li.onkeydown = function (e) { if (e.key === "Enter") li.onclick(e); };
    });
    $main.querySelectorAll("[data-edtx]").forEach(function (li) {
      li.onclick = function () { cashEditModal(c.tx.find(function (x) { return x.id === li.dataset.edtx; })); };
      li.onkeydown = function (e) { if (e.key === "Enter") li.onclick(e); };
    });
    $main.querySelectorAll("[data-pk]").forEach(function (b) { b.onclick = function () { pocketSheet(c.pockets.find(function (x) { return x.id === b.dataset.pk; }), bal); }; });
    $main.querySelector("#addPocket").onclick = addPocketModal;
    $main.querySelectorAll("[data-ck]").forEach(function (b) { b.onclick = function () { Plus.plusSheet("cash", false, b.dataset.ck); }; });
    var cw = $main.querySelector("#cashWait"); if (cw) cw.onclick = function () { waitSheet(np, sc); };
  };

  function up1(x) { x = String(x || ""); return x.charAt(0).toUpperCase() + x.slice(1); }
  function curRow(sel) { return xfRow("Валюта", sel, tpl("<select id='pkC' aria-label='Валюта'>{!o}</select>", { o: ["EUR", "USD", "RUB"].map(function (x) { return tpl("<option{!s}>{x}</option>", { s: x === sel ? " selected" : "", x: x }); }).join("") })); }
  // Окно кармана — как окно записи: название, крупно сколько на самом деле (пересчёт), ниже строки и «Убрать»
  function pocketSheet(p, bal) {
    if (!p) return;
    var c = cashState(), id = p.id, now = bal[id] || 0;
    modal(tpl("<div class='m-body xf pk-sheet'><input class='xf-title' id='pkN' aria-label='Название' value='{name}'><p class='xf-meta'>Сколько там на самом деле</p>" +
      "<div class='xf-sum ed'><input id='rcV' inputmode='decimal' aria-label='Сколько на самом деле' value='{v}'><span class='xf-cur'>{cs}</span></div>" +
      "<div class='xf-rows'><div class='xf-row'><span>По записям</span><span class='xf-cl'>{now}</span></div><div class='xf-row'><span>Разница</span><span class='xf-cl' id='rcD'></span></div>{!cur}" +
      "<label class='xf-row pk-def'><span>Основной карман<small>наличные траты записываются сюда, если не выбрать другой</small></span><input type='checkbox' id='pkD'{!def}></label></div>" +
      "<div class='xf-btns'><button type='button' class='btn primary xf-go' data-act='ok'>Сохранить</button><button type='button' class='xf-del' data-act='del'>Убрать карман</button></div></div>", {
        name: p.name, now: E.fmt(now, { cur: pocketCur(id) }), cs: pocketCur(id), v: xfSum(now) || "0", def: id === c.defaultPocket ? " checked disabled" : "", cur: curRow(p.cur || "EUR") }), function (m) {
      m.classList.add("xf-win"); xfBind(m);
      var inp = m.querySelector("#rcV"), dEl = m.querySelector("#rcD");
      var read = function () { try { return E.exprCents(inp.value); } catch (e) { return undefined; } };
      var upd = function () { var v = read(); dEl.textContent = v === null || v === undefined ? "—" : v === now ? "нет" : E.fmt(v - now, { cur: pocketCur(id), plus: true }); };
      inp.addEventListener("input", upd); upd();
      // сразу можно вписать сумму; на телефоне клавиатура не выскакивает сама
      if (matchMedia("(pointer: coarse)").matches) { m.tabIndex = -1; m.focus({ preventScroll: true }); } else { inp.focus(); inp.select(); }
      m.querySelector("[data-act=del]").onclick = function () {
        var doRemove = function () {
          p.archived = true; if (c.defaultPocket === id) { var o = c.pockets.find(function (x) { return !x.archived; }); c.defaultPocket = o ? o.id : null; }
          closeModal(); changed(); toast("Карман «" + p.name + "» убран — история осталась");
        };
        if (now !== 0) askConfirm("Тут ещё " + E.fmt(now, { cur: pocketCur(id) }) + ". Всё равно убрать? История сохранится.", "Убрать", doRemove); else doRemove();
      };
      m.querySelector("[data-act=ok]").onclick = function () {
        var v = read(); if (v === undefined) { toast("Не получилось прочитать сумму"); inp.focus(); return; }
        var fixed = v !== null && v !== now;
        if (fixed) c.tx.push({ id: E.uid("t"), ts: Date.now(), date: E.todayISO(), kind: "adjust", to: id, cents: v - now, note: "пересчёт: " + (v > now ? "больше" : "меньше") + " на " + E.fmt(Math.abs(v - now)) });
        p.name = m.querySelector("#pkN").value.trim() || p.name; p.cur = m.querySelector("#pkC").value;
        if (m.querySelector("#pkD").checked) c.defaultPocket = id;
        closeModal(); changed(); toast(fixed ? "Остаток поправлен" : "Сохранено");
      };
    });
  }
  function addPocketModal() {
    var c = cashState();
    modal("<div class='m-body xf pk-sheet'><input class='xf-title' id='pkN' aria-label='Название' placeholder='Название кармана'><p class='xf-meta'>Сколько в нём сейчас</p>" +
      "<div class='xf-sum ed'><input id='rcV' inputmode='decimal' aria-label='Сколько в нём сейчас' placeholder='0'><span class='xf-cur'>€</span></div><div class='xf-rows'>" + curRow("EUR") + // esc-ok: строка выбора собрана через tpl()
      "</div><div class='xf-btns'><button type='button' class='btn primary xf-go' data-act='ok'>Добавить</button></div></div>", function (m) {
      m.classList.add("xf-win"); xfBind(m);
      var n = m.querySelector("#pkN"), v = m.querySelector("#rcV"), cu = m.querySelector("#pkC");
      cu.addEventListener("change", function () { m.querySelector(".xf-cur").textContent = { EUR: "€", USD: "$", RUB: "₽" }[cu.value]; });
      n.focus();
      var ok = function () {
        var nm = n.value.trim(); if (!nm) { toast("Назови карман"); n.focus(); return; }
        var cents = 0; try { cents = E.exprCents(v.value || "0") || 0; } catch (err) { toast(err.message); return; }
        c.pockets.push({ id: E.uid("p"), name: nm, cur: cu.value, start: 0, sort: c.pockets.length + 1 });
        if (cents) c.tx.push({ id: E.uid("t"), ts: Date.now(), date: E.todayISO(), kind: "adjust", to: c.pockets[c.pockets.length - 1].id, cents: cents, note: "начальный остаток" });
        closeModal(); changed(); toast("Карман «" + nm + "» добавлен");
      };
      [n, v].forEach(function (el) { el.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); ok(); } }); });
      m.querySelector("[data-act=ok]").onclick = ok;
    });
  }
  // «N трат ждут решения»: не в плане (В план / Уже есть / Не нужно) и похожие на общие (Перенести / Это личная) — в одном окне
  function waitSheet(np, sc) {
    var c = cashState();
    var scHtml = sc.length ? tpl("<div class='cash-sc'><h3 class='cw-h'>Похоже на общие</h3><p class='small muted cw-p'>Записаны только в наличку — в «Мы» их нет, и в баланс с {p} они не попали.</p><ul class='lg-list'>{!li}</ul></div>", {
      p: sh && sh.partner ? sh.partner.name : "партнёром",
      li: sc.map(function (t) {
        return tpl("<li class='lg' data-sc='{id}'><div class='lg-main'><b>{note}</b><span class='small muted'>{date}, {pocket}</span></div><div class='lg-val num'>{sum}</div><div class='lg-act'>" +
          "<button type='button' class='btn sm primary' data-sca='move'>Перенести в общие</button><button type='button' class='btn sm ghost' data-sca='skip'>Это личная</button></div></li>", {
            id: t.id, note: t.note || "без описания", date: t.date.slice(8, 10) + "." + t.date.slice(5, 7), pocket: pocketName(t.from), sum: E.fmt(t.cents, { cur: "€" }) });
      }).join("") }) : "";
    var npHtml = np.length ? cashPlanCardHtml(np).replace("<div class='card cash-np'><h2>Наличкой, не в плане</h2>", "<div class='cash-np'><h3 class='cw-h'>Не в плане</h3><p class='small muted cw-p'>Траты от 20 € за два месяца, которых нет в плане.</p>") : "";
    modal("<div class='m-body cw-sheet'><h2>Ждут решения</h2>" + npHtml + scHtml + "</div>", function (m) {
      // после решения строка уходит; когда решать нечего — окно закрывается
      var done = function (li) { var ul = li.parentNode; li.remove(); if (ul && !ul.children.length) { var box = ul.closest(".cash-np, .cash-sc"); if (box) box.remove(); } if (!m.querySelector(".lg")) closeModal(); };
      bindCashPlanRows(null, m);
      m.querySelectorAll("[data-cnp] [data-cnpa]").forEach(function (b) { var li = b.closest("li"), f = b.onclick; b.onclick = function () { f(); var t = c.tx.find(function (x) { return x.id === li.dataset.cnp; }); if (t && (t.plan || t.planSkip)) done(li); }; });
      m.querySelectorAll("[data-sc]").forEach(function (li) {
        var t = c.tx.find(function (x) { return x.id === li.dataset.sc; }); if (!t) return;
        li.querySelector("[data-sca=skip]").onclick = function () { t.sharedSkip = true; changed(); done(li); };
        li.querySelector("[data-sca=move]").onclick = function () { moveToShared(t); };
      });
    });
  }

  // Текст подтверждения удаления: если трата внесена в План — сказать, откуда она уйдёт
  function cashDelText(t) {
    var what = "Удалить «" + ((t && t.note) || "без описания") + "»" + (t ? " " + E.fmt(Math.abs(t.cents), { cur: "€" }) : "") + "?";
    var p = t && t.plan;
    if (p && p.inside !== undefined && state.years[p.year] && !state.years[p.year].archived) {
      var over = Math.abs(t.cents) - p.inside;
      return what + " Она была уже в плане недели" + (p.term && over > 0 ? ", сверх плана было " + E.fmt(over, { cur: "€" }) + " — это уйдёт из Плана." : " — План не изменится.") + " Баланс кармана пересчитается.";
    }
    if (p && state.years[p.year] && !state.years[p.year].archived) return what + " Она есть в Плане («" + catName(p.cat) + "», " + shortWeek(p.year, p.week) + ") — уберу и оттуда. Баланс кармана пересчитается.";
    return what + " Баланс кармана пересчитается.";
  }
  // Правка записи налички: сумма, карманы, дата, описание. Если трата уже в плане — разница по сумме идёт туда же.
  function cashEditModal(t, edit) {
    if (!t) return;
    var c = cashState(), pockets = c.pockets.filter(function (p) { return !p.archived || p.id === t.from || p.id === t.to; });
    var k = t.kind, needFrom = k === "spend" || k === "move" || k === "out", needTo = k === "move" || k === "in" || k === "ext" || k === "adjust";
    var kind = (K.KINDS.find(function (x) { return x.id === k; }) || { name: "пересчёт" }).name;
    var title = t.note || kind.charAt(0).toUpperCase() + kind.slice(1), cur = pocketCur(needFrom ? t.from : t.to), q = function (id) { return "«" + pocketName(id) + "»"; };
    var planNote = t.plan ? "В плане: «" + catName(t.plan.cat) + "», " + shortWeek(t.plan.year, t.plan.week) + "." : "";
    if (!edit) {
      var flow = k === "spend" ? "карман " + q(t.from) : k === "move" ? q(t.from) + " → " + q(t.to) : k === "in" ? "с карты → " + q(t.to) : k === "out" ? q(t.from) + " → на карту" : "карман " + q(t.to);
      xfView({ title: title.charAt(0).toUpperCase() + title.slice(1), sum: xfSum(t.cents) || "0", sign: cur, meta: xfDate(t.date) + ", " + flow, note: planNote }, function () { cashEditModal(t, true); }, function () {
        askConfirm(cashDelText(t), "Удалить", function () {
          var inPlan = unplanCash(t);
          c.tx = c.tx.filter(function (x) { return x.id !== t.id; }); closeModal(); changed(); toast(inPlan ? "Удалено — и из Плана" : "Запись удалена");
        });
      });
      return;
    }
    var pick = function (n, l, sel) { return xfRow(l, pocketLabel(sel), tpl("<select name='{n}' aria-label='{a}'>{!o}</select>", { n: n, a: l, o: pockets.map(function (p) { return tpl("<option value='{id}'{!s}>{name}</option>", { id: p.id, s: p.id === sel ? " selected" : "", name: pocketLabel(p.id) }); }).join("") })); };
    modal(tpl("<div class='m-body xf'><input class='xf-title' name='en' aria-label='Что это' placeholder='Что это' value='{note}'><div class='xf-sum ed'><input name='ec' inputmode='decimal' aria-label='Сумма' value='{sum}'><span class='xf-cur'>{cur}</span></div>" +
      "<div class='xf-rows'>{!date}{!from}{!to}</div>{!plan}<div class='xf-btns'><button type='button' class='btn primary xf-go' data-act='ok'>Сохранить</button></div></div>", {
        sum: xfSum(t.cents), cur: cur, note: t.note || "",
        date: xfRow("Дата", xfDate(t.date), tpl("<input type='date' name='ed' aria-label='Дата' value='{date}' max='{today}'>", { date: t.date, today: E.todayISO() })),
        from: needFrom ? pick("ef", "Откуда", t.from) : "", to: needTo ? pick("et", "Куда", t.to) : "",
        plan: planNote ? tpl("<p class='xf-note'>{p} Новая сумма поправит и план.</p>", { p: planNote }) : "" }), function (m) {
      m.classList.add("xf-win"); xfBind(m);
      var g = function (n) { var el = m.querySelector("[name=" + n + "]"); return el ? el.value : undefined; };
      m.querySelector("[data-act=ok]").onclick = function () {
        var v; try { v = E.exprCents(g("ec") || ""); } catch (e) { v = null; }
        if (!v) { toast("Впиши сумму"); return; }
        v = k === "adjust" ? v : Math.abs(v);
        if (k === "move" && g("ef") === g("et")) { toast("Откуда и куда — одно и то же"); return; }
        if (g("ed") && g("ed") > E.todayISO()) { toast("У налички не может быть даты в будущем"); return; }
        var delta = v - t.cents;
        if (t.plan && delta && state.years[t.plan.year] && !state.years[t.plan.year].archived) {
          if (t.plan.inside !== undefined) replanCash(t, v); // уже в плане: остаток конверта и то, что сверх, пересчитываются
          else shiftCell(t.plan.year, t.plan.cat, t.plan.week, -delta, "правка налички");
        }
        t.cents = v; t.date = g("ed") || t.date; t.note = g("en") || "";
        if (g("ef") !== undefined) t.from = g("ef"); if (g("et") !== undefined) t.to = g("et");
        closeModal(); changed(); toast("Сохранено");
      };
    });
  }

  // Сдвинуть ячейку плана на signed cents (минус — больше трат, плюс — меньше), дописав к формуле
  function shiftCell(year, catId, w, cents, note) {
    var r = E.compute(state, year), cell = r.cells[catId][w], entry = (state.years[year].entries[catId] || {})[w];
    var baseExpr = entry ? entry.expr : (cell ? String(cell.cents / 100) : "");
    var add = (cents < 0 ? "-" : "+") + String(Math.abs(cents) / 100);
    var n = entry && entry.note ? entry.note + (note ? "; " + note : "") : (note || "");
    E.setEntry(state, year, catId, String(w), baseExpr ? baseExpr + add : add.replace(/^\+/, ""), n);
  }

  // Записи налички, похожие на общие («пополам», «с Сашей»): только трата из евро-кармана после начала учёта,
  // иначе после переноса карман бы не сошёлся (общие до начала учёта в наличку не попадают)
  function looksShared(t) { var c = state.cash; return !!(sh && c && c.since && !t.sharedSkip && t.date >= c.since && pocketCur(t.from) === "€" && Plus.sharedSignal(t.note || "")); }
  function sharedCandidates() {
    var c = state.cash; if (!sh || !c || !c.tx || !c.since) return [];
    return c.tx.filter(function (t) { return t.kind === "spend" && looksShared(t); })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
  // Перенести запись налички в общие: одна общая трата «наличными» из того же кармана, запись налички удаляется — остаток кармана тот же.
  // Если запись уже была в личном плане целиком — в плане остаётся твоя доля
  function moveToShared(t) {
    var c = cashState(), f = Plus.sharedFromNote(t.note, t.cents), pName = sh.partner ? sh.partner.name : "партнёр", owe = t.cents - f.mine;
    var how = { equal: "пополам", theirs: "всё на " + pName, mine: "всё на тебе" }[f.mode] || "пополам";
    var planOk = t.plan && state.years[t.plan.year] && !state.years[t.plan.year].archived, planIn = planOk && t.plan.inside !== undefined;
    // «Перенести «Такси» в общие?» — описание уже без «пополам» и имени; карман и сумма не меняются
    askConfirm("Перенести «" + f.desc + "» в общие? " + E.fmt(t.cents, { cur: "€" }) + " из «" + pocketName(t.from) + "», " + how + (owe > 0 ? ": " + pName + " должна " + E.fmt(owe, { cur: "€" }) : "") + "." +
      (planOk && !planIn && owe > 0 ? " В личном плане останется твоя доля — " + E.fmt(f.mine, { cur: "€" }) + " вместо " + E.fmt(t.cents, { cur: "€" }) + "." : ""), "Перенести", function () {
      var ex = S.makeExpense({ date: t.date, desc: f.desc, cost: t.cents, currency: "EUR", paidByMe: true, myShare: f.mine, cat: f.cat, method: "cash", note: "", kind: "expense", split: f.split });
      var row = SU.toRow(ex, sh.meId, sh.partnerId, sh.space.id);
      Store.insertShared([row]).then(function () { return loadShared(); }).then(function () {
        c.tx = c.tx.filter(function (x) { return x.id !== t.id; });
        c.sharedMap = c.sharedMap || {}; if (row.id) c.sharedMap[row.id] = t.from;
        // была «уже в плане»: из личного плана убираем, твою долю учтёт «Общие траты и твой план» за месяц
        if (planIn) unplanCash(t);
        else if (planOk) {
          if (owe > 0) shiftCell(t.plan.year, t.plan.cat, t.plan.week, owe, "общая: доля " + pName);
          // доля уже в плане — «Общие траты и твой план» не предлагает её второй раз
          if (row.id) { state.settings.sharedLog = state.settings.sharedLog || {}; state.settings.sharedLog[row.id] = "added"; }
        }
        changed(); toast("Перенесла в «Мы»" + (owe > 0 ? ": " + pName + " должна " + E.fmt(owe, { cur: "€" }) : ""));
      }).catch(function (err) { toast("Не сохранилось: " + err.message); });
    });
  }

  // Траты наличными от порога (20 €), которых нет в плане: за период [from, to]
  function cashNotInPlan(from, to) {
    var c = state.cash; if (!c || !c.tx) return [];
    var min = state.settings.cashPlanMin !== undefined ? state.settings.cashPlanMin : 2000;
    // похожие на общие ждут решения в карточке «Похоже на общие» — в план их долю внесут уже как общую
    return c.tx.filter(function (t) { return t.kind === "spend" && !t.plan && !t.planSkip && t.cents >= min && t.date >= from && t.date <= to && pocketCur(t.from) === "€" && !looksShared(t); })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
  function cashPlanCardHtml(list, title) {
    return tpl("<div class='card cash-np'><h2>{t}</h2><ul class='lg-list'>{!li}</ul></div>", { t: title || "Наличкой, не в плане", li: list.map(function (t) {
      var ci = Plus.spendCat(Plus.phParse(t.note || "").words);
      return tpl("<li class='lg' data-cnp='{id}'><div class='lg-main'><b>{note}</b><span class='small muted'>{date}, {pocket}</span></div><div class='lg-val'>{sum}</div><div class='lg-act lg-one'><select aria-label='Категория плана'>{!opts}</select>" +
        "<button type='button' class='btn sm primary' data-cnpa='add'>В план</button><button type='button' class='btn sm' data-cnpa='had'>Уже есть</button><button type='button' class='it-x' data-cnpa='skip' aria-label='Не нужно' title='Не нужно'>×</button></div></li>", {
          id: t.id, note: t.note || "без описания", date: t.date.slice(8, 10) + "." + t.date.slice(5, 7), pocket: pocketName(t.from), sum: E.fmt(t.cents, { cur: "€" }),
          opts: catOptions(ci ? ci.id : otherCat(), function (x) { return x.block !== "income" && x.block !== "savings"; }) });
    }).join("") });
  }
  // before() — что сделать до перерисовки (например, остаться на шаге Сверки)
  function bindCashPlanRows(before, root) {
    (root || $main).querySelectorAll("[data-cnp]").forEach(function (li) {
      var t = cashState().tx.find(function (x) { return x.id === li.dataset.cnp; }); if (!t) return;
      li.querySelectorAll("[data-cnpa]").forEach(function (b) {
        b.onclick = function () {
          var a = b.dataset.cnpa;
          if (a === "add") {
            var cat = ensureCat(li.querySelector("select").value), wk = E.weekOfDate(t.date), ys = wk && String(wk.year);
            if (!wk || !state.years[ys] || state.years[ys].archived) { toast("Плана на эту дату нет"); return; }
            var pn = (t.note || "") + " (нал)", pr = addToCell(ys, cat, wk.idx, String(t.cents / 100), pn) || {}; t.plan = { year: ys, week: wk.idx, cat: cat, term: pr.term, base: pr.base, fresh: pr.fresh, note: pn };
            toast(E.fmt(t.cents, { cur: "€" }) + " → «" + catName(cat) + "», " + shortWeek(ys, wk.idx));
          } else { t.planSkip = a; }
          if (before) before(); changed();
        };
      });
    });
  }

  // для других экранов — только это; остальное внутри модуля
  window.Cash = { cashState: cashState, pocketName: pocketName, pocketCur: pocketCur, pocketLabel: pocketLabel, cashLines: cashLines, cashEurTotal: cashEurTotal, cashNotInPlan: cashNotInPlan, cashPlanCardHtml: cashPlanCardHtml, bindCashPlanRows: bindCashPlanRows };
})();
