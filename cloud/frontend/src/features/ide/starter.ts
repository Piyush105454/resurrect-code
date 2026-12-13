export type Files = Record<string, string>;
export const starter: Files = {
  "index.html": `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Altitude</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <canvas id="sky"></canvas>
  <header>
    <strong>△ Altitude</strong>
    <span>FIELD NOTES</span>
  </header>

  <main>
    <small>01 / 03</small>
    <h1>Afterglow</h1>
    <p>Dolomites, Italy</p>
    <button>Next landscape →</button>
  </main>

  <script src="landscape.js"></script>
  <script src="app.js"></script>
</body>
</html>`,
  "style.css": `body {
  margin: 0;
  color: white;
  background: #111327;
  font: 16px system-ui;
}
canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: -1;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7%;
  font-size: 19px;
}
span, small {
  font: bold 11px monospace;
  letter-spacing: 2px;
}
main {
  position: absolute;
  left: 7%;
  bottom: 7%;
}
h1 {
  font-size: min(13vw, 11vh);
  letter-spacing: -.06em;
  margin: 8px 0 0;
}
p { margin: 0 0 24px; opacity: .8 }
button {
  cursor: pointer;
  border: 1px solid #ffffff77;
  color: white;
  background: #ffffff14;
  border-radius: 32px;
  padding: 13px 20px;
}
button:hover { background: #ffffff33 }`,
  "app.js": `const scenes = [
  ['Afterglow', 'Dolomites, Italy', 0],
  ['Blue hour', 'Lofoten, Norway', 245],
  ['Solstice', 'Hokkaido, Japan', 55]
];

let index = 0;

function render() {
  const [name, place, hue] = scenes[index];
  document.querySelector('h1').textContent = name;
  document.querySelector('p').textContent = place;
  document.querySelector('small').textContent =
    '0' + (index + 1) + ' / 03';

  sky.style.filter = 'hue-rotate(' + hue + 'deg)';
  console.log('Scene loaded:', name);
}

document.querySelector('button').onclick = () => {
  index = (index + 1) % scenes.length;
  render();
};

render();`,
  "landscape.js": `const sky = document.querySelector('canvas');
const ctx = sky.getContext('2d');
sky.width = 900;
sky.height = 1400;

const gradient = ctx.createLinearGradient(0, 0, 0, 850);
['#211e50','#7248a2','#e77994','#ffba78'].forEach(
  (color, i) => gradient.addColorStop(i / 3, color)
);
ctx.fillStyle = gradient;
ctx.fillRect(0, 0, 900, 1400);
ctx.fillStyle = '#fff8';
for (let i = 0; i < 400; i++) {
  ctx.fillRect(Math.random()*900, Math.random()*530, 2, 2);
}
ctx.fillStyle = '#ffedb4';
ctx.shadowColor = '#ffc76a';
ctx.shadowBlur = 90;
ctx.beginPath();
ctx.arc(590, 510, 124, 0, 7);
ctx.fill();
ctx.shadowBlur = 0;

// Layer ridges from the horizon to the foreground.
const colors = ['#b76083','#894d80','#57386c',
  '#372759','#201c40','#10132b'];
colors.forEach((color, i) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 1400);
  for (let x = 0; x <= 900; x++) {
    const t = x + i * 421;
    const y = 570 + i * 83 + Math.sin(t / 141)*95
      + Math.sin(t / 49)*32 + Math.sin(t / 13)*9
      + Math.random() * (i > 3 ? 32 : 8);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(900, 1400);
  ctx.fill();
});`,
  "README.md": `# Altitude

Edit index.html, style.css or app.js to see changes live.
Use relative paths for local scripts and stylesheets.
Preview runs in an isolated frame with external resources blocked by default.
Save stores files in this browser. Export to keep a copy.`,
};
