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

export const sections = [
  { id: "work", label: "Work", hint: "Three products, live" },
  { id: "stack", label: "Stack", hint: "What I build with" },
  { id: "about", label: "About", hint: "Who I am, how I work" },
  { id: "path", label: "Path", hint: "Where I’ve worked" },
  { id: "contact", label: "Contact", hint: "Write to me" },
] as const;

export const hero = {
  /** line breaks for wide screens; narrow ones wrap on their own */
  headline: ["Fenil Khatri turns", "ideas into", "live products."],
  intro: "Full-stack developer in Surat, India, working at Upmetrics Solution. React and Next.js in front, Node.js and MongoDB behind.",
};

export const intro = {
  heading: "Every product has one button that matters.",
  body: "Here are three products I designed, built and shipped on my own, and what happens when someone presses theirs.",
};

export const about = {
  heading: "Hi, I’m Fenil.",
  paragraphs: [
    "In November I joined Upmetrics Solution as a junior full-stack developer. Before that I worked on production apps at Prestious IT Solutions with Next.js, TypeScript, Redux Toolkit and MySQL.",
    "I like software that feels obvious to the people using it and stays easy to change for the team behind it.",
  ],
};

export const contact = {
  heading: "Your turn.",
  body: "Hiring, or have a product in mind? Press the key and write to me.",
};
