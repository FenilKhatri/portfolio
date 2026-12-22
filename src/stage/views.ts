import { fitPose, horizonPose, project, rad, under } from "./camera.ts";
import type { Box, Point, Pose } from "./camera.ts";
import { PLINTHS, PROJECT_SEAT } from "./flows.ts";
import * as shapes from "./formations.ts";
import { cellX, cellZ } from "./grid.ts";
import type { Grid } from "./grid.ts";
import { moods } from "./mood.ts";
import { KEY_SIZE } from "./motion.ts";
import type { Seat } from "./motion.ts";
import { lerp } from "./noise.ts";
import { stopIndex } from "./score.ts";
import type { StopId } from "./score.ts";
import type { Mark } from "./timeline.ts";

/** What the page tells the stage about itself. Boxes are shares of the viewport. */
export type Layout = {
  width: number;
  height: number;
  marks: Mark<StopId>[];
  /** where each stop's subject should appear */
  frames: Partial<Record<StopId, Box>>;
  /** where each stop's text is */
  texts: Partial<Record<StopId, Box>>;
  /** height of the horizon on the opening and closing screens, as a share from the top */
  horizon: { top: number; contact: number };
};

const seat = (x: number, z: number, hover: number, tilt: Seat["tilt"], floor = 0): Seat => ({ x, z, hover, tilt, floor });

/** Where the key sits at every stop. */
export const SEATS: Record<StopId, Seat> = {
  top: seat(10.5, 17, 6, [0.56, -0.2, 0.07]),
  intro: seat(24, 6, 4.4, [0.4, -0.25, 0.05]),
  travelbharat: seat(PROJECT_SEAT.x, PROJECT_SEAT.z, 4.6, [0.26, -0.1, 0.05]),
  eldernest: seat(PROJECT_SEAT.x, PROJECT_SEAT.z, 4.6, [0.26, 0.1, -0.04]),
  freshmart: seat(PROJECT_SEAT.x, PROJECT_SEAT.z, 4.6, [0.26, -0.1, 0.05]),
  interface: seat(0, 24, 4.6, [0.42, 0.28, 0]),
  server: seat(0, 24, 4.6, [0.42, 0.28, 0]),
  data: seat(0, 24, 4.6, [0.42, 0.28, 0]),
  delivery: seat(0, 24, 4.6, [0.42, 0.28, 0]),
  about: seat(27, 18, 4.6, [0.2, -0.12, 0.05]),
  model: seat(29, 18, 4.4, [0.34, 0.22, 0]),
  slices: seat(-24, 15, 4.4, [0.34, 0.22, 0]),
  speed: seat(28, 20, 4.4, [0.34, 0.22, 0]),
  intent: seat(-11, 9, 4.4, [0.34, 0.22, 0]),
  infolabz: seat(shapes.stairSeat(0).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(0).y),
  brainybeam: seat(shapes.stairSeat(1).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(1).y),
  unified: seat(shapes.stairSeat(2).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(2).y),
  prestious: seat(shapes.stairSeat(3).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(3).y),
  upmetrics: seat(shapes.stairSeat(4).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(4).y),
  contact: seat(0, 14, 6, [0.58, 0, 0]),
};

const keyPoints = (s: Seat): Point[] => {
  const y = s.floor + s.hover;
  const r = KEY_SIZE * 1.12;
  return [
    [s.x - r, y - 3, s.z - r],
    [s.x + r, y - 3, s.z - r],
    [s.x - r, y + 2.6, s.z + r],
    [s.x + r, y + 2.6, s.z + r],
    [s.x - r, y - 3, s.z + r],
    [s.x + r, y - 3, s.z + r],
  ];
};

const slab = (x: number, z: number, w: number, d: number, y: number): Point[] => [
  [x, y, z],
  [x + w, y, z],
  [x, y, z + d],
  [x + w, y, z + d],
];

/** What the camera has to get in for each of the four demonstrations. */
const SUBJECT: Record<"model" | "slices" | "speed" | "intent", Point[]> = {
  model: slab(-33, -29, 72, 36, 4),
  slices: slab(-33, -26, 69, 30, 8),
  speed: slab(-34, -29, 72, 38, 3),
  intent: [...slab(-9, -18, 26, 14, 0), [4, 13, -10]],
};

/** How the camera looks at a stop in the present window. `heights` gives a stop's landscape. */
export function poseFor(id: StopId, l: Layout, grid: Grid, heights: (id: StopId) => Float32Array): Pose {
  const aspect = l.width / l.height;
  const box = l.frames[id] ?? { x: 0.5, y: 0.1, w: 0.45, h: 0.8 };
  const s = SEATS[id];
  const tall = aspect < 1;
  const screenRect = shapes.screenRect(grid);
  switch (id) {
    case "top":
    case "contact": {
      const line = id === "top" ? l.horizon.top : l.horizon.contact;
      // turned a little, so the eye never looks straight down the gaps between two rows of pins
      const az = rad(id === "top" ? -11 : 11);
      const look = (horizon: number) => horizonPose([s.x, s.floor + s.hover, s.z], { w: 10.6, h: 8.8 }, box, horizon, rad(tall ? 48 : 36), aspect, az);
      return under(line, look, (p) => skyline(p, id, aspect, grid, heights(id)));
    }
    case "intro":
      return fitPose([...keyPoints(s), [s.x - 16, 0, s.z - 14], [s.x + 14, 0, s.z + 8]], { az: rad(-24), el: rad(24), fov: rad(34) }, box, aspect);
    case "travelbharat":
    case "eldernest":
    case "freshmart": {
      const plinths = id === "travelbharat" ? [] : PLINTHS[id];
      const pts = [...slab(...screenRect, shapes.SCREEN_HEIGHT), ...keyPoints(s), ...plinths.flatMap((p) => slab(...p, 2.4))];
      const az = id === "eldernest" ? 11 : id === "freshmart" ? -9 : -15;
      return fitPose(pts, { az: rad(az), el: rad(tall ? 58 : 50), fov: rad(30) }, box, aspect);
    }
    case "interface":
    case "server":
    case "data":
    case "delivery": {
      const i = stopIndex(id) - stopIndex("interface");
      const { x, w, front, deep, rise, count } = shapes.TERRACE;
      const pts = [...keyPoints(s), ...slab(x, front - deep * count, w, 0, rise * count + 1), ...slab(x, front, w, 0, 0)];
      return fitPose(pts, { az: rad(24 - i * 3), el: rad((tall ? 40 : 31) + i * 1.5), fov: rad(30) }, box, aspect);
    }
    case "about":
      return fitPose([...slab(...shapes.portraitRect(grid), 4), ...keyPoints(s)], { az: rad(12), el: rad(62), fov: rad(26) }, box, aspect);
    case "model":
    case "slices":
    case "speed":
    case "intent":
      return fitPose([...SUBJECT[id], ...keyPoints(s)], { az: rad(id === "slices" || id === "intent" ? 26 : 18), el: rad(tall ? 46 : 36), fov: rad(30) }, box, aspect);
    default: {
      const i = stopIndex(id) - stopIndex("infolabz");
      const { x, w, near, far, low, rise } = shapes.STAIR;
      const x0 = x + w * (i - 0.9);
      const pts = [...slab(x0, far, w * 2.8, near - far, low + rise * i), [x0, low + rise * Math.max(i - 1, 0) - 2, near] as Point, ...keyPoints(s)];
      return fitPose(pts, { az: rad(-27 + i * 2), el: rad(tall ? 30 : 25), fov: rad(30) }, box, aspect);
    }
  }
}

/** The highest point of a stop's board on screen, in clip space, leaving out what the haze hides. */
function skyline(pose: Pose, id: StopId, aspect: number, grid: Grid, height: Float32Array) {
  const [near, far] = moods[id].fog;
  const seen = pose.dist * lerp(near, far, 0.7);
  let top = -9;
  for (let i = 0; i < grid.count; i += 2) {
    const at = project(pose, aspect, [cellX(grid, i), height[i], cellZ(grid, i)]);
    if (at.depth > 1 && at.depth < seen && Math.abs(at.x) < 1.04 && at.y > top) top = at.y;
  }
  return top;
}
