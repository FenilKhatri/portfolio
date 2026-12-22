import type { Bitmap, Drawing } from "./shapes.ts";

/** What stands on the four plates of the stack, and the character at the end of the page. Drawn here in white on black, and then turned into dots. */

const S = 200;

function draw(act: (g: CanvasRenderingContext2D) => void, w = S, h = S): Bitmap {
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  g.fillStyle = g.strokeStyle = "#fff";
  g.lineWidth = 7;
  g.lineCap = g.lineJoin = "round";
  act(g);
  return g.getImageData(0, 0, w, h);
}

/** Front end: a page in a browser. */
const page = () =>
  draw((g) => {
    g.beginPath();
    g.roundRect(30, 38, 140, 124, 10);
    g.moveTo(30, 66);
    g.lineTo(170, 66);
    g.stroke();
    for (const x of [44, 57, 70]) g.fillRect(x - 3, 49, 7, 7);
    g.fillRect(46, 82, 60, 13);
    g.fillRect(46, 103, 44, 6);
    g.fillRect(46, 115, 52, 6);
    g.beginPath();
    g.roundRect(46, 131, 38, 15, 7);
    g.fill();
    g.strokeRect(118, 84, 36, 60);
  });

/** Back end: a gear. */
const gear = () =>
  draw((g) => {
    g.translate(S / 2, S / 2);
    g.beginPath();
    const teeth = 8;
    for (let i = 0; i < teeth * 4; i++) {
      const a = ((i - 0.5) / (teeth * 4)) * Math.PI * 2;
      const r = i % 4 < 2 ? 72 : 54;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 24, 0, Math.PI * 2);
    g.stroke();
  });

/** Databases: a drum, seen from above. Its floors make it stand up. */
const drum = () =>
  draw((g) => {
    g.beginPath();
    g.arc(S / 2, S / 2, 58, 0, Math.PI * 2);
    g.stroke();
  });

/** Tools: branches that meet again. */
const branches = () =>
  draw((g) => {
    const knot = (x: number, y: number) => {
      g.beginPath();
      g.arc(x, y, 13, 0, Math.PI * 2);
      g.stroke();
    };
    knot(62, 48);
    knot(62, 152);
    knot(138, 72);
    g.beginPath();
    g.moveTo(62, 61);
    g.lineTo(62, 139);
    g.moveTo(138, 85);
    g.bezierCurveTo(138, 118, 62, 100, 62, 132);
    g.stroke();
  });

export const plates = (): Drawing[] => [
  { ...bare(page()), floors: [3] },
  { ...bare(gear()), floors: [1, 3] },
  { ...bare(drum()), floors: [1, 2.8, 4.6, 6.4] },
  { ...bare(branches()), floors: [3] },
];

/** A picture from the browser keeps its values out of reach of a spread. */
function bare({ width, height, data }: Bitmap): Bitmap {
  return { width, height, data };
}

/** The sign that is in every address. */
export function atSign(font: string): Bitmap {
  const size = 300;
  return draw(
    (g) => {
      g.font = `600 100px ${font}`;
      const m = g.measureText("@");
      const [w, h] = [m.actualBoundingBoxLeft + m.actualBoundingBoxRight, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent];
      const k = (size - 8) / Math.max(w, h);
      g.translate(size / 2, size / 2);
      g.scale(k, k);
      g.fillText("@", m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2);
    },
    size,
    size
  );
}
