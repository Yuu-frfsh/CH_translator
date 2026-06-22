// build-data.js — compiles every data/source/*.tsv into src/phrases.json
// Run with: npm run data   (also runs automatically before dev/build)
//
// To add phrases: open the right file in data/source/, add a line, save,
// then run `npm run data` (or just `npm run dev` / `npm run build`).

import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, basename } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SOURCE_DIR = join(__dirname, "..", "data", "source");
const OUT_FILE = join(__dirname, "..", "src", "phrases.json");

const VALID_TYPES = new Set(["word", "phrase", "question", "answer"]);
// Columns are matched by NAME from the header row, so the order is flexible and
// new columns (like "english") can be added without breaking older files.
const KNOWN_COLS = ["type", "arabic", "chinese", "english", "pinyin", "tags"];

function pad(n) {
  return String(n).padStart(3, "0");
}

function parseTsv(text, category, fileName) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const header = lines[0].split("\t").map((h) => h.trim().toLowerCase());
  const looksLikeHeader = header[0] === "type";
  // map column name -> index (fall back to legacy fixed order if no header)
  const col = {};
  if (looksLikeHeader) {
    for (const name of KNOWN_COLS) col[name] = header.indexOf(name);
  } else {
    ["type", "arabic", "chinese", "pinyin", "tags"].forEach(
      (name, i) => (col[name] = i)
    );
    col.english = -1;
  }

  const rows = looksLikeHeader ? lines.slice(1) : lines;
  const entries = [];
  let counter = 0;

  rows.forEach((line, idx) => {
    const cols = line.split("\t");
    const get = (name) =>
      col[name] >= 0 ? (cols[col[name]] ?? "").trim() : "";
    const type = get("type");
    const arabic = get("arabic");
    const chinese = get("chinese");
    const english = get("english");
    const pinyin = get("pinyin");
    const tags = get("tags");

    if (!arabic || !chinese) {
      console.warn(
        `  ⚠ ${fileName} line ${idx + 2}: missing arabic/chinese, skipped`
      );
      return;
    }

    const cleanType = VALID_TYPES.has(type) ? type : "phrase";
    if (type && !VALID_TYPES.has(type)) {
      console.warn(
        `  ⚠ ${fileName} line ${idx + 2}: unknown type "${type}", treated as "phrase"`
      );
    }

    counter += 1;
    entries.push({
      id: `${category}-${pad(counter)}`,
      category,
      type: cleanType,
      arabic,
      chinese,
      english: english || "",
      pinyin: pinyin || "",
      tags: tags
        ? tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
    });
  });

  return entries;
}

function main() {
  let files;
  try {
    files = readdirSync(SOURCE_DIR).filter((f) => f.toLowerCase().endsWith(".tsv"));
  } catch {
    console.error(`✗ Source dir not found: ${SOURCE_DIR}`);
    process.exit(1);
  }

  files.sort();
  const all = [];
  const categories = [];

  for (const file of files) {
    const category = basename(file, ".tsv").toLowerCase();
    const text = readFileSync(join(SOURCE_DIR, file), "utf8");
    const entries = parseTsv(text, category, file);
    all.push(...entries);
    categories.push({ key: category, count: entries.length });
    console.log(`  ${file.padEnd(22)} → ${entries.length} entries`);
  }

  mkdirSync(dirname(OUT_FILE), { recursive: true });
  const payload = {
    generatedAt: new Date().toISOString(),
    total: all.length,
    categories,
    entries: all,
  };
  writeFileSync(OUT_FILE, JSON.stringify(payload, null, 0) + "\n", "utf8");
  console.log(
    `\n✓ Wrote ${all.length} entries from ${files.length} files → src/phrases.json`
  );
}

main();
