import { principles } from "@/content/lists";
import { about, person } from "@/content/site";
import Title from "./Title";

export default function About() {
  return (
    <section id="about" aria-labelledby="about-title">
      <div className="about">
        <div data-stop="head" className="head" />
        <div className="about-text">
          <Title of="about" />
          {about.paragraphs.map((p) => (
            <p key={p} className="lead">
              {p}
            </p>
          ))}
          <div className="row">
            <a href={person.resume} target="_blank" rel="noreferrer" className="button">
              Open my résumé
            </a>
            <a href={person.linkedin} target="_blank" rel="noreferrer" className="link">
              LinkedIn
            </a>
          </div>
        </div>
      </div>
      <div className="method">
        <h3 className="display">{about.method}</h3>
        <ul>
          {principles.map((p) => (
            <li key={p.title}>
              <h4>{p.title}</h4>
              <p>{p.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
