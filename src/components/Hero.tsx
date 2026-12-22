import Image from "next/image";
import { hero, person } from "@/content/site";
import { products } from "@/content/work";
import DotsButton from "./DotsButton";

/** Who this is, what he does, and the shortest ways to his work and his résumé. */
export default function Hero() {
  return (
    <section id="top" aria-label="Introduction" className="hero">
      <h1>
        <span data-word="portrait" className="giant hero-first">
          {hero.first}
        </span>{" "}
        <span data-word="portrait" className="giant hero-last">
          {hero.last}
        </span>
      </h1>
      <div id="portrait" data-stop="portrait" className="portrait">
        <Image src="/work/fenil.webp" alt="Fenil Khatri, arms crossed, looking to the side" width={1004} height={1460} unoptimized priority draggable={false} />
      </div>
      <div className="hero-text">
        <p className="display hero-role">
          {hero.role[0]} <span>{hero.role[1]}</span>
        </p>
        <p className="lead">{hero.intro}</p>
        <div className="row">
          <a href="#projects" className="button">
            See my projects
          </a>
          <a href={person.resume} target="_blank" rel="noreferrer" className="link">
            Open my résumé
          </a>
        </div>
      </div>
      <DotsButton />
      <nav aria-label="Live projects" className="hero-index">
        <p>Live right now</p>
        <ul className="display">
          {products.map((p) => (
            <li key={p.id}>
              <a href={`#${p.id}`}>{p.name}</a>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
