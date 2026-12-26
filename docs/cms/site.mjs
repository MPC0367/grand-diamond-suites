// This website's part of the kit: where each text is kept, what is locked and why, and how new words reach every page.
//
// The pages in en/ and th/ are made by tools/build.mjs in the repository above this folder, out of src/. It needs nothing
// installed and nothing private, so GitHub makes the same pages, byte for byte. It writes the name of every wording on the page
// (data-i18n="suites.h1"), and here the texts are read off the pages by those names. The code is never rewritten: new words are
// kept in cms/texts.json beside what the source said when they were typed, and the build lays them over the source each time, by
// hand too (src/lib/texts.mjs). The two languages are two pages. The kit (cms/kit/) is the same for every website.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attr, classes, decode, parse, walk } from './kit/html.mjs';
import { KEYED, TAGS_INSIDE, keyed, noTags, splice } from './kit/keyed.mjs';
import { byHand, keepWords, readWords, saveWords, tidyWords } from './kit/overlay.mjs';
import { limitOf } from './kit/words.mjs';
import { OPEN } from './open.mjs';

export const BASE = '/grand-diamond-suites/', WORDS = 'cms/texts.json', LANGS = ['en', 'th'];
const REPO = fileURLToPath(new URL('../..', import.meta.url));
const NOTE = 'Words typed in SPINE, laid over the wording of src/content each time the pages are made; "was" is what the source said when they were typed, so change the source and the source wins again. Written by cms/, not by hand.';
const read = (root, f) => readFileSync(path.join(root, f), 'utf8');
const longest = (w) => Math.max(0, ...Object.values(w).map((x) => [...x].length));

// ---------------------------------------------------------------- where a text is, in words
/** [page, name in the keys, part of SPINE's Texts, name for a person], in the order SPINE shows them */
export const PAGES = [
  ['', 'home', 'Home', 'Home page'], ['suites/', 'suites', 'Stay', 'Suites page'], ['suites/junior-suite/', 'junior-suite', 'Stay', 'Junior Suite page'], ['suites/luxury-suite/', 'luxury-suite', 'Stay', 'Luxury Suite page'],
  ['suites/family-suite/', 'family-suite', 'Stay', 'Family Suite page'], ['suites/deluxe-suite/', 'deluxe-suite', 'Stay', 'Deluxe Suite page'], ['suites/executive-suite/', 'executive-suite', 'Stay', 'Executive Suite page'],
  ['suites/penthouse-suite/', 'penthouse-suite', 'Stay', 'Penthouse Suite page'], ['suites/compare/', 'compare', 'Stay', 'Compare page'], ['dining/', 'dining', 'Dining', 'Dining page'], ['facilities/', 'facilities', 'Facilities', 'Facilities page'],
  ['location/', 'location', 'Nearby', 'Location page'], ['gallery/', 'gallery', 'Gallery', 'Gallery page'], ['offers/', 'offers', 'Offers', 'Rates and offers page'], ['contact/', 'contact', 'Contact & FAQs', 'Contact page'],
  ['faq/', 'faq', 'Contact & FAQs', 'Questions page'], ['privacy/', 'privacy', 'Other pages', 'Privacy page'], ['booking-terms/', 'booking-terms', 'Other pages', 'How booking works page'],
];
/** where a key belongs: [its beginning, part, section]. Everything else belongs to the page it is first seen on. */
const SECTIONS = [
  [/^home\.hero\./, 'Home', 'Opening'], [/^home\.hub\./, 'Home', 'Cards on a phone'], [/^home\.reasons\./, 'Home', 'Three reasons'], [/^home\.finder\./, 'Home', 'Suites'], [/^home\.band\./, 'Home', 'The wide photograph'],
  [/^home\.address\./, 'Home', 'Location'], [/^home\.ploy\./, 'Home', 'Restaurant'], [/^home\.facilities\./, 'Home', 'Facilities'], [/^home\.gallery\./, 'Home', 'Gallery'], [/^home\.essentials\./, 'Home', 'Before you book'],
  [/^(home\.closing|closing)\./, 'Shared', 'The invitation at the end of a page'], [/^concept\./, 'Shared', 'About this website'], [/^before\./, 'Stay', 'Before you book'], [/^suite\./, 'Stay', 'Every suite’s own page'],
  [/^routes\./, 'Nearby', 'From the airports'], [/^taxi\./, 'Nearby', 'Card for the taxi driver'], [/^faq\.list\./, 'Contact & FAQs', 'Questions and answers'],
];
/** Every text of a page with its place (kit/keyed.mjs), and the words a heading begins with before its accent (data-i18n-first). */
function textsOf(html) {
  const tree = parse(html), out = keyed(html, KEYED, tree);
  for (const el of walk(tree)) {
    const key = el.name && attr(el, 'data-i18n-first'), t = el.children?.[0];
    if (key && typeof t?.text === 'string' && t.text.trim()) out.push({ key, kind: 'text', el, start: t.start, end: t.start + t.text.trimEnd().length, words: decode(t.text.trimEnd()), plain: true, first: true });
  }
  return out.sort((a, b) => a.start - b.start);
}
/** The home page is shorter on a phone: a part of it shows on one kind of screen only (assets/css/site.css). */
function screenOf(el) {
  for (let p = el; p; p = p.parent) { const c = classes(p); if (c.includes('only-wide')) return ', on a computer and not on a phone'; if (c.includes('hub')) return ', on a phone and not on a computer'; }
  return '';
}
/** One word for each kind of text, as SPINE names them. */
function labelOf({ kind, el }) {
  if (kind === 'aria') return 'Read aloud by screen readers';
  const h = (x) => /^(h[1-6]|summary|caption)$/.test(x.name);
  if (h(el) || (el.parent && h(el.parent))) return 'Heading';
  if (el.name === 'p' || el.name === 'dd') return classes(el).some((c) => c === 'eyebrow' || c === 'label') ? 'Words' : 'Paragraph';
  return el.name === 'li' ? 'List item' : 'Words';
}

// ---------------------------------------------------------------- what SPINE shows and does not change, and why
const FACT = 'This says something about the hotel. It changes only on the hotel’s own word, and O2 changes it in every place at once.';
const SOURCE = 'This says where a detail or a photograph comes from, so O2 changes it.';
const UNSETTLED = 'This stands over points the hotel has not published, or that need its answer, so O2 changes it together with them.';
const WHO = 'This says who a visitor reaches here: the hotel itself, not O2. So O2 changes it.';
const BOOKING = 'Booking happens on the hotel’s own page, and this explains how, so O2 changes it.';
const PRICE = 'This is about rates and offers. They stand on the hotel’s own booking page, so O2 changes it.';
const NEAR = 'This is about a place, a distance or a way to get there, so O2 checks and changes it.';
const SENDS = 'This tells a visitor what happens to a message, and this website sends nothing, so O2 changes it together with the form.';
const CARE = 'This is about access or allergies. Somebody may rely on it, so O2 changes it.';
const SAME = 'The same words stand in the menu, on a link or on a button, so O2 changes them together.';
const HEARD = 'Only screen readers say this, so the preview cannot show it. O2 changes it.';
const WORKS = 'This explains how something on the page works, so O2 changes it together with that.';
const LEGAL = 'This page says what the website does with a visitor’s details and with a booking, so O2 changes it.';
const CONCEPT = 'This says that the website is an unofficial concept by O2 and not the hotel’s own. It stays on every page.';
const CREDIT = 'O2’s credit is the same on every website O2 builds.';
const MACHINE = 'Search engines and shared links read this, together with the words that say this is an unofficial concept, so O2 changes it.';
const UNREAD = 'These words are new, and O2 has not read them for SPINE yet. O2 opens the text after that.';
/** The first line that matches counts. */
const LOCKED = [
  [/^seo\./, MACHINE], [/^concept\.credit$/, CREDIT], [/^(concept\.|faq\.list\.this-site\.)/, CONCEPT], [/^(privacy|terms)\./, LEGAL],
  [/^home\.hero\.|^home\.closing\.title/, FACT], [/^(suite\.knowHead|dining\.practicalHead)$/, UNSETTLED], [/^contact\.(h1|directHead)$/, WHO],
  [/^home\.reasons\.heading$|^dining\.knowHead$|^compare\.(caption|view)$|^faq\.jump$|^gallery\.filterLabel$|^suites\.allHead$/, HEARD],
  [/\.eyebrow$|^home\.hub\.cards\.\d+\.name$|^gallery\.filters\.|^faq\.groups\.|^suite\.(next|prev|size)$|^contact\.(lineLabel|socialLabel|intents\.\w+)$|^(home\.finder\.title|compare\.h1)$/, SAME], [/^compare\.(feature|scrollHint)$/, WORKS],
  [/^offers\.|^home\.hub\.rates\./, PRICE], [/^(dining\.diet|location\.access|faq\.list\.accessibility)/, CARE],
  [/^(home\.address|location|routes|taxi)\.|^home\.hub\.cards\.0\.|^faq\.list\.airport\./, NEAR],
  [/^contact\.(compose|ready|not|send|long|message|party|nojs)/, SENDS],
  [/^(home\.closing|closing)\.|^suite\.asideHead$|^compare\.ctaNote$|^before\.terms|^faq\.list\.(where-book|what-carries|long-or-large|cancellation|deposit)\./, BOOKING],
  [/^(home\.gallery|gallery|home\.essentials|compare|faq|facilities)\.lead$|^suite\.(photosHead|photosNote|listedHead)$|^suites\.lookLead$|^compare\.(legend|sizeNote)|^dining\.practicalNote$|^faq\.more$|^before\.source$/, SOURCE],
  [/^(home|suites|suite|dining|facilities|contact|before|faq)\./, FACT],
];
/** Why SPINE does not change this text, or null: it is open when these very words were read (open.mjs). own: what the source says. */
function lockOf(key, own) {
  const r = OPEN[key];
  if (r) return own.en === r[0] && own.th === r[1] ? null : UNREAD;
  return LOCKED.find(([re]) => re.test(key))?.[1] ?? UNREAD;
}

// ---------------------------------------------------------------- what an open text may not become
// (the kit looks for each in the words as they were typed and as they are read)
const never = (re, say) => ({ re, say });
const FACTS_HERE = 'an open text of this website says nothing about the hotel that the hotel has not confirmed. Ask O2';
export const NEVER = [
  { re: /[·—–]/, say: 'this website never uses that mark. A comma or a full stop does' }, { re: /\p{Co}/u, say: 'that mark does not show on most phones' },
  never(/\p{N}/u, 'a figure is a fact. O2 changes sizes, numbers, times and prices'),
  never(/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|dozens?|twice|double)\b|(สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ร้อย|พัน|หมื่น)+ ?(ห้อง|แบบ|เตียง|ดาว|ชั้น|นาที|เมตร|กิโล|ตาราง|คืน|คน|ท่าน|แห่ง|สถานี|ปี)/i, 'a number in words is a fact too, and O2 changes it'),
  never(/\b(minutes?|metres?|meters?|kilomet\w+|kms?|square|walking distance)\b|นาที|เมตร|เดินถึง/i, 'O2 changes sizes, distances and times'),
  never(/[%฿$€£¥]|\bper ?cent\b|\b(baht|thb|usd|prices?|priced|pricing|rate[ds]?|ratings?|costs?|charge[ds]?|fees?|gratis|deposits?|sales?|save[ds]?|savings?)\b|บาท|เปอร์เซ็นต์|ร้อยละ|ราคา|เรต|ค่าใช้จ่าย|ค่าธรรมเนียม|เสียเงิน|มัดจำ|คืนละ|ถูกกว่า/i, 'O2 changes prices, and what is said about them'),
  never(/\b(free|complimentary|cheap\w*|discount\w*|offer\w*|deals?|promo\w*|refund\w*|cancel\w*|guarantee\w*|includ\w*|inclusive)\b|ฟรี|ส่วนลด|โปรโมชั|ข้อเสนอ|อภินันท|แถม|รวมอาหาร|คืนเงิน|ยกเลิก|รับประกัน|การันตี/i, FACTS_HERE),
  never(/\b(official\w*|award\w*|certif\w*|accredit\w*|verif\w*|confirm\w*|stars?|best|finest|largest|biggest|closest|nearest|newest|highest|lowest|tallest|greatest|leading|favou?rites?|popular|number one)\b|[★☆✩✪✭✮✯⭐🌟]|ทางการ|รางวัล|รับรอง|ยืนยัน|ระดับ ?\S* ?ดาว|ที่สุด|อันดับหนึ่ง|ยอดเยี่ยม|ยอดนิยม|ดีเยี่ยม/iu, FACTS_HERE),
  never(/\b((web[ -]?)?sites?|(web|home)[ -]?pages?)\b|เว็บ|เว็ป|โฮมเพจ/i, 'the line on every page says whose website this is, and no other text does'),
  never(/\b(we|our|ours|us|my|welcome)\b|เรา(?!ะ)|ยินดีต้อนรับ|ขอเชิญ/i, 'this website never speaks as the hotel'),
  // "before you book" is no call to book; "book here" is one, and so is "จองที่นี่"
  never(/(?<!\byou )\b(book|reserve)\b|\b(book|reserv)\w* (now|here|today|online|direct\w*)\b|\bpay\w*\b|จองได้|จอง\S{0,12}?(เลย|ตอนนี้|ทันที|ที่นี่|วันนี้|ออนไลน์|โดยตรง)|ชำระเงิน|(?<!จับ)จ่าย/i, 'nothing is booked or paid for on this website'),
  never(/\b(send|submit|messages?)\b|ส่ง(ข้อความ|คำถาม|คำขอ|อีเมล)/i, 'this website sends nothing'),
  never(/https?:|www\.|@|\.(com|net|org|co|th)\b/i, 'O2 changes addresses, numbers and links'),
  // measured on the pages: a word of 13 letters fits the largest heading at 360 wide and the narrow column at 1200
  never(/[\p{Script=Latin}\p{M}'’]{14,}/u, 'that word is too long for a phone'),
];

// ---------------------------------------------------------------- the website for the kit
/** The head's own words of a page: its title without what the website adds to every title, and its description. */
function headTexts(html) {
  const t = decode(/<title>([^<]*)/.exec(html)?.[1] ?? ''), d = decode(/<meta name="description" content="([^"]*)/.exec(html)?.[1] ?? '');
  return { title: t.split(' | ')[0], description: d };
}

export const site = {
  name: 'grand-diamond', schema: 'grand-diamond.content/1',
  // where a visitor finds it, with a slash at the end: a publication counts as done once this address serves it
  url: `https://mpc0367.github.io${BASE}`,
  forbid: NEVER,

  /** every page there is, the ones in PAGES first */
  files(root) {
    const out = [];
    (function rec(dir) { for (const f of readdirSync(path.join(root, dir)).sort()) { const p = `${dir}/${f}`; if (statSync(path.join(root, p)).isDirectory()) rec(p); else if (f.endsWith('.html')) out.push(p); } })('en');
    const at = (p) => { const i = PAGES.findIndex(([x]) => p === `en/${x}index.html`); return i < 0 ? 99 : i; };
    out.sort((a, b) => at(a) - at(b) || a.localeCompare(b));
    return [...out, ...out.map((f) => f.replace(/^en/, 'th')), 'index.html', '404.html'];
  },

  /** The pages as their own builder makes them today: the kit asks for it before every publication. */
  build(root) { const was = this.pages(root); this.make(root); this.unbuilt(root, was); },
  pages(root) { return new Map(this.files(root).filter((f) => existsSync(path.join(root, f))).map((f) => [f, read(root, f)])); },
  /** Where that changes a page already, src/ was pushed without a build. SPINE's words go on all the same, and that change with
   *  them: the run's page on GitHub names the pages, so that somebody looks. */
  unbuilt(root, was) {
    const now = this.pages(root), other = [...new Set([...was.keys(), ...now.keys()])].filter((f) => was.get(f) !== now.get(f)).map((f) => 'docs/' + f);
    if (other.length) console.log(`::warning title=src was changed and the pages were not made again::The pages are made out of src, so that change goes on the website together with SPINE's words. Look at ${other.slice(0, 8).join(', ')}${other.length > 8 ? ` and ${other.length - 8} more` : ''}`);
  },
  /** The website's own builder, into this folder. What it says when it stops is said here too, without a computer's own paths. */
  make(root) {
    try { execFileSync(process.execPath, [path.join(REPO, 'tools', 'build.mjs')], { cwd: REPO, env: { ...process.env, SITE_OUT: root }, stdio: ['ignore', 'ignore', 'pipe'], timeout: 120000 }); }
    catch (e) { const said = String(e.stderr ?? '').split('\n').filter((l) => /^\s*x |Error: /.test(l)).map((l) => l.trim().replace(/^x /, '')); throw new Error((said.join('; ') || 'tools/build.mjs stopped').replaceAll(REPO, '')); }
  },

  /** The website as it is: every text with its words now. places: every wording a text has anywhere. own: what the source says,
   *  SPINE's words not counted: a text's room to grow and whether it is open are decided by that, so no publication changes them. */
  read(root) {
    const files = this.files(root), source = Object.fromEntries([...files, 'assets/js/site.js', 'assets/css/site.css'].map((f) => [f, read(root, f)]));
    const en = files.filter((f) => f.startsWith('en/')), pageOf = (f) => { const at = f.slice(3, -10); return PAGES.find(([p]) => p === at) ?? [at, at.replace(/[^A-Za-z0-9]+/g, '-').replace(/-$/, ''), 'Other pages', at]; };
    const fields = [], content = {}, places = new Map(), own = new Map(), words = readWords(path.join(root, WORDS)), seen = new Map(), tagged = new Set();
    for (const f of en) for (const l of LANGS) for (const u of textsOf(source[f.replace(/^en/, l)])) {
      if (!places.has(u.key)) places.set(u.key, { en: new Set(), th: new Set() });
      places.get(u.key)[l].add(u.plain ? u.words : noTags(u.words));
      if (!u.plain) tagged.add(u.key);
      const s = seen.get(u.key) ?? seen.set(u.key, { on: new Set(), u }).get(u.key);
      s.on.add(f);
    }
    const add = (key, meta, now) => {
      content[key] = now;
      const mine = Object.fromEntries(Object.entries(now).map(([l, w]) => [l, byHand(words, key, l, w)])), lock = lockOf(key, mine);
      own.set(key, mine);
      fields.push({ key, kind: 'text', type: 'line', langs: LANGS, ...meta, maxLen: Math.max(OPEN[key]?.[2] ?? limitOf(...Object.values(mine)), longest(mine), longest(now)), required: true, ...(lock ? { editable: false, protectReason: lock } : {}) });
    };
    for (const [key, { on, u }] of seen) {
      const p = places.get(key);
      if (!p.en.size || !p.th.size) continue;   // one language writes it into a longer line: it cannot be changed in both
      const [f] = on, [at, , tab, where] = pageOf(f), sec = SECTIONS.find(([re]) => re.test(key)), paths = { en: `${BASE}en/${at}`, th: `${BASE}th/${at}` };
      const all = on.size === en.length ? 'Every page' : key.startsWith('suite.') ? 'Every suite’s page' : on.size > 1 ? `${where} and ${on.size - 1} more` : where;
      let id = u.el; while (id && !attr(id, 'id')) id = id.parent?.name === '#root' ? null : id.parent;
      add(key, { type: u.kind === 'aria' ? 'alt' : 'line', tab: sec?.[1] ?? tab, section: sec?.[2] ?? where, where: u.first ? `${all}, the beginning of the heading. Its end is the next text` : key.endsWith('.accent') ? `${all}, the end of the heading, in the accent colour` : on.size === 1 ? all + screenOf(u.el) : all, label: labelOf(u), link: `${paths.en}${id ? `#${attr(id, 'id')}` : ''}`, paths }, { en: [...p.en][0], th: [...p.th][0] });
    }
    for (const f of en) {
      const [at, id, , where] = pageOf(f), e = headTexts(source[f]), t = headTexts(source[f.replace(/^en/, 'th')]), paths = { en: `${BASE}en/${at}`, th: `${BASE}th/${at}` };
      for (const [type, label] of [['title', 'Title in search results'], ['description', 'Description in search results']]) add(`seo.${id}.${type}`, { kind: 'seo', tab: 'SEO', section: where, type, label, where, link: paths.en, paths }, { en: e[type], th: t[type] });
    }
    // a text with something else inside (an accent, a link) is shown as it is read, and stays locked; every other one goes on
    for (const f of fields) if (f.editable !== false && tagged.has(f.key)) Object.assign(f, { editable: false, protectReason: TAGS_INSIDE });
    // one name says one thing: where the pages do not agree, SPINE shows the text and does not change it
    for (const f of fields) if (f.editable !== false && LANGS.some((l) => places.get(f.key)[l].size > 1)) Object.assign(f, { editable: false, protectReason: 'The pages do not all say the same thing here, so O2 changes it.' });
    return { pages: en.map((f) => ({ id: pageOf(f)[1], en: f, th: f.replace(/^en/, 'th') })), files: Object.keys(source), source, fields, content, facts: {}, places, own };
  },

  /** Put new words over what the source says, and make every page again. was: what read() gave before. */
  write(root, words, pictures, was = this.read(root)) {
    const file = path.join(root, WORDS), kept = readWords(file);
    for (const key of words.keys()) { delete kept.texts[key]; delete kept.typed[key]; }
    saveWords(file, kept, NOTE);
    this.make(root);
    const laid = keepWords(kept, words, was.own, this.read(root).places);
    saveWords(file, kept, NOTE);
    if (laid) this.make(root);
  },
  /** After somebody changed the website by hand: SPINE's words whose sentence was changed go. */
  tidy(root) {
    const was = this.pages(root), t = tidyWords(root, { build: (r) => this.make(r), read: (r) => this.read(r) }, path.join(root, WORDS), NOTE);
    if (!t.moved.length) this.unbuilt(root, was);   // SPINE's words that went with their sentence change a page too, and rightly
    return t;
  },

  /** A page with the words of its open texts taken out. Everything else must stay as it stands, words too. */
  shape(root, file, src) { return file.endsWith('.html') ? splice(src, textsOf(src).filter((u) => u.key in OPEN).map((u) => [u.start, u.end, ''])) : src; },
  pictureProblem: () => 'photographs of this website are not changed in SPINE',
};
