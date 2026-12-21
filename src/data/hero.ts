export const hero = {
  status: "Open to full-time roles",
  title: "Creative developer",
  name: "Fenil Khatri",
  /** the first word is set in the accent colour */
  role: ["MERN", "Stack Developer"] as const,
  statement: "I engineer web products that feel effortless.",
  intro:
    "Building modern, scalable and thoughtfully designed digital experiences through engineering, creativity and attention to detail.",
  meta: [
    { k: "Currently", v: "Upmetrics Solution" },
    { k: "Focus", v: "Next.js, Node, TypeScript" },
    { k: "Based in", v: "Surat, India" },
  ],
};

export type TokenKind = "kw" | "str" | "prop" | "type" | "fn" | "plain" | "comment";
export type Token = readonly [text: string, kind: TokenKind];

/** What the laptop screen types out, line by line. */
export const screenCode: Token[][] = [
  [["// fenil.ts", "comment"]],
  [["import type", "kw"], [" { ", "plain"], ["Developer", "type"], [" } ", "plain"], ["from", "kw"], [' "./types"', "str"], [";", "plain"]],
  [],
  [["export const ", "kw"], ["fenil", "fn"], [": ", "plain"], ["Developer", "type"], [" = {", "plain"]],
  [["  role", "prop"], [": ", "plain"], ['"MERN Stack Developer"', "str"], [",", "plain"]],
  [["  basedIn", "prop"], [": ", "plain"], ['"Surat, India"', "str"], [",", "plain"]],
  [["  currently", "prop"], [": ", "plain"], ['"Upmetrics Solution"', "str"], [",", "plain"]],
  [["  stack", "prop"], [": [", "plain"], ['"MongoDB"', "str"], [", ", "plain"], ['"Express"', "str"], [", ", "plain"], ['"React"', "str"], [", ", "plain"], ['"Node.js"', "str"], ["],", "plain"]],
  [["  tools", "prop"], [": [", "plain"], ['"Next.js"', "str"], [", ", "plain"], ['"TypeScript"', "str"], [", ", "plain"], ['"Tailwind"', "str"], ["],", "plain"]],
  [["};", "plain"]],
  [],
  [["export async function ", "kw"], ["build", "fn"], ["(idea: ", "plain"], ["Idea", "type"], [") {", "plain"]],
  [["  const ", "kw"], ["schema = ", "plain"], ["await ", "kw"], ["model", "fn"], ["(idea);", "plain"], ["  // data first", "comment"]],
  [["  const ", "kw"], ["api = ", "plain"], ["createApi", "fn"], ["(schema);", "plain"]],
  [["  return ", "kw"], ["ship", "fn"], ["(", "plain"], ["ui", "fn"], ["(api));", "plain"], ["       // thin slices", "comment"]],
  [["}", "plain"]],
];

export const tokenColors: Record<TokenKind, string> = {
  kw: "#ff7a4d",
  str: "#b7d99e",
  prop: "#93b8ff",
  type: "#e8c07d",
  fn: "#f2efea",
  plain: "#b9b4ac",
  comment: "#67645f",
};
