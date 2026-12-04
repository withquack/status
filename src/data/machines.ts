// Copied from land (src/data/machines.ts) by land.mjs. Change it there, then run `node land.mjs`.
// Where each of our machines is, by its name, as Service Status shows beside it; and what we develop on, which it
// lists apart. Written from our ledger of machines: change it there and write this file again, rather than by
// hand.

export const machineWhere: Record<string, string> = {
  "teal": "Frankfurt, Germany",
};

export const forDevelopment: string[] = ["teal", "livery.quack.host"];
