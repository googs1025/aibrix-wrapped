// Render once at export resolution. The responsive preview uses the same pixels.
const images = new Map();
function avatar(name) {
  const url = name
    ? "https://avatars.githubusercontent.com/" +
      encodeURIComponent(name) +
      "?s=192"
    : "./brand.jpg";
  if (!images.has(url))
    images.set(
      url,
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        const timer = setTimeout(() => resolve(null), 6000);
        img.onload = () => {
          clearTimeout(timer);
          resolve(img);
        };
        img.onerror = () => {
          clearTimeout(timer);
          resolve(null);
        };
        img.src = url;
      }),
    );
  return images.get(url);
}

const badgeIcons = {
  "First Brick": "🧱",
  "First Review": "👀",
  "On Fire": "🔥",
  "Ship It": "🚀",
  "Code Guardian": "🛡️",
  "Team Player": "🤝",
  "Year-Round Builder": "🏆",
};

function achievementStats(row) {
  const prs = (n) => n + (n === 1 ? " PR" : " PRs");
  return {
    "Year-Round Builder": row.months + " active months",
    "Code Guardian": prs(row.reviewed) + " reviewed",
    "Ship It": prs(row.merged) + " merged",
    "On Fire":
      row.streak + (row.streak === 1 ? " month" : " months") + " in a row",
    "Team Player": row.authors + (row.authors === 1 ? " author" : " authors"),
    "First Brick": prs(row.merged) + " merged",
    "First Review": prs(row.reviewed) + " reviewed",
  };
}

const qrImage = new Image();
qrImage.src = "./qr.png";

function impactY(row) {
  return row.approvers.length ? 1210 : 944;
}

function cardOffset(row) {
  return impactY(row) - 1210 + (row.reviewed ? 350 : 0);
}

async function drawCard(canvas, row, snapshot) {
  const [brand, face, approvers, authors] = await Promise.all([
    avatar(),
    avatar(row.name),
    Promise.all(row.approvers.map(([name]) => avatar(name))),
    Promise.all((row.topAuthors || []).map(([name]) => avatar(name))),
  ]);
  const qrReady = await qrImage.decode().then(
    () => true,
    () => false,
  );
  canvas.height = 1830 + cardOffset(row);
  const ctx = canvas.getContext("2d"),
    white = "#f3f8ff",
    blue = "#8ad6ff",
    muted = "#b6cbe0";
  const fmt = (n) => n.toLocaleString("en-US");
  function text(
    value,
    x,
    y,
    size,
    color = white,
    weight = 500,
    max = 940,
    align = "center",
    family = "Arial",
  ) {
    ctx.font = weight + " " + size + "px " + family;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, max);
  }
  function heading(value, y) {
    ctx.letterSpacing = "4px";
    text(value, 540, y, 24, blue, 700);
    ctx.letterSpacing = "0px";
  }
  function rule(y, x = 74, end = 1006, bottom = y) {
    ctx.strokeStyle = "#304458";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(end, bottom);
    ctx.stroke();
  }
  function circle(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function portrait(img, name, x, y, r) {
    circle(x, y, r + 3, blue);
    circle(x, y, r + 1, "#183654");
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, x - r, y - r, 2 * r, 2 * r);
      ctx.restore();
    } else text(name.slice(0, 2).toUpperCase(), x, y, 32);
  }
  const bg = ctx.createLinearGradient(0, 0, 340, canvas.height);
  bg.addColorStop(0, "#142639");
  bg.addColorStop(0.66, "#070e19");
  bg.addColorStop(1, "#101d2b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, canvas.height);
  if (brand) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.beginPath();
    ctx.arc(113, 87, 48, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(brand, 63, 37, 100, 100);
    ctx.restore();
  }
  text("AIBrix", brand ? 178 : 74, 91, 54, white, 700, 300, "left");
  text(
    "WRAPPED / " + snapshot.year,
    1006,
    91,
    28,
    muted,
    500,
    410,
    "right",
    "monospace",
  );

  const handle = "@" + row.name;
  ctx.font = "700 80px Arial";
  const width = Math.min(ctx.measureText(handle).width, 790);
  portrait(face, row.name, 540 - width / 2 - 12, 210, 50);
  text(handle, 605, 213, 80, white, 700, width);
  text("Contributor since " + row.since, 540, 298, 33, blue, 600);
  rule(342);
  const stats = [
    [row.merged, "PRs merged"],
    [row.reviewed, "PRs reviewed"],
    [row.months, "Active months"],
  ];
  stats.forEach(([value, label], i) => {
    const x = 230 + 310 * i;
    text(fmt(value), x, 401, 62, white, 700);
    text(label, x, 461, 28, muted);
    if (i) rule(365, x - 155, x - 155, 479);
  });
  rule(501);
  rule(518, 540, 540, 616);
  text("+" + fmt(row.added), 307, 550, 56, "#65e8b1", 700, 435);
  text("−" + fmt(row.deleted), 773, 550, 56, "#ff8996", 700, 435);
  text("Lines added", 307, 602, 28, muted);
  text("Lines deleted", 773, 602, 28, muted);
  const green = "#69e4b0";
  rule(637);
  text("MONTHLY ACTIVITY", 74, 687, 25, blue, 700, 410, "left");
  circle(675, 685, 8, green);
  text("Merged", 695, 687, 24, muted, 500, 140, "left");
  circle(840, 685, 8, blue);
  text("Reviewed", 860, 687, 24, muted, 500, 146, "left");
  const { merged, reviewed } = row.monthly;
  const totals = merged.map((n, i) => n + reviewed[i]);
  const peak = Math.max(1, ...totals);
  const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  totals.forEach((n, i) => {
    const x = 111 + i * 78;
    const h = n ? Math.max(5, (n * 136) / peak) : 0;
    const base = 879;
    if (n) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x - 21, base - h, 42, h, [6, 6, 0, 0]);
      ctx.clip();
      ctx.fillStyle = blue;
      ctx.fillRect(x - 21, base - h, 42, h);
      ctx.fillStyle = green;
      ctx.fillRect(x - 21, base, 42, (-h * merged[i]) / n);
      ctx.restore();
      text(fmt(n), x, base - h - 18, 22, n === peak ? white : muted, 600, 74);
    } else {
      ctx.fillStyle = "#334861";
      ctx.fillRect(x - 21, base - 3, 42, 3);
    }
    text(months[i], x, 907, 22, n === peak ? white : muted);
  });
  rule(944);
  if (approvers.length) {
    heading("MY PR APPROVERS", 988);
    row.approvers.forEach(([name, n], i) => {
      const step = Math.min(255, 960 / approvers.length),
        x = 540 + (i - (approvers.length - 1) / 2) * step;
      portrait(approvers[i], name, x, 1066, 38);
      text("@" + name, x, 1140, 24, white, 500, step - 12);
      text(fmt(n) + (n === 1 ? " PR" : " PRs"), x, 1174, 22, blue);
    });
    rule(1210);
  }
  if (row.reviewed) {
    const y = impactY(row);
    heading("REVIEW IMPACT", y + 44);
    [
      [row.reviewed, "PRs reviewed"],
      [row.approved, "PRs approved"],
      [row.authors, "PR authors"],
    ].forEach(([value, label], i) => {
      const x = 230 + i * 310;
      text(fmt(value), x, y + 101, 44, white, 700);
      text(label, x, y + 143, 24, muted);
    });
    if (authors.length) {
      text("Authors I reviewed most", 540, y + 192, 23, blue, 500);
      row.topAuthors.forEach(([name, count], i) => {
        const step = Math.min(255, 960 / authors.length);
        const x = 540 + (i - (authors.length - 1) / 2) * step;
        portrait(authors[i], name, x, y + 245, 29);
        text("@" + name, x, y + 300, 22, white, 500, step - 12);
        text(fmt(count) + (count === 1 ? " PR" : " PRs"), x, y + 328, 20, blue);
      });
    } else text("Author details unavailable", 540, y + 250, 25, muted);
    rule(y + 350);
  }
  ctx.translate(0, cardOffset(row));
  heading(
    "ACHIEVEMENTS  ·  " +
      row.badges.length +
      " / " +
      Object.keys(snapshot.rules).length,
    1243,
  );
  const statsByBadge = achievementStats(row);
  Object.keys(snapshot.rules).forEach((_, i) => {
    ctx.fillStyle = i < row.badges.length ? blue : "#304458";
    ctx.fillRect(391 + i * 43, 1264, 38, 4);
  });
  const shown = row.badges.slice(0, 3);
  shown.forEach((badge, i) => {
    const x = 540 + (i - (shown.length - 1) / 2) * 318;
    const color = [blue, green, "#c8bcff"][i];
    ctx.fillStyle = color + "12";
    ctx.strokeStyle = color + "78";
    ctx.beginPath();
    ctx.roundRect(x - 149, 1278, 298, 54, 27);
    ctx.fill();
    ctx.stroke();
    ctx.font = "600 25px Arial";
    const labelWidth = Math.min(232, ctx.measureText(badge).width);
    text(
      badgeIcons[badge],
      x - labelWidth / 2 - 5,
      1305,
      29,
      color,
      400,
      34,
      "center",
      '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
    );
    text(badge, x + 20, 1305, 25, color, 600, 232);
    text(statsByBadge[badge], x, 1356, 23, muted, 500, 300);
  });
  const first = row.first;
  rule(1379);
  text(
    row.merged ? "FIRST BRICK" : "FIRST REVIEW",
    74,
    1423,
    25,
    blue,
    700,
    350,
    "left",
  );
  text(
    "#" + first.number + "   /   " + first.date,
    1006,
    1423,
    24,
    muted,
    500,
    528,
    "right",
    "monospace",
  );
  ctx.font = "600 30px Arial";
  const chars = Array.from(first.title);
  while (chars.length && ctx.measureText(chars.join("") + "…").width > 925)
    chars.pop();
  const title = chars.join("");
  text(
    title + (title !== first.title ? "…" : ""),
    74,
    1480,
    30,
    white,
    600,
    932,
    "left",
  );
  rule(1530);
  text(
    "AIBrix wouldn't be the same without you.",
    74,
    1590,
    31,
    muted,
    500,
    680,
    "left",
  );
  text("Thank you, " + handle + "! ♥", 74, 1640, 37, blue, 700, 680, "left");
  text(
    "googs1025.github.io/aibrix-wrapped",
    74,
    1710,
    26,
    white,
    500,
    680,
    "left",
    "monospace",
  );
  text(
    "Through " + snapshot.date + "    #AIBrixWrapped",
    74,
    1760,
    22,
    muted,
    400,
    680,
    "left",
    "monospace",
  );
  if (qrReady) ctx.drawImage(qrImage, 801, 1578);
}
