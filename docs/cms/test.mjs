// node docs/cms/test.mjs: the kit's checks (cms/kit/test-site.mjs, test-overlay.mjs) on copies of docs/, and this website's own.
// 1/3, 2/3, 3/3: a third of them, so the parts can run side by side. They run on GitHub after every change by hand, whatever was
// typed in SPINE before, so none of them expects today's words.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { publish, snapshot } from './kit/publish.mjs';
import { writeAll } from './kit/store.mjs';
import { testOverlay } from './kit/test-overlay.mjs';
import { check, copyOf, pagesOf, pub, sameFiles, testSite } from './kit/test-site.mjs';
import { checkWords } from './kit/words.mjs';
import { OPEN } from './open.mjs';
import { LANGS, WORDS, site } from './site.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url))), REPO = path.dirname(ROOT);
// the kit's made-up words hold figures and a per cent sign, which this website refuses: for them its rules about words are off
testSite(ROOT, { ...site, forbid: [] });
testOverlay();

const r = site.read(ROOT), open = r.fields.filter((f) => f.editable !== false), locked = r.fields.filter((f) => f.editable === false);
const using = (say, fn) => check(say, () => { const dir = copyOf(ROOT); try { fn(dir, (f) => readFileSync(path.join(dir, f), 'utf8')); } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } });
const go = (dir, changes, s = site) => { const x = publish(dir, s, pub(changes)); assert.equal(x.status, 'built', JSON.stringify(x)); return x; };
/** ordinary words, another pair for every text: no figures in them */
const letters = (n) => (n < 26 ? '' : letters(Math.floor(n / 26) - 1)) + String.fromCharCode(97 + (n % 26));
const said = (f, i) => ({ en: `Word ${letters(i)} & “more”`, th: `คำ${[...letters(i)].map((c) => String.fromCodePoint(0xe01 + c.charCodeAt(0) - 97)).join('')} & 'อีก'` });

check('an open text is one whose very words were read, and the website’s own rules take them', () => {
  assert.ok(open.length, 'something can be changed');
  for (const f of open) {
    assert.deepEqual(r.own.get(f.key), { en: OPEN[f.key]?.[0], th: OPEN[f.key]?.[1] }, f.key);
    for (const l of LANGS) assert.equal(checkWords(f, l, r.own.get(f.key)[l], site), null, `${f.key} (${l})`);
  }
  for (const f of locked) assert.ok(f.protectReason.length > 20, f.key);
});
check('what names a thing of the hotel, a place, a source or who answers is closed, with its own reason', () => {
  for (const [key, why] of [['facilities.business', /about the hotel/], ['facilities.meetingsHead', /about the hotel/], ['facilities.leisure', /about the hotel/], ['facilities.directoryHead', /about the hotel/], ['home.address.title', /a place/], ['location.h1', /a place/], ['location.arriveHead', /a way to get there/], ['location.exploreHead', /a place/], ['location.airportsHead', /a way to get there/], ['taxi.label', /a way to get there/],
    ['suite.photosHead', /photograph comes from/], ['suite.knowHead', /has not published/], ['dining.practicalHead', /has not published/], ['contact.h1', /not O2/], ['contact.directHead', /not O2/], ['home.finder.title', /on a link/], ['compare.h1', /on a link/]]) {
    const f = r.fields.find((x) => x.key === key), say = `${key} is closed on purpose. If O2 decides to open it, take it out of this list too`;
    if (f) assert.match(f.protectReason ?? 'open', why, say);   // a heading taken off the pages is no fault
    assert.ok(!r.fields.some((x) => x.key === `${key}.accent`), say);
  }
});
check('no open heading has the words of a link to its page, in either language', () => {
  const plain = (x) => x.replace(/<svg[\s\S]*?<\/svg>|<[^>]+>|[\u2060\u200b]/g, '').replace(/\s+/g, ' ').trim().replace(/[.?]$/, '').toLowerCase();
  const whole = (key, l) => plain([key, key + '.accent'].filter((k) => r.own.has(k)).map((k) => r.own.get(k)[l]).join(l === 'en' ? ' ' : ''));
  for (const p of r.files) if (/^(en|th)\//.test(p)) for (const [, href, words] of r.source[p].matchAll(/<a\b[^>]*?href="([^":]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const to = path.posix.join(path.posix.dirname(p), href.split(/[?#]/)[0], 'index.html');
    for (const f of open) if (!f.key.endsWith('.accent') && r.source[to]?.includes(`"${f.key}"`)) assert.notEqual(plain(words), whole(f.key, p.slice(0, 2)), `${f.key} is what a link on ${p} says`);
  }
});
check('where a text stands is said for whoever types: the two halves of a heading, and what shows on one kind of screen only', () => {
  const where = (key) => r.fields.find((x) => x.key === key)?.where;
  for (const f of open) if (f.key.endsWith('.accent')) { assert.match(f.where, /the end of the heading/); assert.match(where(f.key.slice(0, -7)), /the beginning of the heading\. Its end is the next text$/); assert.equal(r.fields[r.fields.indexOf(f) - 1].key, f.key.slice(0, -7), 'the next text is its end'); }
  for (const [key, says] of [['home.gallery.title', /, on a computer and not on a phone$/], ['home.essentials.title', /, on a computer and not on a phone$/], ['home.address.title', /, on a computer and not on a phone$/], ['home.hub.kicker', /, on a phone and not on a computer$/], ['home.finder.lead', /^(?!.* and not on )/]])
    if (where(key)) assert.match(where(key), says, key);   // a heading taken off the pages is no fault
});
check('what an open text may not become is refused, however it is typed', () => {
  const why = (l, w) => checkWords({ maxLen: 200 }, l, w, site);
  for (const w of ['176 suites', 'All six suites', 'A hundred and seventy-six suites', 'Twice the size', 'Ten minutes away', 'Within walking distance', 'Six suites from 45 sq m', '１７６ suites', 'The ② of us', 'half ½ off', '100% yours', 'a hundred percent yours', 'per cent', '฿ and more', 'in baht', '$ less', 'Free breakfast', 'F\u200bree breakfast', 'ＦＲＥＥ breakfast', 'Breakfast included', 'A discount for you',
    'Our offers', 'Offer of the day', 'The official website', 'OFFICIAL page', 'An award-winning hotel', 'A green certificate', 'A four star hotel', 'The best rooms', 'The largest suites', 'Nearest to the market', 'Welcome to our hotel', 'We look forward', 'Come and see us', 'Book now', 'Reserve now', 'Pay\u00a0now', 'www.example.com', 'See example.com', 'a@b', 'Look · around', 'Look — around', 'Look – around', 'Look \ue002around', 'Recommendations', 'Neighbourhoods',
    'At no cost', 'No extra charge', 'Free-of-charge pool', 'Half price suites', 'Half-price stays', 'Low prices all year', 'Special rates', 'Rates from the hotel', 'Save more on long stays', 'Christmas sale', 'Suites on sale', 'Gratis breakfast', 'Includes breakfast', 'No deposit', 'Cancel any time', 'Lowest rates', 'Pay later', 'Pay at the hotel', 'Instant confirmation',
    'Book here', 'Book direct', 'Book online', 'Reserve today', 'Reserve your room here', 'Call to book', 'Before you book online', 'Reservations here', 'Send an enquiry', 'Send a message', 'The hotel’s own website', 'The hotel\'s website', 'The hotel website', 'The real website', 'The hotel’s site', 'Our home page', 'Welcome to Grand Diamond Suites', 'Top rated in Bangkok', '★★★★★ comfort', '⭐ comfort', 'Bangkok’s favourite suites', 'Confirmed by the hotel', 'Verified photographs',
    'Half price suites at no extra cost. Book here, on the hotel’s own website.'])
    assert.notEqual(why('en', w), null, w);
  for (const w of ['ห้องสวีท ๑๗๖ ห้อง', 'ห้องสวีทหกแบบ', 'เดินสิบนาที', 'เดินถึงห้าง', 'ห้อง 6 แบบ', 'พันบาท', 'ลดสิบเปอร์เซ็นต์', 'ร้อยละสิบ', 'อาหารเช้าฟรี', 'อาหารเช้าฟ\u200bรี', 'ส่วนลดพิเศษ', 'โปรโมชั่น', 'โปรโมชันใหม่', 'ข้อเสนอพิเศษ', 'เว็บไซต์ทางการ', 'รางวัล', 'โรงแรมระดับสี่ดาว', 'ดีที่สุด', 'ใกล้ที่สุด', 'ห้องของเรา', 'จองเลย', 'ชำระเงิน', 'ชาระเง\u0e34น'.replace('ชาระ', 'ช\u0e4d\u0e32ระ'),
    'ไม่เสียค่าใช้จ่าย', 'ไม่เสียเงิน', 'แถมอาหารเช้า', 'รวมอาหารเช้า', 'อภินันทนาการ', 'ลดครึ่งราคา', 'ครึ่งราคา', 'ราคาถูก', 'ราคาเริ่มต้น', 'เรตพิเศษ', 'ถูกกว่าใคร', 'คืนละพัน', 'ไม่ต้องมัดจำ', 'ยกเลิกได้ทุกเมื่อ', 'จ่ายทีหลัง', 'จองที่นี่', 'จองวันนี้', 'จองห้องที่นี่', 'จองออนไลน์', 'จองกับโรงแรมโดยตรง', 'จองได้เลย', 'กดจองเลย', 'ส่งข้อความ', 'ส่งคำถามถึงโรงแรม', 'เว็บไซต์ของโรงแรม', 'เว็บไซต์จริงของโรงแรม', 'เว็บไซต์หลัก', 'ยอดเยี่ยม', 'ดีเยี่ยม', 'ยินดีต้อนรับ', 'รับรองโดยโรงแรม', 'ยืนยันแล้ว'])
    assert.notEqual(why('th', w), null, w);
  for (const [l, w] of [['en', 'Look around.'], ['en', 'Before you book'], ['en', 'A freer view of the neighbourhood'], ['en', 'Start here'], ['en', 'Used, just, because, bus'], ['en', 'Take your time, then choose'], ['en', 'Family-friendly accommodation'], ['th', 'ก่อนจองห้องพัก'], ['th', 'การเดินทางมาถึงโรงแรม'], ['th', 'เพลงไพเราะ'], ['th', 'เลือกห้องที่ใช่'], ['th', 'เลือกห้องที่สามารถพักได้ทั้งครอบครัว'], ['th', 'นั่งเก้าอี้ในห้าง'], ['en', 'One place at a time'], ['en', 'Often, softened, written'],
    ['en', 'Read this before you book'], ['en', 'When you reserve'], ['en', 'Separate rooms, side by side'], ['en', 'A composite view'], ['en', 'Opposite views'], ['th', 'เรื่องน่ารู้ก่อนจองห้องพัก'], ['th', 'เยี่ยมชมห้องพัก'], ['th', 'ย่านจับจ่าย'], ['th', 'ก่อนจองห้องพักและได้เลือกห้อง']]) assert.equal(why(l, w), null, w);
});
using('no locked text can be changed, not one', (dir) => {
  const was = pagesOf(dir);
  for (let i = 0; i < locked.length; i += 300) {
    const part = locked.slice(i, i + 300), x = publish(dir, site, pub(part.map((f, n) => ({ key: f.key, ...said(f, n) }))));
    assert.equal(x.status, 'rejected'); assert.deepEqual(x.published, []);
    assert.deepEqual(x.refused.map((y) => [y.key, y.reason, y.problems[0]]), part.map((f) => [f.key, 'locked', f.protectReason]));
  }
  sameFiles(was, pagesOf(dir), 'after the refusals');
});
using('an open text changes its own places in both languages and nothing else, and goes back byte for byte', (dir) => {
  // the kit changes every open text above; here one of each kind, alone: on many pages, on one page, the end of a heading
  const first = pagesOf(dir), on = (key) => r.files.filter((p) => p.endsWith('.html') && r.source[p].includes(`"${key}"`)).sort(), many = [...open].sort((a, b) => on(b.key).length - on(a.key).length);
  const some = [many[0], many.at(-1), open.find((f) => f.key.endsWith('.accent'))].filter(Boolean);
  for (const [i, f] of some.entries()) {
    const x = go(dir, [{ key: f.key, ...said(f, i), expect: r.content[f.key] }]);
    assert.deepEqual(x.pages.sort(), on(f.key), `${f.key}: the pages that changed`);
    assert.ok(LANGS.every((l) => on(f.key).some((p) => p.startsWith(`${l}/`))), f.key);
  }
  go(dir, [...new Set(some)].map((f) => ({ key: f.key, ...r.content[f.key] })));
  sameFiles(first, pagesOf(dir), 'back to the first words');
  assert.equal(existsSync(path.join(dir, WORDS)), existsSync(path.join(ROOT, WORDS)));
});
check('the words in the head, the concept line, the noindex and the credit are on every page', () => {
  for (const f of r.files) if (/^(en|th)\//.test(f)) {
    const s = r.source[f];
    for (const has of ['<meta name="robots" content="noindex, nofollow">', 'class="concept-strip"', 'class="o2-credit"', f.startsWith('en') ? 'unofficial concept</title>' : 'ไม่เป็นทางการ</title>']) assert.ok(s.includes(has), `${f}: ${has}`);
    assert.ok(!/(cms|content)\//.test(s), `${f} names nothing of the editor`);
  } else if (f.endsWith('.html')) assert.ok(!r.source[f].includes('data-i18n'), f);
  assert.ok(r.source['assets/js/site.js'].includes('window.parent !== window && /[?&]spine-preview=1(&|$)/'), 'the preview is asked for inside a frame only');
});

// ---------------------------------------------------------------- the source changed by hand: on a copy of the whole repository
/** A copy with its own source and builder, as if SPINE had never published. fn(what a person can do there). keys: the text whose
 *  sentence is changed by hand, then the others the check changes as SPINE. One of them closed since is no fault: it is skipped. */
const byHand = (say, keys, fn) => check(say, async (t) => {
  const [key] = keys, shut = keys.find((k) => !open.some((f) => f.key === k));
  if (shut) return t.skip(`not open now: ${shut}`);
  const [en, th] = OPEN[key], src = path.join('src', 'content', key.startsWith('home.') ? 'home.mjs' : 'pages.mjs'), line = `{ en: "${en}", th: "${th}" }`;
  if (readFileSync(path.join(REPO, src), 'utf8').split(line).length !== 2) return t.skip(`the source no longer says once: ${en}`);
  const repo = mkdtempSync(path.join(os.tmpdir(), 'whole-site-')), docs = path.join(repo, 'docs');
  try {
    for (const f of readdirSync(REPO)) if (!/^(\.git|node_modules|_private|artifact-preview\.html)$/.test(f)) cpSync(path.join(REPO, f), path.join(repo, f), { recursive: true });
    rmSync(path.join(docs, WORDS), { force: true });
    const { site: s } = await import(pathToFileURL(path.join(docs, 'cms/site.mjs')).href), build = () => execFileSync(process.execPath, ['tools/build.mjs'], { cwd: repo, stdio: 'pipe' });
    build(); writeAll(docs, s, s.read(docs));
    await fn({ docs, s, build, line, say: (f) => s.read(docs).content[f], write: (to) => { const at = path.join(repo, src), x = readFileSync(at, 'utf8'); writeFileSync(at, x.replace(line, () => to)); }, back: (from) => { const at = path.join(repo, src), x = readFileSync(at, 'utf8'); writeFileSync(at, x.replace(from, () => line)); }, reread: () => { const y = s.tidy(docs); writeAll(docs, s, s.read(docs)); return y; } });
  } finally { rmSync(repo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
byHand('a build by hand keeps SPINE’s words; the source wins once its sentence is changed, and the text closes until it is read', ['faq.moreHead'], ({ docs, s, build, say, write, back, reread }) => {
  const first = snapshot(docs), key = 'faq.moreHead', was = say(key), mine = { en: 'Worth knowing', th: 'เรื่องน่ารู้' };
  go(docs, [{ key, ...mine }], s); const after = pagesOf(docs);
  build(); build(); sameFiles(after, pagesOf(docs), 'two builds by hand after SPINE'); assert.deepEqual(say(key), mine);
  assert.deepEqual(reread(), { moved: [], gone: [] });
  write('{ en: "Details by hand", th: "รายละเอียดด้วยมือ" }'); build();
  assert.deepEqual(say(key), { en: 'Details by hand', th: 'รายละเอียดด้วยมือ' }, 'the source wins');
  assert.deepEqual(reread().gone, [`${key} (en): “Worth knowing”`, `${key} (th): “เรื่องน่ารู้”`]); assert.ok(!existsSync(path.join(docs, WORDS)));
  const f = s.read(docs).fields.find((x) => x.key === key); assert.equal(f.editable, false); assert.match(f.protectReason, /has not read them/);
  back('{ en: "Details by hand", th: "รายละเอียดด้วยมือ" }'); build(); assert.deepEqual(reread(), { moved: [], gone: [] });
  assert.deepEqual(say(key), was, 'SPINE’s words do not come back with the old sentence');
  sameFiles(first, snapshot(docs), 'the old sentence put back');
});
byHand('one language changed by hand after SPINE: the other keeps SPINE’s words; a heading with an accent keeps its two parts apart', ['suites.lookHead', 'suites.h1.accent'], ({ docs, s, build, say, write, line, reread }) => {
  go(docs, [{ key: 'suites.lookHead', en: 'Step inside', th: 'ก้าวเข้าไปดู' }, { key: 'suites.h1.accent', en: 'room & <x>'.replace(' <x>', ' “view”'), th: 'ห้องของคุณ' }], s);
  assert.deepEqual([say('suites.h1'), say('suites.h1.accent').en], [r.own.get('suites.h1'), 'room & “view”']);
  write(line.replace(/en: "[^"]*"/, 'en: "By hand"')); build();
  assert.deepEqual(reread().gone, ['suites.lookHead (en): “Step inside”']);
  assert.deepEqual(say('suites.lookHead'), { en: 'By hand', th: 'ก้าวเข้าไปดู' }); assert.equal(say('suites.h1.accent').th, 'ห้องของคุณ');
});
byHand('a change in src/ that nobody built goes live with SPINE’s next words: the README forbids it, and the run names the pages', ['faq.moreHead', 'suite.aboutHead', 'suites.lookHead'], ({ docs, s, build, say, write, back, reread }) => {
  const heard = (fn) => { const log = console.log, all = []; console.log = (x) => all.push(String(x)); try { fn(); } finally { console.log = log; } return all.filter((x) => x.startsWith('::warning title=src was changed')).map((x) => x.split('Look at ')[1]); };
  const key = 'faq.moreHead', half = '{ en: "Half finished", th: "ยังไม่เสร็จ" }';
  assert.deepEqual(heard(() => go(docs, [{ key: 'suite.aboutHead', en: 'More about this suite', th: 'เรื่องของห้องนี้' }], s)), [], 'nothing to say when all is built');
  write(half); assert.notEqual(say(key).en, 'Half finished', 'it does not show yet');
  assert.deepEqual(heard(() => go(docs, [{ key: 'suites.lookHead', en: 'Step inside', th: 'ก้าวเข้าไปดู' }], s)), ['docs/en/faq/index.html, docs/th/faq/index.html']);
  assert.equal(say(key).en, 'Half finished', 'and now it does');
  // the same with a text SPINE had changed, when only the list is read again: its words go, and the pages are named
  back(half); build(); assert.deepEqual(heard(() => go(docs, [{ key, en: 'Something else?', th: 'มีเรื่องอื่นไหม' }], s)), []);
  write(half); assert.deepEqual(heard(() => assert.equal(reread().gone.length, 2)), ['docs/en/faq/index.html, docs/th/faq/index.html']);
  assert.deepEqual(heard(() => assert.deepEqual(reread(), { moved: [], gone: [] })), []);
});
