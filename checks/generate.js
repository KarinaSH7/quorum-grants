// Generates testnet requests only. Each fixture uses a new ephemeral organizer.
const e = require("../engine"),
  fs = require("node:fs");
async function main() {
  const addresses = process.argv[2]
    ? JSON.parse(fs.readFileSync(process.argv[2]))
    : e.examples;
  const dir = process.argv[3] || "fixtures";
  fs.mkdirSync(dir, { recursive: true });
  for (const [label, totals, budget] of [
    ["three", [92, 68, 40], 10000000],
    ["two", [100, 0, 100], 10000001],
    ["one", [0, 200, 0], 1000000],
  ]) {
    const k = await e.keypair(),
      b = await e.seal(
        {
          v: 2,
          id: crypto.randomUUID(),
          title: "Payment rehearsal",
          names: ["Solar Loom", "Open Orchard", "Field Notes"],
          addresses,
          budget,
          count: 20,
          totals,
        },
        k,
      );
    const pin = await e.hash(b.key),
      p = await e.plan(b, pin);
    fs.writeFileSync(
      dir + "/" + label + ".json",
      JSON.stringify({ bundle: b, uri: p.batch }, null, 2),
    );
    fs.writeFileSync(dir + "/" + label + ".txt", pin + "\n");
  }
}
main();
