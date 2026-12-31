# English Compass V700 — Study Hub (phase 1)

**Hướng dẫn nhanh:** V700 là trang học mới dùng chung kho V600; không thay thế V600. Sau khi nhánh được duyệt và gộp vào `main`, chạy workflow hiện có rồi mở `/v700/index.html`. Dữ liệu học cũ được đọc lại trên cùng trình duyệt. Mục tiêu và checklist V700 lưu riêng trên thiết bị.

This is an additive, original V700 dashboard inspired by common study-platform workflows, not a copy of another website. It reuses the existing V600 catalog and question/MP3 banks rather than duplicating material.

- `v700/index.html` is a separate entry point. V600 and all previous routes remain unchanged.
- Today: real course-completion count, deduplicated submitted-exam count, a daily checklist, user-selected goal/time, resume last activity, links to existing diagnostics.
- Listening and Reading: direct Part 1–7 navigation plus dictation/weak-point/speed practice; no new questions are introduced.
- Exam room: 24 existing tests, search and submitted/unsubmitted filter, links to practice and strict mode. No unvalidated scaled TOEIC score.
- Vocabulary: direct links to the existing SRS, word bank and error review. Full library: search and filter existing catalog.
- Data: read-only access to existing course/exam history. New dashboard preferences/checklist are stored under `ec-v700-dashboard-1` in localStorage; existing theme and recent activity keys are reused. No account, backend, cloud sync or API secrets are added. Clearing browser storage still removes local data; use the existing backup feature for old learning data. New V700 preferences are device-local.
- The existing manually dispatched Actions workflow copies only the three V700 static files to the assembled site and whitelists only those files; it still deploys from main only. No existing build/audio validation is removed or bypassed.

## Release

Review the branch diff, run a branch build if desired, merge only after review, then run the existing workflow from `main`. Check the existing V600 address and `/v700/index.html` after deployment. Do not start another workflow until the previous one completes. No change is required to legacy archives.

## Next milestones

1. Validate all V700 interactions in a deployed browser. Optimize the actual Listening/Reading practice experience and unify navigation between versions.
2. Add a verified question-level spaced-repetition/weakness dashboard and LR25 only after exact and semantic similarity checks, independent answer review and listening QA. Do not duplicate DAU English material.
3. If learning on several devices or sharing publicly becomes a priority, design opt-in authentication, data sync and privacy/security before deploying backend or AI grading.

## Initial V700 release

The `v700-release.yml` workflow smoke-tests V700 in real Chromium on the review branch. The explicit `[deploy-v700]` commit on `main` can release V700 using the verified, unexpired Pages package from successful V600 run #33 (commit `05da444`). It verifies the base, compares every pre-existing file hash, and adds only the three V700 static assets. This is a one-time optimized release: future builds use the existing manual workflow, which now copies V700 as part of normal assembly. No login or server is required for personal study.
