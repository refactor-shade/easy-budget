/* Easy Budget — знакомство и справка. */
(function () {
  "use strict";
  // ===== ЗНАКОМСТВО И СПРАВКА =====
  var GLOSSARY = {
    obr: ["В обращении", "Деньги для жизни: карты и наличка, с которых ты платишь каждый день. Без накоплений и инвестиций. Считаю так: остаток последней сверки плюс доходы и минус расходы по плану после неё. На Главной — на конец текущей недели."],
    diff: ["Разница с планом", "Факт минус план: сколько денег на счетах по сверке и сколько должно быть по плану. Плюс — денег больше, минус — меньше: скорее всего, какой-то траты нет в плане. Отклонение до {lim} в любую сторону — в пределах нормы."],
    cap: ["Капитал", "Все деньги вместе: в обращении, накопительный счёт, инвестиции, отложенная наличка и рубли по курсу. Перевод в накопления капитал не меняет. Дата всегда подписана рядом."],
    recon: ["Сверка", "Раз в неделю сравниваешь план с тем, что на счетах. Три шага: остатки, проверка разницы, итог. Дальше план считается от реальных остатков."],
    rec: ["Регулярные траты", "То, что повторяется: аренда, подписки, телефон, зарплата. Задаёшь один раз — и сумма сама встаёт в план в нужные недели."],
    reserve: ["На сколько хватит денег", "Сколько месяцев ты проживёшь на свой капитал, если доходов не будет, а тратить как обычно. Цель — 6 месяцев: тогда пауза в работе не страшна."],
    joy: ["Траты на радость", "Развлечения, путешествия, одежда, уход, хобби — то, что делает жизнь приятнее. Это нормальная часть плана."],
    low: ["Самый низкий остаток", "Самая низкая точка «в обращении» до конца года, если всё пойдёт по плану. Если она уходит в минус, Главная предупредит."],
    saved: ["Переводы в накопления", "Сколько за месяц переведено из обращения на накопительный счёт, в инвестиции или в отложенную наличку. Бывает больше дохода месяца, если переводишь накопившийся остаток."],
    mix: ["Факт и план", "Итоги года — это прошедшие месяцы плюс план на оставшиеся. На графиках план светлее или пунктиром."],
    weeks: ["Недели месяца", "В Плане каждый месяц делится на 5 недель, с понедельника по воскресенье. Первая и последняя могут быть короче."],
  };
  // порог «в пределах нормы» — из настроек, тот же, что в Сверке
  function termText(key) { return GLOSSARY[key][1].replace("{lim}", E.fmt(Math.abs((state && state.settings.diffAlert) || -5000), { cur: "€", dec: 0 })); }
  function explain(key) {
    var g = [GLOSSARY[key][0], termText(key)];
    modal(tpl("<div class='m-body'><h2>{0}</h2><p style='margin:8px 0 0'>{1}</p></div><div class='m-foot'><a class='btn ghost' href='#help'>Все термины</a><button class='btn primary' data-act='ok'>Понятно</button></div>", g),
      function (m) { m.querySelector("[data-act=ok]").onclick = closeModal; });
  }

  var TOUR = [
    { ic: "€", h: "Easy Budget за минуту", p: "Это план на год, разбитый по неделям, и простая проверка: совпадает ли он с жизнью. Не нужно записывать каждый кофе — только крупное и регулярное." },
    { ic: "◷", h: "Неделя — главный ритм", p: "На Главной — что придёт и что уйдёт в эти семь дней. Нашла в выписке крупную трату — нажми «+» и напиши фразой: «аптека 45 вчера». Сумма встанет в нужную неделю." },
    { ic: "↻", h: "Регулярные траты", p: "Аренда, подписки, телефон, зарплата — задай один раз, укажи, в какую неделю месяца списывается, и приложение само расставит суммы на весь год." },
    { ic: "✓", h: "Сверка раз в неделю", p: "В воскресенье вечером или в понедельник утром впиши, сколько реально на картах и в наличке. Если с планом не сходится, подскажу, что проверить." },
    { ic: "⇄", h: "Общие траты", p: "Траты вдвоём — как в Splitwise: кто платил, как делим, кто кому должен. Кафе, такси и развлечения вдвоём сами засчитываются в твои «развлечения», остальные крупные можно внести в личный план одной кнопкой." },
    { ic: "⌂", h: "Главная подскажет, что делать", p: "Здесь неделя, сверка и короткий список дел. Если остаток по плану уйдёт в минус, Главная предупредит заранее. На телефоне добавь сайт на экран «Домой»: Safari → «Поделиться» → «На экран Домой»." },
  ];
  function finishTour() {
    if (RO() || !myState) return;
    if (!myState.settings.tourDone) { myState.settings.tourDone = true; myState._ver = (myState._ver || 0) + 1; save(); }
  }
  function showTour(n) {
    var s = TOUR[n], last = n === TOUR.length - 1;
    modal(tpl("<div class='m-body tour'><div class='tour-ic'>{ic}</div><h2>{h}</h2><p>{p}</p><div class='tour-dots'>{!dots}</div></div>" +
      "<div class='m-foot'>{!skip}<span class='spacer'></span>{!back}<button class='btn primary' data-act='next' autofocus>{next}</button></div>", {
        ic: s.ic, h: s.h, p: s.p,
        dots: TOUR.map(function (_, j) { return tpl("<span class='{c}'></span>", { c: j === n ? "on" : "" }); }).join(""),
        skip: last ? "" : "<button class='btn ghost' data-act='skip'>Пропустить</button>",
        back: n > 0 ? "<button class='btn' data-act='back'>Назад</button>" : "",
        next: last ? "Начать" : "Дальше",
      }),
      function (m) {
        m.classList.add("tour-modal");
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
    var words = Object.keys(GLOSSARY).map(function (k) { return tpl("<button type='button' class='chip' data-word='{k}'>{t}</button>", { k: k, t: GLOSSARY[k][0] }); }).join("");
    var html = tpl("<div class='page-head'><div><h1>Как это работает</h1><div class='sub'>Цифры на картинках выдуманные.</div></div><button class='btn' id='tourAgain'>Показать знакомство</button></div>" +
      "<ul class='hv-shots'>{!shots}</ul><section class='hv-wordsec'><h2>Что значат слова</h2><div class='hv-words'>{!words}</div></section>" +
      "<section class='hv-wordsec'><h2>Значок на экране телефона</h2><p><b>iPhone:</b> Safari → «Поделиться» → «На экран Домой»</p><p><b>Android:</b> Chrome → меню → «Установить приложение»</p></section>", { shots: shots, words: words });
    $main.innerHTML = html;
    $main.querySelector("[data-hplus]").onclick = function () { document.getElementById("navPlus").click(); };
    $main.querySelectorAll("[data-word]").forEach(function (b) { b.onclick = function () { explain(b.dataset.word); }; });
    $main.querySelector("#tourAgain").onclick = function () { showTour(0); };
  };

  // для других экранов — только это; остальное внутри модуля
  window.Help = { GLOSSARY: GLOSSARY, explain: explain, showTour: showTour };
})();
