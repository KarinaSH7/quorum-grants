# Quorum — can the sponsor trust the payment request?
Zcash Build Weekend Kazakhstan · Category IV, Governance & Coordination

**Team** — Karina Shalia, solo project lead and product direction. AI disclosure: OpenAI Codex generated the implementation, visual design, test suite and documentation during the weekend. This build replaces an earlier local one-treasury prototype from the same weekend. The QR generator is Kazuhiko Arase's QRCode code as adapted for qrcode-terminal (see vendor and license below).

[Try the live round](https://quorum-grants.pages.dev/) · [Watch the English demo](https://quorum-grants.pages.dev/watch.html) · [Download the MP4](dist/quorum.mp4)

## Problem and solution
A grant committee votes for three projects. Someone later substitutes one recipient in a payment request while leaving the amount unchanged. The sponsor can independently compare a proposed Zcash request with the organizer's signed allocation. The decision goes directly to per-project requests without a pooled custody wallet.

## Reproduce the one-zatoshi check

In **Verifier**, import fixtures/three.json and paste the contents of fixtures/three.sponsor. Verify, then select **Run tamper checks**. The original must pass first. Each copy goes through the same sponsor verification used for wallet handoff. Save the local JSON report and compare the decision digest. Select **Move 1 zatoshi** to see both changed amounts and the locked export. Fixtures are public examples, not independent proof of sponsor identity.

Run `node checks/challenge.cjs` from this repository. Expect 10, 20 and 29 rejections for one, two and three recipients. Cases include changed, omitted and repeated fields, an unknown required parameter and, when possible, a budget-preserving transfer. These are strict canonical comparisons, not a wallet conformance suite. The report is unsigned and should be reproduced.

Video graphics illustrate the proposed allocation. Opening images and narration are synthetic. No on-chain payment is claimed.

## Verify the demo in under a minute

Select **Close & sign → Sign decision → Check payment → Verify signature & payments**. Run **Simulate batch** twice. The second attempt is blocked. Select **Swap address** to see why matching the total alone is insufficient. Rehearsals run entirely in memory and never transmit funds. For independent verification, import fixtures/three.json in a fresh Verifier tab and paste fixtures/three.sponsor. Set minimum ballots to the signed count, then increase it by one and verify again. The QR disappears. See [review and reproducible checks](SECURITY.md).

| Test case | Distribution in TAZ | Expected result |
| --- | --- | --- |
| fixtures/three.json | 0.046 + 0.034 + 0.020 | 3 distinct outputs |
| fixtures/two.json | 0.05000001 + 0 + 0.05 | 2 indexed outputs, one-unit tie break |
| fixtures/one.json | 0 + 0.01 + 0 | 1 output, other projects omitted |

## Run
Open dist/index.html in a recent desktop browser with Web Crypto. No login, install, server or funds required. Alternatively run python3 -m http.server 8791 --bind 127.0.0.1 -d dist and visit http://127.0.0.1:8791. A refresh clears the session. No external assets. Rebuild with python3 build.py (Python 3.10+). Node 26.15.1 runs tests and CLI with no package install.

## Reproduce the demo
1. The sample has 20 simulated ballots. Choose an island for project details or Allocation for the full breakdown. Supervised totals stay hidden until closing. Click Test a vote. The runner-up needs at least three extra ballots to take the lead.
2. Cast a ballot with all ten points on Field Notes. Totals become 92, 68 and 50. Expect 0.54761905, 0.40476190 and 0.29761905 TAZ, totaling exactly 1.25 before wallet fees.
3. Save the sponsor code via Sponsor code before the first vote in a real round. Close & sign, export the decision, then open the verifier. Verify to enable a ZIP 321 batch and individual QR codes.
4. Swap address. The total stays the same and wallet export locks. Move 1 zatoshi shifts one unit between two outputs without changing the total. Expect two named differences and no wallet QR. Alter amount changes the total by one zatoshi. Restore and verify. The original request works again. Do not pay the sample addresses.
5. Independent check: use Verifier in a fresh copy. Import the JSON, paste the separately trusted sponsor code and verify. Or run node checks/independent.mjs record.json SPONSOR_CODE 21 after installing the reviewer dependencies. A mismatched fingerprint or edited record fails.
6. For a real supervised rehearsal use New round. Enter three distinct testnet Sapling addresses, 1–100 voters and a budget. Keep the organizer code separate from the voter passes. Save the code, passes and sponsor code before closing the kit. Give one pass to each eligible voter. Reuse should fail. The totals stay hidden in the main panel until close. Organizer supervises this device and controls closing.
7. Run node --test test.js. Expected 41 passes. No online calls. Includes 10,000 budget checks, key restrictions, replay, invalid inputs, memo binding, wrong signer, changed tallies, QR generation and tampering.

## Zcash integration
[ZIP 321](https://zips.z.cash/zip-0321) testnet payment requests with shielded Sapling recipients. A batch uses contiguous indexed outputs with an address, exact amount and unpadded base64url memo per recipient. Zero allocations are skipped. Single requests support wallets without batch support. Choose one mode only. Memo `Q2:<SHA-256 of the decision JSON>:<1-based project slot>` associates each payment with the signed record. Public examples come from ZIP 321 and the zcash_address / zip321 Rust documentation, with the third payload re-encoded using testnet HRP. Examples are test fixtures only. No mainnet. Address validation checks format, padding and Bech32 checksum, not curve validity, ownership or wallet acceptance.

## Allocation and verification
Whole-number zatoshis and ten points per ballot. Round down each share and distribute leftover units by descending fractional remainder, ties by original slot. Maximum budget <1000 TAZ, maximum total 1000 points, all products below 2^53. The what-if tool enumerates the 66 possible next ballots and computes minimum unanimous additional ballots for a strict lead. Rank does not determine payout.

The browser generates a new non-exportable P-256 signing key for each round. ECDSA/SHA-256 signs UTF-8 Quorum/v2: followed by JSON.stringify(data) in its original field order. Fingerprint = SHA-256 of the lowercase hex representation of the uncompressed public key. The sponsor code combines this fingerprint, a dot and SHA-256 of Quorum/terms/v1: followed by JSON.stringify([fingerprint, v, id, title, budget, names, addresses]). Exchange this code separately before voting. The sponsor chooses a minimum ballot count locally and must enforce their own policy. The code does not cover individual votes or the minimum. The verifier requires the exact generated URI, so even harmless reordering is rejected. Validating a local key against itself is a rehearsal. The legacy audit.js CLI checks the signature and payment using the first 64 characters only. It omits the terms and minimum checks. It reuses engine.js and can run offline on another device.

## Privacy, security and limitations
Only the theme preference persists in local storage. The app keeps aggregate scores in memory, with the outstanding passes and session keys. A device operator can observe votes, read the pass list or restart the session. Small groups can reveal individual preferences. There is no proof of membership, secret ballot, secure deletion, independent proof of turnout or independent tally integrity. A trusted operator can sign incorrect results. An organizer code gates closing or replacing a supervised round. A local device administrator can bypass UI controls. Supervision is essential. Use non-sensitive examples. No wallet keys, pass list or individual ballots in exports. The optional public host may process normal request metadata. Use the downloaded HTML for strictly offline review. The JSON, URI and QR disclose recipients and amounts to readers. Shielded on-chain privacy does not conceal a displayed invoice. A recipient could correlate a shared decision digest. The app does not broadcast, track chain confirmations or prevent repeat payment in another wallet. Check every output inside a compatible wallet. No live transaction or wallet interoperability claim. No third-party audit.

## Optional paid allocation brief (operator CLI prototype)
Once loaded, the browser app computes locally. The operator can offer a summary of a verified allocation for 0.001 TAZ on testnet. No live payment, API credit use or revenue is claimed.

- node brief.js record.json FINGERPRINT previews the minimized prompt. Only point totals, turnout, tie and lead statistics go to AI. Project names, keys, addresses and transaction IDs stay out.
- node brief.js record.json FINGERPRINT MERCHANT_TESTNET_SAPLING_ADDRESS generates a separate service invoice with a deterministic reference. Use a fresh operator-controlled testnet address. Do not use sample addresses.
- Manually check the received amount, memo, network, transaction ID, confirmations and destination in your own wallet. The CLI trusts the operator, it cannot authenticate a payment. Do not expose it as an endpoint.
- Only after verification and explicit spend approval, provide OVERPAY_TOKEN through a local secret manager. The command node brief.js record.json FINGERPRINT MERCHANT_TESTNET_SAPLING_ADDRESS TXID --confirmed-wallet-receipt-and-authorize-inference places one metered [Overpay inference order](https://overpay.com/docs/services/inference). This uses credits. It records an exclusive local transaction lock in ~/.quorum-receipts and does not auto-retry an order. On failure consult order history. A lock is local to one operator installation. Treat output as untrusted commentary. No model can change payouts. This optional path has not been tested against live Overpay.

## Reuse
vendor/QRCode contains the vendored JavaScript QR encoder (MIT attribution in index.js, qrcode-terminal wrapper license in vendor/LICENSE). Sources outside dist are for review. No dependencies are fetched when opening the app.

## Independent sponsor verification

For a second calculation with no Quorum module imports, use the [standalone verifier](checks/independent.mjs). Install its pinned dependencies with `npm ci --prefix checks --ignore-scripts` and run `node checks/independent-test.mjs`. See SECURITY.md for the threat model and reproducible verification steps.

## Release and review

- Project license for original work — all rights reserved, with permission for hackathon review and evaluation. Third-party components retain their own licenses.
- Repository — https://github.com/KarinaSH7/quorum-grants
- Release — Quorum v7. Use the exact commit listed in the submission form.
- Demo — provided separately in the Telegram submission. The local walkthrough above reproduces it without a video.
- App — open [dist/index.html](dist/index.html) locally. [Public app](https://quorum-grants.pages.dev/). The offline build works without the hosting service.
- Prior work — the implementation began during Build Weekend. The optional separate SDK check uses the version pinned in checks/package-lock.json. The English demo uses mobile browser captures in an animated phone frame, Blender camera renders, an original synthesized score and synthetic English narration using Kokoro via kokoro-onnx. The optional player includes English captions and a transcript. Only the app at dist/index.html is needed for offline verification.

## Visual assets and privacy

The three interactive islands are original Blender 5.3 renders embedded in the HTML. From assets, use `blender --background --factory-startup --python islands.py` to regenerate them optionally. A procedural landscape and separate depth layers respond to pointer movement. Reduced motion is supported. The sample ballot previews payout changes. Supervised rounds hide this preview.

## Independent sponsor walkthrough

1. Before voting, use Sponsor code to export a public agenda. Send the sponsor code separately via a trusted channel. Keep organizer credentials and voter passes private.
2. In a fresh Verifier, paste the pre-vote code and set the minimum turnout. For a reproducible example use the contents of fixtures/three.sponsor and 20 ballots.
3. Expand Before voting and load fixtures/three.agenda.json. Review terms, check addresses independently, and lock for this review.
4. Import fixtures/three.json under Signed record. Verify the 0.1 TAZ result. Move 1 zatoshi to see two discrepancies. No wallet request remains available.
5. The lock lasts only in this verifier view. If you leave it, repeat from your separately saved materials. Public fixtures demonstrate consistency only. They cannot authenticate the sender.
