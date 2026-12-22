/*
 * The running order: every stop on the page, what the key says there and where it sits.
 * Plain data, shared by the 3D stage and the page, so nothing here may import three.
 */
export type StopId =
  | "top"
  | "intro"
  | "travelbharat"
  | "eldernest"
  | "freshmart"
  | "interface"
  | "server"
  | "data"
  | "delivery"
  | "about"
  | "model"
  | "slices"
  | "speed"
  | "intent"
  | "infolabz"
  | "brainybeam"
  | "unified"
  | "prestious"
  | "upmetrics"
  | "contact";

export type Stop = {
  id: StopId;
  /** what is printed on the key; \n starts a second line */
  label: string;
  /** which way the page's text sits, so the board can step back behind it */
  text: "left" | "right" | "none";
};

export const stops: Stop[] = [
  { id: "top", label: "Press", text: "none" },
  { id: "intro", label: "Next", text: "left" },
  { id: "travelbharat", label: "Publish", text: "left" },
  { id: "eldernest", label: "Book\ncare", text: "left" },
  { id: "freshmart", label: "Place\norder", text: "left" },
  { id: "interface", label: "Run", text: "right" },
  { id: "server", label: "Run", text: "right" },
  { id: "data", label: "Run", text: "right" },
  { id: "delivery", label: "Run", text: "right" },
  { id: "about", label: "Résumé", text: "right" },
  { id: "model", label: "Model", text: "left" },
  { id: "slices", label: "Ship", text: "left" },
  { id: "speed", label: "Speed", text: "left" },
  { id: "intent", label: "Move", text: "left" },
  { id: "infolabz", label: "15 days", text: "left" },
  { id: "brainybeam", label: "3\nmonths", text: "left" },
  { id: "unified", label: "3\nmonths", text: "left" },
  { id: "prestious", label: "May to\nNov", text: "left" },
  { id: "upmetrics", label: "Now", text: "left" },
  { id: "contact", label: "Email\nme", text: "none" },
];

export const stopIndex = (id: StopId) => stops.findIndex((s) => s.id === id);
