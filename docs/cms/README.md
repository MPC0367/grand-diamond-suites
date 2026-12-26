# The website's texts in SPINE

SPINE (O2's back office) has a **Website** page where the open texts of this website are changed. Nobody edits code for that.
This folder is the website's side of it. It is served with the website, because SPINE reads its list there; no page loads any of it.

**What is open:** the ordinary headings, and one sentence, that say nothing about the hotel. They stand in `open.mjs`, each with the
words that were read before it was opened. **Everything else is shown locked, with its reason:** whatever the pages say about the
hotel, headings that name what it has or stand over points it has not published, where a detail or a photograph comes from, who
answers a visitor, rates and booking, places and ways to get there, words that also stand on a link or a button, privacy, the words
that say this is an unofficial concept, O2's credit, and what search engines read. A change of words about the hotel needs the hotel's
own say.
Not in the list at all: menus, buttons, forms, messages, the captions of photographs and the hotel's data in `src/data`.

## What happens when somebody presses Publish

1. SPINE puts the changes on the `cms-inbox` branch of this repository.
2. The workflow there runs `docs/cms/build.mjs` on `main`. It refuses a change if the words on the website moved since it was
   typed, if a language is missing, if the text is locked, or if the words say what an open text may not say here (`NEVER` in
   `site.mjs`: a figure, a price, an offer, an award, "official", whose website this is, "we", a call to book, pay or send).
   It cannot notice every claim, so whoever publishes still reads.
3. It keeps the new words in `docs/cms/texts.json`, makes every page again with `tools/build.mjs`, and reads every page back. If
   anything but the asked words moved, everything goes back to what it was and SPINE is told.
4. The new revision is committed to `main` and GitHub Pages is asked to publish it, as after any push. If that fails, the
   website stays as it was, and Pages is asked once more.
5. SPINE is answered last, when the website itself shows the words: usually after two or three minutes. If GitHub fails or a
   run is stopped, the run is red, nothing is answered and the publication stays in the queue. When the cause is gone, press
   Re-run on "Publish texts from SPINE" and it carries on from there; so does the next publication. A publication that
   already arrived is not made twice.

Every revision is kept in `docs/content/r<N>.json`.

## For whoever edits this website by hand

Carry on as before: change `src/`, run `node tools/build.mjs`. The build lays SPINE's words over the source by itself, so a build by
hand never takes them away. Then:

    node docs/cms/extract.mjs --write     the list SPINE reads, and a new revision if words changed
    git add -A, git commit                all of it, in one commit
    node docs/cms/test.mjs                the checks, on copies: of this folder, and of the commit as it would be pushed (some minutes)

Then push. The "Website texts" workflow does the same after it, so SPINE never shows old words.

- **Never push a change in `src/` that may not go live yet.** Without a build it does not show, but SPINE's next publication makes
  the pages out of `src/`, and the change goes live with it. The run's page on GitHub then names those pages, as a warning.
- **What you write wins.** A word from SPINE counts only while the source says what it said when the word was typed. Change that
  sentence in `src/content` and yours is shown; SPINE's is forgotten, and the workflow's page on GitHub says which, as a warning.
  If a page does not say what the source says, look in `docs/cms/texts.json`.
- **A new or changed sentence is locked** in SPINE until somebody has read it: put its name and its words, in both languages, into
  `open.mjs`. Open only what says nothing about the hotel.
- The name of a text is its place in `src/content` ("home.finder.lead"); `src/lib/texts.mjs` writes it on the page as `data-i18n`.
  Rename or move a wording there and it is another text: its words from SPINE are forgotten, with a warning, and it is locked
  until its new name stands in `open.mjs`.
- An open heading with an accent ("Find your *space.*") is two texts, so that the accent stays where it is.
- The room a text has to grow is counted from the source, never from SPINE's words. Headings have a limit measured on the pages
  (`open.mjs`).
- Never delete `docs/cms` or `docs/content`: the build leaves them alone.
- **Pull before you edit:** SPINE may have published since. If you did not, and git says both sides changed the same files: take
  `docs/cms/texts.json` and `docs/content/` as they are on `main` and either side of the pages, then build and run
  `extract.mjs --write`. The pages are made again out of `src/` and SPINE's words, so nothing is lost. Never force a push.
- The workflow writes the list first and judges it after. If its last step, "Check", is red, SPINE already has your words, but
  something needs a look: pages that were not made again after a change in `src/`, for example.
- Nobody's name goes into this repository with a publication. Who pressed Publish is kept in SPINE.

## The way back

First look in `inbox/queue` on the `cms-inbox` branch and remove what waits there: it would come back with the next publication.

Take back the one commit that brought the editor in, build, and commit. It is the same before and after SPINE has published: SPINE
never writes into `src/`, so its own commits stay as they are, and the pages are made again out of `src/` alone.

    git revert --no-commit <the commit that brought the editor in>
    node tools/build.mjs
    git add -A
    git commit
    git push

If git says that files in `docs/` conflict, go on: the build writes them again. A conflict in `src/` or `tools/` is put right by hand
before the build. What somebody changed in `src/` since stays. Words typed in SPINE go. To keep some, write them into `src/content`
by hand first. Then tell whoever looks after SPINE, so that the website is disconnected there.

To take back SPINE's words alone and keep the editor: delete `docs/cms/texts.json`, build, run `extract.mjs --write`, and push.

## The files

| | |
|---|---|
| `kit/` | The same for every website: reading pages, checking words, publishing, proving, the preview. Knows nothing about this one. |
| `site.mjs` | This website's part: where each text is, what is locked and why, what an open text may not say. |
| `open.mjs` | The open texts, with the words that were read and the most letters that fit. |
| `spine-preview.js` | What the preview needs to know about this website. `assets/js/site.js` loads it inside SPINE's frame only. |
| `extract.mjs`, `build.mjs`, `test.mjs` | The three commands. They need Node 24 and nothing installed. |
| `cms-inbox/` | What the `cms-inbox` branch holds. Copy it there once. |
| `texts.json` | The words typed in SPINE, once there are some. Written here, never by hand. |
| `registry.json` | Written by `extract.mjs`: every text, where it is, whether it may change. It is public: nothing private belongs in a label or a reason. |
