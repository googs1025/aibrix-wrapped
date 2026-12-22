const $ = (selector) => document.querySelector(selector);
const cache = new Map();
let version = 0,
  current;
const query = new URLSearchParams(location.search);
if (query.get("year") === "2025") $("#year").value = "2025";
$("#user").value = query.get("user") || "";

async function show(sample = false, scroll = false) {
  const id = ++version;
  const year = $("#year").value;
  const key = sample
    ? "googs1025"
    : $("#user").value.trim().replace(/^@/, "").toLowerCase();
  $("#save").disabled = $("#share").disabled = true;
  $("#feedback").textContent = "";
  $("#notice").textContent = "Loading yearbook…";
  $("article").hidden = true;
  current = null;
  $("#native").hidden = true;
  try {
    if (!cache.has(year)) {
      const response = await fetch("./" + year + ".json");
      if (!response.ok) throw new Error("snapshot unavailable");
      cache.set(year, await response.json());
    }
    if (id !== version) return;
    const snapshot = cache.get(year);
    const names = Object.keys(snapshot.people);
    $("#names").replaceChildren(...names.map((name) => new Option(name, name)));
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
    history.replaceState(
      null,
      "",
      sample ? location.pathname + "?year=" + year : url,
    );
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
    $("#caption").textContent = sample ? "SAMPLE CARD" : "YOUR CARD";
    $("#stamp").textContent = snapshot.date;
    $("#notice").textContent =
      names.length + " contributors · Public GitHub activity · No sign-in";
    $("article").hidden = false;
    $("#save").disabled = $("#share").disabled = false;
    if (scroll && !sample && innerWidth <= 780)
      $("article").scrollIntoView({ behavior: "smooth" });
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
  show(false, true);
};
$("#year").onchange = () => show(!$("#user").value.trim(), true);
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
show(!$("#user").value.trim(), true);

$("#native").onclick = async () => {
  if (!current?.payload) return;
  try {
    await navigator.share(current.payload);
  } catch (e) {
    if (e.name !== "AbortError")
      $("#feedback").textContent = "Use Download PNG or Copy link instead.";
  }
};
