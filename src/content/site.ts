export const site = {
  url: "https://fenil-khatri.vercel.app",
  title: "Fenil Khatri | MERN Stack Developer in Surat, India",
  description:
    "Fenil Khatri is a full-stack developer in Surat, India. He turns ideas into live web products with React, Next.js, Node.js and MongoDB, from the first screen to the database.",
};

export const person = {
  name: "Fenil Khatri",
  role: "Junior Full Stack Developer",
  email: "fenilkhatri931@gmail.com",
  resume: "https://res.cloudinary.com/daq4ku1br/image/upload/v1784181616/Fenil_Khatri_Web_Development_Resume_lslypn.pdf",
  github: "https://github.com/FenilKhatri",
  linkedin: "https://linkedin.com/in/fenilkhatri",
  instagram: "https://instagram.com/fenil_khatri_913",
  source: "https://github.com/FenilKhatri/portfolio",
};

/** The page in order, as it stands in the header, in the menu and in the headings. */
export const sections = [
  { id: "projects", label: "Projects", hint: "Three products, all live" },
  { id: "skills", label: "Skills", hint: "Front end to database" },
  { id: "about", label: "About", hint: "Who I am, how I work" },
  { id: "experience", label: "Experience", hint: "Now at Upmetrics" },
  { id: "contact", label: "Contact", hint: "Write to me" },
] as const;

export type SectionId = (typeof sections)[number]["id"];

export const hero = {
  first: "Fenil",
  last: "Khatri",
  role: ["Full-stack", "developer"],
  intro: "I turn ideas into live web products, from the first screen to the database. Now at Upmetrics Solution in Surat, India.",
};

/** Every heading says plainly which section this is, and then something about it. */
export const headings = {
  projects: ["Projects.", "All live."],
  skills: ["Skills.", "Top to bottom."],
  about: ["About.", "Hi, I’m Fenil."],
  experience: ["Experience.", "Intern to full-time."],
  contact: ["Contact.", "Let’s build it."],
} as const satisfies Record<SectionId, readonly [string, string]>;

export const intros = {
  projects: "Three products I designed, built and shipped on my own. Open any of them, they are all online.",
  skills: "A web product is a stack of layers. I work on every one of them.",
  experience: "Five teams so far, newest first.",
  contact: "Hiring, or have a product in mind? Write to me.",
};

export const about = {
  paragraphs: [
    "In November I joined Upmetrics Solution as a junior full-stack developer. Before that I worked on production apps at Prestious IT Solutions with Next.js, TypeScript, Redux Toolkit and MySQL.",
    "I like software that feels obvious to the people using it and stays easy to change for the team behind it.",
  ],
  method: "How I work",
};
