import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { RELEASE } from "../public/js/release.js";

const root = fileURLToPath(new URL("../", import.meta.url));
try {
  const manifest = JSON.parse(await readFile(path.join(root, "release-manifest.json"), "utf8"));
  const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  if (manifest.version !== RELEASE || pkg.version !== RELEASE) throw Error("Release versions do not match.");
  const changed = [];
  for (const [name, expected] of Object.entries(manifest.files)) {
    if (path.isAbsolute(name) || name.split(/[\\/]/).includes("..")) throw Error("Invalid manifest path.");
    try {
      const bytes = await readFile(path.join(root, name));
      if (createHash("sha256").update(bytes).digest("hex") !== expected) changed.push(name);
    } catch { changed.push(name + " (missing)"); }
  }
  if (changed.length) {
    console.error("These files differ from the downloaded release:\n" + changed.map(n => "  " + n).join("\n"));
    console.error("Your own edits may explain this. For a fresh download, extract the entire ZIP again.");
    process.exitCode = 1;
  } else console.log(`Albichide v${RELEASE}: all ${Object.keys(manifest.files).length} release files match.\nProject folder: ${root}`);
} catch (error) {
  console.error("Unable to verify this release: " + error.message);
  process.exitCode = 1;
}
