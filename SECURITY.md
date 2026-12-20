# Quorum security review · 20 December 2026

Scope: internal review and functional tests of a testnet prototype. No independent certification or guarantee of safety. Use a clean, supervised device and fictional data.

## Review results

| Risk | Change and evidence | Remaining trust |
| --- | --- | --- |
| Premature close on shared device | Fresh supervised rounds generate a separate 24-character organizer code. Closing or replacing an open round checks its hash. Passes are masked. | Anyone with machine control can restart or change the app. The sample is intentionally unlocked. |
| Different readings of an imported file | Browser and CLI share one strict format. Duplicate keys, extra fields, ambiguous numbers, large files and malformed requests fail closed. The CLI accepts regular files only. | Only native exports are supported. Keep the original JSON and use an independent fingerprint. |
| Substituted signer, payee, amount or memo | Browser Web Crypto verifies the signature and exact request. New file selection clears the trusted sponsor code. An edit removes wallet output. | The organizer controls initial conditions. Authenticating the signer and original recipient addresses requires an independent channel. |
| Duplicate batch or mixed output | Simulation commits all entries together after checking every memo. Replaying a single after a batch, or a batch after a single, is refused. | This only protects the in-memory rehearsal. Use wallet history before sending. Real wallets operate independently. |
| Unreadable QR | One of 18 generated codes failed OpenCV decoding at error correction L. Changed to M. All 18 decoded byte-for-byte after the change. | The two sets used public examples and newly derived testnet addresses. Nine public cases ship here. Physical cameras, screen scaling and other wallets may behave differently. |
| External disclosure | Static standalone HTML has no remote scripts, no wallet seed input, a hashed script CSP and no browser network permission. Operator CLI is separate. | URI, QR and exported records reveal grant addresses and amounts. Do not post private rounds. The Overpay CLI requires manual receipt validation and external credit use. |

## Reproduce without credentials

1. Use Node 26.15.1 or a supported patched release. Run `node --test test.js`. All 41 cases passed in this review.
2. Use `node audit.js fixtures/three.json "$(cat fixtures/three.txt)"` to verify a public example. The included fingerprint is for demonstration only. Production reviewers must obtain the original independently.
3. Optional SDK check: install `npm install --ignore-scripts --no-save --package-lock=false @zcashlabs/zcash.js@2.0.1` in a disposable copy and run `node checks/sdk.mjs`. It checks recipients and exact amounts in the published samples using testnet codecs at a fixed context height. It does not sync, decode a transaction or assert network acceptance.
4. Optional scanner test: with NumPy and OpenCV 4.11 installed, run `python3 checks/scan.py`. It checks the actual QR modules rasterized at four pixels per module against each URI. The tests are for digital readability.
5. Browser exercise: sign the sample, open the verifier, verify, simulate the batch twice, then swap one address. Expect a simulated total of 1.25 TAZ for three recipients, a duplicate warning and a blocked request with no wallet handoff. Nothing is broadcast.
6. `node checks/generate.js` regenerates the public examples with fresh signing keys and identifiers. Run it only on a copy. All commands assume the repository root.

## Evidence limits

The test wallet and funding request were separate from the app. Never represent a test faucet deposit as a grant payout. The examples are unsigned payment requests associated with signed decisions. Each wallet would still have to authorize its transaction. No mainnet funds were used.

## Independent recount

A second verifier in checks/independent.mjs imports no application modules. It uses the Node signature API, integer BigInt division with a repeated highest-remainder selection, the Zcash SDK for receiver validation and amounts, and a strict ordered field reader. It authenticates the decision and payment mapping. It does not prove ballot eligibility or independently count individual votes. Restrict inputs to original files exported by the app.

With Node 26.15.1 installed, run these from the repository root.

```sh
npm ci --prefix checks --ignore-scripts
node checks/independent-test.mjs
node checks/independent.mjs fixtures/three.json "$(cat fixtures/three.txt)"
```

On the shipped examples this accepted all three records and rejected all 18 negative cases. A separate local set of three wallet-derived testnet examples gave the same results. An npm audit on the optional reviewer lockfile reported zero known vulnerabilities on 20 December 2026. This scan excludes the manually vendored QR encoder and does not establish overall application safety.

## Sponsor policy in v4

A sponsor saves the full code independently before voting and chooses a minimum turnout. Changing either input invalidates the wallet view. Tests cover valid re-signatures after changing the budget, recipient order, project order, title or round ID. None pass the original code. A dishonest operator can still misreport the count or point totals. Verify eligibility and counting separately. Never take a new code from the same untrusted message as the final record.

Run node checks/independent.mjs fixtures/three.json "$(cat fixtures/three.sponsor)" 1 to check the pre-vote commitment. A legacy 64-character fingerprint only verifies the signer and payment and returns termsChecked=false. The browser requires the full code.

## v5 review

The sponsor form clears the minimum and code on file changes and requires both for imported records. Inputs are checked without silent truncation. Late mismatch details are discarded if the request has already changed. Equal-total redistribution by one zatoshi is tested separately from a changed total. The two visualizations of voting impact are hidden during an open supervised vote. Only the display theme is stored across sessions. A local admin can still inspect in-memory data. The medallion is embedded as a data image. The standalone CSP denies outbound connections. This review covers the project files, not the host infrastructure.

## v6 review

In independent mode sponsor inputs now survive record selection. The agenda contains identifiers, project names, budget, addresses and signer fingerprint. It cannot set a minimum or act as its own trust anchor. The sponsor must supply the separate code and turnout floor. The verifier checks the agenda against the code before showing the confirmation. Once confirmed, the in-memory policy is used on each check until leaving the view. Local rehearsal still clears its self-supplied values on external file import. This is a UI guard on a trusted device. It cannot enforce a binding policy on another computer or prove voter eligibility.

Browser checks included the sample ballot, signing, same-total redistribution, exact restoration, duplicate simulation and independent agenda plus record import. These checks cover local requests only. No proof of payment or on-chain finality is asserted.
