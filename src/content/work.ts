export type Product = {
  id: "travelbharat" | "eldernest" | "freshmart";
  name: string;
  line: string;
  /** what the button is called and who presses it */
  moment: string;
  /** what the press sets off, in order */
  steps: string[];
  stack: string;
  live: string;
  code: string;
  alt: string;
};

export const products: Product[] = [
  {
    id: "travelbharat",
    name: "TravelBharat",
    line: "A guide to the parts of India that travel sites skip, state by state.",
    moment: "When an admin presses Publish",
    steps: ["Their login is checked.", "The place is saved with its state, city and photos.", "Travellers can see it right away, no deploy needed."],
    stack: "React, Tailwind CSS, Node.js, Express, MongoDB, JWT",
    live: "https://travelbharatofficial.vercel.app/",
    code: "https://github.com/FenilKhatri/travelbharat-frontend",
    alt: "TravelBharat home page showing the Hawa Mahal in Jaipur",
  },
  {
    id: "eldernest",
    name: "ElderNest",
    line: "Home care for ageing parents. Families book verified caregivers and follow each visit through care notes.",
    moment: "When a family presses Book care",
    steps: ["Razorpay takes the payment.", "The caregiver gets the booking.", "If plans change, the refund goes to the family’s wallet by itself."],
    stack: "React, Tailwind CSS, Node.js, Express, MongoDB, JWT, Google OAuth, Razorpay",
    live: "https://elder-nest-care.vercel.app/",
    code: "https://github.com/FenilKhatri/ElderNest",
    alt: "ElderNest home page inviting families to book a trusted caregiver",
  },
  {
    id: "freshmart",
    name: "FreshMart",
    line: "A grocery marketplace with three sides: customers shop, vendors stock, admins run it.",
    moment: "When a customer presses Place order",
    steps: ["The customer can track it.", "The vendor gets it in their own panel.", "The admin sees it next to every other order."],
    stack: "React, Tailwind CSS, Node.js, Express, MongoDB, JWT, Razorpay",
    live: "https://groceries-mart.vercel.app/",
    code: "https://github.com/FenilKhatri/Groceries-Mart",
    alt: "FreshMart home page with a basket of fruit and vegetables",
  },
];
