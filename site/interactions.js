// DOM controls stay separate from the downloadable image.
function setupSearch(input, menu, choose) {
  let active = -1;
  function hide() {
    active = -1;
    menu.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  function display(rows) {
    hide();
    if (!rows.length || document.activeElement !== input) return;
    menu.replaceChildren(
      ...rows.slice(0, 6).map((row, i) => {
        const option = document.createElement("div");
        option.id = "person-" + i;
        option.setAttribute("role", "option");
        const img = new Image(32, 32);
        img.src =
          "https://avatars.githubusercontent.com/" +
          encodeURIComponent(row.name) +
          "?s=72";
        img.alt = "";
        img.onerror = () => (img.hidden = true);
        const name = document.createElement("b");
        name.textContent = "@" + row.name;
        const total = document.createElement("small");
        total.textContent =
          row.merged + " merged · " + row.reviewed + " reviewed";
        option.append(img, name, total);
        option.onmousedown = (e) => e.preventDefault();
        option.onclick = () => {
          hide();
          choose(row.name);
        };
        return option;
      }),
    );
    menu.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }
  input.onkeydown = (e) => {
    if (menu.hidden) return;
    if (e.key === "Escape") hide();
    if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      menu.children[active].click();
    }
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      const size = menu.childElementCount;
      active =
        e.key === "ArrowDown"
          ? (active + 1) % size
          : active <= 0
            ? size - 1
            : active - 1;
      Array.from(menu.children).forEach((el, i) =>
        el.setAttribute("aria-selected", String(i === active)),
      );
      input.setAttribute("aria-activedescendant", menu.children[active].id);
      menu.children[active].scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Tab") hide();
  };
  document.addEventListener("pointerdown", (e) => {
    if (e.target !== input && !menu.contains(e.target)) hide();
  });
  return { display, hide };
}

function countUp(el, total) {
  const start = performance.now();
  const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : 480;
  function tick(now) {
    const t = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
    el.textContent = Math.round(total * (1 - (1 - t) ** 3)).toLocaleString(
      "en-US",
    );
    if (t < 1) el.frame = requestAnimationFrame(tick);
  }
  cancelAnimationFrame(el.frame);
  tick(start);
}

function setupPoster() {
  const poster = $("#poster"),
    zoom = $("#zoom");
  function expand() {
    zoom.querySelector("img").src = poster.src;
    zoom.showModal();
  }
  poster.onclick = expand;
  poster.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      expand();
    }
  };
  zoom.onclick = (e) => {
    if (e.target !== zoom.querySelector("img")) zoom.close();
  };
  zoom.onclose = () => zoom.querySelector("img").removeAttribute("src");
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".month")) $("#month-info").hidden = true;
  });
}

function cardRegions(row, snapshot, height) {
  const regions = $("#regions"),
    tip = $("#month-info");
  regions.replaceChildren();
  tip.hidden = true;
  function place(el, x, y, w, h) {
    Object.assign(el.style, {
      left: x / 10.8 + "%",
      top: (y / height) * 100 + "%",
      width: w / 10.8 + "%",
      height: (h / height) * 100 + "%",
    });
    regions.append(el);
  }
  const months =
    "January February March April May June July August September October November December".split(
      " ",
    );
  months.forEach((month, i) => {
    const button = document.createElement("button");
    const merged = row.monthly.merged[i],
      reviewed = row.monthly.reviewed[i];
    button.className = "month";
    const label =
      month +
      " " +
      snapshot.year +
      " · " +
      merged +
      " merged · " +
      reviewed +
      " reviewed · " +
      (merged + reviewed) +
      " total";
    button.setAttribute("aria-label", label);
    const reveal = () => {
      tip.textContent = label;
      tip.style.top = (699 / height) * 100 + "%";
      tip.hidden = false;
    };
    button.onfocus = button.onclick = reveal;
    button.onpointerenter = (e) => {
      if (e.pointerType === "mouse") reveal();
    };
    button.onblur = () => (tip.hidden = true);
    button.onpointerleave = (e) => {
      if (e.pointerType === "mouse") tip.hidden = true;
    };
    button.onkeydown = (e) => {
      if (e.key === "Escape") tip.hidden = true;
    };
    place(button, 72 + 78 * i, 704, 78, 228);
  });
  function peopleLinks(people, y, h) {
    if (!people.length) return;
    const step = Math.min(255, 960 / people.length);
    people.forEach(([name], i) => {
      const a = document.createElement("a");
      const inYear = Object.hasOwn(snapshot.people, name.toLowerCase());
      a.href = inYear
        ? "?" + new URLSearchParams({ year: snapshot.year, user: name })
        : "https://github.com/" + encodeURIComponent(name);
      a.title = inYear
        ? "View @" + name + "'s card"
        : "View @" + name + " on GitHub";
      a.setAttribute("aria-label", a.title);
      place(a, 540 + (i - people.length / 2) * step, y, step, h);
    });
  }
  peopleLinks(row.approvers, 1011, 182);
  if (row.reviewed) peopleLinks(row.topAuthors, impactY(row) + 211, 132);
}
