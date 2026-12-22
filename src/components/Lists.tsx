"use client";

import type { ReactNode } from "react";
import { education, jobs, layers, principles } from "@/content/lists";
import type { StopId } from "@/stage/score";
import { useStage } from "@/stage/store";
import { Still } from "./Flat";
import { goToStop } from "./StageHost";
import Headline from "./Headline";
import Pinned from "./Pinned";
import Wave from "./Wave";

/** Whether a stop is the one showing. */
function useHere(id: StopId) {
  return useStage((s) => s.stop === id);
}

/** A row that lights up when the key reaches it, and takes you there when you press it. */
function Row({ id, title, aside, children, open, last }: { id: StopId; title: string; aside?: string; children: ReactNode; /** "always" gives way to "here" where there is little height */ open: "always" | "here"; last?: boolean }) {
  const here = useHere(id);
  return (
    <li className={last ? "bit last" : "bit"}>
      <div data-on={here} className="turn">
      <button type="button" onClick={() => goToStop(id)} aria-current={here ? "step" : undefined} className="group flex w-full cursor-pointer items-baseline gap-3 rounded-md py-1 text-left wide:py-1.5 low:py-1">
        <span aria-hidden="true" data-on={here} className="lamp shrink-0" />
        <span className="key-type text-[1.1875rem] leading-tight wide:text-[1.5rem] low:text-[1.3125rem]">{title}</span>{" "}
        {aside && <span className="ml-auto pl-2 text-right text-[0.9375rem] leading-tight text-mist">{aside}</span>}
      </button>
      <div data-open={here ? "yes" : open === "always" ? "room" : "no"} className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-500 ease-out data-[open=room]:grid-rows-[1fr] data-[open=yes]:grid-rows-[1fr] small:data-[open=room]:grid-rows-[0fr] low:data-[open=room]:grid-rows-[0fr]">
        <div className="min-h-0 overflow-hidden pl-[calc(0.72em+0.75rem)] text-[1rem] leading-snug wide:text-[1.0625rem] wide:leading-[1.45]">{children}</div>
      </div>
      </div>
    </li>
  );
}

const title = "text-[min(8.7vw,6svh)] wide:text-[min(4.7vw,9svh)]";

export function Stack() {
  const ids = layers.map((l) => l.id);
  return (
    <Pinned id="stack" labelledBy="stack-title" stops={ids} side="right" step={0.55}>
      <Still id="interface" during={ids} />
      <div data-frame className="frame" />
      <div data-text className="text">
        <Wave stops={ids}>
          <Headline id="stack-title" lines={["Layer by layer"]} className={title} />
          <ul className="mt-3 flex flex-col gap-1.5 wide:mt-7 wide:gap-3 low:mt-3 low:gap-0.5">
            {layers.map((l, i) => (
              <Row key={l.id} id={l.id} title={l.name} aside={l.role} open="always" last={i === layers.length - 1}>
                {l.tools}
              </Row>
            ))}
          </ul>
        </Wave>
      </div>
    </Pinned>
  );
}

export function Method() {
  const ids = principles.map((p) => p.id);
  return (
    <Pinned id="method" labelledBy="method-title" stops={ids} side="left" step={0.55}>
      <Still id="model" during={ids} />
      <div data-frame className="frame" />
      <div data-text className="text">
        <Wave stops={ids}>
          <Headline id="method-title" lines={["How I work"]} className={title} />
          <ol className="mt-3 flex flex-col gap-1.5 wide:mt-7 wide:gap-2.5 low:mt-3 low:gap-0.5">
            {principles.map((p) => (
              <Row key={p.id} id={p.id} title={p.title} open="here">
                <p className="pb-2 text-pretty wide:max-w-[21rem]">{p.body}</p>
              </Row>
            ))}
          </ol>
        </Wave>
      </div>
    </Pinned>
  );
}

export function Path() {
  const ids = jobs.map((j) => j.id);
  return (
    <Pinned id="path" labelledBy="path-title" stops={ids} side="left" step={0.5}>
      <Still id="upmetrics" during={ids} />
      <div data-frame className="frame" />
      <div data-text className="text">
        <Wave stops={ids}>
          <Headline id="path-title" lines={["The path so far"]} className={title} />
          <ol className="mt-3 flex flex-col gap-0.5 wide:mt-7 wide:gap-1.5 low:mt-2 low:gap-0">
            {jobs.map((j) => (
              <Row key={j.id} id={j.id} title={j.org} open="here">
                <p className="text-mist">{j.when}</p>
                <p className="pb-2">{j.what}</p>
              </Row>
            ))}
          </ol>
          <p className="bit last mt-3 text-pretty text-[0.9375rem] leading-snug text-mist small:hidden wide:mt-6 wide:max-w-[21rem] low:hidden">{education}</p>
        </Wave>
      </div>
    </Pinned>
  );
}
