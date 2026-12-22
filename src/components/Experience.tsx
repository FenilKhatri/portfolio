import { education, jobs } from "@/content/lists";
import { intros } from "@/content/site";
import Title from "./Title";

/** Every job at once, newest first, along one line. */
export default function Experience() {
  return (
    <section id="experience" aria-labelledby="experience-title">
      <Title of="experience">{intros.experience}</Title>
      <div className="jobs">
        <div data-stop="path" className="path" />
        <ol>
          {[...jobs, { org: education.degree, when: education.when, what: education.where }].map((j) => (
            <li key={j.org}>
              <i data-knot aria-hidden="true" />
              <h3 className="display">{j.org}</h3>
              <p className="job-when">{j.when}</p>
              <p className="job-what">{j.what}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
