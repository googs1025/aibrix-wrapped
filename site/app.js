const $ = (selector) => document.querySelector(selector);
const cache = new Map();
let version = 0,
  current;
const query = new URLSearchParams(location.search);
if (query.get("year") === "2025") $("#year").value = "2025";
$("#user").value = query.get("user") || "";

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
  $("#notice").textContent = "Public GitHub activity · No sign-in";
  $("canvas").removeAttribute("aria-label");
  $("canvas").getContext("2d").clearRect(0, 0, 1080, 1350);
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
    const response = await fetch("./" + year + ".json");
    if (!response.ok) throw new Error("snapshot unavailable");
    cache.set(year, await response.json());
  }
}

async function show() {
  resetCard();
  const id = version;
  const year = $("#year").value;
  const key = username();
  if (!key) return;
  $("#notice").textContent = "Loading yearbook…";
  try {
    await loadYear(year);
    if (id !== version) return;
    const snapshot = cache.get(year);
    const names = Object.keys(snapshot.people);

    if (!Object.hasOwn(snapshot.people, key)) {
      $("#notice").textContent =
        "No merged PR or submitted review found for this ID in " +
        year +
        ". Check the spelling or try another year.";
      return;
    }
    const row = snapshot.people[key];
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("year", year);
    url.searchParams.set("user", row.name);
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    await drawCard(canvas, row, snapshot);
    if (id !== version) return;
    const preview = $("canvas");
    preview.getContext("2d").drawImage(canvas, 0, 0);
    preview.setAttribute(
      "aria-label",
      row.name +
        ", " +
        year +
        ", " +
        row.role +
        ", " +
        row.merged +
        " merged, " +
        row.reviewed +
        " reviewed, " +
        row.months +
        " active months, " +
        row.added +
        " lines added, " +
        row.deleted +
        " deleted. Approvers: " +
        row.approvers.join("; ") +
        ". Components: " +
        row.areas.join("; "),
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
    $("#stamp").textContent = snapshot.date;
    $("#notice").textContent =
      names.length + " contributors · Public GitHub activity · No sign-in";
    $("article").hidden = false;
    $("#save").disabled = $("#share").disabled = false;
    if (innerWidth <= 780) $("article").scrollIntoView({ behavior: "smooth" });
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
$("#year").onchange = () => {
  $("#names").replaceChildren();
  show();
};
$("#user").oninput = async () => {
  resetCard();
  $("#names").replaceChildren();
  const key = username();
  if (!key) return;
  const year = $("#year").value;
  const id = version;
  try {
    await loadYear(year);
    if (version !== id) return;
    const matches = Object.keys(cache.get(year).people).filter((name) =>
      name.startsWith(key),
    );
    $("#names").replaceChildren(
      ...matches.map((name) => new Option(name, name)),
    );
  } catch {
    // Suggestions are optional. Submitting retries the request.
  }
};
$("#save").onclick = () => {
  if (!current) return;
  const a = document.createElement("a");
  a.download = current.file;
  a.href = $("canvas").toDataURL("image/png");
  a.click();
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
