export const showcase = [
  {
    no: "01",
    type: "Travel platform",
    name: "TravelBharat",
    line: "India's offbeat places — hidden towns and local experiences — explored state by state.",
    problem: "Travel sites push the same famous spots. Lesser-known places had no structured home, and adding new ones meant editing code.",
    build: "A content platform with a public site and an admin dashboard, so new states, cities and destinations go live without a deploy.",
    role: "Solo · Design → API → Deploy",
    features: [
      "Admin dashboard to publish cities and destinations without a deploy",
      "City-wise browsing, galleries and festival guides",
      "SEO-first pages built for discovery",
    ],
    stack: "React · Tailwind · Node · Express · MongoDB · JWT",
    image: "https://res.cloudinary.com/daq4ku1br/image/upload/v1782209342/portfolio/projects/radwuftp0fu9our7bun0.png",
    live: "https://travelbharatofficial.vercel.app/",
    code: "https://github.com/FenilKhatri/travelbharat-frontend",
  },
  {
    no: "02",
    type: "Care platform",
    name: "ElderNest",
    line: "Book verified caregivers and nurses for parents at home — with families kept in the loop.",
    problem: "Families booking care for parents need trust, clear payments, and a way out when plans change — without phone calls.",
    build: "End-to-end booking with Razorpay, a wallet that auto-refunds rejected or changed bookings, Google sign-in and care notes for families.",
    role: "Solo · Design → API → Deploy",
    features: [
      "Caregiver booking with Razorpay payments",
      "Wallet and automatic refund flow when plans change",
      "Google OAuth and real-time care notes for families",
    ],
    stack: "React · Tailwind · Node · Express · MongoDB · JWT · Razorpay · Framer Motion",
    image: "https://res.cloudinary.com/daq4ku1br/image/upload/v1782207536/portfolio/projects/fwyqi81m1gjguf7brcw5.png",
    live: "https://elder-nest-care.vercel.app/",
    code: "https://github.com/FenilKhatri/ElderNest",
  },
  {
    no: "03",
    type: "Multi-vendor marketplace",
    name: "FreshMart",
    line: "A grocery marketplace with three sides: customers shop, vendors stock, admins run it.",
    problem: "A marketplace has three very different users. Each needs its own tools, but they all share one catalogue and one order flow.",
    build: "One Express + MongoDB API behind three role-based panels: customer storefront, vendor inventory, admin oversight — with Razorpay checkout.",
    role: "Solo · Design → API → Deploy",
    features: [
      "Separate customer, vendor and admin panels on one API",
      "Cart, Razorpay checkout and order tracking",
      "Vendor inventory and product management",
    ],
    stack: "React · Tailwind · Node · Express · MongoDB · JWT · Razorpay",
    image: "https://res.cloudinary.com/daq4ku1br/image/upload/v1782207175/portfolio/projects/jqgoerqy2fwnkckijnwi.jpg",
    live: "https://groceries-mart.vercel.app/",
    code: "https://github.com/FenilKhatri/Groceries-Mart",
  },
];

export const jobs = [
  { org: "Upmetrics Solution", what: "Junior full-stack developer.", when: "November — Present", current: true },
  { org: "Prestious IT Solutions", what: "MERN developer on production apps — Next.js, TypeScript, Redux Toolkit, MySQL + Sequelize.", when: "May — November · Surat", current: false },
  { org: "Unified Mentor", what: "Built ElderNest and TravelBharat end to end, including Google OAuth.", when: "3 months · Remote", current: false },
  { org: "BrainyBeam Info-Tech", what: "Built the FreshMart marketplace — auth, products, cart and orders.", when: "3 months · Remote", current: false },
  { org: "InfoLabz IT Services", what: "Frontend internship — React fundamentals, hooks and API handling.", when: "15 days · Remote", current: false },
];

export const stackGroups = [
  { label: "Frontend", items: ["React", "Next.js", "TypeScript", "Tailwind CSS", "Redux Toolkit", "Framer Motion"] },
  { label: "Backend", items: ["Node.js", "Express", "REST APIs", "JWT · OAuth"] },
  { label: "Data", items: ["MongoDB", "Mongoose", "MySQL", "Sequelize"] },
  { label: "Ship", items: ["Git · GitHub", "Vercel", "Render", "Postman", "Figma"] },
];

export const ticker = ["React", "Next.js", "Node.js", "Express", "MongoDB", "TypeScript", "MySQL", "Tailwind", "Framer Motion"];

export const principles = [
  { k: "01", title: "Model the data first", body: "Most bugs are schema bugs in disguise. I design the collections and relations before the first screen." },
  { k: "02", title: "Ship in thin slices", body: "Small, working increments in production beat a perfect branch nobody can use." },
  { k: "03", title: "Performance is a feature", body: "Fast first paint, lean bundles, images that don't block. Users feel speed before they see design." },
  { k: "04", title: "Motion with intent", body: "Animation should explain what changed. If it doesn't help, it doesn't ship." },
];

/** The Skills section: what I do, and the tools I do it with. */
export const skillAreas = [
  { title: "Product engineering", body: "Taking an idea from schema to deployed product — auth, payments, roles, dashboards.", tags: ["Next.js", "Node.js", "MongoDB", "MySQL"] },
  { title: "Frontend architecture", body: "Typed, component-driven UIs with predictable state and responsive layouts.", tags: ["React", "TypeScript", "Redux Toolkit", "Tailwind"] },
  { title: "APIs & integrations", body: "REST APIs, JWT and OAuth, Razorpay, ORMs and clean error handling.", tags: ["Express", "JWT · OAuth", "Razorpay", "Sequelize"] },
  { title: "Interaction & motion", body: "Purposeful animation and responsive layouts that make an interface feel crafted.", tags: ["Framer Motion", "Responsive design", "Figma"] },
];
