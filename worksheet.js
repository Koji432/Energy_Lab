const ideas = [
  [
    "発生型",
    "すでに困っていること",
    "誰が、どんな場面で困っていますか？",
    "alert",
  ],
  [
    "探索型",
    "あったらいいこと・これから心配なこと",
    "もっと便利にしたいことはありますか？",
    "spark",
  ],
];
const questions = [
  ["問題のタイプ", ["発生型", "探索型"]],
  ["問題の範囲", ["家庭生活", "学校生活", "身近な地域"]],
  ["誰の問題か", ["自分", "お家の人", "友人", "地域の人"]],
  ["目標の分類", ["生活を便利に", "防災・減災", "安全", "健康・福祉"]],
];
const record = [
  ["classroom", "組"],
  ["number", "番"],
  ["student", "名前"],
  ["lesson", "学習日"],
];

function choices([title, options], i) {
  return `<div class="ws-row" role="group" id="group-${i}" aria-labelledby="question-${i}">
    <span id="question-${i}"><b>${i + 2}</b>${title}</span>
    <div class="ws-options">${[...options, "その他"]
      .map(
        (option, n) =>
          `<label><input type="checkbox" value="${option}" ${n === options.length ? "data-other" : ""}><span>${option}</span></label>`,
      )
      .join("")}
    <input type="text" hidden aria-label="${title}のその他" placeholder="具体的に入力">
    </div></div>`;
}

export function createWorksheet(panel, planner, icon, onDesign) {
  const $ = (id) => panel.querySelector("#" + id);
  const answer = (id) => $(id).value.trim();
  const next = icon("arrow");
  panel.innerHTML = `
  <form autocomplete="off">
    <div class="ws-head">
      <nav aria-label="問題設定の手順">
        <button id="discover" aria-controls="ideas" aria-pressed="true"><b>1</b>問題を見つける</button>
        <i></i>
        <button id="organize" aria-controls="task" aria-pressed="false"><b>2</b>課題を決める</button>
      </nav>
      <div class="ws-tools">
        <button id="record-toggle" aria-label="学習記録" title="学習記録" aria-expanded="false" aria-controls="record">${icon("person")}<span>学習記録</span></button>
        <button id="print-sheet" title="印刷" aria-label="印刷">${icon("print")}</button>
      </div>
    </div>
    <div id="record" hidden>${record.map(([key, title], i) => `<label>${title}<input id="${key}" type="${i === 3 ? "date" : "text"}" ${i < 2 ? 'inputmode="numeric"' : ""}></label>`).join("")}</div>
    <div id="ideas">
      <div class="ws-content">
        <div class="ws-title">
          <h2>身近な問題を見つけよう</h2>
          <button id="example-toggle" aria-expanded="false" aria-controls="ws-example">${icon("bulb")}記入例</button>
        </div>
        <p>家庭や学校、地域で、センサを使って負荷を自動でオン・オフすると、何が解決できるでしょうか。</p>
        <div id="ws-example" hidden>
          <div><strong>発生型の問題</strong>福祉施設で、懐中電灯のスイッチを動かせず困っている人がいた。</div>
          ${next}<div><strong>作りたい装置</strong>持ち上げると点灯し、置くと消灯するライト。スイッチを動かさずに使える。</div>
        </div>
        <div class="ws-ideas">${ideas
          .map(
            ([name, note, hint, symbol], i) => `
          <section aria-label="${name}">
            <header><i>${icon(symbol)}</i><div><h3>${name}</h3><p>${note}</p></div></header>
            <label>こんな問題なら<textarea id="problem-${i}" aria-label="${name}の問題" placeholder="${hint}"></textarea></label>
            <div class="ws-flow">${next}</div>
            <label>こんな装置を作りたい<textarea id="device-${i}" aria-label="${name}の装置" placeholder="何を感知して、どう動く装置ですか？"></textarea></label>
          </section>`,
          )
          .join("")}</div>
      </div>
      <div class="plan-foot">
        <span class="ws-warning">再読み込みで入力内容は消えます</span>
        <button class="primary" id="next-task">課題を決める ${next}</button>
      </div>
    </div>
    <div id="task" hidden>
      <div class="ws-content">
        <div class="ws-title"><h2>解決したい問題を整理しよう</h2></div>
        <div class="ws-row">
          <label for="target"><b>1</b>解決したい問題</label>
          <div id="use-idea" hidden>${ideas.map(([name], i) => `<button data-idea="${i}">${name}の案を使う</button>`).join("")}</div>
          <textarea id="target" placeholder="どんな問題を解決したいですか？"></textarea>
        </div>
        ${questions.map(choices).join("")}
        <div class="ws-row">
          <label for="solution"><b>6</b>理想の解決策</label>
          <textarea id="solution" placeholder="どんな装置があったら解決できますか？"></textarea>
        </div>
        <div class="ws-row">
          <label for="product"><b>7</b>どんな製作品を作るか</label>
          <button id="draw-toggle" aria-controls="drawing" aria-expanded="false">${icon("pen")}図を描く</button>
          <textarea id="product" placeholder="どこに取り付けて、どのように動作する装置にしますか？"></textarea>
          <div id="drawing" hidden>
            <svg id="sketch" viewBox="0 0 720 280" role="img" aria-label="製作品のスケッチ"></svg>
            <div class="ws-tools">
              <button id="stroke-undo">${icon("undo")}元に戻す</button>
              <button id="stroke-redo">${icon("redo")}やり直す</button>
            </div>
          </div>
        </div>
      </div>
      <div class="plan-foot">
        <button id="back-ideas">${next}戻る</button>
        <button class="primary" id="next-design">問題解決の設計へ ${next}</button>
      </div>
    </div>
  </form>`;
  // Use only in-page controls on shared devices. Never send worksheet data.
  panel
    .querySelectorAll("button")
    .forEach((button) => (button.type = "button"));
  panel.querySelector("form").onsubmit = (event) => event.preventDefault();
  for (const id of ["record-toggle", "example-toggle", "draw-toggle"]) {
    const button = $(id),
      region = $(button.getAttribute("aria-controls"));
    button.onclick = () => {
      region.hidden = !region.hidden;
      button.setAttribute("aria-expanded", !region.hidden);
    };
  }
  for (const checkbox of panel.querySelectorAll("[data-other]")) {
    checkbox.onchange = () => {
      const field = checkbox
        .closest(".ws-row")
        .querySelector("input[type=text]");
      field.hidden = !checkbox.checked;
      if (checkbox.checked) field.focus();
    };
  }
  const useButtons = [...$("use-idea").children];
  const types = $("group-0").querySelectorAll("input[type=checkbox]");
  let copied;
  function useIdea(i) {
    const problem = answer("problem-" + i),
      device = answer("device-" + i);
    const edited =
      (answer("target") && answer("target") !== copied?.problem) ||
      (answer("solution") && answer("solution") !== copied?.device);
    if (
      edited &&
      !confirm("解決したい問題と理想の解決策を、選んだ案に置き換えますか？")
    )
      return;
    $("target").value = problem;
    $("solution").value = device;
    copied = { i, problem, device };
    types[0].checked = i === 0;
    types[1].checked = i === 1;
  }
  useButtons.forEach((b, i) => (b.onclick = () => useIdea(i)));
  function page(second) {
    $("ideas").hidden = second;
    $("task").hidden = !second;
    $("discover").setAttribute("aria-pressed", !second);
    $("organize").setAttribute("aria-pressed", second);
    if (second) {
      const filled = [];
      useButtons.forEach((button, i) => {
        button.hidden = !answer("problem-" + i) && !answer("device-" + i);
        if (!button.hidden) filled.push(i);
      });
      $("use-idea").hidden = !filled.length;
      // Refresh only untouched copies when a student revises the original idea.
      if (copied && filled.includes(copied.i)) {
        for (const [field, key] of [
          ["target", "problem"],
          ["solution", "device"],
        ]) {
          if (answer(field) === copied[key]) {
            copied[key] = answer(key + "-" + copied.i);
            $(field).value = copied[key];
          }
        }
      }
      if (
        !copied &&
        filled.length === 1 &&
        !answer("target") &&
        !answer("solution") &&
        ![...types].some((t) => t.checked)
      )
        useIdea(filled[0]);
    }
    window.scrollTo(0, 0);
  }
  $("next-task").onclick = $("organize").onclick = () => page(true);
  $("back-ideas").onclick = $("discover").onclick = () => page(false);
  $("next-design").onclick = onDesign;
  setupDrawing($("sketch"), $("stroke-undo"), $("stroke-redo"));

  const summary = document.createElement("details");
  summary.id = "my-task";
  summary.hidden = true;
  summary.innerHTML = "<summary>自分の課題</summary><div></div>";
  planner.prepend(summary);
  function describe(container, title, text) {
    const row = document.createElement("div");
    const key = document.createElement("strong"),
      value = document.createElement("span");
    key.textContent = title;
    value.textContent = text;
    row.append(key, value);
    container.append(row);
  }
  function showAnswers(container, print) {
    const add = (title, text) => {
      if (text || print) describe(container, title, text);
    };
    add("解決したい問題", answer("target"));
    questions.forEach(([title], i) => {
      const set = $("group-" + i);
      const values = [...set.querySelectorAll("input:checked")].map((c) => {
        const other = set.querySelector("input[type=text]").value.trim();
        return c.hasAttribute("data-other") && other ? other : c.value;
      });
      add(title, values.join("、"));
    });
    add("理想の解決策", answer("solution"));
    add("製作品", answer("product"));
    if ($("sketch").childElementCount) {
      const svg = $("sketch").cloneNode(true);
      svg.removeAttribute("id");
      container.append(svg);
    }
  }
  // Print both steps, including off-screen lines and any collapsed sketch.
  const printout = document.createElement("article");
  printout.id = "worksheet-print";
  document.body.append(printout);
  window.addEventListener("beforeprint", () => {
    if (panel.hidden) return;
    printout.innerHTML = "<h1>エネルギー変換の技術で問題解決</h1>";
    const info = document.createElement("p");
    info.textContent = record
      .map(([key, title]) => title + "　" + answer(key))
      .join("　　　");
    printout.append(info);
    const heading = (text) => {
      const h = document.createElement("h2");
      h.textContent = text;
      printout.append(h);
    };
    heading("1　問題を見つける");
    ideas.forEach(([title], i) => {
      describe(printout, title + "の問題", answer("problem-" + i));
      describe(printout, "作りたい装置", answer("device-" + i));
    });
    heading("2　課題を決める");
    showAnswers(printout, true);
  });
  window.addEventListener("afterprint", () => printout.replaceChildren());
  $("print-sheet").onclick = () => window.print();
  return {
    showTask() {
      const body = summary.querySelector("div");
      body.replaceChildren();
      showAnswers(body, false);
      if (!body.childElementCount) {
        ideas.forEach(([title], i) => {
          const draft = [answer("problem-" + i), answer("device-" + i)].filter(
            Boolean,
          );
          if (draft.length) describe(body, title + "の案", draft.join("\n"));
        });
      }
      summary.hidden = !body.childElementCount;
    },
  };
}

function setupDrawing(svg, undo, redo) {
  const future = [];
  let stroke;
  function update() {
    undo.disabled = !svg.lastElementChild;
    redo.disabled = !future.length;
  }
  function draw(e) {
    if (stroke?.id !== e.pointerId) return;
    const frame = svg.getScreenCTM();
    if (!frame) return;
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      frame.inverse(),
    );
    const xy = Math.round(point.x) + "," + Math.round(point.y);
    if (xy !== stroke.last) {
      stroke.d += (stroke.d ? " " : "M") + xy;
      stroke.path.setAttribute("d", stroke.d + "l.01 0");
      stroke.last = xy;
    }
  }
  svg.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || stroke) return;
    svg.setPointerCapture(e.pointerId);
    const path = document.createElementNS(svg.namespaceURI, "path");
    svg.append(path);
    stroke = { id: e.pointerId, path, d: "" };
    future.length = 0;
    draw(e);
    update();
  };
  svg.onpointermove = draw;
  svg.onpointerup =
    svg.onpointercancel =
    svg.onlostpointercapture =
      (e) => {
        if (stroke?.id !== e.pointerId) return;
        if (e.type === "pointerup") draw(e);
        stroke = null;
      };
  undo.onclick = () => {
    if (stroke || !svg.lastElementChild) return;
    future.push(svg.removeChild(svg.lastElementChild));
    update();
  };
  redo.onclick = () => {
    if (stroke || !future.length) return;
    svg.append(future.pop());
    update();
  };
  update();
}
