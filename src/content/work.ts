export type Product = {
  /** its picture is public/work/<id>.webp, 1600 by 1000 px */
  id: string;
  name: string;
  line: string;
  /** a button in it, and who presses it */
  moment: string;
  /** what the press sets off, in order */
  steps: string[];
  /** the colour its scene is lit in */
  light: string;
  stack: string;
  live: string;
  code: string;
};

export const products: Product[] = [
  {
    id: "travelbharat",
    name: "TravelBharat",
    line: "A guide to the parts of India that travel sites skip, state by state.",
    moment: "When an admin presses Publish",
    steps: ["Their login is checked.", "The place is saved with its state, city and photos.", "Travellers can see it right away, no deploy needed."],
    light: "#ff7a1f",
    stack: "React, Tailwind CSS, Node.js, Express, MongoDB, JWT",
    live: "https://travelbharatofficial.vercel.app/",
    code: "https://github.com/FenilKhatri/travelbharat-frontend",
  },
  {
    id: "eldernest",
    name: "ElderNest",
    line: "Home care for ageing parents. Families book verified caregivers and follow each visit through care notes.",
    moment: "When a family presses Book care",
    steps: ["Razorpay takes the payment.", "The caregiver gets the booking.", "If plans change, the refund goes to the family’s wallet by itself."],
    light: "#3d86ff",
    stack: "React, Tailwind CSS, Node.js, Express, MongoDB, JWT, Google OAuth, Razorpay",
    live: "https://elder-nest-care.vercel.app/",
    code: "https://github.com/FenilKhatri/ElderNest",
  },
  {
    id: "freshmart",
    name: "FreshMart",
    line: "A grocery marketplace with three sides: customers shop, vendors stock, admins run it.",
    moment: "When a customer presses Place order",
    steps: ["The customer can track it.", "The vendor gets it in their own panel.", "The admin sees it next to every other order."],
    light: "#22c46b",
    stack: "React, Tailwind CSS, Node.js, Express, MongoDB, JWT, Razorpay",
    live: "https://groceries-mart.vercel.app/",
    code: "https://github.com/FenilKhatri/Groceries-Mart",
  },
];
