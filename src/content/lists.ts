/** Skills in the order in which a web product is stacked. Each layer is also a plate in the drawing beside it, see src/swarm/shapes.ts. */
export const layers = [
  { id: "front", name: "Front end", what: "What people see and press.", tools: ["React", "Next.js", "TypeScript", "JavaScript", "Tailwind CSS", "Redux Toolkit", "Framer Motion"] },
  { id: "back", name: "Back end", what: "What happens after the press.", tools: ["Node.js", "Express", "REST APIs", "JWT", "OAuth", "Razorpay"] },
  { id: "data", name: "Databases", what: "Where it is all kept.", tools: ["MongoDB", "Mongoose", "MySQL", "Sequelize"] },
  { id: "tools", name: "Tools", what: "How it gets online and stays there.", tools: ["Git", "GitHub", "Vercel", "Render", "Postman", "Figma"] },
] as const;

export const principles = [
  { title: "Model the data first", body: "Most bugs are schema bugs in disguise, so I design the collections and relations before the first screen." },
  { title: "Ship in thin slices", body: "Small working pieces in production beat a perfect branch nobody can use." },
  { title: "Treat speed as a feature", body: "People feel speed before they see design: a fast first paint, lean bundles, images that don’t block." },
  { title: "Move with intent", body: "Animation should explain what changed. If it doesn’t help, it doesn’t ship." },
] as const;

/** Newest first, the way people read a résumé. */
export const jobs = [
  { org: "Upmetrics Solution", when: "Since November 2026", what: "Junior full-stack developer." },
  { org: "Prestious IT Solutions", when: "May to November 2026, Surat", what: "MERN developer on production apps with Next.js, TypeScript, Redux Toolkit, MySQL and Sequelize." },
  { org: "Unified Mentor", when: "3 months, remote", what: "Built ElderNest and TravelBharat end to end, including Google sign-in." },
  { org: "BrainyBeam Info-Tech", when: "3 months, remote", what: "Built the FreshMart marketplace: products, cart, orders and sign-in." },
  { org: "InfoLabz IT Services", when: "15 days, remote", what: "Frontend internship. Learned React from the ground up: components, state, hooks and calling APIs." },
] as const;

export const education = { degree: "Bachelor of Engineering", when: "2022 to 2026", where: "S. P. B. Patel Engineering College." };
