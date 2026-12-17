// data.js — the numbers for the Day 1 case (fictional company, made-up numbers for class).
// Change a number here and the page and the model both pick it up. No other file needs to change.
const CASE = {
  company: "Snake River Snack Co.",

  // What we can make, and the profit on each case
  products: [
    { id: "summit", name: "Summit Mix", unit: "cases", profit: 5 },
    { id: "trail",  name: "Trail Mix",  unit: "cases", profit: 4 }
  ],

  // The limits: hours one case uses on each machine, and the hours we have next week
  limits: [
    { id: "roaster",   name: "Roaster",        unit: "hours", use: { summit: 2, trail: 1 },   available: 40 },
    { id: "packaging", name: "Packaging line", unit: "hours", use: { summit: 1, trail: 1.5 }, available: 36 }
  ]
};
