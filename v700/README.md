# English Compass – V700 unified learning hub

A static self-study site, no sign-in or cloud-storage requirement. The repository root and old V600 landing page route to the unified hub, preserving deep links to existing tools and the original study data. Legacy module source archives, questions, progress keys, audio, and strict exam mode are not replaced.

## What changed
- Seven primary learning areas: Nghe, Đọc, Nói, Viết, Từ vựng, Thi thử, Giáo trình; daily plan and full library remain.
- Opening a Listening/Reading practice item from the hub uses the versioned V201 entry, original bank and MP3. Review flags and wrong questions are stored separately, using stable question IDs. Hint controls and bilingual explanation layers are explicit; old study progress remains compatible.
- Responsive vocabulary renders as full-width cards in a narrow container, or expanded table when wide enough. Six screenshot words have newly authored enrichment; exact-sense entries may reuse existing validated vocabulary. Honest missing markers remain where enrichment is not available.
- Speaking/Writing use original task banks, guided preparation and review without AI-scoring claims. Course uses original 120-session plan and a separate step checklist.
- Supplemental independent mini-tests: 10 original Listening Part 2 questions; 50 verified neural English audio files (US, UK, AU voices); 20 original Reading Part 5–7 questions. These are not full 200-question LR exams or official ETS items. Exact normalized matching against the live authorized original V86 bank (4,875 question records) found no duplicate new stems/contexts. All 40 newly spoken lines checked against 22,590 existing normalized lines; no exact matches. Similarity screening does not certify absence of all semantic overlap.
- Each supplementary answer includes explanations, Vietnamese translations, vocabulary, and grammar or reading/listening rationale.

## Deployment
`python v700/install.py PATH_TO_ASSEMBLED_SITE` builds versioned entry pages from the repository's original generated files and installs the unified landing redirects. The installer checks original LR source fingerprints and all 50 audio byte counts and SHA-256 hashes, and does not overwrite old question/audio assets. Keep the five MP3 ZIP archives and manifest in source control, not on public Pages; only checked regular MP3s are extracted. Release workflow verifies exact allowed modifications and additions, no deletion and byte-for-byte preservation of all other published files. Browser smoke tests exercise the hub, original practice, both mini-tests, mobile vocabulary, Speaking/Writing and the Course. No copying from third-party question banks.

## Shadowing and quality follow-up
- The Speaking hub opens a dedicated responsive gallery built from the user's existing 261 video sources. Media includes 66 YouTube references; 195 learning videos have assigned CEFR levels. Search/filter by topic, known level, script availability, favorites, and recent items. Paste a valid YouTube/Vimeo link to open the player's existing custom-video form. No copied video/transcripts or false level, duration, subtitle claims.
- New video player supports a manual A–B loop and recording even without transcript, plus existing SRT/VTT import and source playback. The old video entry redirects into it (music mode remains original). The old video source inventory and local storage are unchanged.
- Revised Listening practice item order to eliminate the repeated A/B/C cycle without moving the answer labels within any recording. Stable IDs preserve MP3 and previous progress. Added reviewed exact-sense vocabulary from the user's existing exercise bank, retaining honest missing-field labels.


### Official bilingual shadowing captions
Three NASA SVS GOLD raw interviews provide 54 timed spoken cues and 12 on-screen question prompts, with original official English captions and independently written Vietnamese translations. Videos stream from NASA; no video files are redistributed. [Source](https://science.nasa.gov/svs/gold-resources/) · [NASA SVS usage FAQ](https://science.nasa.gov/svs/svs-faq/). Other videos remain clearly labeled as sample or untimed unless actual timed captions are supplied; no third-party teaching-site scripts are copied.


### Listening focus practice
The existing LR01–LR24 bank supplies 4,478 source segments across Parts 1–4. The new mobile-friendly focus player reuses their IDs, MP3 paths, review flags and progress, with three modes: per-word dictation, listening check with clickable concealed words (30/50/70/100%), and full-text listening. A hint is recorded as assisted, not correct input. The vocabulary panel opens after completion and looks up actual entries from the existing dictionary; collected words can be reviewed in the local basket. Full passages retain their original recorded segment boundaries, and no external test or answer bank is copied.

Dictation input fields never disclose answers on focus/click, even with an older saved setting. Suggestions are explicit via a hint button or Tab; Nghe check alone reveals a hidden word on click.

### Study upgrades
Part 5 topic practice uses all 720 distinct original LR questions, groups existing topic labels without inventing missing labels, and shuffles answer positions while storing the canonical choice and review ID. Vocabulary study combines the existing lexical banks, offers flashcards and a meaning quiz, integrates the Listening basket and existing SRS without resetting due dates, and indicates actual file/voice fallback. The course confirmation button explicitly marks completion in the existing V120 state only after all steps are checked, preserving exams, studio, vocabulary and other fields. Browser regression covers Listening-to-SRS handoff, original question grading, course resume and seven responsive hub routes.


### Listening sentence ranges (LR01 Parts 3–4)
All 62 original LR01 source recordings in Parts 3–4 are covered: 56 multi-sentence recordings contain 169 sentence ranges; six already contain a single sentence. Boundaries are selected within verified quiet intervals matching recognized adjacent words, with independent forced alignment when the pronunciation dictionary covers the utterance. The first two groups include 16 independently translated sentence cues; other cues retain the labeled whole-segment translation. The original recordings and complete scripts are unchanged; the installer checks source IDs, text boundaries and file hashes. Cue progress and marked/wrong cues use a separate local key, and a short cue cannot complete the original full segment. Other exams continue to use the original whole-segment playback until reviewed. Source rebuild CI validates the original pack pipeline without regenerating media. QA evidence is in sentence-cue-qa.json (not published on the website).

