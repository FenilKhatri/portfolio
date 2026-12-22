"use client";

import { hero, person } from "@/content/site";
import { stage, useStage } from "@/stage/store";
import { FlatKey, Still } from "./Flat";
import Headline from "./Headline";

/** The first screen. The headline stands behind the board, so the hills and the key pass in front of it. */
export default function Hero() {
  const lights = useStage((s) => s.lights);
  return (
    <section id="top" data-stop="top" data-panel="top" aria-label="Introduction" className="arrive relative flex h-svh flex-col overflow-clip">
      <Still id="top" during={["top", "intro"]} />
      <div data-horizon className="relative z-0 px-(--pad) pt-[max(4.1rem,10svh)] wide:pt-[max(4.6rem,11.5svh)]">
        <Headline as="h1" lines={hero.headline} className="text-[min(13.4vw,7.8svh)] wide:text-[min(9.6vw,17.6svh)] wide:leading-[0.92] low:text-[min(9.6vw,14svh)]" />
      </div>
      {/* the key's place: whatever is left between headline and text, or the right half */}
      <div data-frame className="relative mx-[24%] flex-1 wide:absolute wide:top-[57%] wide:left-[55%] wide:mx-0 wide:h-[33%] wide:w-[24%]">
        <FlatKey label={lights ? "Switch the lights off" : "Press to switch the lights on"} onPress={() => stage.lights(!lights)} />
      </div>
      <div data-text className="relative z-2 mx-(--pad) mb-[calc(var(--bar)+0.6rem)] flex flex-col gap-4 wide:absolute wide:bottom-[clamp(1.5rem,5svh,3.5rem)] wide:left-(--pad) wide:m-0 wide:max-w-[25.5rem] wide:gap-6 low:max-w-[21rem] low:gap-4">
        <p className="bit text-balance text-[1rem] leading-snug wide:text-[1.1875rem] wide:leading-[1.45] low:text-[1.0625rem]">{hero.intro}</p>
        <div className="bit flex gap-3">
          <a href="#work" className="cap cap-main">
            See the work
          </a>
          <a href={`mailto:${person.email}`} className="cap">
            Email me
          </a>
        </div>
      </div>
    </section>
  );
}
