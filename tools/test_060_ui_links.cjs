/* Exercise the shipped platform adapters with native and browser dispatch spies. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const directory = "source/packages/v5-web/assets/_assets";
const files = ["index-DwT3m3xH.js", "index-DQ8o4doe.js"];
const checks = [];
const subjects = [];
for (const file of files) {
  const source = fs.readFileSync(path.join(root, directory, file), "utf8");
  subjects.push({ path: `${directory}/${file}`, sha256: crypto.createHash("sha256").update(source).digest("hex") });
  let expression;
  if (file === files[0]) {
    const start = source.indexOf("    n = e => {", source.indexOf("function aZ(e)"));
    const end = source.indexOf("\n    };", start);
    assert(start > 0 && end > start);
    expression = source.slice(start + "    n = ".length, end) + "\n    }";
  } else {
    const start = source.indexOf("      openExternal(e) {", source.indexOf("function uX(e)"));
    const end = source.indexOf("\n      },", start);
    assert(start > 0 && end > start);
    expression = "function(e) {" + source.slice(start + "      openExternal(e) {".length, end) + "\n}";
  }
  for (const native of [true, false]) {
    const calls = [];
    const capability = { openExternal: url => calls.push({ target: "native", url }) };
    const sandbox = { URL, iZ: () => native ? capability : undefined, lX: () => native ? capability : undefined,
      window: { location: { href: "http://127.0.0.1:49123/server/fixture/session/fixture" },
        open: (url, target, features) => calls.push({ target, url, features }) } };
    const open = vm.runInNewContext(`(${expression})`, sandbox, { filename: file, timeout: 1000 });
    for (const [input, expected] of [
      ["/docs/", "http://127.0.0.1:49123/docs/"],
      ["/docs/#problemas", "http://127.0.0.1:49123/docs/#problemas"],
      ["https://github.com/Drakksz/CatHorizon", "https://github.com/Drakksz/CatHorizon"],
      ["mailto:fixture@example.invalid", "mailto:fixture@example.invalid"],
    ]) {
      const before = calls.length;
      open(input);
      const ok = calls.length === before + 1 && calls.at(-1).url === expected;
      checks.push({ file, native, input, passed: ok });
    }
    for (const input of ["javascript:alert(1)", "file:///C:/fixture", "data:text/html,test"]) {
      const before = calls.length;
      open(input);
      checks.push({ file, native, input, passed: calls.length === before });
    }
    if (!native) assert(calls.every(call => call.target === "_blank" && call.features === "noopener,noreferrer"));
  }
}
const report = { schema_version: 1, version: "0.6.0", scope: "Source platform adapters with dispatch spies; no host or system browser started",
  success: checks.every(check => check.passed), passed: checks.filter(check => check.passed).length,
  failed: checks.filter(check => !check.passed).length, checks, subjects };
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
console.log(JSON.stringify({ success: report.success, passed: report.passed, failed: report.failed }));
process.exitCode = report.success ? 0 : 1;
