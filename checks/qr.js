const e = require("../engine"),
  fs = require("node:fs"),
  QR = require("../vendor/QRCode");
async function main() {
  const dir = process.argv[2] || "fixtures",
    checks = [];
  for (const label of ["three", "two", "one"]) {
    const rec = e.parseRecord(
      fs.readFileSync(dir + "/" + label + ".json", "utf8"),
    );
    const pin = fs.readFileSync(dir + "/" + label + ".txt", "utf8").trim();
    const p = await e.verify(rec.bundle, pin, rec.uri);
    for (const uri of [p.batch, ...p.singles]) {
      const qr = new QR(-1, 0);
      qr.addData(uri);
      qr.make();
      const n = qr.getModuleCount();
      checks.push({
        uri,
        rows: Array.from({ length: n }, (_, i) =>
          Array.from({ length: n }, (_, j) => (qr.isDark(i, j) ? 0 : 255)),
        ),
      });
    }
  }
  console.log(JSON.stringify(checks));
}
main();
