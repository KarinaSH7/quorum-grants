import { inspect } from "./independent.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const dir = process.argv[2] || "fixtures";
for (const label of ["one", "two", "three"]) {
  const raw = readFileSync(dir + "/" + label + ".json", "utf8"),
    pin = readFileSync(dir + "/" + label + ".txt", "utf8").trim();
  const report = await inspect(raw, pin);
  console.log(label, report.zatoshis.join(" / "));
  const original = JSON.parse(raw);
  for (const change of [
    (x) => (x.uri += "&amount=1"),
    (x) => (x.uri = x.uri.replace(/amount=[^&]+/, "amount=0.99")),
    (x) => (x.uri = x.uri.replace("memo=", "memo=Z")),
    (x) => (x.uri = x.uri.replace("address=z", "address=q")),
    (x) => x.bundle.data.budget++,
  ]) {
    const x = structuredClone(original);
    change(x);
    await assert.rejects(inspect(JSON.stringify(x), pin));
  }
  await assert.rejects(inspect(raw, "f".repeat(64)));
}
console.log("3 accepted, 18 rejected as expected.");
process.exit(0);
