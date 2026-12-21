import {
  siExpress,
  siFramer,
  siJavascript,
  siMongodb,
  siMysql,
  siNextdotjs,
  siNodedotjs,
  siReact,
  siRedux,
  siTailwindcss,
  siTypescript,
} from "simple-icons";
import type { SimpleIcon } from "simple-icons";

export const about = {
  heading: "Turning ideas into",
  headingAccent: "products that ship.",
  bio: "I'm Fenil Khatri, a MERN stack developer based in Surat. I work as a junior full-stack developer at Upmetrics Solution; before that I built production apps with Next.js, TypeScript and Redux Toolkit at Prestious IT Solutions.",
  philosophy:
    "Good software feels obvious to the people using it and stays easy to change for the team behind it. I keep up with modern web tooling, and keep only what makes a product faster, clearer or easier to scale.",
};

export type Tech = { name: string; role: string; icon: SimpleIcon };

/** The tools Fenil works with day to day. Three.js stays off this list on purpose. */
export const tech: Tech[] = [
  { name: "React", role: "UI", icon: siReact },
  { name: "Next.js", role: "Framework", icon: siNextdotjs },
  { name: "Node.js", role: "Runtime", icon: siNodedotjs },
  { name: "Express", role: "API", icon: siExpress },
  { name: "MongoDB", role: "Database", icon: siMongodb },
  { name: "TypeScript", role: "Language", icon: siTypescript },
  { name: "JavaScript", role: "Language", icon: siJavascript },
  { name: "Tailwind CSS", role: "Styling", icon: siTailwindcss },
  { name: "Redux Toolkit", role: "State", icon: siRedux },
  { name: "Framer Motion", role: "Motion", icon: siFramer },
  { name: "MySQL", role: "Database", icon: siMysql },
];
