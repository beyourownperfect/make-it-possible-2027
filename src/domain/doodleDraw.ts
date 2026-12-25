import type { DoodleStroke } from './board';

export function drawStrokesToContext(
  ctx: CanvasRenderingContext2D,
  strokes: DoodleStroke[],
): void {
  for (const s of strokes) {
    if (s.points.length < 4) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = s.width;
    ctx.globalAlpha = s.tool === 'highlighter' ? 0.34 : 0.88;
    ctx.strokeStyle = s.color;
    ctx.beginPath();
    ctx.moveTo(s.points[0] ?? 0, s.points[1] ?? 0);
    for (let i = 2; i < s.points.length - 2; i += 2) {
      const cx = s.points[i] ?? 0;
      const cy = s.points[i + 1] ?? 0;
      const nx = s.points[i + 2] ?? cx;
      const ny = s.points[i + 3] ?? cy;
      ctx.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5);
    }
    const lastX = s.points[s.points.length - 2] ?? 0;
    const lastY = s.points[s.points.length - 1] ?? 0;
    ctx.lineTo(lastX, lastY);
    ctx.stroke();
    ctx.restore();
  }
}
