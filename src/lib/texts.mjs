/* The page wording by name, for SPINE's text editor (docs/cms/README.md says how that works).

   Every wording of src/content has a name that is its own place: "home.finder.lead" is home.finder.lead of
   src/content/home.mjs. The build does two things with the names:

   - layWords() puts the words typed in SPINE (docs/cms/texts.json) over the wording before a page is made. Nothing
     in src/ is rewritten. A word from SPINE counts only while the source still says what it said when the word was
     typed ("was"): change the sentence here and your sentence wins.
   - markPage() writes each name on the element that shows the wording (data-i18n="home.finder.lead"), so that SPINE
     finds it. An attribute, never an element more: nothing on the page can move, and the build proves on every page
     that the attributes are the only difference.

   An open heading with an accent ("Find your <em>space.</em>") is two texts: suites.h1, the words the heading
   begins with (data-i18n-first), and suites.h1.accent. A locked one carries one name.

   Not named, and so never in SPINE: the hotel's own data (src/data), menus, buttons, forms and messages. */
import { e } from "./html.mjs";
import { OPEN } from "../../docs/cms/open.mjs";
import { ui } from "../i18n/ui.mjs";
import { home } from "../content/home.mjs";
import { faq, faqGroups } from "../content/faq.mjs";
import { routes, routesMeta } from "../content/routes.mjs";
import {
  suitesPage, suitePage, comparePage, diningPage, facilitiesPage, locationPage, galleryPage, offersPage, contactPage, faqPage,
  privacyPage, termsPage, closings, essentialsBlock, taxiCardText,
} from "../content/pages.mjs";

const WORDING = {
  home, suites: suitesPage, suite: suitePage, compare: comparePage, dining: diningPage, facilities: facilitiesPage, location: locationPage,
  routes: { list: routes, meta: routesMeta }, gallery: galleryPage, offers: offersPage, contact: contactPage, faq: { ...faqPage, groups: faqGroups, list: faq },
  privacy: privacyPage, terms: termsPage, closing: closings, before: essentialsBlock, taxi: taxiCardText,
  concept: { strip: ui.conceptStrip, copy: ui.conceptCopy, credit: ui.o2Label },
};
/* a template looks at these words itself (is it a number?), so they carry no mark */
const LOOKED_AT = /^home\.reasons\.items\.\d+\.key$/;

const isText = (o) => o && (typeof o.en === "string" || Array.isArray(o.en)) && "th" in o;
/** The wording object itself -> its name. */
export const nameOf = new Map();
(function walk(o, name) {
  if (!o || typeof o !== "object") return;
  if (isText(o)) { if (!LOOKED_AT.test(name)) nameOf.set(o, name); return; }
  for (const [k, v] of Object.entries(o)) walk(v, [name, Array.isArray(o) ? v?.id ?? k : k].filter(Boolean).join("."));
})(WORDING, "");
const byName = new Map([...nameOf].map(([o, name]) => [name, o]));

/* "Find your <em>space.</em>": the first words, what stands between, the accent */
const ACCENT = /^([^<]*?)(\s*(?:<br>)?\s*)<em>([^<]*)<\/em>$/;
const plain = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/* ---------- SPINE's words ---------- */

/** texts: { "<name>": { "en": { "was": "...", "now": "..." }, "th": {...} } } */
export function layWords(texts) {
  for (const [key, langs] of Object.entries(texts)) {
    const accent = key.endsWith(".accent"), o = byName.get(accent ? key.slice(0, -7) : key);
    if (!o) continue;
    for (const [lang, { was, now }] of Object.entries(langs)) {
      const said = o[lang], parts = typeof said === "string" ? ACCENT.exec(said) : null;
      if (parts) {
        /* this wording is HTML already (it carries its accent), so the new words are escaped here */
        if (plain(parts[accent ? 3 : 1]) !== was) continue;
        o[lang] = accent ? `${parts[1]}${parts[2]}<em>${e(now)}</em>` : `${e(now)}${parts[2]}<em>${parts[3]}</em>`;
      } else if (!accent && said === was) o[lang] = now;
    }
  }
}

/* ---------- the marks ---------- */

/* three characters no wording uses: name, words, end */
const A = "\uE000", B = "\uE001", Z = "\uE002";
const wrap = (name, s) => A + name + B + s + Z;
/** The words of a wording with its name beside them; markPage() turns that into a mark. */
export function named(o, words) {
  const name = nameOf.get(o);
  if (!name) return words;
  return Array.isArray(words) ? words.map((s, i) => wrap(`${name}.${i}`, s)) : wrap(name, words);
}

/* the words of these belong to what they do */
const WORKS = new Set(["a", "button", "option", "label", "legend", "title"]);
/** `marked` is a page made with named() words, `page` the same page without. The page with its marks, or an error when anything
    else differs. */
export function markPage(marked, page, where) {
  const out = marked
    /* an element that holds one wording and nothing else */
    .replace(/<([a-z][a-z0-9]*)\b([^>]*)>\uE000([^\uE001]*)\uE001([^\uE002]*)\uE002<\/\1>/g, (all, tag, attrs, name, words) => {
      if (WORKS.has(tag)) return all;
      if (!words.includes("<")) return `<${tag}${attrs} data-i18n="${name}">${words}</${tag}>`;
      const m = ACCENT.exec(words);
      if (m && !(name in OPEN)) return `<${tag}${attrs} data-i18n="${name}">${words}</${tag}>`;
      return m ? `<${tag}${attrs} data-i18n-first="${name}">${m[1]}${m[2]}<em data-i18n="${name}.accent">${m[3]}</em></${tag}>` : all;
    })
    /* a name that is only read aloud */
    .replace(/ aria-label="\uE000([^\uE001]*)\uE001([^"\uE002]*)\uE002"/g, ' aria-label="$2" data-i18n-aria="$1"')
    .replace(/\uE000[^\uE001]*\uE001|\uE002/g, "");
  const bare = out.replace(/ data-i18n(?:-aria|-first)?="[^"]*"/g, "");
  if (bare !== page) throw new Error(`${where}: the marks for SPINE changed more than marks. A template looks at the words of a wording itself; add its name to LOOKED_AT in src/lib/texts.mjs`);
  return out;
}
