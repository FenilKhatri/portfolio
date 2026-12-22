// Photographs the 3D scenes for browsers without 3D. Run it again after changing how a scene looks.
//
//   npm run dev
//   npm install --no-save playwright-core sharp
//   node scripts/stills.mjs [http://localhost:3000]
//
// It drives your installed Chrome and writes public/stage/still/<stop>-<wide|tall>-<dusk|day>.webp.
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import sharp from "sharp";

const url = process.argv[2] ?? "http://localhost:3000";
const out = new URL("../public/stage/still/", import.meta.url).pathname;
const scenes = ["top", "intro", "travelbharat", "eldernest", "freshmart", "interface", "about", "model", "upmetrics", "contact"];
const shapes = [
  { name: "wide", width: 1440, height: 900, ratio: 1.2 },
  { name: "tall", width: 390, height: 700, ratio: 2 },
];

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: process.env.CHROME_ARGS?.split(" ") });

for (const shape of shapes) {
  const page = await browser.newPage({ viewport: { width: shape.width, height: shape.height } });
  await page.addInitScript(() => {
    // slow machines may take their time here: software drawing will do, and nobody measures how fast it is
    WebGL2RenderingContext.prototype.readPixels = () => {};
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return getContext.call(this, type, options && { ...options, failIfMajorPerformanceCaveat: false });
    };
  });
  await page.goto(url);
  await page.waitForFunction(() => window.stage, null, { timeout: 60_000 }); // only development exposes it
  await page.evaluate(() => stage.pause());
  await page.waitForFunction(() => stage.loaded.every(Boolean), null, { timeout: 60_000 });
  await page.evaluate((ratio) => {
    stage.skip(); // the film
    stage.advance(3);
    stage.fixScale(ratio);
    stage.invites = 0; // the opening key doesn't call for attention here
  }, shape.ratio);

  for (const light of ["dusk", "day"]) {
    await page.evaluate((day) => {
      stage.lights(day);
      stage.pressed = day; // by day the opening key offers to switch the lights off
    }, light === "day");
    for (const id of scenes) {
      const png = await page.evaluate((id) => {
        const mark = stage.layoutNow.marks.find((m) => m.id === id);
        stage.scroll(mark.at);
        stage.advance(7); // until everything has come to rest
        stage.setLabel(stage.labelFor(stage.stop));
        stage.advance(0.02, true);
        return stage.renderer.domElement.toDataURL("image/png");
      }, id);
      const file = `${id}-${shape.name}-${light}.webp`;
      const { size } = await sharp(Buffer.from(png.split(",")[1], "base64")).webp({ quality: 70, alphaQuality: 70, effort: 6 }).toFile(out + file);
      console.log(file, `${Math.round(size / 1024)} KB`);
    }
  }
  await page.close();
}
await browser.close();
