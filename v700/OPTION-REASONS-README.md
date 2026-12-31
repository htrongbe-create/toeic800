# V700 Part 2 practice-only answer-reason overlay (optional release)

Source-only addition. This prototype is isolated from the fifth release and its
production fixture. It does not contain or generate exam/audio content; the
individual reasons are from the separately authored, hash-bound option-reason
map. A release missing content/audio verification must not be advanced to enable
this feature.

## Integrate after the regular EC50 and revision installers

Copy into the release **source** `v700/`:
- `install_option_reasons.py`, `stage_option_reasons.py`
- `option-reasons/manifest.json`, `option-reasons/part2-lr25-35.json`
- optionally the test scripts and this README (not published site content).

`lr-study.patch` is a review-only diff, **do not apply it to the canonical
source in this release**. The revision installer verifies canonical V700
source against reviewed pristine templates. Instead the actual installer
patches the generated `v201/v700-app.js` after revision installation; that
keeps the canonical and reviewed pristine templates, archived revision logic
and all prior verification untouched. It also
pins the generated JS map and app cache keys in `v201/v700.html`.

In `install_ec50.py`, after `install_revision(site,revision_root)` (or after
the regular app copy when no revision installer), before the size check:
```python
    if (root/'option-reasons/manifest.json').is_file():
        from install_option_reasons import install as install_reasons
        install_reasons(site, root)
```
In `publication_paths(root)`, add generated extra path only if the source
reason manifest exists:
```python
    if (root/'option-reasons/manifest.json').is_file():
        result.add('v700/part2-option-reasons.js')
```
Ensure release exact-change allowlists track the additional generated map and
the new **source-only** files. Do not copy raw authored map into public site
artifact. The existing generated modified paths `v201/v700-app.js` and
`v201/v700.html` are already ordinary release outputs. No change to strict,
V120 guided tests, audio, canonical bank, scores, keys, progress or histories.
The feature is practice/question mode only and visible only after submit.

Standalone installer against an independently assembled fixture:
```bash
python install_option_reasons.py /path/to/isolated/site \
  --exam-root /path/to/release-source/v700 \
  --reason-root /path/to/release-source/v700/option-reasons
```

## Incremental append without partial coverage

The initial frozen block includes exactly 25 * 11 = 275 questions and 825
individual reasons for LR25–35. Every shipped LR25+ Part 2 question must have
all three reasons or compilation fails before any generated file is written.
The output map includes only released, verified base question IDs; an
unreleased future record cannot appear in the output even if its source
block is frozen. The separate reason block manifest pins the raw file SHA.
Every question is checked against the expansion manifest's original packed
question SHA, assembled bank equality, individual author-provided stem
(EN+VI), full ordered options, each option, original overall explanation,
and zero-based answer index. Existing immutable revised Part 2 questions
use their native option `why` values and must already have all three.

To append through an exam when the authored reasons are complete, e.g. LR38:
```bash
python stage_option_reasons.py /path/to/release-source/v700/option-reasons \
  /tmp/ec50/option-reasons/part2-lr36-50.json --through 38
```
This freezes an exact contiguous block, validates complete 25-question
coverage for each, appends its hash to the existing manifest, and refuses to
overwrite old keys. Do not stage beyond the author file's complete prefix.
The installer still verifies newly released questions against the exam
manifest and assembled bank before creating the browser map. On incremental
site upgrades, previous published map entries must remain exactly identical;
no deletes or silent rewriting. For a complete fresh build, previous source
blocks remain independently pinned by the source manifest.

## Test

```bash
python test_option_reasons.py /path/to/release-source/v700 \
  /tmp/ec50/option-reasons/part2-lr36-50.json
node option-reasons-test.cjs /path/to/original-assembled-site \
  /path/to/patched-isolated-site LR25,LR31,LR35
```
Use existing Chromium executable, Playwright and offline fixture assets as
in current release tests. The browser QA includes real mobile question
practice (correct and wrong submissions), no reason UI prior to submit,
reason text/labels and original overall explanation, retry reset, no
overflow, exactly baseline-equivalent practice records and review flags,
unchanged existing strict/revision history, tampered bilingual option
fallback, strict actual audio playback, early-submit and isolation from
overlay script, no page errors. Static tests mutate each hash-bound question
or choice field, reject incomplete/changed source, validate incremental
append/idempotence, and exercise runtime exact guard and HTML escaping.
`diff -rq` on the two fixtures must list only the renderer, its entry HTML
and new public map. Never apply this optional feature directly to the live
site; merge only after the full sixth release regression.

### Sixth source pins and first publication
The separately reviewed final author LR25–35 source is used verbatim in
the first reason manifest (SHA-256 16d1e69a698d4cb968e4c26319e62c34677069ae10c9cd67117e3a8edef6e788).
Its single refined LR34 P2-25 option A rationale supersedes the earlier
unpublished prototype row; all question/option/answer bindings are identical.
The prototype checksums retained in `option-reasons/PROTOTYPE-SHA256SUMS.txt`
are documentary, not a claim that the final reviewed initial map remains the
prototype bytes. Future author file pin is recorded in `author-pins.json`;
only individually audio/content-approved exam blocks are frozen and published.
The portable CI gate constructs a read-only baseline via hardlinks to
unchanged artifacts, unlinks all three changed paths before baseline edits,
and checks the published site hashes stay untouched.

For current releases the portable commands are:
`python v700/option-reasons-unit.py <assembled-site>` and
`node v700/option-reasons-ci.cjs <baseline-site> <assembled-site> LR25,LR36,LR37,LR38`
after Playwright installation. The prototype-only commands in the first
section are historical QA instructions, not CI entry points; CI uses the
portable tests and `make-option-baseline.py` against actual assembled media.
