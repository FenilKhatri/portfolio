# Fenil Khatri, portfolio

A dark hall, giant letters, and a swarm of glowing dots. The page opens with a ring that counts to 100. Its dots fly up and become him, and then he becomes his own photo. On the way down the page the same dots turn into every project, the layers he works on, his way from intern to full-time, and the @ to write to him.

Built with Next.js, React, TypeScript, Tailwind CSS and plain WebGL. No 3D library.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # no browser needed
npm run lint
npm run build
```

## Change the content

All copy lives in `src/content`:

- `site.ts`: name, links, résumé, headings and texts
- `work.ts`: the products. Each has a picture in `public/work/<id>.webp` (1600 x 1000) and a colour its scene is lit in
- `lists.ts`: skills by layer, principles, jobs, education

To add a project, add it to `work.ts` and put its picture in `public/work`. Layout, giant name, dots and light follow by themselves.

For a new portrait, cut the person out (PNG with a transparent background, 1004 px wide, 1460 px or more high) and run `python3 scripts/portrait.py cut-out.png`. It adds the red light and makes the map that tells the dots where to go. The cut-out needs `opencv-python` and `numpy`.

## How it works

CSS lays out the page, and the drawing follows it. `src/components/Swarm.tsx` reads from the page where everything is:

- `data-stop`: something the dots turn into (`portrait`, `screen`, `stack`, `head`, `path`, `letter`), in the order of the page
- `data-word`: a giant word that stands behind a stop
- `--thread`, `--thread-wide`, `--thread-hold` in CSS: where the dots pour through on their way to a stop, so they don't cross the text

Then `src/swarm` draws it on one canvas that lies behind the page and scrolls with it:

- `shapes.ts` gives every dot its place in every shape. The dots are sorted so that those at the bottom of one shape leave first and fill the next one from the top.
- `route.ts` says how far the swarm is at a scroll position, `film.ts` at a moment of the opening.
- `shaders.ts` moves and draws the dots, all on the graphics chip. A picture and its dots ask the same function (`shown`) which of the two is to be seen at a place, so there is never a gap.
- `engine.ts` puts it together: hall, giant words, photo, screens, dots, and the light around everything bright.

## Keeping it smooth

- The script only passes on a few numbers per frame. Everything that moves is worked out on the graphics chip.
- Light is drawn at a quarter of the size and looked up once per pixel.
- `pace.ts` watches the frames and lowers the resolution within a third of a second when they come late. As soon as nothing moves, the picture is drawn in full again.
- When nobody does anything, the sparks go on at half the rate for a quarter of a minute, and then nothing is drawn at all.
- Phones get 22,000 dots, everything else 36,000.

## When it can't be drawn

- Reduced motion: no opening, no flights, nothing moves by itself.
- No WebGL, software rendering or data saver: the engine isn't downloaded. CSS shows the photo, the words and the pictures as they are.
- No JavaScript: the same, as plain sections.

## Fonts

[League Gothic](https://github.com/theleagueof/league-gothic) and [Geist](https://github.com/vercel/geist-font), both under the SIL Open Font License (`src/app/fonts/OFL.txt`).
