import type { StopId } from "./score.ts";

/** Colours and distance haze at a stop. Index 0 is dusk, 1 is day. Fog is a multiple of the camera's distance. */
export type Mood = {
  haze: readonly [string, string];
  sky: readonly [string, string];
  fog: readonly [near: number, far: number];
  /** dims the board so what stands on it leads */
  calm: number;
};

const open: Mood = { haze: ["#4650b8", "#e4e9fb"], sky: ["#0b1040", "#b4c2f5"], fog: [1.5, 3.5], calm: 0 };
const table: Mood = { haze: ["#161d5e", "#e2e7fa"], sky: ["#0c1246", "#cdd7fa"], fog: [1.2, 2.3], calm: 1 };

export const moods: Record<StopId, Mood> = {
  top: open,
  intro: { ...open, haze: ["#28328c", "#e2e7fa"], fog: [1.3, 2.9], calm: 0.35 },
  travelbharat: table,
  eldernest: table,
  freshmart: table,
  interface: { ...table, haze: ["#1d2672", "#e2e7fa"], fog: [1.3, 2.2], calm: 0.55 },
  server: { ...table, haze: ["#1d2672", "#e2e7fa"], fog: [1.3, 2.2], calm: 0.55 },
  data: { ...table, haze: ["#1d2672", "#e2e7fa"], fog: [1.3, 2.2], calm: 0.55 },
  delivery: { ...table, haze: ["#1d2672", "#e2e7fa"], fog: [1.3, 2.2], calm: 0.55 },
  about: table,
  model: { ...table, calm: 0.6 },
  slices: { ...table, calm: 0.6 },
  speed: { ...table, calm: 0.6 },
  intent: { ...table, calm: 0.85 },
  infolabz: { ...open, haze: ["#1d2672", "#e2e7fa"], fog: [1.3, 2.7], calm: 0.3 },
  brainybeam: { ...open, haze: ["#212b7c", "#e2e7fa"], fog: [1.3, 2.7], calm: 0.3 },
  unified: { ...open, haze: ["#263086", "#e2e7fa"], fog: [1.3, 2.7], calm: 0.3 },
  prestious: { ...open, haze: ["#2b3690", "#e2e7fa"], fog: [1.3, 2.7], calm: 0.3 },
  upmetrics: { ...open, haze: ["#313c9b", "#e2e7fa"], fog: [1.3, 2.7], calm: 0.3 },
  contact: open,
};
