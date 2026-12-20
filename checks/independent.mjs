// Standalone reviewer. Never imports the Quorum implementation.
import { readFileSync, statSync } from "node:fs";
import { createHash, createPublicKey, verify } from "node:crypto";
import {
  addresses,
  defineNetwork,
  parseZec,
  getConsensusContext,
} from "@zcashlabs/zcash.js";
import { pathToFileURL } from "node:url";
const sha = (s) => createHash("sha256").update(s).digest("hex");
const requireMatch = (ok, what) => {
  if (!ok) throw Error(what);
};
function schema(obj, fields) {
  requireMatch(
    obj &&
      Object.getPrototypeOf(obj) === Object.prototype &&
      Object.keys(obj).length === fields.length &&
      fields.every((k) => Object.hasOwn(obj, k)),
    "Record schema",
  );
}
export async function inspect(text, trust, minimum = 1) {
  requireMatch(Buffer.byteLength(text) < 32768, "Size limit");
  const obj = JSON.parse(text);
  // The native export has exactly two accepted serializations.
  requireMatch(
    [JSON.stringify(obj), JSON.stringify(obj, null, 2)].includes(text.trim()),
    "Noncanonical document",
  );
  schema(obj, ["bundle", "uri"]);
  schema(obj.bundle, ["data", "sig", "key"]);
  const { data, key, sig } = obj.bundle;
  const [fingerprint, terms] = trust.split(".");
  requireMatch(/^[a-f0-9]{64}(?:\.[a-f0-9]{64})?$/.test(trust), "Sponsor code format");
  requireMatch(Number.isInteger(minimum) && minimum >= 1 && minimum <= 100 && data.count >= minimum, "Insufficient turnout or invalid minimum");
  if (terms) {
    const fields = [fingerprint, data.v, data.id, data.title, data.budget, data.names, data.addresses];
    requireMatch(terms === sha("Quorum/terms/v1:" + JSON.stringify(fields)), "Terms changed");
  }
  schema(data, [
    "id",
    "v",
    "names",
    "addresses",
    "count",
    "totals",
    "budget",
    "title",
  ]);
  requireMatch(
    typeof key === "string" &&
      /^04[a-f0-9]{128}$/.test(key) &&
      sha(key) === fingerprint,
    "Wrong organizer fingerprint",
  );
  requireMatch(
    typeof sig === "string" && /^[0-9a-f]{128}$/.test(sig),
    "Invalid signature encoding",
  );
  const coord = (n) =>
    Buffer.from(key.slice(n, n + 64), "hex").toString("base64url");
  const pub = createPublicKey({
    format: "jwk",
    key: { kty: "EC", crv: "P-256", x: coord(2), y: coord(66) },
  });
  const payload = JSON.stringify(data);
  requireMatch(
    verify(
      "sha256",
      Buffer.from("Quorum/v2:" + payload),
      { key: pub, dsaEncoding: "ieee-p1363" },
      Buffer.from(sig, "hex"),
    ),
    "Signature rejected",
  );
  const { totals, count, budget } = data;
  requireMatch(
    data.v === 2 &&
      Number.isInteger(count) &&
      count >= 1 &&
      count <= 100 &&
      Number.isSafeInteger(budget) &&
      budget > 0 &&
      budget < 100000000000,
    "Invalid round",
  );
  requireMatch(
    [data.names, totals, data.addresses].every(
      (x) => Array.isArray(x) && x.length === 3,
    ) && new Set(data.addresses).size === 3,
    "Expected three distinct destinations",
  );
  requireMatch(
    totals.every((n) => Number.isInteger(n) && n >= 0) &&
      totals.reduce((a, b) => a + b, 0) === count * 10,
    "Point sum",
  );
  const denominator = BigInt(count) * 10n;
  const weights = totals.map((n) => BigInt(n) * BigInt(budget));
  const paid = weights.map((w) => w / denominator);
  const fractions = weights.map((w) => w % denominator);
  let remainder = BigInt(budget) - paid.reduce((a, b) => a + b);
  while (remainder > 0n) {
    let best = 0;
    for (let i = 1; i < 3; i++) if (fractions[i] > fractions[best]) best = i;
    paid[best]++;
    fractions[best] = -1n;
    remainder--;
  }
  const network = await defineNetwork("testnet");
  const context = getConsensusContext({ network, targetHeight: 3000000 });
  requireMatch(
    typeof obj.uri === "string" &&
      obj.uri.startsWith("zcash:?") &&
      obj.uri.length < 4096,
    "ZIP 321 scheme",
  );
  const parts = obj.uri.slice(7).split("&");
  let j = 0;
  for (let i = 0; i < 3; i++) {
    const address = data.addresses[i];
    requireMatch(
      typeof address === "string" && address.startsWith("ztestsapling1"),
      "Sapling testnet only",
    );
    const decoded = await addresses.decode({ network, address });
    const receiver = await addresses.selectReceiver({
      address: decoded,
      pool: "sapling",
      context,
    });
    requireMatch(
      receiver.bytes.length === 43 && receiver.pool === "sapling",
      "Invalid recipient",
    );
    if (!paid[i]) continue;
    const suffix = j ? "." + j : "";
    const take = (k) => {
      const prefix = k + suffix + "=";
      const field = parts.shift();
      requireMatch(field?.startsWith(prefix), "Missing or misplaced " + k);
      return field.slice(prefix.length);
    };
    requireMatch(take("address") === address, "Destination mismatch");
    const amount = take("amount");
    requireMatch(
      /^(0|[1-9][0-9]{0,2})(\.[0-9]{0,7}[1-9])?$/.test(amount) &&
        parseZec(amount) === paid[i],
      "Amount mismatch",
    );
    requireMatch(
      take("memo") ===
        Buffer.from("Q2:" + sha(payload) + ":" + (i + 1)).toString("base64url"),
      "Memo mismatch",
    );
    j++;
  }
  requireMatch(!parts.length, "Extra fields");
  return {
    signature: "verified",
    outputs: j,
    zatoshis: paid.map(String),
    termsChecked: Boolean(terms),
    minimum,
    broadcast: false,
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const [, , path, pin, minimum = "1"] = process.argv;
    requireMatch(
      path && pin && statSync(path).isFile() && statSync(path).size < 32768,
      "Usage: node checks/independent.mjs FILE SPONSOR_CODE [MINIMUM]",
    );
    console.log(JSON.stringify(await inspect(readFileSync(path, "utf8"), pin, Number(minimum))));
    process.exit(0);
  } catch (e) {
    console.error("BLOCKED:", e.message);
    process.exit(1);
  }
}
