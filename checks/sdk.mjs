// Optional independent SDK check, no keys and no network calls.
import {
  addresses,
  createLightClient,
  getConsensusContext,
  parseZec,
} from "@zcashlabs/zcash.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import e from "../engine.js";
const { network } = await createLightClient("https://testnet.zec.rocks:443", {
  network: "testnet",
});
const dir = process.argv[2] || "fixtures";
for (const label of ["three", "two", "one"]) {
  const rec = e.parseRecord(
    fs.readFileSync(dir + "/" + label + ".json", "utf8"),
  );
  const pin = fs.readFileSync(dir + "/" + label + ".txt", "utf8").trim();
  const p = await e.verify(rec.bundle, pin, rec.uri);
  const params = new URLSearchParams(rec.uri.slice(7));
  let sum = 0n;
  for (const [i, output] of p.outputs.entries()) {
    const suffix = i ? "." + i : "";
    const d = await addresses.decode({
      network,
      address: params.get("address" + suffix),
    });
    const s = await addresses.selectReceiver({
      address: d,
      pool: "sapling",
      context: getConsensusContext({ network, targetHeight: 3000000 }),
    });
    assert.equal(s.bytes.length, 43);
    assert.equal(s.pool, "sapling");
    sum += parseZec(params.get("amount" + suffix));
    assert.equal(
      Buffer.from(params.get("memo" + suffix), "base64url").toString(),
      "Q2:" + p.digest + ":" + (output.i + 1),
    );
  }
  assert.equal(sum, BigInt(rec.bundle.data.budget));
  console.log(
    label,
    p.outputs.length,
    "Sapling receivers,",
    sum.toString(),
    "zatoshis",
  );
}
process.exit(0);
