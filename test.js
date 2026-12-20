const { test } = require("node:test"),
  a = require("node:assert/strict");
const {
  allocate,
  cast,
  keypair,
  seal,
  plan,
  verify,
  hash,
  publicKey,
  units,
  fmt,
  addressOK,
  examples,
  stress,
} = require("./engine");
const { promptFor, invoice } = require("./audit");
const r = {
  v: 2,
  id: crypto.randomUUID(),
  title: "Founders Fund",
  names: ["Solar Loom", "Open Orchard", "Field Notes"],
  addresses: examples,
  budget: 125000000,
  count: 20,
  totals: [92, 68, 40],
};
async function fixture() {
  const k = await keypair(),
    pin = await hash(await publicKey(k)),
    b = await seal(r, k),
    p = await plan(b, pin);
  return { k, pin, b, p };
}
test("sample payout", () =>
  a.deepEqual(allocate(r), [57500000, 42500000, 25000000]));
test("integer conservation, 10000 budgets", () => {
  for (let budget = 1; budget <= 10000; budget++)
    a.equal(
      allocate({ ...r, budget }).reduce((a, b) => a + b),
      budget,
    );
});
test("ties break in project order", () =>
  a.deepEqual(allocate({ ...r, budget: 1, totals: [100, 100, 0] }), [1, 0, 0]));
test("eight places only", () => {
  a.equal(fmt(units("0.00000001")), "0.00000001");
  for (const bad of ["-1", "0", "1e3", "1.000000001", "0x10"])
    a.throws(() => units(bad));
});
test("testnet addresses only", () => {
  a.ok(examples.every(addressOK));
  for (const x of ["zs1", examples[0].slice(0, -1) + "a", "", {}, null])
    a.equal(addressOK(x), false);
});
test("duplicate address", () =>
  a.throws(() =>
    allocate({ ...r, addresses: [examples[1], ...examples.slice(1)] }),
  ));
test("invalid ballot does not consume pass", () => {
  const p = new Set(["1"]);
  for (const bad of [
    [1, 1, 1],
    [3.5, 6.5, 0],
    [10, 1, -1],
  ])
    a.throws(() => cast(r, p, "1", bad));
  a.equal(p.size, 1);
});
test("pass is consumed once, no individual record", () => {
  const p = new Set(["1"]);
  const x = cast(r, p, "1", [10, 0, 0]);
  a.equal(x.count, 21);
  a.deepEqual(Object.keys(x), Object.keys(r));
  a.throws(() => cast(x, p, "1", [10, 0, 0]));
});
test("reject markup and surplus data", () => {
  a.throws(() => allocate({ ...r, title: "<img>" }));
  a.throws(() => allocate({ ...r, rawVotes: [] }));
});
test("66 ballots and lead threshold", () => {
  a.equal(stress(r).cases, 66);
  a.deepEqual(stress(r).toLead, [0, 3, 6]);
  a.ok(stress({ ...r, totals: [80, 80, 40] }).ties > 0);
});
test("nonexportable signing key", async () => {
  const { k } = await fixture();
  await a.rejects(crypto.subtle.exportKey("jwk", k.privateKey));
});
test("round trip and 3 indexed outputs", async () => {
  const { p, b, pin } = await fixture();
  await verify(JSON.parse(JSON.stringify(b)), pin, p.batch);
  const params = new URLSearchParams(p.batch.split("?")[1]);
  a.equal(params.size, 9);
  for (let i = 0; i < 3; i++) {
    const ix = i ? "." + i : "";
    a.equal(params.get("address" + ix), examples[i]);
    a.equal(
      Buffer.from(params.get("memo" + ix), "base64url").toString(),
      "Q2:" + p.digest + ":" + (i + 1),
    );
  }
});
test("QR matrix for batch and singles", async () => {
  const { p } = await fixture();
  for (const u of [p.batch, ...p.singles]) {
    const q = new (require("./vendor/QRCode"))(-1, 0);
    q.addData(u);
    q.make();
    a.ok(q.getModuleCount() > 30);
  }
});
test("omit zero outputs and reindex", async () => {
  const { k, pin } = await fixture();
  const p = await plan(await seal({ ...r, totals: [0, 0, 200] }, k), pin);
  a.ok(
    p.batch.startsWith("zcash:?address=" + examples[2] + "&amount=1.25&memo="),
  );
  a.equal(p.singles.length, 1);
});
for (const [name, change] of Object.entries({
  amount: (u) => u.replace("0.575", "0.57500001"),
  address: (u) => u.replace(examples[0], examples[1]),
  memo: (u) => u.replace("memo=", "memo=A"),
  extra: (u) => u + "&amount=1",
}))
  test("block " + name, async () => {
    const { p, b, pin } = await fixture();
    await a.rejects(verify(b, pin, change(p.batch)), /mismatch/);
  });
test("changed tallies", async () => {
  const { p, b, pin } = await fixture();
  b.data.totals = [91, 69, 40];
  await a.rejects(verify(b, pin, p.batch), /Signature/);
});
test("untrusted signer", async () => {
  const { p, b } = await fixture();
  await a.rejects(verify(b, "a".repeat(64), p.batch), /fingerprint/);
});
test("empty round cannot be signed", async () =>
  await a.rejects(
    seal({ ...r, count: 0, totals: [0, 0, 0] }, await keypair()),
  ));
test("brief minimizes data", async () => {
  const x = promptFor({
    points: r.totals,
    ballots: 20,
    stress: stress(r),
    ...r,
  });
  a.ok(!x.includes(r.title) && !x.includes(examples[0]));
  await a.rejects(invoice({}, examples[0]));
});
const { parseRecord, authorize } = require("./engine");
test("organizer code required and voter pass rejected", async () => {
  const code = crypto.randomUUID().replaceAll("-", "").slice(0, 24),
    lock = await hash("organizer:" + code);
  await authorize(code, lock);
  for (const wrong of [code.slice(0, 20), "", "f".repeat(24)])
    await a.rejects(authorize(wrong, lock));
});
test("canonical JSON and duplicate fields", async () => {
  const { b, p } = await fixture(),
    x = { bundle: b, uri: p.batch },
    raw = JSON.stringify(x);
  a.deepEqual(parseRecord(JSON.stringify(x, null, 2)), x);
  for (const altered of [
    '{"uri":"other",' + raw.slice(1),
    raw.replace('"v":2', '"v":1,"v":2'),
    JSON.stringify({ ...x, other: 0 }),
    raw.replace('"count":20', '"count":20.0'),
    " ".repeat(33000) + raw,
  ])
    a.throws(() => parseRecord(altered));
});
test("zero grant skipped and exact indexed totals preserved", async () => {
  const k = await keypair(),
    b = await seal({ ...r, totals: [100, 0, 100] }, k),
    p = await plan(b, await hash(b.key));
  a.equal(p.outputs.length, 2);
  a.equal(new URLSearchParams(p.batch.slice(7)).get("address.1"), examples[2]);
  a.equal(
    p.outputs.reduce((s, x) => s + units(x.amount), 0),
    r.budget,
  );
});
test("untrusted request never changes recorded distribution", async () => {
  const { b, p, pin } = await fixture();
  for (const u of [
    p.batch + "#",
    p.batch.replace("amount=", "amount=1&amount="),
    p.batch + "\n",
    p.batch.replace("amount.2", "amount.3"),
    p.batch.replace("zcash:", "https:"),
  ])
    await a.rejects(verify(b, pin, u));
  await verify(b, pin, p.batch);
});
test("no duplicate projects after Unicode normalization", () =>
  a.throws(() => allocate({ ...r, names: ["Å", "A\u030A", "C"] })));
test("100 votes only", () =>
  a.throws(() =>
    cast(
      { ...r, count: 100, totals: [1000, 0, 0] },
      new Set(["p"]),
      "p",
      [1, 3, 6],
    ),
  ));
test("oversized input rejected by CLI", () =>
  a.throws(() => parseRecord(" ".repeat(32768))));
const { rehearse } = require("./engine");
test("batch simulation conserves budget and cannot be repeated as singles", async () => {
  const { p } = await fixture(),
    ledger = new Map();
  const receipt = rehearse(ledger, p, p.batch);
  a.equal(
    receipt.reduce((s, x) => s + x.zatoshis, 0),
    r.budget,
  );
  a.equal(ledger.size, 3);
  for (const u of p.singles) a.throws(() => rehearse(ledger, p, u));
  a.equal(ledger.size, 3);
});
test("mixed replay is atomic, independent payments remain available", async () => {
  const { p } = await fixture(),
    ledger = new Map();
  rehearse(ledger, p, p.singles[1]);
  a.throws(() => rehearse(ledger, p, p.batch));
  a.equal(ledger.size, 1);
  rehearse(ledger, p, p.singles[0]);
  rehearse(ledger, p, p.singles[2]);
  a.equal(ledger.size, 3);
});
test("wrong memo gets no simulated entry", async () => {
  const { p } = await fixture(),
    ledger = new Map();
  a.throws(() => rehearse(ledger, p, p.singles[0] + "a"));
  a.equal(ledger.size, 0);
});

const { mandate, sponsorCheck } = require("./engine");
test("pre-vote code survives voting and exact quorum", async () => {
  const {b,p,pin} = await fixture();
  const code = await mandate({...r,count:0,totals:[0,0,0]},pin);
  a.deepEqual(await sponsorCheck(b,code,p.batch,20),p);
  await a.rejects(sponsorCheck(b,code,p.batch,21),/turnout/);
  for (const n of [0,101,NaN,1.5]) await a.rejects(sponsorCheck(b,code,p.batch,n),/minimum/);
  await a.rejects(sponsorCheck(b,pin,p.batch,1),/full sponsor/);
});
test("valid re-signing cannot change the sponsor's original terms", async () => {
  const {k,pin} = await fixture();
  const code = await mandate(r,pin);
  for (const patch of [{budget:r.budget+1},{addresses:[...r.addresses].reverse()},
      {names:[...r.names].reverse()},{title:"Another fund"},{id:crypto.randomUUID()}]) {
    const changed = await seal({...r,...patch},k);
    const p = await plan(changed,pin);
    await verify(changed,pin,p.batch);
    await a.rejects(sponsorCheck(changed,code,p.batch,1),/different terms/);
  }
});
const { shiftOne } = require("./engine");
test("one zatoshi moved with the same recipients and total is rejected", async () => {
  const { b,p,pin } = await fixture();
  const changed = shiftOne(p.batch);
  const q = new URLSearchParams(changed.split("?")[1]);
  a.deepEqual(["amount","amount.1","amount.2"].map(k=>units(q.get(k))), [57499999,42500001,25000000]);
  await a.rejects(sponsorCheck(b,await mandate(r,pin),changed,20), /mismatch/);
});
test("tiny, single or malformed amounts do not create a redistribution", () => {
  for (const s of ["amount=1","amount=0.00000001&amount.1=0.00000001","amount=NaN&amount.1=1"])
    a.throws(()=>shiftOne("zcash:?"+s));
});
test("sponsor code and payment request must match in full", async () => {
  const {b,p,pin} = await fixture();
  const code = await mandate(r,pin);
  await a.rejects(sponsorCheck(b,code+"00",p.batch,1));
  await a.rejects(sponsorCheck(b,code,p.batch+"&amount=1",1));
});

const {agendaFor,checkAgenda}=require("./engine");
test("agenda excludes post-vote data and private material",async()=>{
 const {pin}=await fixture();
 a.deepEqual(Object.keys(agendaFor(r,pin)).sort(),"addresses budget id names signer title v".split(" "));
});
test("sponsor locks agenda before importing a signed payout",async()=>{
 const {pin,b,p}=await fixture();
 const pre=agendaFor({...r,count:0,totals:[0,0,0]},pin);
 const trust=await mandate(r,pin);
 const saved=await checkAgenda(pre,trust,20);
 pre.names[0]="Replaced";
 a.equal(saved.agenda.names[0],r.names[0]);
 await sponsorCheck(b,saved.trusted,p.batch,saved.minimum);
 await a.rejects(sponsorCheck(b,saved.trusted,p.batch,21),/turnout/);
});
test("agenda cannot supply trust or silently change order, budget or minimum",async()=>{
 const {pin}=await fixture(),pre=agendaFor(r,pin),trust=await mandate(r,pin);
 for(const change of [{minimum:1},{count:1},{budget:r.budget+1},{addresses:[...r.addresses].reverse()},{signer:"a".repeat(64)}])
   await a.rejects(checkAgenda({...pre,...change},trust,1));
 for(const n of [0,1.1,101,NaN])await a.rejects(checkAgenda(pre,trust,n));
 await a.rejects(checkAgenda(pre,"",1));
});
test("agenda survives file handoff and rejects duplicate keys", async()=>{
 const {parseCanonical}=require("./engine"),{pin}=await fixture();
 const text=JSON.stringify(agendaFor(r,pin),null,2);
 await checkAgenda(parseCanonical(text),await mandate(r,pin),20);
 a.throws(()=>parseCanonical(text.replace("{",'{"budget":1,')),/Ambiguous/);
});
