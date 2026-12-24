const $ = (selector) => document.querySelector(selector);
const cache = new Map();
let version = 0,
  current;
const query = new URLSearchParams(location.search);
if (query.get("year") === "2025") $("#year").value = "2025";
$("#user").value = (query.get("user") || "").replace(/^@/, "");

const search = setupSearch($("#user"), $("#names"), (name) => {
  $("#user").value = name;
  $("#user").blur();
  show();
});
setupPoster();

function updateAchievements(row, snapshot, height) {
  const values = achievementStats(row);
  const rules = [
    ...row.badges,
    ...Object.keys(snapshot.rules).filter((name) => !row.badges.includes(name)),
  ];
  const score = row.badges.length + " of " + rules.length + " unlocked";
  $("#score").textContent =
    "@" + row.name + " · " + snapshot.year + " · " + score;
  $("#badge-list").replaceChildren(
    ...rules.map((badge) => {
      const li = document.createElement("li");
      const earned = row.badges.includes(badge);
      li.classList.toggle("earned", earned);
      const title = document.createElement("b");
      const icon = document.createElement("span");
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = badgeIcons[badge];
      title.append(icon, badge + (earned ? " ✓" : " ○"));
      title.setAttribute(
        "aria-label",
        badge + (earned ? ", unlocked" : ", locked"),
      );
      const stat = document.createElement("span");
      stat.textContent = values[badge];
      const detail = document.createElement("small");
      detail.textContent = snapshot.rules[badge];
      li.append(title, stat, detail);
      return li;
    }),
  );
  $("#achievements").setAttribute(
    "aria-label",
    "Achievements: " + score + ". View details",
  );
  $("#achievements").style.top =
    ((1243 + cardOffset(row)) / height) * 100 + "%";
}
$("#achievements").onclick = () => $("#guide").showModal();
$("#dismiss").onclick = () => $("#guide").close();
$("#guide").onclick = (e) => {
  const dialog = e.currentTarget;
  if (e.target !== dialog) return;
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  if (
    e.clientX < left ||
    e.clientX > right ||
    e.clientY < top ||
    e.clientY > bottom
  )
    dialog.close();
};

function username() {
  return $("#user").value.trim().replace(/^@/, "").trim().toLowerCase();
}

function resetCard() {
  ++version;
  current = null;
  $("article").hidden = true;
  $("#save").disabled = $("#share").disabled = true;
  $("#native").hidden = true;
  $("#feedback").textContent = "";
  $("#notice").textContent = "";
  $("#poster").removeAttribute("src");
  $("#poster").alt = "Open contribution card";
  $("#regions").replaceChildren();
  $("#month-info").hidden = true;
  const year = $("#year").value;
  if (location.search || year !== "2026")
    history.replaceState(
      null,
      "",
      location.pathname + (year === "2026" ? "" : "?year=" + year),
    );
}

async function loadYear(year) {
  if (!cache.has(year)) {
    const response = await fetch("./" + year + ".json?v=9");
    if (!response.ok) throw new Error("snapshot unavailable");
    cache.set(year, await response.json());
  }
}

const wall = $(".grid");
const info = $(".who");
const tiles = new Map();
let selected, locked;

function clearSelection() {
  $("#tile-tip").hidden = true;
  selected?.classList.remove("chosen");
  selected = null;
  locked = false;
  wall.classList.remove("has-match");
  info.textContent =
    "One square per contributor. Select one to see their card.";
}

function selectTile(tile, row, pin = false) {
  if (tile !== selected) {
    clearSelection();
    selected = tile;
    tile.classList.add("chosen");
    const img = new Image(32, 32);
    img.alt = "";
    img.onerror = () => {
      img.hidden = true;
    };
    img.src =
      "https://avatars.githubusercontent.com/" +
      encodeURIComponent(row.name) +
      "?s=80";
    const name = document.createElement("b");
    name.textContent = "@" + row.name;
    const open = document.createElement("button");
    open.textContent = "View card →";
    open.onclick = () => {
      $("#user").value = row.name;
      show();
    };
    info.replaceChildren(
      img,
      name,
      row.merged + " merged · " + row.reviewed + " reviewed",
      open,
    );
  }
  const tip = $("#tile-tip");
  if (!pin && matchMedia("(hover:hover)").matches) {
    tip.textContent =
      "@" +
      row.name +
      " · " +
      row.merged +
      " merged · " +
      row.reviewed +
      " reviewed";
    tip.hidden = false;
    const r = tile.getBoundingClientRect();
    tip.style.left =
      Math.max(
        8,
        Math.min(
          innerWidth - tip.offsetWidth - 8,
          r.left + r.width / 2 - tip.offsetWidth / 2,
        ),
      ) + "px";
    tip.style.top =
      (r.top > tip.offsetHeight + 12
        ? r.top - tip.offsetHeight - 8
        : r.bottom + 8) + "px";
  }
  if (pin) {
    tip.hidden = true;
    locked = true;
    wall.classList.add("has-match");
  }
}

function hideTip() {
  $("#tile-tip").hidden = true;
}
wall.addEventListener("pointerleave", hideTip);
window.addEventListener("scroll", hideTip, { passive: true });
window.addEventListener("resize", hideTip);
function renderReviewers(snapshot) {
  const list = $("#reviewers"),
    more = $("#more");
  const rows = Object.values(snapshot.people)
    .filter((r) => r.reviewed)
    .sort((a, b) =>
      a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
    );
  function filter(maintainersOnly) {
    const group = rows.filter((r) => !maintainersOnly || r.maintainer);
    const stats = snapshot.reviews;
    const prs = maintainersOnly ? stats.maintainerPRs : stats.prs;
    const reviews = maintainersOnly
      ? stats.maintainerSubmissions
      : stats.submissions;
    $("#everyone").setAttribute("aria-pressed", String(!maintainersOnly));
    $("#maintainers").setAttribute("aria-pressed", String(maintainersOnly));
    $("#review-counts").textContent =
      group.length +
      " reviewers · " +
      prs.toLocaleString("en-US") +
      " distinct PRs · " +
      reviews.toLocaleString("en-US") +
      " reviews submitted";
    list.replaceChildren(
      ...group.map((row) => {
        const link = document.createElement("a");
        link.href =
          "?" + new URLSearchParams({ year: snapshot.year, user: row.name });
        const img = new Image(52, 52);
        img.loading = "lazy";
        img.alt = "";
        img.src =
          "https://avatars.githubusercontent.com/" +
          encodeURIComponent(row.name) +
          "?s=112";
        img.onerror = () => {
          img.hidden = true;
        };
        const name = document.createElement("b");
        name.textContent = "@" + row.name;
        const count = document.createElement("span");
        count.textContent =
          row.reviewed + (row.reviewed === 1 ? " PR" : " PRs");
        link.append(img, name, count);
        if (row.maintainer) {
          const badge = document.createElement("small");
          badge.textContent = "Maintainer";
          link.append(badge);
        }
        return link;
      }),
    );
    function expand(open) {
      more.hidden = group.length <= 6;
      more.setAttribute("aria-expanded", String(open));
      more.textContent = open
        ? "Show fewer"
        : "View all " + group.length + " reviewers";
      Array.from(list.children).forEach(
        (link, i) => (link.hidden = !open && i >= 6),
      );
    }
    expand(false);
    more.onclick = () => expand(more.getAttribute("aria-expanded") !== "true");
  }
  $("#everyone").onclick = () => filter(false);
  $("#maintainers").onclick = () => filter(true);
  filter(false);
}

function renderWall(snapshot) {
  if (wall.dataset.year === snapshot.year) return;
  renderReviewers(snapshot);
  const rows = Object.values(snapshot.people);
  const totals = [
    rows.length,
    rows.reduce((n, r) => n + r.merged, 0),
    rows.filter((r) => r.reviewed > 0).length,
  ];
  document
    .querySelectorAll(".stats strong")
    .forEach((el, i) => countUp(el, totals[i]));
  $("#stamp").textContent = "Through " + snapshot.date;
  clearSelection();
  wall.replaceChildren();
  tiles.clear();
  const colors = [
    "#244666",
    "#2d739c",
    "#358bab",
    "#42b0ce",
    "#52c6d0",
    "#77e6d2",
  ];
  for (const row of rows) {
    const button = document.createElement("button");
    button.setAttribute(
      "aria-label",
      row.name + ", active months: " + row.months,
    );
    button.style.animationDelay = tiles.size * 2 + "ms";
    button.style.background =
      colors[Math.floor(Math.sqrt(row.months - 1) * 1.6)];
    button.onpointermove = (e) => {
      if (!locked && e.pointerType === "mouse") selectTile(button, row);
    };
    button.onfocus = () => selectTile(button, row);
    button.onclick = () => {
      selectTile(button, row, true);
      if (matchMedia("(pointer:coarse)").matches)
        info.scrollIntoView({ block: "nearest" });
    };
    button.onkeydown = (e) => {
      if (e.key === "Escape") clearSelection();
      if (e.key === "Enter") {
        e.preventDefault();
        $("#user").value = row.name;
        show();
      }
    };
    tiles.set(row.name.toLowerCase(), button);
    wall.append(button);
  }
  wall.dataset.year = snapshot.year;
  $("section").hidden = false;
}

function highlight(snapshot, key) {
  clearSelection();
  if (tiles.has(key)) selectTile(tiles.get(key), snapshot.people[key], true);
}

async function show(suggestions = false) {
  resetCard();
  const id = version;
  const year = $("#year").value;
  const key = username();
  $("h1 em").textContent = year;
  if (wall.dataset.year !== year) $("section").hidden = true;
  search.hide();
  try {
    await loadYear(year);
    if (id !== version) return;
    const snapshot = cache.get(year);
    renderWall(snapshot);
    highlight(snapshot, key);
    if (!key) return;
    if (suggestions) {
      const names = Object.keys(snapshot.people).filter((n) =>
        n.startsWith(key),
      );
      search.display(names.map((n) => snapshot.people[n]));
      return;
    }
    if (!Object.hasOwn(snapshot.people, key)) {
      $("#notice").textContent =
        "No merged PR or submitted review found for this ID in " +
        year +
        ". Check the spelling or try another year.";
      return;
    }
    $("#notice").textContent = "Loading card…";
    const row = snapshot.people[key];
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("year", year);
    url.searchParams.set("user", row.name);
    const canvas = document.createElement("canvas");
    canvas.width = 1080;

    await drawCard(canvas, row, snapshot);
    if (id !== version) return;
    const preview = $("#poster");
    preview.width = canvas.width;
    preview.height = canvas.height;
    preview.src = canvas.toDataURL("image/png");
    updateAchievements(row, snapshot, canvas.height);
    cardRegions(row, snapshot, canvas.height);
    const first = row.first;
    const kind = row.merged ? "First brick" : "First review";
    const link = $("#milestone");
    link.href = "https://github.com/vllm-project/aibrix/pull/" + first.number;
    link.textContent = kind + " · PR #" + first.number + " ↗";
    const activity = row.monthly.merged.map(
      (n, i) =>
        i + 1 + ": " + n + " merged, " + row.monthly.reviewed[i] + " reviewed",
    );
    preview.setAttribute(
      "alt",
      [
        "Enlarge card",
        row.name,
        "Contributor since " + row.since,
        year,
        row.merged + " merged",
        row.reviewed + " reviewed",
        row.months + " active months",
        row.added + " lines added",
        row.deleted + " deleted",
        "Monthly activity " + activity.join("; "),
        "Approvers " + row.approvers.join("; "),
        ...(row.reviewed
          ? [
              row.approved + " PRs approved",
              row.authors + " authors reviewed",
              "Most reviewed authors: " + row.topAuthors.join("; "),
            ]
          : []),
        row.badges.join(", "),
        kind + " #" + first.number + " " + first.date + " " + first.title,
      ].join(". "),
    );
    current = {
      url: url.href,
      file: "aibrix-" + row.name + "-" + year + ".png",
    };
    history.replaceState(null, "", url);
    if (navigator.share) {
      canvas.toBlob((blob) => {
        if (!blob || id !== version) return;
        const file = new File([blob], current.file, { type: "image/png" });
        current.payload = navigator.canShare?.({ files: [file] })
          ? { files: [file] }
          : { url: url.href };
        $("#native").textContent = current.payload.files
          ? "Share PNG"
          : "Share link";
        $("#native").hidden = false;
      });
    }
    $("#notice").textContent = "";
    $("article").hidden = false;
    $("#save").disabled = $("#share").disabled = false;
    $("article").scrollIntoView({ block: "nearest" });
  } catch (error) {
    if (id === version)
      $("#notice").textContent =
        "Could not load this yearbook. Please refresh and try again.";
    console.error(error);
  }
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  $("#user").blur();
  show();
};
$("#year").onchange = () => show();
$("#user").oninput = ({ target }) => {
  if (target.value.startsWith("@")) target.value = target.value.slice(1);
  show(true);
};
$("#close").onclick = () => {
  $("#user").value = "";
  show();
  $("#user").focus();
};
$("#save").onclick = () => {
  if (!current) return;
  const a = document.createElement("a");
  a.download = current.file;
  a.href = $("#poster").src;
  a.click();
  if (matchMedia("(pointer:coarse)").matches) {
    $("#feedback").textContent =
      "If the download doesn't start, open the card and touch and hold the image to save it.";
  }
};
$("#share").onclick = async () => {
  if (!current) return;
  const url = current.url;
  try {
    await navigator.clipboard.writeText(url);
    $("#feedback").textContent = "Link copied.";
  } catch {
    $("#feedback").textContent = url;
  }
};
show();

$("#native").onclick = async () => {
  if (!current?.payload) return;
  try {
    await navigator.share(current.payload);
  } catch (e) {
    if (e.name !== "AbortError")
      $("#feedback").textContent = "Use Download PNG or Copy link instead.";
  }
};
