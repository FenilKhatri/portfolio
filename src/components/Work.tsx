"use client";

import { intro } from "@/content/site";
import { products } from "@/content/work";
import type { Product } from "@/content/work";
import { useStage } from "@/stage/store";
import { Still } from "./Flat";
import Headline from "./Headline";
import Pinned from "./Pinned";
import Wave from "./Wave";

/** What the button sets off. Steps light up as the light on the board reaches them. */
function Steps({ product }: { product: Product }) {
  const lit = useStage((s) => (s.stop === product.id ? s.step : 0));
  return (
    <ol className="mt-2 flex flex-col gap-1 wide:mt-4 wide:gap-2.5 low:mt-2 low:gap-1">
      {product.steps.map((step, i) => (
        <li key={step} className="bit">
          <span data-on={i < lit} className="turn flex items-baseline gap-3">
            <span aria-hidden="true" className="lamp shrink-0 translate-y-[0.04em]" />
            {step}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Case({ product }: { product: Product }) {
  return (
    <Wave stops={[product.id]} className="col-start-1 row-start-1">
      <article aria-labelledby={`${product.id}-name`} className="text-[1rem] leading-snug wide:text-[1.0625rem] wide:leading-[1.5]">
        <Headline as="h3" id={`${product.id}-name`} lines={[product.name]} className="text-[min(10.5vw,6.2svh)] wide:text-[min(4.35vw,9.2svh)]" />
        <p className="bit mt-1.5 text-pretty wide:mt-5 wide:text-[1.1875rem] wide:leading-[1.45] low:mt-2.5 low:text-[1.0625rem] low:leading-[1.4]">{product.line}</p>
        <h4 className="bit mt-3 text-mist wide:mt-7 low:mt-3">{product.moment}</h4>
        <Steps product={product} />
        <div className="bit mt-4 flex items-center gap-5 wide:mt-8 wide:gap-6 low:mt-4">
          <a href={product.live} target="_blank" rel="noreferrer" className="cap cap-main">
            Visit {product.name}
          </a>
          <a href={product.code} target="_blank" rel="noreferrer" className="link py-2 whitespace-nowrap" aria-label={`Source code of ${product.name}`}>
            Source code
          </a>
        </div>
        <p className="bit last mt-3 text-pretty text-[0.9375rem] leading-snug text-mist small:hidden low:hidden wide:mt-6 wide:max-w-[21rem]">{product.stack}</p>
      </article>
    </Wave>
  );
}

export default function Work() {
  return (
    <>
      <section id="work" data-stop="intro" data-panel="intro" aria-labelledby="work-title" className="relative h-[120svh]">
        <div className="absolute inset-x-0 top-[10svh] h-svh">
          <Still id="intro" during={["top", "intro"]} />
        </div>
        <div data-frame className="absolute top-[12%] left-[14%] h-[34%] w-[72%] wide:top-[22%] wide:left-[56%] wide:h-[42%] wide:w-[36%]" />
        <div data-text="intro" className="absolute inset-x-(--pad) top-[56%] z-2 wide:top-[31%] wide:w-[46vw]">
          <Headline id="work-title" lines={[intro.heading]} className="text-[min(10vw,6.4svh)] wide:text-[min(5.1vw,10svh)]" />
          <p className="mt-5 max-w-[30rem] text-pretty wide:mt-7 wide:text-[1.1875rem] wide:leading-[1.45]">{intro.body}</p>
        </div>
      </section>
      <Pinned id="products" labelledBy="work-title" stops={products.map((p) => p.id)} side="left" step={1.1}>
        {products.map((p) => (
          <Still key={p.id} id={p.id} during={[p.id]} alt={p.alt} />
        ))}
        <div data-frame className="frame" />
        <div data-text className="text grid grid-cols-[minmax(0,1fr)] content-start">
          {products.map((p) => (
            <Case key={p.id} product={p} />
          ))}
        </div>
      </Pinned>
    </>
  );
}
