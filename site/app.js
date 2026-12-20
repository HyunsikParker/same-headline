(function () {
  "use strict";
  const M = window.Headline;
  const $ = id => document.getElementById(id);
  const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const colors = ["east", "west"];
  const names = ["Predict", "Build", "Explain", "Check"];
  const predictions = ["Yes", "No", "Not sure"];
  const body = $("content");
  const makeState = () => ({
    guess: null, pair: [...M.initial], history: [], hints: 0, usedExample: false,
    pinned: null, weight: 50, answers: {}, first: {}
  });
  let state = makeState();
  let announcement;
  // Download the unmodified file rather than a page with student answers or extension markup.
  $("save-app").hidden = location.protocol === "file:" ||
    !document.documentElement.hasAttribute("data-standalone");
  const tell = message => {
    clearTimeout(announcement);
    $("live").textContent = "";
    announcement = setTimeout(() => { $("live").textContent = message; }, 130);
  };
  const button = (action, text, cls = "outline", attrs = "") =>
    `<button type="button" class="${cls}" data-action="${action}" ${attrs}>${text}</button>`;
  const fraction = r => `${r.n} / ${r.d}`;
  const key = (name, i) => `<span class="key ${colors[i]}"><i></i>${name}</span>`;
  const kicker = (num, name) => `<p class="kicker">${num} / ${name}</p>`;

  function render(page, focus = true) {
    $("steps").innerHTML = names.map((name, i) =>
      `<div class="step${i < page ? " done" : ""}" ${i === page ? 'aria-current="step"' : ""}>
        <span>${i < page ? icon("tick") : "0" + (i + 1)}</span>${name}</div>`).join("");
    document.title = names[page] + " · Same Headline";
    body.innerHTML = [predictView, buildView, explainView, checkView][page]();
    if (page === 1) updateBoard(false);
    if (page === 2) {
      recalc();
      mapReadout(state.pinned);
      restoreQuestion("equal");
      restoreQuestion("claim");
    }
    if (page === 3) restoreCheck();
    if (focus) {
      clearTimeout(announcement);
      $("live").textContent = "";
      body.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  function seats(n, passed) {
    return `<div class="seats" aria-hidden="true" style="--cols:${n / 5}">` +
      Array.from({length:n}, (_, j) => `<i class="${j < passed ? "filled" : ""}"></i>`).join("") + "</div>";
  }
  const legend = `<div class="legend"><span><i class="filled"></i>Passed</span><span><i></i>Did not pass</span></div>`;
  function predictView() {
    return `<div class="intro">
      ${kicker("Campus desk", "Fictional report")}
      <h1>East leads, <span class="east">74%</span> to <span class="west">56%</span>.</h1>
      <p>In each study room, 100 students took the same test. Some took it for the first time. Others had taken it before.</p>
    </div>
    <div class="sheet report">
      <div class="sheet-head"><h2>Test results</h2>${legend}</div>
      <div class="rooms">${M.rooms.map((room, i) => `
        <section class="room ${colors[i]}" aria-label="${room.name} results">
          <div class="room-name"><h3>${key(room.name, i)}</h3><strong>${room.total}<small> / 100 passed</small></strong></div>
          ${seats(100, room.total)}
          <p class="mix"><span><b>${room.first}</b> first-time</span><span><b>${room.returning}</b> returning</span></p>
        </section>`).join("")}
      </div>
    </div>
    <div class="question-row">
      <div><h2 id="prediction">Could West have a higher pass rate in <em>both</em> groups?</h2>
        <p>Make a prediction, then try it with the numbers.</p></div>
      <div class="actions choices" role="group" aria-labelledby="prediction">${predictions.map((text, i) =>
        button("predict", text + icon("forward"), "outline", `data-id="${i}"`)).join("")}</div>
    </div>`;
  }

  function roomEditor(room, i) {
    const name = room.name;
    return `<section class="room ${colors[i]}" aria-label="${name} pass counts">
      <div class="room-name">
        <h2>${key(name, i)}</h2>
        <span class="fixed">${icon("lock")} ${room.total} / 100 passed</span>
      </div>
      <div class="subgrid" aria-hidden="true" id="dots${i}" style="--first:${room.first}fr;--returning:${room.returning}fr"></div>
      <div class="breakout"><span>First-time <b id="f${i}"></b></span><span>Returning <b id="r${i}"></b></span></div>
      <label class="range-label" for="slide${i}">${name} first-time passes <strong aria-hidden="true" id="number${i}"></strong></label>
      <div class="control">
        ${button("nudge", "−", "square", `aria-label="Subtract one ${name} first-time pass" data-id="${i}" data-delta="-1"`)}
        <input type="range" id="slide${i}" data-id="${i}" min="${room.min}" max="${room.max}" step="1" value="${state.pair[i]}" aria-describedby="rules">
        ${button("nudge", "+", "square", `aria-label="Add one ${name} first-time pass" data-id="${i}" data-delta="1"`)}
      </div>
    </section>`;
  }
  function buildView() {
    return `<div class="intro compact">
      ${kicker("Campus desk", "Your prediction: " + predictions[state.guess])}
      <h1>Put West ahead in both groups.</h1>
      <p id="rules">Use the sliders to move passes between groups. Each room keeps the same group sizes and total passes.</p>
    </div>
    <div class="sheet editor">
      <div id="compact-rates" aria-hidden="true"></div>
      <div class="rooms">${M.rooms.map(roomEditor).join("")}</div>
      <div class="tools">${legend}<div class="actions">
        ${button("undo", icon("undo") + "Undo", "quiet", 'id="undo"')}
        ${button("reset", icon("reset") + "Reset counts", "quiet", 'id="reset"')}
      </div></div>
    </div>
    <section class="result" aria-label="Live group comparisons"><div id="table"></div>
      <div class="tray" id="tray">
        <div><strong id="progress"></strong><p id="comment"></p></div>
        <div class="actions">
          ${button("hint", icon("light") + "Hint", "outline", 'id="hint"')}
          ${button("pin", "Compare splits" + icon("forward"), "primary", 'id="pin" hidden')}
        </div>
      </div>
      <div class="help" id="help" hidden></div>
    </section>
    <details class="info"><summary>Why can’t West go below 36?</summary>
      <p>Only 20 returning students took the test in West. Even if all 20 passed, at least 36 of West’s 56 passes must come from first-time students. East has only 20 first-time students, so its first-time count can range from 0 to 20.</p>
    </details>`;
  }

  function table(pair, name, total = false) {
    const a = M.analyze(pair);
    const labels = ["First-time", "Returning", "Overall"];
    return `<table class="rates"><caption class="${total ? "" : "sr"}">${name}</caption>
      <thead><tr><th scope="col">Group</th><th scope="col" class="east">East</th><th scope="col" class="west">West</th><th scope="col">Leader</th></tr></thead>
      <tbody>${[a.first, a.returning, ...(total ? [a.pooled] : [])].map((row, j) => {
        const ahead = M.leader(...row);
        return `<tr><th scope="row">${labels[j]}</th>
          ${row.map(r => `<td><span class="frac">${fraction(r)}</span><b>${M.label(r)}</b></td>`).join("")}
          <td><span class="leader ${ahead.toLowerCase()}">${ahead}</span></td></tr>`;
      }).join("")}</tbody></table>`;
  }
  function setPair(next, save = true) {
    M.analyze(next);
    if (next.every((n, i) => n === state.pair[i])) return;
    if (save) {
      state.history.push(state.pair.slice());
      if (state.history.length > 500) state.history.shift();
    }
    state.pair = next.slice();
    updateBoard();
  }
  function hintText() {
    const step = M.hintStep(state.pair);
    if (!step || !state.hints) return "";
    const suggestions = [
      "One pass changes the rate by 5 percentage points in a group of 20, but only 1.25 points in a group of 80. Which room has the smaller first-time group?",
      "A pass moved from first-time to returning lowers one rate and raises the other. Aim for a low first-time rate in East and a high returning rate in West.",
      `From here, ${step.direction > 0 ? "add one to" : "subtract one from"} ${M.rooms[step.i].name}’s first-time count. This hint updates after each move.`
    ];
    return `<p><b>Hint ${state.hints} of 3.</b> ${suggestions[state.hints - 1]}</p>` +
      (state.hints === 3 ? button("example", "Load a worked example", "link") : "");
  }
  function updateBoard(announce = true) {
    const a = M.analyze(state.pair);
    M.rooms.forEach((room, i) => {
      const first = a.first[i], ret = a.returning[i];
      $("dots" + i).innerHTML = seats(first.d, first.n) + seats(ret.d, ret.n);
      $("slide" + i).value = first.n;
      $("slide" + i).setAttribute("aria-valuetext", `${first.n} of ${first.d} first-time students passed; ${ret.n} of ${ret.d} returning students passed`);
      $("number" + i).textContent = first.n;
      $("f" + i).textContent = fraction(first);
      $("r" + i).textContent = fraction(ret);
    });
    body.querySelectorAll("[data-action=nudge]").forEach(el => {
      const i = Number(el.dataset.id);
      const next = state.pair[i] + Number(el.dataset.delta);
      el.setAttribute("aria-disabled", next < M.rooms[i].min || next > M.rooms[i].max);
    });
    $("undo").setAttribute("aria-disabled", state.history.length === 0);
    $("reset").setAttribute("aria-disabled", state.pair.every((v, i) => v === M.initial[i]));
    $("compact-rates").innerHTML = [a.first, a.returning].map((rates, i) =>
      `<div><span>${i ? "Returning" : "First-time"}</span> <b class="east">${M.label(rates[0])}</b> vs. <b class="west">${M.label(rates[1])}</b></div>`
    ).join("") + `<strong>${a.won ? "West leads twice. Compare below." : "East vs. West"}</strong>`;
    $("table").innerHTML = table(state.pair, "Current pass rates by group");
    const n = a.leads.filter(name => name === "West").length;
    $("progress").textContent = a.won ? "West leads both groups." : `West leads ${n} of 2 groups.`;
    $("comment").textContent = a.won ? "East still leads overall, 74% to 56%. Save this split to see why." :
      a.kind === "tie" ? "A tie doesn’t count. West’s rate must be higher in each row." :
      a.kind === "split" ? "One row still favors East. Watch which group changes faster." :
      "Check the percentage in each row.";
    $("tray").classList.toggle("success", a.won);
    $("pin").hidden = !a.won;
    $("hint").hidden = a.won;
    $("hint").innerHTML = icon("light") + (state.hints === 3 ? "Hide hints" : state.hints ? "Next hint" : "Hint");
    $("help").hidden = a.won || !state.hints;
    $("help").innerHTML = hintText();
    if (announce) tell(`First-time: ${M.label(a.first[0])} East, ${M.label(a.first[1])} West. Returning: ${M.label(a.returning[0])} East, ${M.label(a.returning[1])} West. ${$("progress").textContent}`);
  }

  const questions = {
    equal: {
      prompt: "Who would lead if each group counted for half in both rooms?",
      options: [
        "East would lead because it still has 74 passes.",
        "The rooms would tie because each group gets equal weight.",
        "West would lead because both of its group rates are higher."
      ],
      feedback: [
        "The 74 passes come from a mix of 20 first-time and 80 returning students. A half-and-half calculation gives the two groups equal weight instead.",
        "Equal weights do not make the rates equal. Compare the two numbers in each row of your saved split.",
        "West leads in both rows. With the same weights in each room, it keeps that lead."
      ],
      correct: 2
    },
    claim: {
      prompt: "Which sentence can the campus editor print?",
      options: [
        "Moving a student to West would raise that student’s chance of passing.",
        "In the saved split, West led in each group and East led overall.",
        "The overall rates prove that East led among returning students."
      ],
      feedback: [
        "These are different students. We don’t know how the same student would have fared in the other room.",
        "The saved counts support both comparisons. They cannot tell us what caused either one.",
        "Compare the two tables again. The returning group changes leaders even though neither overall rate changes."
      ],
      correct: 1
    },
    sports: {
      prompt: "An editor wants to give each season half the weight. Would that reproduce the two-year batting averages?",
      options: [
        "Yes. Each player played in both seasons.",
        "Yes. Justice led each year, so he must lead across the two years.",
        "No. Jeter had most of his at-bats in 1996, when both players hit at a higher rate."
      ],
      feedback: [
        "The seasons count in proportion to each player’s at-bats. Compare Jeter’s 48 at-bats in 1995 with his 582 in 1996.",
        "Justice led each year, but pooling gives each at-bat the same weight. Look at Jeter’s two-year fraction.",
        "About 92% of Jeter’s at-bats came in 1996, compared with about 25% of Justice’s. Giving each season half the weight would answer a different question."
      ],
      correct: 2
    },
    library: {
      prompt: "Could South lead overall in this report?",
      options: [
        "No. Each branch has the same mix, and North leads in both rows.",
        "Yes. Combining two groups always reverses the result.",
        "We need individual records to find the overall rates."
      ],
      feedback: [
        "North has 25 of 40 on time. South has 23 of 40. Both branches give each row half the weight.",
        "A reversal is possible with unequal weights. Here every group has 20 books. Add the on-time counts for each branch.",
        "The table already gives both the number on time and the number due. Add them separately for each branch."
      ],
      correct: 0
    }
  };
  function quiz(id) {
    const q = questions[id];
    const level = id === "equal" || id === "claim" ? 2 : 3;
    return `<div class="quiz" id="quiz-${id}" role="group" aria-labelledby="q-${id}">
      <h${level} id="q-${id}">${q.prompt}</h${level}>
      ${q.options.map((option, i) => button("answer", `<span>${String.fromCharCode(65 + i)}</span>${option}`, "answer",
        `data-q="${id}" data-id="${i}" aria-pressed="false"`)).join("")}
      <p class="feedback" id="feedback-${id}" role="status" hidden></p></div>`;
  }
  function solved(id) {
    return id === "totals" ? state.answers.totals === true : state.answers[id] === questions[id].correct;
  }
  function restoreQuestion(id) {
    const ans = state.answers[id];
    if (ans === undefined) return;
    $("quiz-" + id).querySelectorAll("button").forEach(el => {
      el.setAttribute("aria-pressed", Number(el.dataset.id) === ans);
      el.setAttribute("aria-disabled", solved(id));
    });
    const p = $("feedback-" + id);
    p.hidden = false;
    p.textContent = questions[id].feedback[ans];
    p.className = "feedback " + (solved(id) ? "right" : "retry");
    if (id === "equal") $("reason").hidden = !solved(id);
    if (id === "claim") $("to-check").hidden = !solved(id);
    if (id === "sports") $("library").hidden = !solved(id);
    if (id === "library" && solved(id)) {
      $("exit").hidden = false;
      $("slip-preview").textContent = exitSlip();
    }
  }

  function mapPanel() {
    const labels = { east:"East twice", west:"West twice", split:"One each", tie:"At least one tie" };
    return `<details class="sheet map"><summary>Explore all ${M.cases.length} possible splits</summary>
      <p>Each square shows a possible pair of first-time pass counts. The map counts the possibilities without assigning them probabilities.</p>
      <div class="atlas">
        <div>
          <p class="axis">West first-time passes: 56 at top, 36 at bottom</p>
          <div class="lattice" id="lattice" aria-hidden="true">${M.cases.map((item, i) =>
            `<i class="${item.kind}" data-point="${i}"></i>`).join("")}</div>
          <p class="axis">East first-time passes: 0 to 20, left to right</p>
        </div>
        <div>
          <ul class="map-key">${Object.entries(M.counts).map(([kind, n]) =>
            `<li><i class="${kind}"></i>${labels[kind]} <b>${n}</b></li>`).join("")}</ul>
          <p>Pick a square or move the sliders. Your saved split stays put.</p>
          ${M.rooms.map((room, i) => `<div class="${colors[i]}">
            <label class="range-label" for="map${i}">${room.name} first-time passes <strong id="v${i}"></strong></label>
            <input type="range" id="map${i}" value="${state.pinned[i]}" min="${room.min}" max="${room.max}">
          </div>`).join("")}
          <p id="preview" role="status"></p>
        </div>
      </div>
    </details>`;
  }
  function mapReadout(pair) {
    const a = M.analyze(pair);
    pair.forEach((value, i) => {
      $("map" + i).value = value;
      $("v" + i).textContent = value;
    });
    const place = (M.rooms[1].max - pair[1]) * (M.rooms[0].max + 1) + pair[0];
    $("lattice").querySelector(".cursor")?.classList.remove("cursor");
    $("lattice").children[place].classList.add("cursor");
    $("preview").textContent = `East vs. West: first-time ${M.label(a.first[0])} vs. ${M.label(a.first[1])} (${a.leads[0]}), returning ${M.label(a.returning[0])} vs. ${M.label(a.returning[1])} (${a.leads[1]}).`;
  }
  function explainView() {
    return `<div class="intro compact">${kicker("Campus desk", "The edit")}
      <h1>Same headline. Different leaders.</h1>
      <p>Your prediction: ${predictions[state.guess]}. Both tables fit the report. Only the second puts West ahead in each group.</p></div>
    <div class="compare">
      <div class="sheet">${table(M.initial, "Starting split", true)}</div>
      <div class="sheet">${table(state.pinned, "Saved split", true)}</div>
    </div>
    <section class="sheet exercise">
      ${quiz("equal")}
      <div class="flow">${button("back-build", icon("back") + "Edit split", "quiet")}</div>
    </section>
    <div id="reason" hidden>
    <div class="explanation">
      <h2>Where did East’s lead come from?</h2>
      <p>Returning students passed at a higher rate in each room in the saved split. They made up 80% of East but only 20% of West. That higher rate carries more weight in East’s overall result.</p>
      <p>Statisticians call this reversal <strong>Simpson’s paradox</strong>. A comparison can change direction when we pool groups with different weights.</p>
    </div>
    <section class="sheet mix-lab">
      <h2>Give both rooms the same mix</h2>
      <p>Keep the saved group rates. Change only how much each group counts in both rooms.</p>
      <div class="weights">
        <div>
          <label class="range-label" for="weight">First-time share <strong id="share"></strong></label>
          <input type="range" id="weight" min="0" max="100" step="1" value="${state.weight}">
          <div class="edges"><span>All returning</span><span>All first-time</span></div>
          ${button("half", "Use 50 / 50", "link")}
        </div>
        <div id="bars"></div>
      </div>
      <p id="difference" role="status"></p>
      <details><summary>Show the weighted calculation</summary><div id="arithmetic"></div></details>
    </section>
    ${mapPanel()}
    <section class="sheet exercise">
      ${quiz("claim")}
      <div class="flow">${button("to-check", "Try a new story" + icon("forward"), "primary", 'id="to-check" hidden')}</div>
    </section>
    </div>`;
  }
  function recalc() {
    const share = Number($("weight").value);
    state.weight = share;
    const a = M.analyze(state.pinned);
    const rates = M.standardize(state.pinned, share);
    $("share").textContent = share + "%";
    $("weight").setAttribute("aria-valuetext", `${share}% first-time, ${100 - share}% returning`);
    $("bars").innerHTML = rates.map((r, i) => `<div class="barrow ${colors[i]}"><b>${M.rooms[i].name}</b>
      <div aria-hidden="true"><i style="width:${M.percent(r)}%"></i></div><b>${M.format(M.percent(r), 4)}</b></div>`).join("");
    const gap = Number((M.percent(rates[1]) - M.percent(rates[0])).toFixed(4));
    $("difference").textContent = `With ${share}% first-time and ${100 - share}% returning, West leads by ${gap} percentage ${gap === 1 ? "point" : "points"}.`;
    $("arithmetic").innerHTML = rates.map((r, i) =>
      `<p><b>${M.rooms[i].name}:</b> (${share}/100 × ${M.label(a.first[i])}) + (${100 - share}/100 × ${M.label(a.returning[i])}) = ${M.format(M.percent(r), 4)}</p>`).join("");
  }

  const players = ["Derek Jeter", "David Justice"];
  function checkView() {
    return `<div class="intro compact">${kicker("Sports desk", "Real data")}
      <h1>Who led across both seasons?</h1>
      <p>David Justice had a higher batting average than Derek Jeter in each season. A reporter says Justice must also have led across both years. Check that claim.</p></div>
    <section class="sheet exercise">
      <h2>1995 and 1996 regular seasons</h2>
      <p>Batting average means hits divided by at-bats. Each cell shows hits / at-bats and the average to three decimal places.</p>
      <table class="sports">
        <caption class="sr">Hits, at-bats and batting average by player and year</caption>
        <thead><tr><th scope="col">Player</th><th scope="col">1995</th><th scope="col">1996</th></tr></thead>
        <tbody>${M.seasons.map((row, i) => `<tr><th scope="row">${players[i]}</th>
          ${row.map(r => `<td>${fraction(r)} <b>${(r.n / r.d).toFixed(3)}</b></td>`).join("")}</tr>`).join("")}</tbody>
      </table>
      <p class="source-note">Source: MLB player records. ${button("sources", "View sources", "link")}</p>
      <form id="totals" novalidate>
        <h3>Add the two years for each player.</h3>
        ${players.map((name, i) => `<fieldset><legend>${name}</legend>
          ${["Hits", "At-bats"].map((label, j) => `<label>${label}<input id="n${i * 2 + j}" aria-describedby="sum-note" required type="text" inputmode="numeric" maxlength="4" pattern="[0-9]+" autocomplete="off"></label>`).join("")}</fieldset>`).join("")}
        <button class="primary" type="submit" id="verify">Check totals</button>
        <p class="feedback" id="sum-note" role="status" hidden></p>
      </form>
      <div id="why" hidden>${quiz("sports")}</div>
    </section>
    <section class="sheet exercise" id="library" hidden>
      ${kicker("Library desk", "Fictional report")}
      <h2>On-time book returns</h2>
      <p>Each branch had 20 fiction books and 20 nonfiction books due. The table shows how many came back on time.</p>
      <table class="sports">
        <caption class="sr">On-time returns out of books due</caption>
        <thead><tr><th scope="col">Books</th><th scope="col">North</th><th scope="col">South</th></tr></thead>
        <tbody><tr><th scope="row">Fiction</th><td>9 / 20</td><td>8 / 20</td></tr>
          <tr><th scope="row">Nonfiction</th><td>16 / 20</td><td>15 / 20</td></tr></tbody>
      </table>
      ${quiz("library")}
    </section>
    <section class="sheet exit" id="exit" hidden>
      <h2>File your correction</h2>
      <p>Finish this sentence aloud or on paper: “East leads overall, but before recommending a room I’d need to know…”</p>
      <p>Your slip includes the saved split, help used and first attempts. It stays on this device unless you share it.</p>
      <details><summary>Read your exit slip</summary><pre id="slip-preview"></pre></details>
      <div class="actions">${button("slip", icon("down") + "Save exit slip", "primary")}
      ${button("print-slip", icon("print") + "Print", "outline")}</div>
    </section>
    <div class="flow">${button("back-explain", icon("back") + "Review the rooms", "quiet")}</div>`;
  }
  const totals = M.seasons.map(M.pool);
  const expected = totals.flatMap(r => [r.n, r.d]);
  function verify() {
    const fields = expected.map((_, i) => $("n" + i));
    const values = fields.map(el => el.value.trim());
    const invalid = values.findIndex(v => !/^\d{1,4}$/.test(v));
    const note = $("sum-note");
    note.hidden = false;
    note.className = "feedback retry";
    fields.forEach(el => el.removeAttribute("aria-invalid"));
    if (invalid !== -1) {
      fields[invalid].setAttribute("aria-invalid", "true");
      note.textContent = "Enter a whole number in each box. Use the counts before and after the slash.";
      fields[invalid].focus();
      return;
    }
    const numbers = values.map(Number);
    state.first.totals ??= numbers;
    const wrong = numbers.findIndex((v, i) => v !== expected[i]);
    if (wrong !== -1) {
      const i = Math.floor(wrong / 2);
      const row = M.seasons[i];
      const attr = wrong % 2 ? "d" : "n";
      fields[wrong].setAttribute("aria-invalid", "true");
      note.textContent = `Check ${players[i]}’s ${attr === "d" ? "at-bats" : "hits"}. Add ${row[0][attr]} and ${row[1][attr]}.`;
      fields[wrong].focus();
      return;
    }
    state.draft = values;
    state.answers.totals = true;
    fields.forEach(el => { el.readOnly = true; });
    $("verify").hidden = true;
    $("why").hidden = false;
    note.className = "feedback right";
    note.textContent = `Jeter led overall. ${totals.map((r, i) => players[i] + ": " + fraction(r) + " = " + (r.n / r.d).toFixed(3)).join(". ")}.`;
  }
  function restoreCheck() {
    const nums = state.draft || [];
    nums.forEach((v, i) => { $("n" + i).value = v; });
    if (solved("totals")) verify();
    restoreQuestion("sports");
    restoreQuestion("library");
  }

  function exitSlip() {
    const s = M.analyze(state.pinned);
    function answer(id) {
      const q = questions[id];
      return [q.prompt, "First answer: " + q.options[state.first[id]],
        "After checking: " + q.options[state.answers[id]], ""].join("\n");
    }
    const numbers = state.first.totals;
    return [
      "SAME HEADLINE  /  Exit slip",
      "",
      "Could West lead within both groups? Initial prediction: " + predictions[state.guess],
      "Highest hint viewed: " + (state.maxHints || 0) + " of 3",
      "Worked example loaded: " + (state.usedExample ? "yes" : "no"),
      "",
      "Saved split (fictional)",
      ...["first", "returning", "pooled"].map((group, i) =>
        ["First-time", "Returning", "Overall"][i] + ": " +
        s[group].map((r, j) => M.rooms[j].name + " " + fraction(r) + " (" + M.label(r) + ")").join("; ")),
      "",
      answer("equal"), answer("claim"),
      "Baseball: first complete attempt, hits / at-bats",
      ...players.map((name, i) => `${name}: ${numbers[2 * i]} / ${numbers[2 * i + 1]}`),
      "Checked totals: Jeter 195 / 630, Justice 149 / 551.",
      "",
      answer("sports"), answer("library"),
      "In my own words: How can the leader change when we combine the groups?",
      "", "", "What information would I need before recommending a study room?",
      ""
    ].join("\n");
  }
  const worksheet = [
    "SAME HEADLINE  /  Copy desk worksheet",
    "",
    "CAMPUS DESK  /  Fictional data",
    "East had 74 passes in 100 tests. West had 56 in 100. Each student took one test in this report.",
    "Could West have a higher pass rate among both first-time and returning students? Predict before calculating.",
    "Prediction and reason: _______________________________________________",
    "",
    "                         East             West",
    "First-time passes        12 / 20          42 / 80",
    "Returning passes         62 / 80          14 / 20",
    "",
    "Find different pass counts. Keep every group size and both overall rates. Try to put West ahead in each row.",
    "First-time passes       ___ / 20         ___ / 80",
    "Returning passes        ___ / 80         ___ / 20",
    "",
    "Calculate the rates. If first-time and returning students counted equally, who would lead? What can you tell a student choosing a room?",
    "_____________________________________________________________________",
    "_____________________________________________________________________",
    "",
    "SPORTS DESK  /  MLB regular seasons, hits / at-bats",
    "                   1995           1996           Combined",
    "Derek Jeter        12 / 48        183 / 582      ___ / ___",
    "David Justice     104 / 411        45 / 140      ___ / ___",
    "Who led in each season? Across both? Explain the role of at-bats.",
    "_____________________________________________________________________",
    "",
    "LIBRARY DESK  /  Fictional data, on-time returns / books due",
    "North: fiction 9 / 20, nonfiction 16 / 20.",
    "South: fiction 8 / 20, nonfiction 15 / 20.",
    "Could South lead overall? Explain what differs from the sports story.",
    "_____________________________________________________________________"
  ].join("\n");
  function download(name, content, mime) {
    const uri = URL.createObjectURL(new Blob([content], {type: mime + ";charset=utf-8"}));
    const a = document.createElement("a");
    a.href = uri;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(uri), 30000);
    tell("Download requested: " + name);
  }
  function paper(text) {
    document.querySelector("dialog[open]")?.close();
    $("paper").textContent = text;
    document.body.classList.add("for-print");
    window.print();
  }
  window.addEventListener("afterprint", () => {
    document.body.classList.remove("for-print");
    $("paper").textContent = "";
  });
  function openDialog(name) {
    const dialog = $(name);
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  document.addEventListener("input", event => {
    const el = event.target;
    if (el.id === "weight") recalc();
    if (el.id.startsWith("slide")) {
      const next = state.pair.slice();
      next[Number(el.dataset.id)] = Number(el.value);
      setPair(next);
    }
    if (el.id === "map0" || el.id === "map1") {
      mapReadout([Number($("map0").value), Number($("map1").value)]);
    }
    if (el.closest("#totals")) {
      state.draft = expected.map((_, i) => $("n" + i).value);
      el.removeAttribute("aria-invalid");
    }
  });
  document.addEventListener("submit", event => {
    if (event.target.id !== "totals") return;
    event.preventDefault();
    verify();
    if (solved("totals")) {
      $("q-sports").tabIndex = -1;
      $("q-sports").focus({preventScroll: true});
      $("sum-note").scrollIntoView({block:"nearest"});
    }
  });
  document.addEventListener("click", event => {
    const tile = event.target.closest("[data-point]");
    if (tile) {
      mapReadout(M.cases[Number(tile.dataset.point)].pair);
      return;
    }
    const el = event.target.closest("[data-action]");
    if (!el || el.getAttribute("aria-disabled") === "true") return;
    const index = Number(el.dataset.id);
    const action = el.dataset.action;
    switch (action) {
      case "guide": case "sources": case "restart": openDialog(action); break;
      case "close": el.closest("dialog").close(); break;
      case "confirm":
        $("restart").close();
        state = makeState();
        render(0);
        break;
      case "predict":
        state.guess = index;
        render(1);
        break;
      case "nudge": {
        const next = state.pair.slice();
        next[index] += Number(el.dataset.delta);
        setPair(next);
        break;
      }
      case "undo": if (state.history.length) setPair(state.history.pop(), false); break;
      case "reset": setPair(M.initial); break;
      case "hint":
        state.hints = (state.hints + 1) % 4;
        state.maxHints = Math.max(state.maxHints || 0, state.hints);
        updateBoard(false);
        tell($("help").querySelector("p")?.textContent || "Hints hidden.");
        break;
      case "example":
        state.usedExample = true;
        setPair(M.example);
        $("pin").focus();
        break;
      case "pin":
        if (M.analyze(state.pair).won) {
          state.pinned = state.pair.slice();
          render(2);
        }
        break;
      case "half": $("weight").value = 50; recalc(); break;
      case "back-build": render(1); break;
      case "answer": {
        const id = el.dataset.q;
        if (solved(id)) return;
        state.first[id] ??= index;
        state.answers[id] = index;
        restoreQuestion(id);
        $("feedback-" + id).scrollIntoView({block:"nearest"});
        break;
      }
      case "to-check": if (solved("claim")) render(3); break;
      case "back-explain": render(2); break;
      case "slip": download("same-headline-exit.txt", exitSlip(), "text/plain"); break;
      case "print-slip": paper(exitSlip()); break;
      case "sheet": paper(worksheet); break;
    }
  });
  render(0, false);
})();
