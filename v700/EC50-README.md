# Original LR expansion (24 → 50)

The published English Compass is still one GitHub Pages site. The 2,563 legacy
lesson records (including the original 24 full LR examinations) are held
immutable, with a checked canonical SHA-256. Each new, independently authored
full examination is appended, not inserted into or rewritten over an old
examination. Existing group/question/source IDs and localStorage keys are
unchanged. No materials are represented as ETS-authored tests.

## Per-exam source and media

1. Author a new Listening (6/25/39/30) and Reading (30/16/54) examination in
   native V86 schema. Use the next contiguous ID (LR25 through LR50),
   `v700-lr25-...` unique stable group/question/source IDs, bilingual question
   and source text, explicit answer index, reviewed option rationale and
   vocabulary, 103 groups and 200 questions. Part 7 is ten single passages
   (29 questions) plus five multiple sets (five questions each; two double and
   three triple). Part 2 spoken choices must match answer order. New material
   needs independent review for answer accuracy, ambiguity, level and semantic
   similarity; exact normalized duplicate detection is not proof of semantic
   originality. Never copy protected external question banks or recordings.
2. Keep original photographs, generated speech-only MP3s and validated cue
   data in the staging tree. Audio paths are
   `v86-audio/ec50/<exam-unique-name>.mp3`, image paths are
   `v86-photos/ec50/<exam-unique-name>.jpg` (JPEG/PNG/WebP supported).
   Generate actual audio for every P1–4 source and P3/P4 spoken question.
   TTS timing cues cover each P3/4 source, with text join, measured end points,
   SHA-256 identity, contiguous ranges and validated boundary method
   (`tts-boundary+pause`, `tts-concat`, or `tts-single` for single sentences).
   Label original-source TTS accurately; these are not ETS recordings.
3. Run:

   ```sh
   python v700/pack_exam.py LR25 /path/listening.json /path/reading.json \
       /path/staged-media --cues /path/sentence-cues.json \
       --legacy /path/assembled/v86/v86-toeic.json
   ```

   The source manifest `v700/ec50/manifest.json` records the resulting
   `LR25.json`, `LR25-media.json`, `LR25-cues.json` and media ZIP chunks (each
   no more than 0.8 MB when possible) with their SHA-256 values. The packer
   probes and decodes each MP3 and image via ffprobe/ffmpeg; no missing or
   fake placeholder media are accepted. Hashes, exact paths, sizes, all
   question counts, the listening playback budget, and all cross-bank IDs are
   verified. Previous packed exams and their archives are not rewritten.
4. Commit the reviewed source files and binary archive chunks. The archive
   chunks are repository inputs only, never public Pages files.

## Assembly and release

`v700/install.py` assembles the ordinary source packs and then runs
`v700/install_ec50.py` to append full verified exams and media. Legacy workflow
calls `install.py --defer-expansion` before old audio cache restore/save, then
runs the expansion installer after cache operations. This prevents media from
new examinations entering the immutable legacy cache. The incremental release
workflow uses a pinned prior successful Pages artifact and performs the same
installer on that assembled tree. Original records are compared by canonical
hash and existing expansion records must be an exact prefix of the manifest.
Already-published new media, and earlier legacy / TTS sentence cues, may not
silently change. New files must be exactly manifest-approved media and
allowlisted UI outputs; old files are not removed.

Run `python v700/build_listening_manifest.py SITE` only when **all** legacy
and expansion audio files have been hydrated, after install_ec50. Its strict
mode requires every LR source to have actual MP3 and verifies cue source hashes.
Never use the sparse-fixture mode in production. The final publication retains
a conservative 900,000,000-byte limit and prints actual headroom.

The dedicated V700 hub lists exactly the versioned manifest IDs; the older
practice, strict room and grammar routes also read the same appended bank.
The updated V120 entry has its own derived app script and correct dynamic
labels, but original V120 scripts and storage remain intact. Listening drills
and question views link back to the dedicated library with filter/mode retained.

## Testing and safe rollout

- Run existing smoke, integration, shadowing, dictation, study-upgrade and
  legacy sentence-range Playwright tests on the fully assembled site.
- Run `v700/ec50-test.cjs SITE` for exact parser/grade of every exam, complete
  new strict audio/photo plan, actual MP3 in browser (not speech fallback),
  each Part, guided and strict entry, latest exam sentence-cue playback,
  preflight checks, response save/interrupted submission, old LR24 result
  preservation and mobile/desktop layout.
- Run `v700/listening-catalog-test.cjs SITE` for the actual complete catalog.
- Keep the branch test-only until CI passes. For each next release, pin the
  new confirmed artifact run/ID/head SHA. The workflow computes the exact
  expected updated file set from mandatory generated bank/metadata changes
  plus independently checked direct UI source-byte differences (initial
  expansion has nine changed files; later releases change generated bank,
  catalog, index cache tag, cue file, V201 entry cache tag and listening availability). Verify exact
  additions against the manifest and no deletion or unrelated modification.
  Main fast-forward only after branch and source-rebuild tests pass; confirm
  actual deployed site before reporting. Never report 50 before 50 full exams
  are checked and available.

Rollback is a reviewed later source commit restoring the prior **complete
manifest and UI version**, followed by fresh source assembly or a verified
prior Pages artifact. Do not silently truncate a live expansion bank in place
with the normal installer: it refuses to remove published data. Preserve local
progress and explain which exam IDs are no longer present if rollback requires
temporarily hiding an invalid new exam.

### Second release notes (LR26)
The packer can validate media in parallel (default 4 workers, `--workers 1`
for serial diagnostics); every new MP3/image is still probed/decoded separately.
The original legacy speaker-label normalization removes single-letter and
numbered speaker codes such as M1 or W2. The LR04 source recordings beginning
with the literal word “Speaker” were independently checked and that word is
audible: retain it as part of the first cue, not as an unsaid metadata prefix.
The source installer and browser use consistent text normalization.

Legacy cue source paths are also restricted to the exact per-exam original
namespace from the immutable bank (e.g. LR06 uses v88/v88-audio, LR07 uses
v89/v89-audio), the filename must be the original source ID plus .mp3 and
the resolved file must remain inside the assembled site. This permits the
original later-version MP3s without permitting arbitrary traversal or URLs.
All 4,478 original Listening source paths passed this namespace check.

### Third release preparation (LR28–30)
The existing per-exam media settings remain unchanged for this batch. The
fully verified 27-exam production site was 734,497,439 bytes; the conservative
900 MB publication check stays in place. Continue measuring the actual
assembled size after each expansion. Efficient alternative encodings may be
tested **only on isolated copies of future unpublished speech** and must
preserve intelligibility, observed audio timings, exact source text, actual
browser playback and freshly verified hashes. Never silently re-encode any
previously released recording or modify its source record.

Original LR08, LR09 and LR10 recordings are in their exact immutable
v90/v90-audio path namespace, checked against actual original file SHA-256.
Their verified additional sentence ranges are 126, 110 and 111 respectively;
unresolved boundaries retain honest full-recording mode rather than fabricated
timings. All earlier legacy and generated cue records remain unchanged.

### Fourth release preparation (LR31–32)
The exact previous expansion manifest, archive bytes and original MP3 files
remain immutable. Newly authored speech may use a more efficient 40 kbps
encoding only after a strict per-record invariant check (decoded length,
cue timing, hash, intelligibility and quality) and independent paired
speech-recognition plus browser playback testing. A clip failing these gates
retains its native verified encoding. This does not authorize re-encoding
existing exam recordings. The 900 MB guard remains active.

Legacy LR11, LR12 and LR13 use their immutable v120, v150 and v180 audio
namespaces respectively. They add 341 independently verified timed sentence
ranges; unsupported ranges remain honest whole-source playback. All
previous legacy and generated cue records are preserved unchanged.
Original LR14–16 also passed their independent real-audio verification in
this release, adding a further 362 timed ranges (703 total additional
legacy split ranges across LR11–16). Original files are retained exactly.

### Fifth release preparation (LR33–35)
Original LR17–24 legacy recordings passed actual-file SHA, source identity,
and independent sentence timing verification. Unsupported intervals retain
whole-source playback. No legacy MP3 was regenerated. New original speech
uses validated per-clip 40 kbps or exact native fallback as in the prior release.

### Append-only duplicate-stem correction
The source-only `revisions/manifest.json` is an approved, hash-bound registry
for eight substantively re-authored group slots. The canonical base and all
prior archives/media remain immutable. Active practice (strict, guided,
drill, grammar and the Listening catalog) uses revision identities at those
same positions. Existing exam submissions and marked questions resolve to
their historical version; a new revised exam attempt records its revision
separately without overwriting the prior result. Diagnostics resolves the
recorded historical revision when analysing its answers. New speech is
eight independently decoded/ASR/browser-verified P2 recordings in an exact
new path namespace. The installer fails if approved content, speech or
previous revision evidence differs. New UI edits must update reviewed
`revisions/pristine/` templates where required; the installer rejects a
changed canonical hub/drill template instead of silently overriding changes.
All archived and current views retain 200 questions, identical part totals
and original answer identities. Run the complete browser suite and
`revisions/revision-test.cjs` before releasing.

## LR33–35 release (2026-12-31)

Branch verification completed successfully (run 52937492356). This release
contains 35 original LR practice exams and preserves archived results and
original recordings. The main-branch release marker triggers the full tested
Pages deployment; no learning content was changed by this documentation note.

### Sixth release preparation
Practice-only Part 2 answers now show a separate reason for each of A/B/C
after the learner submits, where complete reviewed bilingual question-bound
reasons are available (LR25 onward). The immutable canonical question bank,
audio, answer index, existing overall explanation, revision templates, strict
test and progress keys are unchanged. The installer independently validates
each original packed/assembled question and each ordered bilingual option
against the frozen reason map, refuses incomplete or altered prior blocks,
then patches only the generated V201 wrapper and emits a generated map.
Source-only reason files are not published. Browser comparison removes the
optional display from a read-only baseline copy, verifies identical right/
wrong answers and review flags, checks no answer-reason UI before submission
or in strict mode, and exercises malformed bilingual question fallback.

### Listening visual visibility hotfix
The public canonical photo assets are unchanged. Part 1 photos and Part 3/4
structured visual tables now appear open by default in Nghe chép, Nghe check,
and Nghe full (can still be collapsed); Questions and strict test structures
are unchanged. A failed picture request displays an explicit retry for the
same original URL instead of a confusing blank image. Mobile tables retain
horizontal scrolling within their own container. Canonical drill and its
reviewed revision pristine template match exactly; no answer, audio,
historical progress or archived record changes. The release browser gate
tests each active listening photo and graphic, all selected practice modes,
representative strict mobile/desktop, and controlled image retry.

### Seventh release preparation: complete searchable vocabulary
Build the vocabulary index from the exact assembled, released LR bank,
original course (120 days), existing authored bilingual dictionaries and
practice/skill glossaries, and approved historical revisions. Retain multiple
meaning/POS entries and source references; never invent a translation for
an unglossed occurrence. A searchable summary and 32 hash-bound lazy detail
shards provide exact entries, phrases, examples, pronunciation references,
and explicit SRS save. Strict and guided tests do not expose the lookup.
The original vocabulary pool and study/history records remain unchanged.
The installer runs after visual/revision/Part 2 reason assembly; use
`test_vocab_index.py` for deterministic all-source/delta checks and
`test_vocab_search.cjs` for actual mobile lookup, pronunciation, SRS,
history and strict/guided isolation. Neither generated dictionary shards
nor the full unpublished author master for future exams are source inputs.

### Eighth release preparation: vocabulary append preservation
The incremental release now compares the actual preceding published
dictionary index with its regenerated successor. It proves every previous
term/form, bilingual meaning, explicit part-of-speech pair and source scope
remains available, while permitting an untyped matching sense to acquire an
authored part of speech. Original dictionary, course, pronunciation and skill
source hashes remain identical; only the canonical bank's appended groups and
the released exam catalog are expected data-input changes. Dictionary output
paths alone may update deterministically, alongside the exact standard exam
append list. No legacy MP3/image replacement or recompression.

The verified LR41 full deployed artifact contained 877,148,842 bytes. The
release guard is now 970,000,000 bytes (decimal), retaining a 30 MB margin
below the documented 1 GB GitHub Pages limit and room for the remaining
nine original exams. Every build measures all actual assembled files before
publication. Original verified audio/photos and all prior archives remain
immutable; the increased guard avoids unnecessary quality reductions. If
the assembled site reaches the guard, the build fails closed.

### Ninth release preparation (LR45–47)
The 970 MB decimal full-site guard includes the generated vocabulary data;
each incremental build verifies the actual prior artifact and preserves every
original media/archive byte. The dictionary append gate retains every previous
term, authored meaning and explicit POS, and source-scope evidence. The
verified LR44 production measured 904,566,182 installer bytes and 904,601,048
full wrapper bytes. The branch and main builds measure their actual size
independently; reject publication at or above 970,000,000 bytes.

### Final 50-exam release preparation (LR48–50)
The contiguous active bank now contains LR01–LR50, exactly 200 questions
per exam, 10,000 questions overall. Every exam is an original TOEIC-style
practice test, not a claim of official ETS material. The independent
authored-bank and packed-active duplicate audits agree exactly: no complete
question, source context or Part 2/5 stem duplicated across active exams.
Two reviewed generic question forms use substantively different topics;
the eight previous revised slots retain original archived questions and
historical scores. All 26 added exam packs are hash-pinned.

Source-only aggregate audio QA reports all 6,630 new original speech clips,
4,073 exact timed sentence cues, 794/794 independently sampled speech
matches, 706 direct and 27 resolved timing checks, 178 actual browser
playback checks, and all 20 mixed-encoding exams strict paired quality
checks passed. Original recordings remain immutable; source/audio proofs
including narrow native fallback remain auditable. Public practice
availability remains honest: unsupported historical sentence ranges keep
whole-source playback, rather than guessed timing.

The final generated dictionary includes 14,435 known terms/phrases, 16,874
meaning/POS pairs and the existing 120-day curriculum. All previous
authored meanings and explicit types survive. LR25–50 Part 2 has 650
questions with 1,950 individual reviewed answer-choice explanations.
Every existing source/audio archive retains its exact bytes and stored
progress/archived results remain unchanged. The release installer and
Pages workflow retain the 970,000,000-byte cap; actual full wrapper size
is checked before publication. No source-only QA files are published.
