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

async function drawCard(canvas, row, snapshot) {
  const [brand, face, ...approvers] = await Promise.all([
    avatar(),
    avatar(row.name),
    ...row.approvers.map(([name]) => avatar(name)),
  ]);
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
  const bg = ctx.createLinearGradient(0, 0, 340, 1350);
  bg.addColorStop(0, "#142639");
  bg.addColorStop(0.66, "#070e19");
  bg.addColorStop(1, "#101d2b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);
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

  ctx.save();
  ctx.translate(0, -72);
  const handle = "@" + row.name;
  ctx.font = "700 80px Arial";
  const width = Math.min(ctx.measureText(handle).width, 790);
  portrait(face, row.name, 540 - width / 2 - 12, 283, 50);
  text(handle, 605, 286, 80, white, 700, width);
  text(row.role, 540, 377, 37, blue, 600);
  rule(425);
  const stats = [
    [row.merged, "PRs merged"],
    [row.reviewed, "PRs reviewed"],
    [row.months, "Active months"],
  ];
  stats.forEach(([value, label], i) => {
    const x = 230 + 310 * i;
    text(fmt(value), x, 493, 62, white, 700);
    text(label, x, 555, 28, muted);
    if (i) rule(452, x - 155, x - 155, 571);
  });
  rule(598);
  ctx.translate(0, -20);
  rule(630, 540, 540, 758);
  text("+" + fmt(row.added), 307, 683, 65, "#65e8b1", 700, 435);
  text("−" + fmt(row.deleted), 773, 683, 65, "#ff8996", 700, 435);
  text("Lines added", 307, 741, 28, muted);
  text("Lines deleted", 773, 741, 28, muted);
  rule(793);
  ctx.translate(0, -18);
  heading("MY PR APPROVERS", 851);
  if (!approvers.length)
    text("No recorded approvals for merged PRs", 540, 961, 30, muted);
  row.approvers.forEach(([name, n], i) => {
    const step = Math.min(255, 960 / approvers.length),
      x = 540 + (i - (approvers.length - 1) / 2) * step;
    portrait(approvers[i], name, x, 941, 38);
    circle(x + 29, 970, 16, "#101721");
    circle(x + 29, 970, 13, "#71e8bb");
    text("✓", x + 29, 970, 20, "#102738", 700);
    text("@" + name, x, 1020, 23, white, 500, step - 12);
    text(fmt(n) + (n === 1 ? " PR" : " PRs"), x, 1053, 21, blue);
  });
  ctx.restore();
  rule(969);
  heading("TOP COMPONENTS", 1006);
  if (!row.areas.length)
    text(
      row.merged
        ? "No feature match for these paths"
        : "Review contributions only",
      540,
      1102,
      26,
      muted,
    );
  row.areas.forEach(([area, n], i) => {
    const y = 1054 + i * 55;
    text(area, 74, y, 25, white, 600, 300, "left");
    const features = row.features[area].filter((name) => name !== area);
    text(features.join(" · "), 395, y, 22, muted, 480, 467, "left");
    text(
      fmt(n) + (n === 1 ? " PR" : " PRs"),
      1006,
      y,
      23,
      blue,
      500,
      125,
      "right",
    );
  });
  heading("CONTRIBUTION TYPES", 1219);
  text(
    row.types.map(([kind]) => kind).join("   ·   ") || "Community",
    540,
    1261,
    24,
    white,
    500,
    920,
  );
  rule(1291);
  text(
    "Through " + snapshot.date,
    74,
    1321,
    22,
    muted,
    400,
    480,
    "left",
    "monospace",
  );
  text("#AIBrixWrapped", 1006, 1321, 22, blue, 400, 430, "right", "monospace");
}
