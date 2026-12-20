// Local operator only. Each paid call requires a separate, manually checked testnet receipt.
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { review, promptFor, invoice } = require("./audit");
async function main() {
  const [file, pin, merchant, txid, confirm] = process.argv.slice(2);
  const report = await review(file, pin);
  const prompt = promptFor(report);
  if (!merchant) return console.log(prompt);
  const bill = await invoice(report, merchant);
  if (!txid) return console.log(bill);
  if (
    !/^[0-9a-f]{64}$/.test(txid) ||
    confirm !== "--confirmed-wallet-receipt-and-authorize-inference" ||
    !process.env.OVERPAY_TOKEN
  )
    throw Error(
      "Requires manual receipt confirmation, inference authorization and OVERPAY_TOKEN.",
    );
  const dir = path.join(os.homedir(), ".quorum-receipts");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const lock = path.join(dir, txid);
  fs.writeFileSync(lock, JSON.stringify({ ref: bill.ref, status: "pending" }), {
    flag: "wx",
    mode: 0o600,
  });
  const headers = {
    Authorization: "Bearer " + process.env.OVERPAY_TOKEN,
    "Content-Type": "application/json",
  };
  async function api(route, options = {}) {
    const res = await fetch("https://overpay.com/api/v1/orders" + route, {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(25000),
      ...options,
    });
    if (!res.ok)
      throw Error(
        "Overpay HTTP " + res.status + ". Check order history before retry.",
      );
    return res.json();
  }
  const paid = await api("", {
    method: "POST",
    body: JSON.stringify({
      listing_id: "7d695e95-6c9c-5a26-a685-57fec7f8bfad",
      buyer_note: JSON.stringify({ model: "openai/gpt-5-mini", prompt }),
      pay: "merchant_credits",
    }),
  });
  const id = paid.order_id || paid.order?.id || paid.id;
  if (typeof id !== "string" || !/^[-a-zA-Z0-9_]{1,100}$/.test(id))
    throw Error("No order ID. Check order history.");
  fs.writeFileSync(lock, JSON.stringify({ ref: bill.ref, id }));
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const res = await api("/" + id),
      o = res.order || res;
    if (o.delivered_content) {
      const content = JSON.parse(o.delivered_content);
      if (content.error || typeof content.description !== "string")
        throw Error("No valid report.");
      return console.log(
        JSON.stringify(
          {
            order: id,
            model: content.model,
            usage: content.usage,
            brief: content.description,
          },
          null,
          2,
        ),
      );
    }
    if (["failed", "cancelled", "refunded"].includes(o.status)) break;
  }
  throw Error("Check the existing order. Do not submit again.");
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
