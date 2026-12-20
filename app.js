const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const sample = () => ({
  v: 2,
  id: crypto.randomUUID(),
  title: "Founders Fund",
  names: ["Solar Loom", "Open Orchard", "Field Notes"],
  addresses: examples.slice(),
  budget: 125000000,
  count: 20,
  totals: [92, 68, 40],
});
let r = sample(),
  demo = true,
  lock = null,
  k,
  pin = "",
  sponsor = "",
  bundle = null,
  payment = null,
  passes = new Set(),
  timer,
  busy = false;
const colors = ["var(--solar)", "var(--orchard)", "var(--notes)"];
function mark(i) {
  return '<span class="mark"><img alt="" src="data:image/webp;base64,'+lands[i]+'"></span>';
}
function setTheme(dark) {
  document.body.classList.toggle("night", dark);
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  $("theme").title = label;
  $("theme").setAttribute("aria-label", label);
}
try { setTheme(localStorage.getItem("quorum.theme") !== "light"); } catch { setTheme(true); }
$("theme").onclick = () => {
  const dark = !document.body.classList.contains("night");
  setTheme(dark);
  try { localStorage.setItem("quorum.theme", dark ? "dark" : "light"); } catch {}
};
function tell(s) {
  clearTimeout(timer);
  $("toast").textContent = s;
  $("toast").hidden = false;
  timer = setTimeout(() => ($("toast").hidden = true), 3300);
}
function bind(id, fn) {
  if ($(id))
    $(id).onclick = async (e) => {
      if (busy) return;
      try {
        busy = true;
        await fn(e);
      } catch (err) {
        if ($("modal").open) $("error").textContent = err.message;
        else tell(err.message);
      } finally {
        busy = false;
      }
    };
}
function show(title, body) {
  $("heading").textContent = title;
  $("body").innerHTML = body;
  $("error").textContent = "";
  if (!$("modal").open) $("modal").showModal();
  $("modal").scrollTop = 0;
}
function exit() {
  $("modal").close();
  $("body").replaceChildren();
}
function view(id, s) {
  for (const t of ["home", "review", "guide"])
    { $(t).classList.toggle("active", id === t); $(t).setAttribute("aria-current", id === t ? "page" : "false"); }
  $("content").innerHTML = "<div class=reveal>" + s + "</div>";
  if(id!=="home") $("content").insertAdjacentHTML("afterbegin",'<div class=backland aria-hidden=true><div class=sky><i class=moonrise></i>'+valley()+'</div></div>');
  window.scrollTo(0, 0);
}
function save(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function short(s) {
  return s.slice(0, 6) + "…" + s.slice(-7);
}
function rows() {
  const amounts = allocate(r);
  return (
    "<div class=flex><h2>Allocation</h2><small>" +
    r.names.length +
    " proposals</small></div><div class=bar>" +
    amounts
      .map(
        (a, i) =>
          '<i style="width:' +
          (a / r.budget) * 100 +
          "%;background:" +
          colors[i] +
          '"></i>',
      )
      .join("") +
    "</div>" +
    r.names
      .map(
        (n, i) =>
          "<div class=entry><div class=name>" +
          mark(i) +
          "<div><h3>" +
          esc(n) +
          "</h3><small>" +
          r.totals[i] +
          " points</small></div></div><span class=pct>" +
          (r.count ? ((r.totals[i] * 10) / r.count).toFixed(1) : 0) +
          "%</span><div class=right><b>" +
          fmt(amounts[i]) +
          " TAZ</b><br><span class=mono>" +
          short(r.addresses[i]) +
          "</span></div></div>",
      )
      .join("")
  );
}
function step(n, t, d, state) {
  return (
    '<div class="step ' +
    state +
    '"><em>' +
    (state === "done" ? "✓" : n) +
    "</em><div><h3>" +
    t +
    "</h3><p>" +
    d +
    "</p></div></div>"
  );
}
async function prepare() {
  if (!k) {
    k = await keypair();
    pin = await hash(await publicKey(k));
    sponsor = await mandate(r, pin);
  }
}
function exportAgenda(){
  save("quorum-agenda.json",JSON.stringify(agendaFor(r,pin),null,2));
}
async function fingerprint() {
  if (!pin) await prepare();
  show(
    "Sponsor code",
    '<p>Before voting, check the budget and all addresses. Send this code separately to the sponsor. It pins this round, its signer and its terms.</p><div class="note mono">' +
      sponsor +
      '</div><button class="wide primary" id=savePin>Save sponsor code</button><button class=wide id=agenda>Export public agenda</button>',
  );
  bind("agenda",exportAgenda);
  bind("savePin", () => save("sponsor-code.txt", sponsor));
}
function recipients() {
  show(
    "Recipient addresses",
    r.addresses
      .map(
        (s, i) =>
          "<label>" +
          esc(r.names[i]) +
          "</label><div class=mono>" +
          s +
          "</div>",
      )
      .join("") +
      "<div class=note>Testnet Sapling only. A checksum cannot establish who controls an address. Never pay the public examples.</div>",
  );
}
function ballot() {
  let points = [0, 0, 0];
  show(
    "Cast a ballot",
    "<p>Divide 10 points between the three projects. A larger share brings more funding.</p>" +
      (demo
        ? ""
        : "<label>Single-use pass<input autocomplete=off type=password id=pass maxlength=40></label>") +
      r.names
        .map(
          (n, i) =>
            "<div class=entry><div class=name>" +
            mark(i) +
            "<h3>" +
            esc(n) +
            "</h3></div><div class=controls><button id=m" +
            i +
            ' aria-label="Remove point from ' +
            esc(n) +
            '">−</button><b id=p' +
            i +
            ">0</b><button id=a" +
            i +
            ' aria-label="Add point to ' +
            esc(n) +
            '">+</button></div></div>',
        )
        .join("") +
      '<div class=note role=status id=remaining></div><div id=impact hidden></div><button class="wide primary" id=submit>Submit ballot</button>',
  );
  function update() {
    const left = 10 - points.reduce((a, b) => a + b);
    $("remaining").textContent = left
      ? left + " points remaining"
      : "All 10 points allocated";
    $("submit").disabled = !!left;
    $("remaining").style.setProperty("--spent", (10-left)/10);
    const impact = $("impact");
    impact.hidden = !demo || !!left;
    if (!impact.hidden) {
      const after = allocate({...r, count:r.count+1, totals:r.totals.map((v,i)=>v+points[i])});
      const before = allocate(r);
      impact.innerHTML = "<p>How your ballot changes the split</p>" +
        after.map((v,i) => {
          const delta = v - before[i];
          return '<div class="flex"><span>' + esc(r.names[i]) + '</span><b>' +
            (delta > 0 ? "+" : delta < 0 ? "−" : "") + fmt(Math.abs(delta)) + " TAZ</b></div>";
        }).join("");
    }
    points.forEach((v, i) => {
      $("p" + i).textContent = v;
      $("m" + i).disabled = !v;
      $("a" + i).disabled = !left;
    });
  }
  points.forEach((_, i) => {
    bind("a" + i, () => {
      points[i]++;
      update();
    });
    bind("m" + i, () => {
      points[i]--;
      update();
    });
  });
  update();
  bind("submit", () => {
    r = cast(r, passes, demo ? [...passes][0] : $("pass").value.trim(), points);
    exit();
    home();
    tell("Ballot counted · " + r.count + " submitted");
  });
}
function gate(action) {
  if (!lock || bundle) return action();
  show(
    "Organizer access",
    '<p>Enter the private code issued when this round opened.</p><label>Organizer code<input type=password autocomplete=off id=admin maxlength=24></label><button id=unlock class="primary wide">Continue</button>',
  );
  bind("unlock", async () => {
    const code = $("admin").value.trim();
    $("admin").value = "";
    await authorize(code, lock);
    if ($("modal").open) action();
  });
}
function confirmSeal() {
  show(
    "Close voting?",
    "<p>This signs the aggregate result and all three addresses. No more ballots will be accepted. No transaction will be sent.</p>" +
      rows() +
      '<button class="wide primary" id=sign>Sign decision →</button>',
  );
  bind("sign", async () => {
    await prepare();
    const b = await seal(r, k),
      p = await plan(b, pin);
    bundle = b;
    payment = p;
    k = null;
    passes.clear();
    exit();
    home();
    tell("Signed locally. Save the record before leaving.");
  });
}
function download() {
  save(
    "quorum-" + r.id.slice(0, 8) + ".json",
    JSON.stringify({ bundle, uri: payment.batch }, null, 2),
  );
}
function replaceRound(next, isDemo, n) {
  r = next;
  demo = isDemo;
  lock = null;
  bundle = payment = k = null;
  pin = sponsor = "";
  passes = new Set(
    Array.from({ length: n }, () =>
      crypto.randomUUID().replaceAll("-", "").slice(0, 20),
    ),
  );
  exit();
  home();
}
function create() {
  show(
    "New grant round",
    '<p>This replaces the current session. Save any signed decision first.</p><label>Round title<input id=title maxlength=40 placeholder="Community grants"></label><div class=flex><label>Pool in TAZ<input id=budget inputmode=decimal value="1.25"></label><label>Voters (1–100)<input id=seats type=number min=1 max=100 value=10></label></div>' +
      examples
        .map(
          (_, i) =>
            "<div class=line></div><label>Project " +
            (i + 1) +
            "<input id=n" +
            i +
            ' maxlength=40 placeholder="Project name"></label><label>Testnet Sapling address<input class=mono id=z' +
            i +
            ' maxlength=88 placeholder="ztestsapling1…"></label>',
        )
        .join("") +
      '<button class=link id=fill>Use public examples for rehearsal</button><button class="wide primary" id=openRound>Start round & generate passes</button>',
  );
  bind("fill", () => {
    const a = sample();
    $("title").value = a.title;
    examples.forEach((s, i) => {
      $("n" + i).value = a.names[i];
      $("z" + i).value = s;
    });
  });
  bind("openRound", async () => {
    const next = {
      ...sample(),
      title: $("title").value.trim(),
      names: examples.map((_, i) => $("n" + i).value.trim()),
      addresses: examples.map((_, i) => $("z" + i).value.trim()),
      count: 0,
      totals: [0, 0, 0],
      budget: units($("budget").value.trim()),
    };
    validate(next);
    const n = Number($("seats").value);
    check(Number.isInteger(n) && n > 0 && n <= 100, "Choose 1–100 voters.");
    const admin = crypto.randomUUID().replaceAll("-", "").slice(0, 24);
    const protectedCode = await hash("organizer:" + admin);
    replaceRound(next, false, n);
    lock = protectedCode;
    await prepare();
    show(
      "Organizer kit",
      '<p>Save this private code before closing. You need it to close voting or replace this round.</p><div class="note mono">' +
        admin +
        '</div><button class=wide id=saveCode>Save private organizer code</button><p>Save the pass list now. It cannot be downloaded after closing this window. Keep it private. Distribute one per eligible voter. Save the sponsor code separately for reviewers. A refresh clears this round.</p><div class="note mono">' +
        sponsor +
        '</div><button class="wide primary" id=kit>Save ' +
        n +
        " single-use passes</button><button class=wide id=key>Save sponsor code</button><button class=wide id=agenda>Export public agenda</button>",
    );
    bind("saveCode", () => save("organizer-private.txt", admin));
    bind("kit", () =>
      save("private-passes.txt", Array.from(passes).join("\n")),
    );
    bind("agenda",exportAgenda);
    bind("key", () => save("sponsor-code.txt", sponsor));
  });
}
function verifier(local = false) {
  let version = 0, policy = null;
  view(
    "review",
    '<div class="flex title"><h1>Payment verifier</h1><span class=pill>ZIP 321</span></div><p class=room>Check the signed grant decision before handing a request to a testnet wallet.</p>' +
      '<div class="grid room"><article><h2>Review inputs</h2><p>' +
      (local
        ? "The signed result is already loaded. To check it independently, open Verifier in a fresh tab with your original sponsor code."
        : "Enter your code and minimum turnout. You can confirm the agenda now and load the signed result later.") +
      "</p>" +
      '<label>Pre-vote sponsor code<input id=trusted class=mono autocomplete=off spellcheck=false placeholder="Signer and terms from a separate channel"></label><label>Minimum ballots required by sponsor<input placeholder="Enter 1–100" type=number id=minimum min=1 max=100 value=1 required></label>' +
      (local?"":'<details class="box room" id=before><summary>Before voting · Review public agenda</summary><p>Get the sponsor code through a separate trusted channel. Enter it and your minimum above, then open the agenda.</p><label>Public agenda<input type=file id=agendaFile accept=".json"></label><button class="wide secondary" id=preview>Review terms</button></details><div aria-live=polite id=locked></div>') +
      (local?'<details class="alternate"><summary>Load a different record</summary>':'') +
      '<label>Signed record · JSON<input type=file id=file accept=".json"></label>' +
      (local?'</details>':'') + '<small id=filename></small>' +
      '<label>Proposed payment request<textarea id=uri rows=5 spellcheck=false placeholder="zcash:?address=…"></textarea></label>' +
      '<div id=lab>Test the safeguards</div><small>Change a copy of the request. Restore it to verify again.</small><div class=actions><button id=shift>Move 1 zatoshi</button><button id=amount>Alter amount</button><button id=swap>Swap address</button><button id=restore class=link>Restore</button></div><button class="wide primary" id=run>Verify signature & payments →</button></article>' +
      "<aside id=checks aria-live=polite></aside></div><div id=wallet></div>",
  );
  let record = local ? bundle : null,
    original = local ? payment.batch : "";
  function invalidate() {
    version++;
    $("wallet").replaceChildren();
    $("checks").innerHTML =
      "<h2>Verification</h2>" +
      step(1, "Organizer", "Check the pinned signer and terms.", "") +
      step(2, "Decision", "Check signature and minimum turnout.", "") +
      step(3, "Wallet request", "Recalculate the exact ZIP 321 request.", "");
    $("run").disabled = !record;
    $("shift").disabled = $("amount").disabled = $("swap").disabled = $("restore").disabled = !record;
  }
  $("trusted").value = local ? sponsor : "";
  if (!local) $("minimum").value = "";
  $("uri").value = original;
  $("filename").textContent = local ? "Loaded from this session" : "";
  $("minimum").oninput = $("trusted").oninput = $("uri").oninput = invalidate;
  invalidate();
  bind("preview", async()=>{
    const file=$("agendaFile").files[0], token=version;
    check(file && file.size<8192,"Choose a public agenda JSON under 8 KB.");
    const proposed=await checkAgenda(parseCanonical(await file.text()),$("trusted").value.trim(),$("minimum").valueAsNumber);
    if(version!==token || !$("agendaFile") || $("agendaFile").files[0]!==file)return;
    const a=proposed.agenda;
    show("Confirm sponsor terms","<p>"+esc(a.title)+" · "+fmt(a.budget)+" TAZ · At least "+proposed.minimum+" ballots</p>"+
      a.names.map((n,i)=>"<label>"+esc(n)+"</label><div class=mono>"+esc(a.addresses[i])+"</div>").join("")+
      '<p>Confirm each recipient independently. This lock lasts until you leave the verifier.</p><button class="wide primary" id=approve>Lock terms for this review</button>');
    bind("approve",()=>{
      policy=proposed;
      $("trusted").readOnly=$("minimum").readOnly=true;
      $("before").hidden=true;
      $("locked").textContent="Terms locked · "+a.title+" · "+fmt(a.budget)+" TAZ · Minimum "+policy.minimum;
      invalidate();exit();
    });
  });
  $("file").onchange = async () => {
    const f = $("file").files[0];
    record = null;
    original = "";
    if(!policy && local){$("trusted").value = ""; $("minimum").value = "";}
    $("uri").value = "";
    $("filename").textContent = "";
    invalidate();
    if (!f) return;
    try {
      check(f.size < 32768, "Record too large.");
      const obj = parseRecord(await f.text());
      if (!$("file") || $("file").files[0] !== f) return;
      exact(obj, "bundle uri");
      check(
        typeof obj.uri === "string" && obj.uri.length < 4096,
        "Invalid URI",
      );
      record = obj.bundle;
      original = obj.uri;
      $("uri").value = original;
      $("filename").textContent = f.name;
      invalidate();
    } catch (e) {
      tell("Cannot open record. Use an exported Quorum JSON file.");
    }
  };
  async function run() {
    invalidate();
    const token = version,
      el = $("checks"),
      uri = $("uri").value,
      fp = policy?.trusted ?? $("trusted").value.trim();
    try {
      check(uri.length <= 4096, "Payment request is too long.");
      const decision = await sponsorCheck(record, fp, uri, policy?.minimum ?? $("minimum").valueAsNumber);
      if (token !== version || !el.isConnected) return;
      el.innerHTML =
        '<span class="pill ok">Request matches</span><h2 class=room>' +
        esc(record.data.title) +
        "</h2>" +
        step(
          1,
          "Signer & terms matched",
          "Confirm the trusted source separately.",
          "done",
        ) +
        step(
          2,
          "Signature & turnout checked",
          record.data.count + " ballots · " + fmt(record.data.budget) + " TAZ",
          "done",
        ) +
        step(
          3,
          "Exact payment match",
          decision.outputs.length + " recipients · amount, address and memo",
          "done",
        ) +
        '<div class="note mono">Decision SHA-256<br>' +
        decision.digest +
        "</div>";
      el.insertAdjacentHTML("beforeend",'<div class="note"><h3>Would a change slip through?</h3><p>Test this verified request against altered copies. Runs locally and sends no funds.</p><button id="probe">Run tamper checks</button><div id="probeResult" aria-live="polite"></div></div>');
      const threshold = policy?.minimum ?? $("minimum").valueAsNumber;
      bind("probe",async()=>{
        const out=$("probeResult");
        out.textContent="Checking each copy…";
        try {
          const report=await challengeBatch(record,fp,uri,threshold);
          if(token!==version || !out.isConnected)return;
          out.innerHTML='<details open><summary>'+report.blocked.length+' of '+report.blocked.length+' changes blocked</summary><ol>'+report.blocked.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol></details><button id="saveChecks">Save check report</button>';
          bind("saveChecks",()=>save("quorum-checks.json",JSON.stringify(report,null,2)));
        }catch(e){
          if(token!==version || !out.isConnected)return;
          invalidate();
          el.textContent="Checks incomplete. Export locked. "+e.message;
        }
      });
      renderWallet(decision, record.data);
      if (matchMedia("(max-width:800px)").matches) el.scrollIntoView({block:"start"});
      if (local && record === bundle)
        el.insertAdjacentHTML(
          "afterbegin",
          '<p class="note">Same-device check. Independently confirm the code before relying on this result.</p>',
        );
    } catch (e) {
      if (token !== version || !el.isConnected) return;
      el.innerHTML =
        '<span class="pill warn">Request blocked</span><h2 class=room>Do not pay</h2><div class="result warn">' +
        esc(e.message) +
        "</div><p class=room>The wallet export is locked. Check the original terms and turnout policy with the sponsor.</p>";
      if (matchMedia("(max-width:800px)").matches) el.scrollIntoView({block:"start"});
      if (e.message.startsWith("Request mismatch")) {
        const p = await plan(record, fp.slice(0,64));
        if (token !== version || !el.isConnected) return;
        const actual = new URLSearchParams(uri.split("?")[1] || ""),
          expected = new URLSearchParams(p.batch.split("?")[1]);
        for (const [field, value] of expected)
          if (
            actual.getAll(field).length !== 1 ||
            actual.get(field) !== value
          ) {
            const t = document.createElement("div");
            t.className = "note mono";
            t.textContent =
              (field.startsWith("amount") ? "Amount for " + record.data.names[p.outputs[Number(field.split(".")[1] || 0)].i] : field) +
              " · expected " +
              value +
              " · received " +
              (actual.get(field) || "missing").slice(0, 128);
            if(field.startsWith("amount")){
              const index=Number(field.split(".")[1] || 0);
              const name=record.data.names[p.outputs[index].i];
              const amount=(actual.get(field)||"missing").slice(0,80);
              t.innerHTML="<strong>"+esc(name)+"</strong><span>Signed &nbsp; "+esc(value)+" TAZ</span><span>Proposed &nbsp; "+esc(amount)+" TAZ</span>";
            }
            el.append(t);
          }
      }
    }
  }
  bind("run", run);
  bind("restore", () => {
    $("uri").value = original;
    invalidate();
  });
  bind("shift", () => {
    invalidate();
    $("uri").value = shiftOne(original);
    return run();
  });
  bind("amount", () => {
    $("uri").value = original.replace(
      /amount=([^&]+)/,
      (_, a) => "amount=" + fmt(units(a) + 1),
    );
    return run();
  });
  bind("swap", () => {
    $("uri").value = original.replace(
      /address=([^&]+)/,
      (_, a) => "address=" + examples.find((x) => x !== a),
    );
    return run();
  });
}
const ledger = new Map();
function renderWallet(p, d) {
  const sampleUsed = d.addresses.some((x) => examples.includes(x));
  $("wallet").innerHTML =
    "<article class=room><div class=flex><h2>Wallet handoff</h2><span class=pill>Not broadcast</span></div><p>" +
    (sampleUsed
      ? "Public examples · never send funds to these addresses. "
      : "Use only a testnet wallet. Verify addresses on the wallet screen. ") +
    "Use either the batch or the individual requests. Wallet support for multiple recipients varies. Network fees are extra.</p>" +
    p.outputs
      .map(
        (o) =>
          "<div class=entry><div class=name>" +
          mark(o.i) +
          "<div><h3>" +
          esc(d.names[o.i]) +
          "</h3><div class=mono>" +
          o.address +
          "</div></div></div><b>" +
          o.amount +
          " TAZ</b></div>",
      )
      .join("") +
    '<div class=note><h3>Payment rehearsal</h3><p>Simulate the selected request locally. No broadcast, fees or real balances. The duplicate check only applies to this rehearsal in this tab.</p><div id=simstatus role=status></div><div class="actions room"><button class=dark id=simulate>Simulate batch</button><button id=receipt>Save simulation</button></div></div>' +
    '<label>Request format<select id=format><option value="-1">All recipients · batch</option>' +
    p.outputs
      .map(
        (o, i) =>
          '<option value="' +
          i +
          '">' +
          esc(d.names[o.i]) +
          " · " +
          o.amount +
          " TAZ</option>",
      )
      .join("") +
    '</select></label><canvas id=qr aria-label="ZIP 321 QR code"></canvas><textarea id=output rows=3 readonly aria-label="Verified URI"></textarea><div class=actions><button class=primary id=copy>Copy request</button><button id=saveURI>Save URI ↓</button></div></article>';
  function updateSimulation() {
    const done = p.outputs.filter((x) => ledger.has(x.memo));
    $("simstatus").classList.remove("duplicate");
    $("simstatus").textContent =
      done.length +
      " of " +
      p.outputs.length +
      " recipients · " +
      fmt(done.reduce((n, x) => n + units(x.amount), 0)) +
      " TAZ simulated";
    $("receipt").disabled = !done.length;
    $("simulate").textContent =
      $("format").value === "-1" ? "Simulate batch" : "Simulate one payment";
  }
  bind("simulate", () => {
    try {
      rehearse(ledger, p, $("output").value);
      updateSimulation();
    } catch (e) {
      updateSimulation();
      $("simstatus").classList.add("duplicate");
      $("simstatus").append(" · Blocked: " + e.message);
    }
  });
  bind("receipt", () =>
    save(
      "simulation.json",
      JSON.stringify(
        {
          network: "offline-simulation",
          broadcast: false,
          decision: p.digest,
          outputs: p.outputs.map((x) => ledger.get(x.memo)).filter(Boolean),
        },
        null,
        2,
      ),
    ),
  );
  function draw() {
    updateSimulation();
    const s =
      +$("format").value === -1 ? p.batch : p.singles[+$("format").value];
    $("output").value = s;
    const q = new QR(-1, 0);
    q.addData(s);
    q.make();
    const c = $("qr"),
      ctx = c.getContext("2d"),
      n = q.getModuleCount();
    c.width = c.height = (n + 8) * 4;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "black";
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (q.isDark(i, j)) ctx.fillRect((j + 4) * 4, (i + 4) * 4, 4, 4);
  }
  $("format").onchange = draw;
  draw();
  bind("copy", async () => {
    try {
      await navigator.clipboard.writeText($("output").value);
      tell("Request copied");
    } catch {
      $("output").select();
      tell("Use the copy shortcut to copy the selection");
    }
  });
  bind("saveURI", () => save("testnet-request.txt", $("output").value));
}
function guide() {
  view(
    "guide",
    '<h1>How Quorum works</h1><div class="grid room"><article><h2>Try a one-minute audit</h2>' +
      step(
        1,
        "Divide the pool",
        "Use the example round. Give all ten points to Field Notes and submit. The split updates immediately.",
        "current",
      ) +
      step(
        2,
        "Close & sign",
        "The organizer signs the totals and the three addresses with a temporary key. Export the record.",
        "current",
      ) +
      step(
        3,
        "Swap an address",
        "Open the verifier, verify the original, then swap one address. The total stays the same but wallet export locks. Restore and verify to unlock.",
        "current",
      ) +
      '<button class="wide primary" id=back>Return to round →</button></article><aside><h2>Trust boundaries</h2><p>One organizer, one supervised device. The organizer controls the pass list. A local code gates closing and resetting. The operator can inspect memory or reload the tab. This is not secret or decentralized voting.</p><p>Each ballot adds ten points. We round down to whole zatoshis and assign leftovers by largest remainder, breaking ties in project order.</p><p>Compare the full sponsor code separately. The signature protects a closed decision, not the accuracy of the original count. This app cannot stop another wallet from paying.</p></aside></div><details class=box><summary>What leaves this device?</summary><p class=room>No API calls. The exported record contains aggregate points, project names, addresses and the signed payment decision. Anyone with the URI can read its contents. The memo references the decision hash and recipient index. No transaction is broadcast or confirmed here.</p></details>',
  );
  bind("back", home);
}
bind("home", home);
bind("guide", guide);
bind("review", () => verifier(!!bundle));
bind("create", () => gate(create));
bind("close", exit);
bind("reset", () =>
  gate(() => {
    show(
      "Reset this session?",
      '<p>The current votes and local key will be lost. Download a signed record first if needed.</p><button class="wide primary" id=confirm>Load example round</button>',
    );
    bind("confirm", () => replaceRound(sample(), true, 80));
  }),
);
$("modal").onclose = () => {
  if (!$("modal").open) $("body").replaceChildren();
};
window.onbeforeunload = (e) => {
  if (!demo || bundle || r.count !== 20) {
    e.preventDefault();
    e.returnValue = true;
  }
};
passes = new Set(Array.from({ length: 80 }, (_, i) => i));
home();
function sensitivity() {
  const s = stress(r);
  show(
    "One more voter",
    "<p>If one more person voted, could the lead change? Quorum checks all 66 ways to divide ten points. This is a hypothetical scenario, not a new vote.</p>" +
      r.names
        .map(
          (name, i) =>
            "<div class=entry><div class=name>" +
            mark(i) +
            "<h3>" +
            esc(name) +
            "</h3></div><div class=right><b>" +
            s.toLead[i] +
            "</b><br><small>extra ballots to lead</small></div></div>",
        )
        .join("") +
      "<div class=note>" +
      s.ties +
      " of 66 possible ballots produce a tie for first place. The minimum assumes each extra voter gives all ten points to one project. Funding stays proportional regardless of rank.</div>",
  );
}
