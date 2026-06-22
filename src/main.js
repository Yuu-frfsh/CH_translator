import "./style.css";
import data from "./phrases.json";
import { STRINGS, TR_LANGS } from "./i18n.js";
import {
  CATEGORY_META,
  categoryLabel,
  categoryIcon,
  categoryOrder,
  typeLabel,
} from "./categories.js";

/* ------------------------------------------------------------------ *
 * State
 * ------------------------------------------------------------------ */
const LS = {
  favorites: "pb.favorites",
  imported: "pb.imported",
  theme: "pb.theme",
  uiLang: "pb.uilang",
};

const state = {
  uiLang: loadJSON(LS.uiLang, null) || "ar",
  query: "",
  activeCategories: new Set(),
  activeTypes: new Set(),
  favOnly: false,
  favorites: new Set(loadJSON(LS.favorites, [])),
  entries: [],
};

function S() {
  return STRINGS[state.uiLang];
}

/* ------------------------------------------------------------------ *
 * Storage helpers
 * ------------------------------------------------------------------ */
function loadJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// Strip pinyin tone marks + Arabic diacritics, lowercase, collapse spaces.
function normalize(str) {
  return (str || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // latin combining marks (tone marks)
    .replace(/[ً-ْٰـ]/g, "") // arabic harakat + tatweel
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function dedupeKey(e) {
  return normalize(e.arabic) + "||" + (e.chinese || "").trim();
}

function buildEntries() {
  const base = data.entries.map((e) => ({ ...e, source: "bank" }));
  const imported = loadJSON(LS.imported, []).map((e) => ({
    ...e,
    source: "imported",
  }));

  const seen = new Set(base.map(dedupeKey));
  const merged = [...base];
  for (const e of imported) {
    const k = dedupeKey(e);
    if (!seen.has(k)) {
      seen.add(k);
      merged.push(e);
    }
  }
  for (const e of merged) {
    e._hay = normalize(
      [e.arabic, e.chinese, e.english, e.pinyin, (e.tags || []).join(" ")].join(
        " "
      )
    );
  }
  return merged;
}

function availableCategories() {
  const counts = new Map();
  for (const e of state.entries)
    counts.set(e.category, (counts.get(e.category) || 0) + 1);
  return [...counts.keys()].sort(
    (a, b) => categoryOrder(a) - categoryOrder(b) || a.localeCompare(b)
  );
}
function availableTypes() {
  const order = ["word", "phrase", "question", "answer"];
  const present = new Set(state.entries.map((e) => e.type));
  return order.filter((t) => present.has(t));
}

/* ------------------------------------------------------------------ *
 * Filtering
 * ------------------------------------------------------------------ */
function filtered() {
  const q = normalize(state.query);
  const terms = q.length ? q.split(" ") : [];
  return state.entries.filter((e) => {
    if (state.favOnly && !state.favorites.has(e.id)) return false;
    if (state.activeCategories.size && !state.activeCategories.has(e.category))
      return false;
    if (state.activeTypes.size && !state.activeTypes.has(e.type)) return false;
    if (terms.length && !terms.every((t) => e._hay.includes(t))) return false;
    return true;
  });
}

/* ------------------------------------------------------------------ *
 * Rendering
 * ------------------------------------------------------------------ */
const els = {};

function renderChips() {
  const wrap = els.categoryChips;
  wrap.innerHTML = "";
  for (const cat of availableCategories()) {
    const btn = document.createElement("button");
    btn.className = "chip" + (state.activeCategories.has(cat) ? " active" : "");
    btn.setAttribute("aria-pressed", state.activeCategories.has(cat));
    btn.innerHTML = `<span class="chip-ico">${categoryIcon(cat)}</span>${categoryLabel(cat, state.uiLang)}`;
    btn.addEventListener("click", () => {
      toggleSet(state.activeCategories, cat);
      renderChips();
      renderResults();
    });
    wrap.appendChild(btn);
  }
}

function renderTypeFilter() {
  const wrap = els.typeFilter;
  wrap.innerHTML = "";
  for (const t of availableTypes()) {
    const btn = document.createElement("button");
    btn.className = "type-pill" + (state.activeTypes.has(t) ? " active" : "");
    btn.textContent = typeLabel(t, state.uiLang);
    btn.setAttribute("aria-pressed", state.activeTypes.has(t));
    btn.addEventListener("click", () => {
      toggleSet(state.activeTypes, t);
      renderTypeFilter();
      renderResults();
    });
    wrap.appendChild(btn);
  }
}

function toggleSet(set, value) {
  set.has(value) ? set.delete(value) : set.add(value);
}

function cardTemplate(e) {
  const fav = state.favorites.has(e.id);
  const s = S();
  const card = document.createElement("article");
  card.className = "card";
  card.dataset.id = e.id;
  const englishHtml = e.english
    ? `<div class="en" lang="en" dir="ltr">${escapeHtml(e.english)}</div>`
    : "";
  const speakEnBtn = e.english
    ? `<button class="icon-btn act-speak-en" title="${s.speakEn}" aria-label="${s.speakEn}">🔊<small>EN</small></button>`
    : "";
  // Only phrases this user added (stored locally) can be edited or deleted.
  const ownerBtns =
    e.source === "imported"
      ? `<button class="icon-btn act-edit" title="${s.edit}" aria-label="${s.edit}">✏️</button>
      <button class="icon-btn act-delete" title="${s.delete}" aria-label="${s.delete}">🗑️</button>`
      : "";
  card.innerHTML = `
    <button class="fav-corner act-fav ${fav ? "is-fav" : ""}" title="${s.favorite}" aria-label="${s.favorite}">${fav ? "⭐" : "☆"}</button>
    <div class="card-main">
      <div class="zh" lang="zh-CN" dir="ltr">${escapeHtml(e.chinese)}</div>
      <div class="py" lang="zh-Latn" dir="ltr">${escapeHtml(e.pinyin)}</div>
      <div class="ar" lang="ar" dir="rtl">${escapeHtml(e.arabic)}</div>
      ${englishHtml}
    </div>
    <div class="card-meta">
      <span class="tag-cat">${categoryIcon(e.category)} ${categoryLabel(e.category, state.uiLang)}</span>
      <span class="tag-type">${typeLabel(e.type, state.uiLang)}</span>
    </div>
    <div class="card-actions">
      <button class="icon-btn act-speak-zh" title="${s.speakZh}" aria-label="${s.speakZh}">🔊<small>中</small></button>
      <button class="icon-btn act-speak-ar" title="${s.speakAr}" aria-label="${s.speakAr}">🔊<small>ع</small></button>
      ${speakEnBtn}
      ${ownerBtns}
    </div>`;

  card.querySelector(".card-main").addEventListener("click", () => openBig(e));
  card.querySelector(".act-speak-zh").addEventListener("click", (ev) => {
    ev.stopPropagation();
    speak(e.chinese, "zh");
  });
  card.querySelector(".act-speak-ar").addEventListener("click", (ev) => {
    ev.stopPropagation();
    speak(e.arabic, "ar");
  });
  card.querySelector(".act-speak-en")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    speak(e.english, "en");
  });
  card.querySelector(".act-fav").addEventListener("click", (ev) => {
    ev.stopPropagation();
    toggleFav(e.id);
  });
  card.querySelector(".act-edit")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    openAdd(e);
  });
  card.querySelector(".act-delete")?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    deleteImported(e.id);
  });
  return card;
}

function renderResults() {
  const list = filtered();
  els.results.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (const e of list) frag.appendChild(cardTemplate(e));
  els.results.appendChild(frag);
  els.empty.hidden = list.length > 0;
  els.resultCount.textContent = `${list.length} / ${state.entries.length}`;
}

function escapeHtml(s) {
  return (s || "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

/* ------------------------------------------------------------------ *
 * Favorites / copy
 * ------------------------------------------------------------------ */
function toggleFav(id) {
  state.favorites.has(id) ? state.favorites.delete(id) : state.favorites.add(id);
  saveJSON(LS.favorites, [...state.favorites]);
  renderResults();
}

async function copyEntry(e, btn) {
  const text = [e.chinese, e.pinyin, e.arabic, e.english]
    .filter(Boolean)
    .join("\n");
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  flash(btn, "✓");
}
function flash(btn, mark) {
  const old = btn.innerHTML;
  btn.textContent = mark;
  btn.classList.add("flash");
  setTimeout(() => {
    btn.innerHTML = old;
    btn.classList.remove("flash");
  }, 900);
}

/* ------------------------------------------------------------------ *
 * Text-to-speech — Chinese (female) + Arabic
 * ------------------------------------------------------------------ */
let voicesCache = [];
function refreshVoices() {
  if ("speechSynthesis" in window) voicesCache = speechSynthesis.getVoices();
}
if ("speechSynthesis" in window) {
  refreshVoices();
  speechSynthesis.onvoiceschanged = refreshVoices;
}

// Score Chinese voices so we prefer a female Mandarin (zh-CN) voice.
function scoreZh(v) {
  if (!/^zh/i.test(v.lang)) return -Infinity;
  let s = 0;
  if (/zh[-_]CN/i.test(v.lang)) s += 6;
  else s += 1;
  // Known female Mandarin voice name fragments across platforms
  if (
    /(xiaoxiao|xiaoyi|xiaomeng|xiaohan|huihui|yaoyao|tingting|mei.?jia|sin.?ji|yating|yue|female|普通话|女)/i.test(
      v.name
    )
  )
    s += 10;
  // Known male voices to avoid
  if (/(kangkang|yunyang|yunxi|yunjian|yunye|male|男)/i.test(v.name)) s -= 10;
  // Strongly prefer offline voices: remote ones often play no audio (and break
  // the whole "works in China with no internet" point).
  if (v.localService) s += 12;
  return s;
}

function pickVoice(lang) {
  if (!voicesCache.length) refreshVoices();
  if (lang === "zh") {
    const zh = voicesCache
      .filter((v) => /^zh/i.test(v.lang))
      .sort((a, b) => scoreZh(b) - scoreZh(a));
    return zh[0] || null;
  }
  if (lang === "en") {
    const en = voicesCache
      .filter((v) => /^en/i.test(v.lang))
      .sort((a, b) => scoreEn(b) - scoreEn(a));
    return en[0] || null;
  }
  // Arabic
  return (
    voicesCache.find((v) => /ar[-_]SA/i.test(v.lang)) ||
    voicesCache.find((v) => /^ar/i.test(v.lang)) ||
    null
  );
}

// Prefer a female English voice (to match the Chinese voice), favouring offline.
function scoreEn(v) {
  if (!/^en/i.test(v.lang)) return -Infinity;
  let s = 0;
  if (/en[-_]US/i.test(v.lang)) s += 4;
  if (/(zira|aria|jenny|michelle|samantha|female|eva|susan|hazel|catherine)/i.test(v.name))
    s += 10;
  if (/(david|mark|george|james|guy|male|ryan)/i.test(v.name)) s -= 10;
  if (v.localService) s += 12;
  return s;
}

const LANG_CODE = { zh: "zh-CN", ar: "ar-SA", en: "en-US" };

let ttsHintShown = false;
function speak(text, lang) {
  if (!text) return;
  if (!("speechSynthesis" in window)) {
    alert(S().ttsUnsupported);
    return;
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(lang);
  u.lang = LANG_CODE[lang] || "en-US";
  if (voice) u.voice = voice;
  u.rate = lang === "zh" ? 0.85 : 0.9;
  u.pitch = 1;

  // Detect "fires events but plays no audio" — typical of remote voices that
  // can't reach the network. If that happens, tell the user (once) rather than
  // failing silently, so they know to use a phone / install an offline voice.
  let started = 0;
  const t0 = performance.now();
  u.onstart = () => (started = performance.now());
  u.onend = () => {
    const playedMs = started ? performance.now() - started : 0;
    const silent = text.length >= 2 && playedMs < 250;
    if (silent && voice && voice.localService === false && !ttsHintShown && lang !== "en") {
      ttsHintShown = true;
      toast(lang === "zh" ? S().ttsNoZh : S().ttsNoAr);
    }
  };

  speechSynthesis.speak(u);
  if (speechSynthesis.paused) speechSynthesis.resume();
}

/* ------------------------------------------------------------------ *
 * Big-display overlay
 * ------------------------------------------------------------------ */
function openBig(e) {
  const b = els.bigDisplay;
  b.querySelector(".big-chinese").textContent = e.chinese;
  b.querySelector(".big-pinyin").textContent = e.pinyin;
  b.querySelector(".big-arabic").textContent = e.arabic;
  const bigEn = b.querySelector(".big-english");
  bigEn.textContent = e.english || "";
  bigEn.hidden = !e.english;
  b.querySelector(".big-speak-zh").onclick = () => speak(e.chinese, "zh");
  b.querySelector(".big-speak-ar").onclick = () => speak(e.arabic, "ar");
  const bigSpeakEn = b.querySelector(".big-speak-en");
  bigSpeakEn.hidden = !e.english;
  bigSpeakEn.onclick = () => speak(e.english, "en");
  b.hidden = false;
  document.body.classList.add("no-scroll");
}
function closeBig() {
  els.bigDisplay.hidden = true;
  document.body.classList.remove("no-scroll");
}

/* ------------------------------------------------------------------ *
 * Add phrase (in-app, by any user — saved to local storage)
 * ------------------------------------------------------------------ */
function openAdd(editEntry = null) {
  const s = S();
  // When editing, `editEntry` is the phrase being changed; otherwise it's a
  // fresh add. Only user-added (imported) phrases are ever passed here to edit.
  state.editingId = editEntry ? editEntry.id : null;
  els.addTitle.textContent = editEntry ? s.editTitle : s.addTitle;

  // category options: every known/available category + "imported"
  const cats = new Set(["imported", ...availableCategories(), ...Object.keys(CATEGORY_META)]);
  els.fCategory.innerHTML = "";
  for (const c of [...cats]) {
    const o = document.createElement("option");
    o.value = c;
    o.textContent = `${categoryIcon(c)} ${categoryLabel(c, state.uiLang)}`;
    els.fCategory.appendChild(o);
  }
  els.fCategory.value = editEntry ? editEntry.category : "imported";

  els.fType.innerHTML = "";
  for (const t of ["word", "phrase", "question", "answer"]) {
    const o = document.createElement("option");
    o.value = t;
    o.textContent = typeLabel(t, state.uiLang);
    els.fType.appendChild(o);
  }
  els.fType.value = editEntry ? editEntry.type : "phrase";

  els.fArabic.value = editEntry ? editEntry.arabic : "";
  els.fChinese.value = editEntry ? editEntry.chinese : "";
  els.fEnglish.value = editEntry ? editEntry.english || "" : "";
  els.fPinyin.value = editEntry ? editEntry.pinyin || "" : "";
  els.fTags.value = editEntry ? (editEntry.tags || []).join(", ") : "";
  els.addModal.hidden = false;
  document.body.classList.add("no-scroll");
  els.fArabic.focus();
}
function closeAdd() {
  els.addModal.hidden = true;
  state.editingId = null;
  document.body.classList.remove("no-scroll");
}

function saveAdd() {
  const arabic = els.fArabic.value.trim();
  const chinese = els.fChinese.value.trim();
  if (!arabic || !chinese) {
    alert(S().needArZh);
    return;
  }
  const editingId = state.editingId;
  const entry = {
    id: editingId || `user-${Date.now()}-${Math.floor(Math.random() * 1e4)}`,
    category: els.fCategory.value || "imported",
    type: els.fType.value || "phrase",
    arabic,
    chinese,
    english: els.fEnglish.value.trim(),
    pinyin: els.fPinyin.value.trim(),
    tags: els.fTags.value
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
  };

  const existing = loadJSON(LS.imported, []);
  if (editingId) {
    // Replace the edited entry in place.
    const i = existing.findIndex((e) => e.id === editingId);
    if (i !== -1) existing[i] = entry;
    else existing.push(entry);
  } else {
    // New phrase — skip only if it duplicates something already present.
    const seen = new Set([
      ...data.entries.map(dedupeKey),
      ...existing.map(dedupeKey),
    ]);
    if (!seen.has(dedupeKey(entry))) existing.push(entry);
  }
  saveJSON(LS.imported, existing);

  state.entries = buildEntries();
  renderChips();
  renderTypeFilter();
  renderResults();
  closeAdd();
  toast(editingId ? S().updated : S().added);
}

function deleteImported(id) {
  if (!confirm(S().confirmDelete)) return;
  const existing = loadJSON(LS.imported, []).filter((e) => e.id !== id);
  saveJSON(LS.imported, existing);
  state.favorites.delete(id);
  saveJSON(LS.favorites, [...state.favorites]);
  state.entries = buildEntries();
  renderChips();
  renderTypeFilter();
  renderResults();
  toast(S().deleted);
}

/* ------------------------------------------------------------------ *
 * Export user additions (backup)
 * ------------------------------------------------------------------ */
function exportImported() {
  const imported = loadJSON(LS.imported, []);
  if (!imported.length) {
    alert(S().noExport);
    return;
  }
  const header = "type\tarabic\tchinese\tenglish\tpinyin\ttags";
  const lines = imported.map((e) =>
    [
      e.type,
      e.arabic,
      e.chinese,
      e.english || "",
      e.pinyin,
      (e.tags || []).join(","),
    ].join("\t")
  );
  const blob = new Blob([header + "\n" + lines.join("\n") + "\n"], {
    type: "text/tab-separated-values",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `phrasebook-additions-${new Date().toISOString().slice(0, 10)}.tsv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ *
 * Toast
 * ------------------------------------------------------------------ */
let toastTimer = null;
function toast(msg) {
  let t = document.getElementById("toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    t.className = "toast";
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1600);
}

/* ------------------------------------------------------------------ *
 * Live translator (Arabic / English / Chinese)
 * Uses an online translation endpoint; falls back to the local bank when
 * offline so it still helps for Arabic <-> Chinese.
 * ------------------------------------------------------------------ */
let trTimer = null;
let lastTr = { text: "", to: "ar" };

function fillTrLangs() {
  for (const sel of [els.trFrom, els.trTo]) {
    sel.innerHTML = "";
    for (const key of Object.keys(TR_LANGS)) {
      const o = document.createElement("option");
      o.value = key;
      o.textContent = TR_LANGS[key].name;
      sel.appendChild(o);
    }
  }
  if (state.uiLang === "zh") {
    els.trFrom.value = "zh";
    els.trTo.value = "ar";
  } else {
    els.trFrom.value = "ar";
    els.trTo.value = "zh";
  }
}

async function translateApi(text, from, to) {
  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx" +
    `&sl=${TR_LANGS[from].code}&tl=${TR_LANGS[to].code}&dt=t&dt=rm&q=${encodeURIComponent(text)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error("http " + r.status);
  const d = await r.json();
  let translated = "",
    romanTarget = "",
    romanSource = "";
  for (const seg of d[0] || []) {
    if (seg[0]) translated += seg[0];
    if (seg[2]) romanTarget += seg[2];
    if (seg[3]) romanSource += seg[3];
  }
  const roman = to === "zh" ? romanTarget : from === "zh" ? romanSource : "";
  return { translated, roman, bank: false };
}

function localLookup(text, from, to) {
  const field = (k) => (k === "ar" ? "arabic" : k === "zh" ? "chinese" : null);
  const ff = field(from);
  const tf = field(to);
  if (!ff || !tf) return null; // English isn't in the bank
  const n = normalize(text);
  if (!n) return null;
  const hit =
    state.entries.find((e) => normalize(e[ff]) === n) ||
    state.entries.find((e) => normalize(e[ff]).includes(n));
  if (!hit) return null;
  return {
    translated: hit[tf],
    roman: to === "zh" || from === "zh" ? hit.pinyin : "",
    bank: true,
  };
}

function showTr(out) {
  els.trOutput.hidden = false;
  els.trResult.textContent = out.translated || "";
  els.trResult.lang = LANG_CODE[els.trTo.value] || "";
  els.trResult.dir = els.trTo.value === "ar" ? "rtl" : "ltr";
  els.trRoman.textContent = out.roman || "";
  els.trRoman.hidden = !out.roman;
  els.trNote.textContent = out.bank ? S().trFromBank : "";
  els.trNote.hidden = !out.bank;
  lastTr = { text: out.translated || "", to: els.trTo.value };
}

async function doTranslate() {
  const text = els.trInput.value.trim();
  const from = els.trFrom.value;
  const to = els.trTo.value;
  if (!text) {
    els.trOutput.hidden = true;
    return;
  }
  if (from === to) {
    showTr({ translated: text, roman: "", bank: false });
    return;
  }
  els.trOutput.hidden = false;
  els.trResult.textContent = S().translating;
  els.trResult.dir = "auto";
  els.trRoman.hidden = true;
  els.trNote.hidden = true;
  try {
    showTr(await translateApi(text, from, to));
  } catch {
    const local = localLookup(text, from, to);
    if (local) showTr(local);
    else {
      els.trResult.textContent = S().trError;
      els.trRoman.hidden = true;
      els.trNote.hidden = true;
    }
  }
}

function scheduleTranslate() {
  clearTimeout(trTimer);
  trTimer = setTimeout(doTranslate, 500);
}

/* ------------------------------------------------------------------ *
 * Theme + UI language
 * ------------------------------------------------------------------ */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  els.themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
  saveJSON(LS.theme, theme);
}

function applyLang(lang) {
  state.uiLang = lang;
  saveJSON(LS.uiLang, lang);
  const s = S();
  document.documentElement.lang = s.htmlLang;
  document.documentElement.dir = s.dir;

  els.appTitle.textContent = s.title;
  els.trInput.placeholder = s.trInput;
  els.search.placeholder = s.searchPlaceholder;
  els.search.setAttribute("aria-label", s.searchPlaceholder);
  els.clearSearch.title = s.clearSearch;
  els.themeToggle.title = s.themeTitle;
  els.langToggle.textContent = s.langButton;
  els.langToggle.title = s.langButtonTitle;
  els.favLabel.textContent = s.favorites;
  els.exportLabel.textContent = s.export;
  els.emptyTitle.textContent = s.emptyTitle;
  els.emptyHint.textContent = s.emptyHint;
  els.addFab.title = s.add;

  // modal
  els.addTitle.textContent = s.addTitle;
  els.lblCategory.textContent = s.fCategory;
  els.lblType.textContent = s.fType;
  els.lblArabic.textContent = s.fArabic;
  els.lblChinese.textContent = s.fChinese;
  els.lblEnglish.textContent = s.fEnglish;
  els.lblPinyin.textContent = s.fPinyin;
  els.lblTags.textContent = s.fTags;
  els.addCancel.textContent = s.cancel;
  els.addSave.textContent = s.save;

  // big display buttons
  els.bigDisplay.querySelector(".big-speak-zh").textContent = s.listenZh;
  els.bigDisplay.querySelector(".big-speak-ar").textContent = s.listenAr;
  els.bigDisplay.querySelector(".big-speak-en").textContent = s.listenEn;

  renderChips();
  renderTypeFilter();
  renderResults();
}

/* ------------------------------------------------------------------ *
 * Init
 * ------------------------------------------------------------------ */
function init() {
  const $ = (id) => document.getElementById(id);
  Object.assign(els, {
    appTitle: $("app-title"),
    trFrom: $("tr-from"),
    trTo: $("tr-to"),
    trSwap: $("tr-swap"),
    trInput: $("tr-input"),
    trInputSpeak: $("tr-input-speak"),
    trOutput: $("tr-output"),
    trResult: $("tr-result"),
    trRoman: $("tr-roman"),
    trNote: $("tr-note"),
    trOutputSpeak: $("tr-output-speak"),
    trOutputCopy: $("tr-output-copy"),
    search: $("search"),
    clearSearch: $("clear-search"),
    categoryChips: $("category-chips"),
    typeFilter: $("type-filter"),
    results: $("results"),
    empty: $("empty"),
    emptyTitle: $("empty-title"),
    emptyHint: $("empty-hint"),
    resultCount: $("result-count"),
    favFilter: $("fav-filter"),
    favLabel: $("fav-label"),
    exportBtn: $("export-btn"),
    exportLabel: $("export-label"),
    themeToggle: $("theme-toggle"),
    langToggle: $("lang-toggle"),
    addFab: $("add-fab"),
    addModal: $("add-modal"),
    addTitle: $("add-title"),
    lblCategory: $("lbl-category"),
    lblType: $("lbl-type"),
    lblArabic: $("lbl-arabic"),
    lblChinese: $("lbl-chinese"),
    lblEnglish: $("lbl-english"),
    lblPinyin: $("lbl-pinyin"),
    lblTags: $("lbl-tags"),
    fCategory: $("f-category"),
    fType: $("f-type"),
    fArabic: $("f-arabic"),
    fChinese: $("f-chinese"),
    fEnglish: $("f-english"),
    fPinyin: $("f-pinyin"),
    fTags: $("f-tags"),
    addCancel: $("add-cancel"),
    addSave: $("add-save"),
    bigDisplay: $("big-display"),
  });

  state.entries = buildEntries();

  fillTrLangs();

  applyTheme(
    loadJSON(LS.theme, null) ||
      (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light")
  );
  applyLang(state.uiLang);

  // Translator events
  els.trInput.addEventListener("input", scheduleTranslate);
  els.trFrom.addEventListener("change", doTranslate);
  els.trTo.addEventListener("change", doTranslate);
  els.trSwap.addEventListener("click", () => {
    const a = els.trFrom.value;
    els.trFrom.value = els.trTo.value;
    els.trTo.value = a;
    doTranslate();
  });
  els.trInputSpeak.addEventListener("click", () =>
    speak(els.trInput.value.trim(), TR_LANGS[els.trFrom.value].speak)
  );
  els.trOutputSpeak.addEventListener("click", () =>
    speak(lastTr.text, TR_LANGS[els.trTo.value].speak)
  );
  els.trOutputCopy.addEventListener("click", async (e) => {
    if (!lastTr.text) return;
    try {
      await navigator.clipboard.writeText(lastTr.text);
    } catch {}
    flash(e.currentTarget, "✓");
  });

  els.search.addEventListener("input", (e) => {
    state.query = e.target.value;
    renderResults();
  });
  els.clearSearch.addEventListener("click", () => {
    state.query = "";
    els.search.value = "";
    els.search.focus();
    renderResults();
  });
  els.favFilter.addEventListener("click", () => {
    state.favOnly = !state.favOnly;
    els.favFilter.classList.toggle("active", state.favOnly);
    els.favFilter.setAttribute("aria-pressed", state.favOnly);
    renderResults();
  });
  els.themeToggle.addEventListener("click", () =>
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark")
  );
  els.langToggle.addEventListener("click", () =>
    applyLang(state.uiLang === "ar" ? "zh" : "ar")
  );
  els.exportBtn.addEventListener("click", exportImported);

  els.addFab.addEventListener("click", () => openAdd());
  els.addCancel.addEventListener("click", closeAdd);
  els.addSave.addEventListener("click", saveAdd);
  els.addModal.addEventListener("click", (e) => {
    if (e.target === els.addModal) closeAdd();
  });

  els.bigDisplay.querySelector(".big-close").addEventListener("click", closeBig);
  els.bigDisplay.addEventListener("click", (e) => {
    if (e.target === els.bigDisplay) closeBig();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeBig();
      closeAdd();
    }
  });
}

init();

/* ------------------------------------------------------------------ *
 * PWA service worker
 * ------------------------------------------------------------------ */
if ("serviceWorker" in navigator) {
  import("virtual:pwa-register").then(({ registerSW }) => {
    registerSW({ immediate: true });
  });
}
