# Fenil Khatri, portfolio

https://fenil-khatri.vercel.app

The page is one 3D board of about 15,000 small keys (half as many on phones) and one big key that plays every part. The big key hops from section to section. Each landing sends a wave through the board that re-forms it: into project screens, a terraced stack, a portrait, a staircase of jobs, an arena. Press it on the opening screen and the lights come on.

One lit cable runs from the first key to the last, and the light in it goes as far as the visitor has scrolled. The page opens with a short film: the board counts down 3, 2, 1, the camera dives through it, and comes out on the first screen. Scrolling, any key or Skip cuts it short.

Built with Next.js, React, TypeScript, Tailwind CSS and three.js.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # engine tests, no browser needed
npm run lint
npm run build
```

## Change the content

All copy lives in `src/content`:

- `site.ts`: name, links, résumé, opening, about and contact texts
- `work.ts`: the three products and what their buttons set off
- `lists.ts`: stack, principles, jobs, education

Every product, layer, principle and job has a stop on the stage. To add or remove one, update `src/stage/score.ts` (order, key label), `src/stage/mood.ts` (colours), the seat in `src/stage/views.ts`, the cable's way in `src/stage/routes.ts` and the shape in `src/stage/stage.ts`. `npm test` fails when the page and the stage disagree.

Project pictures are in `public/stage`, 1600 x 1000 each.

## How it works

- `src/stage` is the engine, with no React in it.
  - `board.ts` simulates every key as a damped spring. Formations arrive as wave fronts; ripples and signals ride on top.
  - `formations.ts` holds the shapes, `flows.ts` what each product's button sets off.
  - `camera.ts` solves the camera from the page's own layout: CSS decides where a subject goes, and the lens follows.
  - `motion.ts` is the big key: hover, press, somersault.
  - `routes.ts` lays the cable through every landscape and says how far its light has come, `cable.ts` lets it swing and draws it.
  - `opening.ts` is the film: its shots, cuts and countdown.
  - `look.ts` holds colours, haze and the quiet area under text.
  - `pins.ts`, `keycap.ts` and `shading.ts` draw it, instanced, with shaders of their own.
  - `lightmaps.ts` works out shadows and spilled light once per change of the board, on a map with a few points per key. Pixels only look them up.
- `src/components` is the page. `StageHost.tsx` loads the engine and decides whether the film plays, `store.ts` carries state between the two. `Cursor.tsx` is the pointer, `Menu.tsx` the menu on upright screens, `TopKey.tsx` the way back up.

## Keeping it smooth

- `picture.ts` draws at the full resolution of the screen, up to 3 pixels per CSS pixel, and once the picture stands still it smooths every edge by averaging shifted copies.
- Only a moving picture may be coarser. `pace.ts` decides how much: it times a few frames on the visitor's own machine before the show opens, then watches the frames and gives way within half a second when they come late. A machine that can't keep up at all gets the stills.
- When nothing moves, nothing is drawn. Anything new that moves on its own has to keep `atRest()` in `stage.ts` from being true.
- Shaders pass no `flat` values from vertex to fragment. Browsers on Windows and Mac take a slow detour for them.
- Scrolling is the browser's own. What changes in every frame (sky colours, the key's button) is set on the one element that shows it, never on the root.
- Landscapes, key labels and pictures for later stops are prepared in idle moments, so landing on one never waits for them.

## When there is no 3D

- Reduced motion: the same scenes, standing still, drawn only when something changes.
- No WebGL, software rendering or data saver: the engine isn't downloaded at all. The page shows stills of the scenes instead. After changing a scene, take them again with `scripts/stills.mjs`.
- No JavaScript: plain sections, one after the other.

## Fonts

[Anybody](https://github.com/Etcetera-Type-Co/Anybody) and [Special Gothic](https://github.com/AlistairMcCready/Special-Gothic), both under the SIL Open Font License (`src/app/fonts/OFL.txt`).
