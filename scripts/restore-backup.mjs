import { mkdir, open, rm } from "node:fs/promises";
import path from "node:path";
import { backup, DatabaseSync } from "node:sqlite";

const [sourceFile, targetFolder] = process.argv.slice(2);
if (!sourceFile || !targetFolder) {
  console.error("Usage: node scripts/restore-backup.mjs <backup.sqlite> <empty-data-folder>");
  process.exit(1);
}

const source = new DatabaseSync(path.resolve(sourceFile), { readOnly: true });
const target = path.resolve(targetFolder, "resort.sqlite");
let created = false;
try {
  const result = source.prepare("PRAGMA quick_check").get();
  if (result.quick_check !== "ok") throw Error("Backup integrity check failed.");
  for (const table of ["users", "resort", "sessions", "audit"]) {
    if (!source.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table))
      throw Error("This file is not an Albichide backup.");
  }
  await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
  const placeholder = await open(target, "wx", 0o600);
  created = true;
  await placeholder.close();
  await backup(source, target);
  const restored = new DatabaseSync(target);
  try {
    restored.exec("DELETE FROM sessions");
    if (restored.prepare("SELECT 1 FROM sqlite_master WHERE name='account_links'").get()) restored.exec("DELETE FROM account_links");
    console.log(`Restored verified backup to ${target}`);
  } finally {
    restored.close();
  }
} catch (error) {
  if (created) await rm(target, { force: true });
  console.error(error.code === "EEXIST" ? "Choose a new folder. An existing database is never overwritten." : error.message);
  process.exitCode = 1;
} finally {
  source.close();
}
