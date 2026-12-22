import { layers } from "@/content/lists";
import { intros } from "@/content/site";
import Title from "./Title";

/** The layers of a web product, from what people see down to the tools. Each one has its plate in the stack beside it. */
export default function Skills() {
  return (
    <section id="skills" aria-labelledby="skills-title">
      <Title of="skills">{intros.skills}</Title>
      <div className="layers">
        <ul>
          {layers.map((l) => (
            <li key={l.id} data-plate={l.id}>
              <h3 className="display">{l.name}</h3>
              <p className="layer-what">{l.what}</p>
              <p className="layer-tools">{l.tools.join(", ")}</p>
            </li>
          ))}
        </ul>
        <div data-stop="stack" className="stack" />
      </div>
    </section>
  );
}
