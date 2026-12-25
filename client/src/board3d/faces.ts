import { ResIcons } from './resicons';
import { PI } from './math';

/** Pictures drawn on a canvas and laid on the board: numbers, harbour signs, markers. */

const FACE = '"Fraunces Variable", Fraunces, Georgia, serif';

export function canvas(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  return c;
}

const pips = (n: number) => 6 - Math.abs(7 - n);

/** The number is drawn at a small type size and scaled up: Fraunces is sturdier, and easier to read, in its small sizes. */
function digits(x: CanvasRenderingContext2D, text: string, size: number, scale: number, dy: number) {
  x.save();
  x.scale(scale, scale);
  x.font = `800 ${size}px ${FACE}`;
  x.textAlign = 'center';
  x.fillText(text, 0, dy);
  x.restore();
}

export const tokenFace = (n: number) =>
  canvas(256, 256, (x) => {
    x.translate(128, 128);
    x.fillStyle = n === 6 || n === 8 ? '#b3261c' : '#2f1d12';
    digits(x, String(n), n > 9 ? 12.2 : 13.6, 12, 3.3);
    const p = pips(n);
    for (let i = 0; i < p; i++) {
      x.beginPath();
      x.arc((i - (p - 1) / 2) * 29, 78, 11.5, 0, 7);
      x.fill();
    }
  });

/** Lake: the four numbers that bring fish. */
export const lakeFace = () =>
  canvas(384, 192, (x) => {
    x.translate(192, 96);
    x.fillStyle = '#2f1d12';
    digits(x, '2 3 11 12', 12, 6.6, 4.2);
  });

const icon = (x: CanvasRenderingContext2D, r: string, cx: number, cy: number, size: number) => {
  const img = ResIcons[r];
  if (img?.complete && img.naturalWidth) x.drawImage(img, cx - size / 2, cy - size / 2, size, size);
};

/** Coloured ground behind a goods picture, so the pale ones (wool) stand out from the board they are painted on. */
const GROUND: Record<string, string> = { brick: '#f0bfa4', lumber: '#b7d69c', wool: '#9fc46e', grain: '#f5d988', ore: '#c4bde0', fish: '#a9d8df' };
const ground = (x: CanvasRenderingContext2D, r: string) => {
  x.fillStyle = GROUND[r] ?? '#efe0bd';
  x.beginPath();
  x.roundRect(-108, -134, 216, 158, 22);
  x.fill();
};

export const harborFace = (type: string) =>
  canvas(256, 300, (x) => {
    x.translate(128, 150);
    x.fillStyle = '#2f1d12';
    if (type === 'any') digits(x, '3:1', 12, 10, 4.2);
    else {
      ground(x, type);
      icon(x, type, 0, -54, 160);
      x.fillStyle = '#2f1d12';
      digits(x, '2:1', 11.5, 8.4, 13);
    }
  });

/** Fishing ground: its number over a fish. */
export const fishFace = (n: number) =>
  canvas(256, 300, (x) => {
    x.translate(128, 150);
    ground(x, 'fish');
    icon(x, 'fish', 0, -56, 150);
    x.fillStyle = '#2f1d12';
    digits(x, String(n), 13, 9, 12.4);
  });

const disc = (x: CanvasRenderingContext2D, r: number) => {
  x.beginPath();
  x.arc(0, 0, r, 0, 7);
};
const hexPath = (x: CanvasRenderingContext2D, r: number) => {
  x.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = ((60 * k - 30) * PI) / 180;
    x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  x.closePath();
};

/** A free corner: a ring in the player's colour. on = under the pointer or chosen. */
export const spotFace = (c: string, on: boolean) =>
  canvas(256, 256, (x) => {
    x.translate(128, 128);
    const g = x.createRadialGradient(0, 0, 20, 0, 0, 126);
    g.addColorStop(0, c + (on ? 'ee' : 'cc'));
    g.addColorStop(0.6, c + '55');
    g.addColorStop(1, c + '00');
    x.fillStyle = g;
    disc(x, 126);
    x.fill();
    x.lineWidth = 17;
    x.strokeStyle = '#fff8e6';
    disc(x, 66);
    x.stroke();
    x.lineWidth = 9;
    x.strokeStyle = c;
    disc(x, 66);
    x.stroke();
    x.fillStyle = on ? c : '#fff8e6';
    disc(x, 25);
    x.fill();
    x.fillStyle = on ? '#fff8e6' : c;
    disc(x, 16);
    x.fill();
  });

/** A free side: a dotted lane in the player's colour. */
export const laneFace = (c: string, on: boolean) =>
  canvas(512, 160, (x) => {
    x.translate(256, 80);
    x.lineCap = 'round';
    const line = (w: number, s: string, dash: number[] = []) => {
      x.lineWidth = w;
      x.strokeStyle = s;
      x.setLineDash(dash);
      x.beginPath();
      x.moveTo(-190, 0);
      x.lineTo(190, 0);
      x.stroke();
    };
    line(118, c + (on ? '77' : '3c'));
    line(62, '#fff8e6');
    if (on) line(36, c);
    else line(36, c, [1, 54]);
  });

/** The lit border of a tile, with an optional tint inside. */
export const hexFace = (c: string, fill = '') =>
  canvas(512, 512, (x) => {
    x.translate(256, 256);
    x.lineJoin = 'round';
    if (fill) {
      x.fillStyle = fill;
      hexPath(x, 206);
      x.fill();
    }
    x.shadowColor = c;
    x.shadowBlur = 46;
    x.strokeStyle = c;
    x.lineWidth = 20;
    hexPath(x, 212);
    x.stroke();
    x.stroke();
    x.shadowBlur = 0;
    x.strokeStyle = '#fff6d8';
    x.lineWidth = 9;
    hexPath(x, 212);
    x.stroke();
  });

/** Ring round one of your own pieces that can be used. */
export const ringFace = (c: string, on: boolean) =>
  canvas(256, 256, (x) => {
    x.translate(128, 128);
    const g = x.createRadialGradient(0, 0, 50, 0, 0, 126);
    g.addColorStop(0, c + '00');
    g.addColorStop(0.75, c + (on ? 'cc' : '88'));
    g.addColorStop(1, c + '00');
    x.fillStyle = g;
    disc(x, 126);
    x.fill();
    x.lineWidth = 18;
    x.strokeStyle = '#fff8e6';
    disc(x, 96);
    x.stroke();
    x.lineWidth = 10;
    x.strokeStyle = c;
    if (!on) x.setLineDash([26, 18]);
    disc(x, 96);
    x.stroke();
  });

/** Badge floating over a piece: an arrow up for an upgrade, a cross for a loss. */
export const badgeFace = (c: string, cross: boolean) =>
  canvas(128, 128, (x) => {
    x.translate(64, 64);
    x.fillStyle = c;
    disc(x, 50);
    x.fill();
    x.lineWidth = 9;
    x.strokeStyle = '#fff8e6';
    disc(x, 50);
    x.stroke();
    x.lineWidth = 13;
    x.lineCap = x.lineJoin = 'round';
    x.beginPath();
    if (cross) {
      x.moveTo(-18, -18);
      x.lineTo(18, 18);
      x.moveTo(18, -18);
      x.lineTo(-18, 18);
    } else {
      x.moveTo(-22, 11);
      x.lineTo(0, -13);
      x.lineTo(22, 11);
    }
    x.stroke();
  });

/** Soft round glow: smoke, dust, light on the ground. */
export const puffFace = (rgb: string, k = 0.85) =>
  canvas(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, `rgba(${rgb},${k})`);
    g.addColorStop(0.45, `rgba(${rgb},${k / 2})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  });

/** Scorched ground of a conquered tile. */
export const scorchFace = () =>
  canvas(512, 512, (x) => {
    x.translate(256, 256);
    hexPath(x, 226);
    x.clip();
    const g = x.createRadialGradient(0, 0, 40, 0, 0, 240);
    g.addColorStop(0, 'rgba(46,24,30,.72)');
    g.addColorStop(1, 'rgba(46,24,30,.5)');
    x.fillStyle = g;
    x.fillRect(-256, -256, 512, 512);
    x.strokeStyle = 'rgba(20,10,14,.5)';
    x.lineWidth = 26;
    for (let k = -4; k < 6; k++) {
      x.beginPath();
      x.moveTo(k * 90 - 260, 260);
      x.lineTo(k * 90 + 100, -260);
      x.stroke();
    }
  });
