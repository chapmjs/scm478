// problems.js — the data for every problem this app can solve.
// One object per problem. To add a problem, copy one block, change the numbers. model.js never changes.
//   sense:       "max" or "min"
//   objective:   the number each variable adds to the objective
//   constraints: coef (how much of the resource one unit uses), sign ("<=", ">=" or "="), rhs (the limit)
const PROBLEMS = [
  {
    id: "wyndor",
    name: "Wyndor Glass Co.",
    story: "Wyndor can make two new products in three plants. Each plant has only so many production hours a week. How many doors and windows should Wyndor make each week to earn the most profit?",
    sense: "max",
    objective: { name: "Profit", letter: "P", money: "$", unit: "per week", coef: { D: 300, W: 500 } },
    variables: [
      { id: "D", name: "Doors",   unit: "doors per week" },
      { id: "W", name: "Windows", unit: "windows per week" }
    ],
    constraints: [
      { name: "Plant 1 hours", unit: "hours", coef: { D: 1, W: 0 }, sign: "<=", rhs: 4 },
      { name: "Plant 2 hours", unit: "hours", coef: { D: 0, W: 2 }, sign: "<=", rhs: 12 },
      { name: "Plant 3 hours", unit: "hours", coef: { D: 3, W: 2 }, sign: "<=", rhs: 18 }
    ]
  },
  {
    id: "profit-gambit",
    name: "Profit & Gambit Co.",
    story: "Profit & Gambit wants to grow the market share of three cleaning products with advertising on TV and in print media. Each product has a minimum increase it must reach. How much of each kind of advertising reaches every goal at the lowest cost?",
    sense: "min",
    objective: { name: "Cost", letter: "C", money: "$", unit: "million", coef: { TV: 1, PM: 2 } },
    variables: [
      { id: "TV", name: "TV ads",    unit: "units of TV advertising" },
      { id: "PM", name: "Print ads", unit: "units of print advertising" }
    ],
    constraints: [
      { name: "Stain remover share",    unit: "% points", coef: { TV: 0,  PM: 1 }, sign: ">=", rhs: 3 },
      { name: "Liquid detergent share", unit: "% points", coef: { TV: 3,  PM: 2 }, sign: ">=", rhs: 18 },
      { name: "Powder detergent share", unit: "% points", coef: { TV: -1, PM: 4 }, sign: ">=", rhs: 4 }
    ]
  }
];
