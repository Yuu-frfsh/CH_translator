// seed-english.js — fills an "english" column in every data/source/*.tsv by
// machine-translating the Chinese (zh-CN -> en). Idempotent: rows that already
// have English are left untouched. Needs internet. Run once with:
//   npm run seed:en
//
// The English is a starting point — open any .tsv and correct wording as needed,
// then run `npm run data`.

import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, basename } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SOURCE_DIR = join(__dirname, "..", "data", "source");
const OUT_ORDER = ["type", "arabic", "chinese", "english", "pinyin", "tags"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function translateZhToEn(text) {
  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx" +
    `&sl=zh-CN&tl=en&dt=t&q=${encodeURIComponent(text)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("http " + r.status);
  const d = await r.json();
  return (d[0] || [])
    .map((seg) => (seg[0] ? seg[0] : ""))
    .join("")
    .trim();
}

function parse(text) {
  const lines = text.split(/\r?\n/);
  const nonEmpty = lines.filter((l) => l.trim().length);
  const header = nonEmpty[0].split("\t").map((h) => h.trim().toLowerCase());
  const idx = {};
  for (const c of OUT_ORDER) idx[c] = header.indexOf(c);
  const rows = nonEmpty.slice(1).map((line) => {
    const cols = line.split("\t");
    const get = (name) => (idx[name] >= 0 ? (cols[idx[name]] ?? "").trim() : "");
    return {
      type: get("type"),
      arabic: get("arabic"),
      chinese: get("chinese"),
      english: get("english"),
      pinyin: get("pinyin"),
      tags: get("tags"),
    };
  });
  return rows;
}

function serialize(rows) {
  const out = [OUT_ORDER.join("\t")];
  for (const r of rows)
    out.push(OUT_ORDER.map((c) => r[c] || "").join("\t"));
  return out.join("\n") + "\n";
}

async function main() {
  const files = readdirSync(SOURCE_DIR).filter((f) => f.endsWith(".tsv")).sort();
  let translated = 0;
  for (const file of files) {
    const path = join(SOURCE_DIR, file);
    const rows = parse(readFileSync(path, "utf8"));
    let changed = false;
    for (const row of rows) {
      if (row.english || !row.chinese) continue;
      try {
        row.english = await translateZhToEn(row.chinese);
        translated += 1;
        changed = true;
        process.stdout.write(".");
        await sleep(120);
      } catch (e) {
        console.warn(`\n  ⚠ ${file}: failed on "${row.chinese}" — ${e.message}`);
      }
    }
    // Always rewrite so the english column + consistent order are added.
    writeFileSync(path, serialize(rows), "utf8");
    console.log(` ${file} (${rows.length} rows)`);
  }
  console.log(`\n✓ Seeded English for ${translated} entries across ${files.length} files.`);
}

main();
