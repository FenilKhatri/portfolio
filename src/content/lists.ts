/** Behind the button: the stack, from what people touch to how it reaches them. */
export const layers = [
  { id: "interface", name: "Interface", role: "what people touch", tools: "React, Next.js, TypeScript, JavaScript, Tailwind CSS, Redux Toolkit, Framer Motion" },
  { id: "server", name: "Server", role: "what makes the decisions", tools: "Node.js, Express, REST APIs, JWT, OAuth, Razorpay" },
  { id: "data", name: "Data", role: "what remembers", tools: "MongoDB, Mongoose, MySQL, Sequelize" },
  { id: "delivery", name: "Delivery", role: "what gets it to you", tools: "Git, GitHub, Vercel, Render, Postman, Figma" },
] as const;

export const principles = [
  { id: "model", title: "Model the data first", body: "Most bugs are schema bugs in disguise, so I design the collections and relations before the first screen." },
  { id: "slices", title: "Ship in thin slices", body: "Small working pieces in production beat a perfect branch nobody can use." },
  { id: "speed", title: "Treat speed as a feature", body: "People feel speed before they see design: a fast first paint, lean bundles, images that don’t block." },
  { id: "intent", title: "Move with intent", body: "Animation should explain what changed. If it doesn’t help, it doesn’t ship." },
] as const;

/** Oldest first: the key climbs these. */
export const jobs = [
  { id: "infolabz", org: "InfoLabz IT Services", when: "15 days, remote", what: "Frontend internship. Learned React from the ground up: components, state, hooks and calling APIs." },
  { id: "brainybeam", org: "BrainyBeam Info-Tech", when: "3 months, remote", what: "Built the FreshMart marketplace: sign-in, products, cart and orders." },
  { id: "unified", org: "Unified Mentor", when: "3 months, remote", what: "Built ElderNest and TravelBharat end to end, including Google sign-in." },
  { id: "prestious", org: "Prestious IT Solutions", when: "May to November 2026, Surat", what: "MERN developer on production apps with Next.js, TypeScript, Redux Toolkit, MySQL and Sequelize." },
  { id: "upmetrics", org: "Upmetrics Solution", when: "Since November 2026", what: "Junior full-stack developer." },
] as const;

export const education = "Bachelor of Engineering, S. P. B. Patel Engineering College, 2022 to 2026";
