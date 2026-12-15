// The same answer nodes supply both the pencil preview and the full, temporary page.
export function createNotebook(icon, onDesign, titles) {
  const dialog = document.createElement("dialog");
  dialog.id = "notebook";
  dialog.setAttribute("aria-label", "プリント書き込み用");
  dialog.innerHTML = `
    <div class="note-writing" role="status" aria-label="ノートに書き込み中"></div>
    <div class="note-sheet" hidden>
      <header>${icon("pen")}<h2 tabindex="-1">プリント書き込み用</h2></header>
      <div class="note-pages" tabindex="0" aria-label="記入内容"></div>
      <footer>
        <button id="revise-task">${icon("pen")}修正する</button>
        <button class="primary" id="next-design">問題解決の設計へ ${icon("arrow")}</button>
      </footer>
    </div>`;
  document.body.append(dialog);
  const writing = dialog.querySelector(".note-writing");
  const sheet = dialog.querySelector(".note-sheet");
  const pages = dialog.querySelector(".note-pages");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let frame;

  function reveal() {
    cancelAnimationFrame(frame);
    writing.hidden = true;
    writing.replaceChildren();
    sheet.hidden = false;
    pages.scrollTop = 0;
    sheet.querySelector("h2").focus({ preventScroll: true });
  }

  function closeNote() {
    cancelAnimationFrame(frame);
    writing.replaceChildren();
    pages.replaceChildren();
    dialog.close();
  }
  dialog.oncancel = (event) => {
    event.preventDefault();
    closeNote();
  };
  dialog.querySelector("#revise-task").onclick = closeNote;
  dialog.querySelector("#next-design").onclick = () => {
    closeNote();
    onDesign();
  };

  function open(drafts, answers) {
    if (dialog.open) return;
    pages.replaceChildren();
    for (const [i, content] of [drafts, answers].entries()) {
      if (!content.childElementCount) continue;
      const heading = document.createElement("h3");
      for (const part of titles[i].children)
        heading.append(part.cloneNode(true));
      content.className = "note-answers";
      pages.append(heading, content);
    }
    writing.hidden = false;
    sheet.hidden = true;
    dialog.showModal();
    if (reduce.matches) return reveal();

    const texts = [...answers.querySelectorAll("span")];
    const rows = texts.length > 3 ? [texts[0], ...texts.slice(-2)] : texts;
    const lines = rows.map((row) => row.textContent.replace(/\s+/g, " "));
    if (!lines.length && answers.querySelector("svg"))
      lines.push("製作品のスケッチ");
    for (const draft of drafts.querySelectorAll("span")) {
      if (lines.length >= 3) break;
      lines.push(draft.textContent.replace(/\s+/g, " "));
    }
    writing.innerHTML = artwork(lines.length);
    const pencil = writing.querySelector(".note-pencil");
    const masks = writing.querySelectorAll("clipPath rect");
    const widths = [...writing.querySelectorAll("text")].map((text, i) => {
      const chars = Array.from(lines[i]);
      text.textContent = chars.slice(0, 18).join("");
      if (chars.length > 18) text.textContent += "…";
      while (
        text.getComputedTextLength() > 308 &&
        text.textContent.length > 1
      ) {
        text.textContent =
          Array.from(text.textContent).slice(0, -2).join("") + "…";
      }
      return text.getComputedTextLength() + 3;
    });
    const start = performance.now();
    const duration = lines.length === 1 ? 1150 : 710;
    function draw(now) {
      if (!dialog.open) return;
      const elapsed = now - start - 250;
      const index = Math.max(
        0,
        Math.min(lines.length - 1, Math.floor(elapsed / duration)),
      );
      const t = Math.max(0, elapsed / duration - index);
      const progress = Math.min(1, t / 0.79);
      const distance = widths[index] * progress;
      for (let i = 0; i < lines.length; i++)
        masks[i].setAttribute(
          "width",
          i < index ? widths[i] : i === index ? distance : 0,
        );
      const lift = Math.min(1, Math.max(0, (t - 0.79) / 0.21));
      const ease = (1 - Math.cos(lift * Math.PI)) / 2;
      const last = index === lines.length - 1;
      const x = 177 + distance * (last ? 1 : 1 - ease) + (last ? 30 * ease : 0);
      const y =
        148 +
        56 * index +
        (last ? -26 : 56) * ease -
        30 * Math.sin(lift * Math.PI) -
        4 * Math.abs(Math.sin(distance * 0.3));
      pencil.setAttribute(
        "transform",
        `translate(${x} ${y}) rotate(${-43 + 2 * Math.sin(distance * 0.17) + 6 * ease})`,
      );
      if (elapsed > duration * lines.length + 240) return reveal();
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }
  return { open };
}

// All geometry is in notebook coordinates, with the graphite tip at (0, 0).
function artwork(count) {
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  return `<svg viewBox="0 -30 680 450" aria-hidden="true">
    <defs>
      <linearGradient id="paper" x2="0" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#e5f1ff"/></linearGradient>
      <linearGradient id="coil" x2="0" y2="1"><stop stop-color="#98c5e9"/><stop offset=".37" stop-color="white"/><stop offset="1" stop-color="#7490ae"/></linearGradient>
      ${repeat(count, (i) => `<clipPath id="ink${i}"><rect x="177" y="${120 + i * 56}" width="0" height="38"/></clipPath>`)}
    </defs>
    <g transform="rotate(-4 330 202)">
      <rect x="96" y="41" width="464" height="330" rx="19" fill="#1055be" stroke="#519ff8" stroke-width="2"/>
      <rect x="108" y="55" width="436" height="305" rx="12" fill="#adc6e3"/>
      <rect x="108" y="51" width="436" height="304" rx="12" fill="#f9fcff"/>
      <rect x="108" y="47" width="436" height="304" rx="12" fill="#bfdaef"/>
      <rect x="108" y="42" width="436" height="304" rx="12" fill="url(#paper)"/>
      <path d="M467 42v53l15-9 15 9V42" fill="#2378e9"/>
      <path d="M159 43v302" stroke="#b0cef0" stroke-width="1.7"/>
      ${repeat(5, (i) => `<path d="M160 ${101 + 56 * i}h367" stroke="#c6dcef" stroke-width="1.4"/>`)}
      ${repeat(
        9,
        (i) => `<g transform="translate(125 ${69 + 31 * i})">
        <circle r="6.5" fill="#335479"/>
        <rect x="-44" y="-4" width="47" height="9" rx="4" fill="url(#coil)" stroke="#7d9abe"/>
      </g>`,
      )}
      <rect x="178" y="70" width="80" height="10" rx="5" fill="#2378e9"/>
      <rect x="267" y="70" width="34" height="10" rx="5" fill="#b2d6ff"/>
      ${repeat(count, (i) => `<text x="177" y="${146 + i * 56}" clip-path="url(#ink${i})" fill="#1756a9" font-size="21" font-weight="600"></text>`)}
      <g class="note-pencil" transform="translate(177 148) rotate(-43)">
        <path d="M0 0 30-11v22Z" fill="#f5ce93"/>
        <path d="M0 0h30v11Z" fill="#ca905c"/>
        <path d="M0 0 10-3.7v7.4Z" fill="#233961"/>
        <rect x="29" y="-11" width="133" height="22" fill="#ffb128"/>
        <path d="M29 -11h133v6H29Z" fill="#ffe199"/>
        <path d="M29 5h133v6H29Z" fill="#dc7018"/>
        <rect x="170" y="-11" width="23" height="22" rx="5" fill="#ff827a"/>
        <rect x="156" y="-12" width="19" height="24" rx="2" fill="url(#coil)"/>
        <path d="M161-10v20m9-20v20" stroke="#6a839f" stroke-width="1.5"/>
      </g>
    </g>
  </svg>`;
}
