import { about, person } from "@/content/site";
import { Still } from "./Flat";
import Headline from "./Headline";
import Pinned from "./Pinned";
import Wave from "./Wave";

export default function About() {
  return (
    <Pinned id="about" labelledBy="about-title" stops={["about"]} side="right">
      <Still id="about" during={["about"]} alt="Fenil Khatri leaning against a wall with his arms crossed, smiling to the side" />
      <div data-frame className="frame" />
      <div data-text className="text">
        <Wave stops={["about"]}>
          <Headline id="about-title" lines={[about.heading]} className="text-[min(11vw,6.4svh)] wide:text-[min(5.2vw,10svh)]" />
          {about.paragraphs.map((p) => (
            <p key={p} className="bit mt-3 text-pretty leading-snug wide:mt-5 wide:text-[1.1875rem] wide:leading-[1.5] low:mt-2.5 low:text-[1.0625rem] low:leading-[1.4]">
              {p}
            </p>
          ))}
          <div className="bit last mt-5 flex flex-wrap items-center gap-x-6 gap-y-1 wide:mt-8 low:mt-4">
            <a href={person.resume} target="_blank" rel="noreferrer" className="cap cap-main">
              Open my résumé
            </a>
            <a href={person.linkedin} target="_blank" rel="noreferrer" className="link py-2">
              LinkedIn
            </a>
          </div>
        </Wave>
      </div>
    </Pinned>
  );
}
