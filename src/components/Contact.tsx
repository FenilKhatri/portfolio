import { intros, person } from "@/content/site";
import CopyAddress from "./CopyAddress";
import Title from "./Title";

const links = [
  ["LinkedIn", person.linkedin],
  ["GitHub", person.github],
  ["Instagram", person.instagram],
  ["Résumé", person.resume],
] as const;

export default function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="contact">
      <div data-stop="letter" className="at" />
      <Title of="contact">{intros.contact}</Title>
      <div className="end">
        <a href={`mailto:${person.email}`} className="display address">
          {person.email}
        </a>
        <div className="row">
          <a href={`mailto:${person.email}`} className="button">
            Write an email
          </a>
          <CopyAddress />
        </div>
        <ul className="links">
          {links.map(([label, href]) => (
            <li key={label}>
              <a href={href} target="_blank" rel="noreferrer" className="link">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <footer>
        <span>© {new Date().getFullYear()} Fenil Khatri, Surat</span>
        <a href={person.source} target="_blank" rel="noreferrer" className="link">
          Source of this site
        </a>
      </footer>
    </section>
  );
}
