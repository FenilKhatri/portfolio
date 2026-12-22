import Image from "next/image";
import { intros } from "@/content/site";
import { wide } from "@/content/wide";
import { products } from "@/content/work";
import Title from "./Title";

/** All three, one below the other, each on a screen of its own with its name behind it. */
export default function Projects() {
  return (
    <section id="projects" aria-labelledby="projects-title">
      <Title of="projects">{intros.projects}</Title>
      {products.map((p, i) => (
        <article key={p.id} id={p.id} aria-labelledby={`${p.id}-name`} data-side={i % 2 ? "right" : "left"} className="project" style={{ "--light": p.light, "--wide": wide(p.name).toFixed(2) } as React.CSSProperties}>
          <h3 id={`${p.id}-name`} data-word={`${p.id}-screen`} className="giant">
            {p.name}
          </h3>
          <a id={`${p.id}-screen`} data-stop="screen" data-light={p.light} href={p.live} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true" draggable={false} className="screen">
            <Image src={`/work/${p.id}.webp`} alt="" width={1600} height={1000} quality={90} sizes="(min-width: 56rem) and (min-aspect-ratio: 7/5) 58vw, 94vw" draggable={false} />
          </a>
          <div className="story">
            <p className="lead">{p.line}</p>
            <div className="steps">
              <h4>{p.moment}</h4>
              <ol>
                {p.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
            <p className="built">
              <span>Built with</span> {p.stack}
            </p>
            <div className="row">
              <a href={p.live} target="_blank" rel="noreferrer" className="button">
                Open the live site<span className="sr-only"> of {p.name}</span>
              </a>
              <a href={p.code} target="_blank" rel="noreferrer" className="link">
                Source code<span className="sr-only"> of {p.name}</span>
              </a>
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}
