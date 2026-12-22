import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { Board } from "./board.ts";
import type { Formation } from "./board.ts";
import { Cable } from "./cable.ts";
import { makeGrid } from "./grid.ts";
import { layRoute, MIDDLE } from "./routes.ts";
import { stops } from "./score.ts";

const seat = { x: 0, z: 14, floor: 0, hover: 5, tilt: [0, 0, 0] as const };
const grid = makeGrid(96, 70, 1.5);
const down = new Vector3(0, -1, 0);
const colour = { value: [new Vector3(), new Vector3()] };

test("the cable comes to rest at every stop, or the page would keep drawing for ever", () => {
  const board = new Board(grid);
  const cable = new Cable({}, { cord: colour, current: colour }, false);
  let first = true;
  for (const { id } of stops) {
    const f: Formation = { height: new Float32Array(grid.count).fill(2), light: new Float32Array(grid.count), slot: 0, traffic: 0 };
    const route = layRoute(id, seat, grid, f);
    board.form(f, seat.x, seat.z, { instant: first });
    cable.lay(route, first);
    first = false;
    const end = new Vector3(...route.points.subarray(MIDDLE * 4, MIDDLE * 4 + 3));
    let t = 0;
    for (; t < 8 && !(t > 0.5 && cable.resting); t += 1 / 60) {
      board.step(1 / 60);
      cable.update(1 / 60, end, down, t < 0.6, route.light.rest, 0, board, false);
    }
    assert.ok(cable.resting, `${id} still moves after ${t.toFixed(1)} s`);
  }
  cable.dispose();
});
