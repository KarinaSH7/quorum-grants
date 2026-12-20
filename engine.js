const sampleAddress =
  "ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez";
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function addressOK(s) {
  if (typeof s !== "string" || !/^ztestsapling1[a-z0-9]{75}$/.test(s))
    return false;
  const alphabet = "qpzry9x8gf2tvdw0s3jn54khce6mua7l",
    hrp = [..."ztestsapling"].map((x) => x.charCodeAt(0));
  const data = [...s.slice(13)].map((c) => alphabet.indexOf(c));
  if (data.includes(-1) || data[68] & 1) return false;
  let c = 1;
  for (let v of [
    ...hrp.map((x) => x >> 5),
    0,
    ...hrp.map((x) => x & 31),
    ...data,
  ]) {
    let b = c >>> 25;
    c = ((c & 33554431) << 5) ^ v;
    [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3].forEach(
      (g, i) => {
        if ((b >> i) & 1) c ^= g;
      },
    );
  }
  return c === 1;
}
function units(s) {
  check(
    /^\d{1,3}(\.\d{1,8})?$/.test(s),
    "Use a positive test amount with up to 8 decimal places.",
  );
  let [n, d = ""] = s.split("."),
    u = +n * 1e8 + Number(d.padEnd(8, "0"));
  check(u > 0, "Budget is empty.");
  return u;
}
function fmt(n) {
  return (n / 1e8).toFixed(8).replace(/0+$/, "").replace(/\.$/, "");
}

const examples = [
  sampleAddress,
  "ztestsapling1n65uaftvs2g7075q2x2a04shfk066u3lldzxsrprfrqtzxnhc9ps73v4lhx4l9yfxj46sl0q90k",
  "ztestsapling1z7rejlpsa98s2rrrfkwmaxu53e4ue0ulcrw0h4x5g8jl04tak0d3mm47vdtahatqrlkngljzurf",
];
const utf = (s) => new TextEncoder().encode(s);
const hex = (b) =>
  Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, "0")).join(
    "",
  );
const hash = async (s) => hex(await crypto.subtle.digest("SHA-256", utf(s)));
const unhex = (s, n) => {
  check(
    typeof s === "string" && s.length === n * 2 && /^[a-f0-9]+$/.test(s),
    "Invalid signature format",
  );
  return Uint8Array.from(s.match(/../g), (c) => parseInt(c, 16));
};
const algorithm = { name: "ECDSA", namedCurve: "P-256" },
  signing = { name: "ECDSA", hash: "SHA-256" };
function exact(obj, keys) {
  check(
    obj &&
      Object.getPrototypeOf(obj) === Object.prototype &&
      Object.keys(obj).sort().join("|") === keys.split(" ").sort().join("|") &&
      Object.keys(obj).length === keys.split(" ").length,
    "Unexpected record format",
  );
}
function validName(n) {
  return (
    typeof n === "string" &&
    /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .&'’()_-]{0,39}$/u.test(n) &&
    n === n.trim()
  );
}
function validate(r) {
  exact(r, "v id title budget names addresses totals count");
  check(
    r.v === 2 && typeof r.id === "string" && /^[0-9a-f-]{36}$/.test(r.id),
    "Invalid round ID",
  );
  check(validName(r.title), "Use a short title with letters and numbers.");
  check(
    [r.names, r.addresses, r.totals].every(
      (a) => Array.isArray(a) && a.length === 3,
    ),
    "Three grants required.",
  );
  check(
    r.names.every(validName) &&
      new Set(r.names.map((x) => x.normalize().toLowerCase())).size === 3,
    "Use three distinct project names (1–40 characters).",
  );
  check(
    r.addresses.every(addressOK) && new Set(r.addresses).size === 3,
    "Use three different testnet Sapling addresses with valid checksums.",
  );
  check(
    Number.isSafeInteger(r.budget) && r.budget > 0 && r.budget < 1e11,
    "Budget out of range.",
  );
  check(
    Number.isInteger(r.count) && r.count >= 0 && r.count <= 100,
    "Invalid turnout.",
  );
  check(
    r.totals.every((n) => Number.isInteger(n) && n >= 0) &&
      r.totals.reduce((a, b) => a + b) === 10 * r.count,
    "Invalid point totals.",
  );
}
function allocate(r) {
  validate(r);
  const d = r.count * 10;
  if (!d) return [0, 0, 0];
  const raw = r.totals.map((x) => x * r.budget);
  const out = raw.map((n) => Math.floor(n / d));
  const order = [0, 1, 2].sort((a, b) => (raw[b] % d) - (raw[a] % d) || a - b);
  for (const i of order.slice(0, r.budget - out.reduce((a, b) => a + b)))
    out[i]++;
  return out;
}
function cast(r, passes, pass, points) {
  check(passes.has(pass), "Pass invalid or already used.");
  check(
    Array.isArray(points) &&
      points.length === 3 &&
      points.every((n) => Number.isInteger(n) && n >= 0) &&
      points.reduce((a, b) => a + b) === 10,
    "Allocate exactly ten points.",
  );
  const next = {
    ...r,
    count: r.count + 1,
    totals: r.totals.map((n, i) => n + points[i]),
  };
  validate(next);
  passes.delete(pass);
  return next;
}
async function keypair() {
  return crypto.subtle.generateKey(algorithm, false, ["sign", "verify"]);
}
async function publicKey(k) {
  return hex(await crypto.subtle.exportKey("raw", k.publicKey));
}
async function seal(round, k) {
  const data = structuredClone(round);
  validate(data);
  check(data.count > 0, "No ballots.");
  const key = await publicKey(k);
  const sig = hex(
    await crypto.subtle.sign(
      signing,
      k.privateKey,
      utf("Quorum/v2:" + JSON.stringify(data)),
    ),
  );
  return { data, key, sig };
}
async function plan(bundle, pin) {
  exact(bundle, "data key sig");
  const { data: r, key, sig } = bundle;
  validate(r);
  check(r.count > 0, "No ballots.");
  const raw = unhex(key, 65);
  check(
    typeof pin === "string" && pin.length === 64 && (await hash(key)) === pin,
    "Organizer fingerprint mismatch. Confirm it separately.",
  );
  const pk = await crypto.subtle.importKey("raw", raw, algorithm, false, [
    "verify",
  ]);
  const body = JSON.stringify(r);
  check(
    await crypto.subtle.verify(
      signing,
      pk,
      unhex(sig, 64),
      utf("Quorum/v2:" + body),
    ),
    "Signature mismatch. The decision has changed.",
  );
  const digest = await hash(body),
    amounts = allocate(r);
  const outputs = amounts.flatMap((n, i) => {
    if (!n) return [];
    const memo = btoa("Q2:" + digest + ":" + (i + 1))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "");
    return [{ i, address: r.addresses[i], amount: fmt(n), memo }];
  });
  const batch =
    "zcash:?" +
    outputs
      .map((o, i) =>
        ["address", "amount", "memo"]
          .map((k) => k + (i ? "." + i : "") + "=" + o[k])
          .join("&"),
      )
      .join("&");
  const singles = outputs.map(
    (o) => "zcash:" + o.address + "?amount=" + o.amount + "&memo=" + o.memo,
  );
  return { digest, outputs, batch, singles };
}
async function verify(bundle, pin, candidate) {
  const expected = await plan(bundle, pin);
  check(
    candidate === expected.batch,
    "Request mismatch. Check every recipient, amount and memo.",
  );
  return expected;
}
if (typeof module !== "undefined")
  module.exports = {
    examples,
    units,
    fmt,
    validate,
    allocate,
    cast,
    keypair,
    publicKey,
    hash,
    seal,
    plan,
    verify,
    addressOK,
  };

// Enumerate every possible distribution of one additional ballot.
function stress(r) {
  validate(r);
  const possibilities = [];
  for (let a = 0; a <= 10; a++)
    for (let b = 0; b <= 10 - a; b++) {
      const vote = [a, b, 10 - a - b];
      const totals = r.totals.map((n, i) => n + vote[i]);
      const top = Math.max(...totals);
      possibilities.push({
        vote,
        leaders: [0, 1, 2].filter((i) => totals[i] === top),
      });
    }
  const gap = r.totals.map((n) => Math.max(...r.totals) - n);
  return {
    cases: possibilities.length,
    possible: gap.map((n) => n <= 10),
    toLead: gap.map((n, i) =>
      Math.max(
        0,
        Math.floor(
          (Math.max(...r.totals.filter((_, j) => j !== i)) - r.totals[i]) / 10,
        ) + 1,
      ),
    ),
    ties: possibilities.filter((x) => x.leaders.length > 1).length,
  };
}
if (typeof module !== "undefined") module.exports.stress = stress;

// Export format is canonical JSON with insignificant whitespace allowed.
// Comparing against serialization rejects duplicate keys and ambiguous number encodings.
function parseCanonical(text) {
  check(
    typeof text === "string" && utf(text).length < 32768,
    "Record too large.",
  );
  const rec = JSON.parse(text);
  const compact = text.replace(/"(?:[^"\\]|\\.)*"|[ \t\r\n]+/g, (m) =>
    m.startsWith('"') ? m : "",
  );
  check(
    compact === JSON.stringify(rec),
    "Use an unmodified export. Ambiguous JSON.",
  );
  return rec;
}
function parseRecord(text) {
  const rec=parseCanonical(text);
  exact(rec, "bundle uri");
  check(
    typeof rec.uri === "string" &&
      /^zcash:[A-Za-z0-9_?=&.-]{1,4089}$/.test(rec.uri),
    "Unexpected payment format.",
  );
  exact(rec.bundle, "data key sig");
  validate(rec.bundle.data);
  return rec;
}
async function authorize(code, expected) {
  check(
    typeof code === "string" &&
      /^[a-f0-9]{24}$/.test(code) &&
      (await hash("organizer:" + code)) === expected,
    "Incorrect organizer code.",
  );
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { parseRecord, authorize });

// Rehearsal ledger is memory-only. There is no route to a wallet or RPC.
function rehearse(ledger, p, uri) {
  const indexes =
    uri === p.batch ? p.outputs.map((_, i) => i) : [p.singles.indexOf(uri)];
  check(
    indexes.every((i) => i >= 0),
    "Unrecognized payment request.",
  );
  const rows = indexes.map((i) => p.outputs[i]);
  check(
    rows.every((x) => !ledger.has(x.memo)),
    "Already rehearsed. A batch would pay at least one recipient twice.",
  );
  const receipts = rows.map((o) => ({
    kind: "simulation",
    slot: o.i,
    address: o.address,
    zatoshis: units(o.amount),
    memo: o.memo,
  }));
  for (const entry of receipts) ledger.set(entry.memo, entry);
  return receipts;
}
if (typeof module !== "undefined") module.exports.rehearse = rehearse;

// A separate sponsor commitment excludes ballots so it can be pinned before voting.
async function mandate(d, signer) {
  validate(d);
  check(/^[a-f0-9]{64}$/.test(signer), "Invalid signer.");
  const fields = [signer, d.v, d.id, d.title, d.budget, d.names, d.addresses];
  return signer + "." + await hash("Quorum/terms/v1:" + JSON.stringify(fields));
}
async function sponsorCheck(record, trust, uri, minimum) {
  check(/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(trust), "Use the full sponsor code saved before voting.");
  check(Number.isInteger(minimum) && minimum >= 1 && minimum <= 100, "Choose a minimum of 1–100 ballots.");
  const signer = trust.slice(0, 64);
  const result = await verify(record, signer, uri);
  check(trust === await mandate(record.data, signer), "Valid signature, different terms. Check the round, budget and recipients.");
  check(record.data.count >= minimum, "Valid signature, insufficient turnout. " + record.data.count + " of " + minimum + " required ballots.");
  return result;
}
if (typeof module !== "undefined") Object.assign(module.exports, { mandate, sponsorCheck });

// Produce a deliberately wrong test request. Never used for wallet export.
function shiftOne(uri) {
  const q = new URLSearchParams(uri.split("?")[1] || "");
  const keys = [...q.keys()].filter(k => /^amount(?:\.[12])?$/.test(k));
  const from = keys.find(k => units(q.get(k)) > 1);
  const to = keys.find(k => k !== from);
  check(from && to, "This example needs two funded recipients and a spare zatoshi.");
  q.set(from, fmt(units(q.get(from)) - 1));
  q.set(to, fmt(units(q.get(to)) + 1));
  return "zcash:?" + q;
}
if (typeof module !== "undefined") module.exports.shiftOne = shiftOne;

// A public agenda has no turnout, private keys, ballots, passes or payout URI.
function agendaFor(round, signer) {
  validate(round);
  check(typeof signer==="string" && /^[a-f0-9]{64}$/.test(signer),"Invalid signer.");
  const {v,id,title,budget,names,addresses}=round;
  return {v,id,title,budget,names:[...names],addresses:[...addresses],signer};
}
async function checkAgenda(agenda, trusted, minimum) {
  exact(agenda,"v id title budget names addresses signer");
  const {signer,...terms}=agenda;
  const round={...terms,count:0,totals:[0,0,0]};
  const snapshot=agendaFor(round,signer);
  check(Number.isInteger(minimum)&&minimum>0&&minimum<=100,"Set the minimum turnout first.");
  check(trusted===await mandate(snapshotToRound(snapshot),signer),"Agenda does not match the separate sponsor code.");
  return {agenda:snapshot,trusted,minimum};
}
function snapshotToRound({signer,...terms}) {
  return {...terms,count:0,totals:[0,0,0]};
}
if(typeof module!=="undefined") Object.assign(module.exports,{agendaFor,checkAgenda,parseCanonical});

// Use the exact same verification path as wallet handoff. Never broadcast.
async function challengeBatch(record, trust, uri, minimum) {
  const valid = await sponsorCheck(record, trust, uri, minimum);
  const cases = [];
  const q = new URLSearchParams(uri.split("?")[1]);
  for (const [field,value] of q) {
    const index = Number(field.split(".")[1] || 0);
    const label = record.data.names[valid.outputs[index].i] + " · " + field;
    const changed = new URLSearchParams(q);
    changed.set(field, field.startsWith("amount") ? fmt(units(value)+1) :
      value.slice(0,-1)+(value.endsWith("a")?"b":"a"));
    const missing = new URLSearchParams(q);
    missing.delete(field);
    cases.push([label+" changed","zcash:?"+changed],
      [label+" omitted","zcash:?"+missing],
      [label+" repeated",uri+"&"+field+"="+value]);
  }
  if(valid.outputs.length>1 && valid.outputs.some(o=>units(o.amount)>1))
    cases.unshift(["Same budget, one zatoshi reassigned",shiftOne(uri)]);
  cases.push(["Unknown required parameter",uri+"&req-unknown=1"]);
  const blocked=[];
  for(const [label,candidate] of cases){
    try { await sponsorCheck(record,trust,candidate,minimum); }
    catch(e){
      if(!e.message.startsWith("Request mismatch")) throw e;
      blocked.push(label); continue;
    }
    throw Error("Unexpected acceptance: "+label);
  }
  return {decision:valid.digest,original:"matched",blocked,network:"testnet",broadcast:false};
}
if(typeof module!=="undefined") module.exports.challengeBatch=challengeBatch;
