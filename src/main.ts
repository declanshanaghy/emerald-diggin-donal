// Emerald Diggin' Donal — boot
// Faithful web clone of Digger (Windmill Software, 1983).

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// Placeholder boot screen — replaced by the real engine in later chunks.
ctx.fillStyle = '#000';
ctx.fillRect(0, 0, 320, 200);
ctx.fillStyle = '#55ff55';
ctx.font = '16px monospace';
ctx.textAlign = 'center';
ctx.fillText("EMERALD DIGGIN' DONAL", 160, 100);

function fitToWindow() {
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / 320, window.innerHeight / 200)));
  canvas.style.width = `${320 * scale}px`;
  canvas.style.height = `${200 * scale}px`;
}
window.addEventListener('resize', fitToWindow);
fitToWindow();
