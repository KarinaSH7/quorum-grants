"use strict";
// Read-only CLI. No network, signing keys or transfer methods.
const { readFileSync, statSync } = require("node:fs");
const {
  parseRecord,
  verify,
  stress,
  hash,
  addressOK,
  examples,
} = require("./engine");
async function review(path, fingerprint) {
  if (!path || !statSync(path).isFile() || statSync(path).size >= 32768)
    throw Error("Supply a signed JSON record under 32 KiB.");
  const { bundle, uri } = parseRecord(readFileSync(path, "utf8"));
  const p = await verify(bundle, fingerprint, uri);
  const r = bundle.data;
  return {
    digest: p.digest,
    round: r.title,
    recipients: p.outputs,
    ballots: r.count,
    points: r.totals,
    stress: stress(r),
  };
}
function promptFor(report) {
  return (
    "Write a neutral 100-word grant allocation brief in English. Explain the split, any tie risk, and a useful oversight question. A B C denote three projects. Each voter splits ten points. Funding follows point shares. Do not infer quality, motives, identities, or payment completion. Minimum extra ballots to lead assumes all ten points go to a single project. Data: " +
    JSON.stringify({
      points: report.points,
      ballots: report.ballots,
      extraToLead: report.stress.toLead,
      tiesOutOf66: report.stress.ties,
    })
  );
}
async function invoice(report, addr) {
  if (!addressOK(addr) || examples.includes(addr))
    throw Error(
      "Supply a separate merchant testnet Sapling address, never a public example.",
    );
  const ref =
    "Brief/" +
    (await hash("report-v1/" + report.digest + "/" + addr)).slice(0, 24);
  return {
    ref,
    uri:
      "zcash:" +
      addr +
      "?amount=0.001&memo=" +
      Buffer.from(ref).toString("base64url"),
  };
}
if (require.main === module) {
  const [file, pin, merchant] = process.argv.slice(2);
  review(file, pin)
    .then(async (report) =>
      console.log(
        JSON.stringify(
          merchant ? await invoice(report, merchant) : report,
          null,
          2,
        ),
      ),
    )
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
}
module.exports = { review, promptFor, invoice };
