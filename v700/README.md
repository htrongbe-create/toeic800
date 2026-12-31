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
