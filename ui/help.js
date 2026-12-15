/* Easy Budget — знакомство и справка. */
(function () {
  "use strict";
  // ===== ЗНАКОМСТВО И СПРАВКА =====
  // TONE_OF_VOICE.md: одна фраза «что это» и одна «зачем тебе»
  var GLOSSARY = {
    obr: ["В обращении", "Деньги на каждый день: карты и наличка, без накоплений. Сумма показывает, сколько останется к дате рядом, если всё пойдёт по плану."],
    diff: ["Разница с планом", "На сколько денег на счетах больше или меньше, чем по плану. Если меньше, скорее всего, какая-то трата не внесена. Разницу до {lim} можно не искать."],
    cap: ["Капитал", "Все твои деньги вместе: на каждый день, накопления, инвестиции и рубли по курсу. По нему видно, растут ли твои деньги."],
    recon: ["Сверка", "Раз в неделю вписываешь, сколько денег на счетах. Сразу видно, совпало ли с планом, и дальше план считается от настоящих остатков."],
    rec: ["Регулярные траты", "То, что повторяется: аренда, подписки, телефон. Вносишь один раз, и сумма сама встаёт в план в нужные недели."],
    reserve: ["На сколько хватит денег", "Сколько месяцев можно прожить на капитал без доходов, если тратить как обычно. Цель — 6 месяцев: тогда пауза в работе не страшна."],
    joy: ["Траты на радость", "Развлечения, путешествия, одежда, уход, хобби. Это нормальная часть плана. Что сюда входит, можно поменять в Настройках."],
    low: ["Самый низкий остаток", "Сколько будет «в обращении» в ту неделю до конца года, когда денег меньше всего. Если сумма уйдёт в минус, Главная предупредит заранее."],
    saved: ["Переводы в накопления", "Сколько за месяц ушло на накопительный счёт, в инвестиции и отложенную наличку. Бывает больше дохода, если переводишь то, что осталось с прошлых месяцев."],
    mix: ["Факт и план", "Факт — то, что уже было, план — то, что впереди. На графиках план светлее или пунктиром."],
    weeks: ["Недели месяца", "В плане у каждого месяца 5 недель, с понедельника по воскресенье. Первая и последняя бывают короче, например 1\u2060–\u20603\u00a0января."],
  };
  // порог, до которого разницу можно не искать, — из настроек, тот же, что в Сверке
  function termText(key) { return GLOSSARY[key][1].replace("{lim}", E.fmt(Math.abs((state && state.settings.diffAlert) || -5000), { cur: "€", dec: 0 })).replace(/ — /g, "\u00a0— "); }  // тире не начинает строку
  // Слова и объяснение рядом: нажала другое слово — текст сменился, ничего закрывать не надо (Катя, 15 дек)
  function glossHtml(key) {
    var keys = Object.keys(GLOSSARY);
    var words = keys.map(function (k) { return tpl("<button type='button' class='chip' data-word='{k}' aria-pressed='{on}'>{t}</button>", { k: k, t: GLOSSARY[k][0], on: String(k === key) }); }).join("");
    var defs = keys.map(function (k) { return tpl("<div class='hv-def {c}' data-def='{k}'><b>{t}</b><p>{p}</p></div>", { c: k === key ? "on" : "", k: k, t: GLOSSARY[k][0], p: termText(k) }); }).join("");
    return tpl("<div class='hv-gl'><div class='hv-words'>{!words}</div><div class='hv-defs' aria-live='polite'>{!defs}</div></div>", { words: words, defs: defs });
  }
  function glossBind(root) {
    root.querySelectorAll("[data-word]").forEach(function (b) {
      b.onclick = function () {
        root.querySelectorAll("[data-word]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        root.querySelectorAll("[data-def]").forEach(function (d) { d.classList.toggle("on", d.dataset.def === b.dataset.word); });
        root.querySelector(".hv-defs").scrollIntoView({ block: "nearest" });
      };
    });
  }
  function explain(key) {
    modal(tpl("<div class='m-body'><h2>{0}</h2><p style='margin:8px 0 0'>{1}</p></div><div class='m-foot'><button type='button' class='btn ghost' data-act='all'>Все термины</button><button class='btn primary' data-act='ok'>Понятно</button></div>", [GLOSSARY[key][0], termText(key)]),
      function (m) { m.querySelector("[data-act=ok]").onclick = closeModal; m.querySelector("[data-act=all]").onclick = function () { explainAll(key); }; });
  }
  // все слова в этом же окне: со Сверки или Плана никуда не уводим
  function explainAll(key) {
    modal(tpl("<div class='m-body'><h2>Что значат термины</h2>{!gloss}</div><div class='m-foot'><span class='spacer'></span><button class='btn primary' data-act='ok'>Понятно</button></div>", { gloss: glossHtml(key) }),
      function (m) { m.querySelector("[data-act=ok]").onclick = closeModal; glossBind(m); });
  }

  // ic — значок раздела из меню: он же встретится потом на экране
  var TOUR = [
    { h: "Easy Budget за минуту", p: "Это план на год по неделям и проверка раз в неделю. Каждый кофе записывать не нужно :)" },
    { ic: "#navPlus", h: "Нашла трату — внеси", p: "Нажми «+» и напиши фразой: «аптека 45 вчера». Сумма сама встанет в нужную неделю." },
    { ic: ".n-plan", h: "Повторяется — внеси один раз", p: "Аренда, подписки, зарплата сами встанут в план на весь год." },
    { ic: ".n-rec", h: "Сверка раз в неделю", p: "В понедельник впиши, сколько денег на счетах. Если не совпало с планом, подскажу, что проверить." },
    { ic: ".n-us", h: "Общие траты", p: "Видно, кто заплатил, как поделили и кто кому должен. Крупные можно добавить в свой план одной кнопкой." },
    { ic: ".n-home", h: "Начинай с Главной", p: "Здесь деньги на эту неделю и что сделать. Если по плану они уйдут в минус, предупрежу заранее." },
  ];
  function finishTour() {
    if (RO() || !myState) return;
    if (!myState.settings.tourDone) { myState.settings.tourDone = true; myState._ver = (myState._ver || 0) + 1; save(); }
  }
  function showTour(n) {
    var s = TOUR[n], last = n === TOUR.length - 1;
    modal(tpl("<div class='m-body tour'><div class='tour-ic'>{ic}</div><h2>{h}</h2><p>{p}</p><div class='tour-dots'>{!dots}</div></div>" +
      "<div class='m-foot'>{!skip}<span class='spacer'></span>{!back}<button class='btn primary' data-act='next' autofocus>{next}</button></div>", {
        ic: s.ic ? "" : "€", h: s.h, p: s.p,
        dots: TOUR.map(function (_, j) { return tpl("<span class='{c}'></span>", { c: j === n ? "on" : "" }); }).join(""),
        skip: last ? "" : "<button class='btn ghost' data-act='skip'>Пропустить</button>",
        back: n > 0 ? "<button class='btn' data-act='back'>Назад</button>" : "",
        next: last ? "Начать" : "Дальше",
      }),
      function (m) {
        m.classList.add("tour-modal");
        var svg = s.ic && document.querySelector(s.ic + " svg");
        if (svg) m.querySelector(".tour-ic").appendChild(svg.cloneNode(true));
        var sk = m.querySelector("[data-act=skip]"), bk = m.querySelector("[data-act=back]");
        if (sk) sk.onclick = closeModal;
        if (bk) bk.onclick = function () { showTour(n - 1); };
        m.querySelector("[data-act=next]").onclick = function () { if (last) closeModal(); else showTour(n + 1); };
        m.onclose = function () { m.onclose = null; finishTour(); if (/^#?(home)?$/.test(location.hash)) render(); };
      });
  }

  routes.help = function () {
    // Фрагменты настоящих экранов приложения с выдуманным бюджетом: help/*.webp, снимаются скриптом tools/help_shots (15 дек)
    var th = document.documentElement.dataset.theme, dark = th === "dark" || (th !== "light" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    var shots = [
      ["home", "home", "Главная", "Сколько денег и что сделать."],
      ["plus", "", "Внести", "Нажми «+» и напиши фразой."],
      ["recon", "recon", "Сверка", "Раз в неделю впиши остатки."],
      ["plan", "year", "План", "Весь год. Нажми и измени сумму."],
      ["shared", "shared", "Мы", "Траты вдвоём и кто кому должен."],
      ["analysis", "analysis", "Анализ", "Капитал и расходы за год."],
    ].map(function (x) {
      return tpl("<li><{!tag} class='hv-a' {!at}><b>{h}</b><span>{p}</span><img src='help/{f}{d}.webp' width='358' height='200' alt='' loading='lazy'></{!tag}></li>", { f: x[0], d: dark ? "-d" : "", h: x[2], p: x[3], tag: x[1] ? "a" : "button", at: x[1] ? tpl("href='#{r}'", { r: x[1] }) : "type='button' data-hplus='1'" });
    }).join("");
    var gloss = glossHtml("obr");
    var html = tpl("<div class='page-head'><div><h1>Как это работает</h1><div class='sub'>Цифры на картинках выдуманные.</div></div><button class='btn' id='tourAgain'>Показать знакомство</button></div>" +
      "<ul class='hv-shots'>{!shots}</ul><section class='hv-wordsec'><h2>Что значат термины</h2>{!gloss}</section>" +
      "<section class='hv-wordsec'><h2>Значок на экране телефона</h2><p><b>iPhone:</b> Safari → «Поделиться» → «На экран Домой»</p><p><b>Android:</b> Chrome → меню → «Установить приложение»</p></section>", { shots: shots, gloss: gloss });
    $main.innerHTML = html;
    $main.querySelector("[data-hplus]").onclick = function () { document.getElementById("navPlus").click(); };
    glossBind($main);
    $main.querySelector("#tourAgain").onclick = function () { showTour(0); };
  };

  // для других экранов — только это; остальное внутри модуля
  window.Help = { GLOSSARY: GLOSSARY, explain: explain, showTour: showTour };
})();
