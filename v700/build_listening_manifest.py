#!/usr/bin/env python3
"""Build a compact and truthful Listening catalog from the assembled Pages tree.

Run only once all original and newly added audio assets have been installed.
Strict mode fails the release if any LR source's MP3 is absent or any claimed
split cue is inconsistent with that file. --allow-missing is for sparse local
fixtures only and never required in production.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import re
import sys
from install_ec50 import LEGACY_AUDIO_PREFIX, legacy_audio_ref


def _read_cues(site: Path) -> dict:
    cues = site / "v700/sentence-cues.js"
    if not cues.exists():
        return {}
    text = cues.read_text(encoding="utf-8").strip()
    match = re.fullmatch(r"window\.EC700SentenceCues\s*=\s*(\{.*\})\s*;", text, re.S)
    if not match:
        raise ValueError("Invalid sentence-cues.js")
    return json.loads(match.group(1))


def _get_audio(site: Path, source: dict, exam: str) -> Path | None:
    raw = source.get("plannedAudio") or source.get("audio")
    if not isinstance(raw, str) or not raw.lower().endswith(".mp3") or not re.fullmatch(r"[A-Za-z0-9_./-]+", raw):
        return None
    if isinstance(source.get('id'),str) and source['id'].startswith('v700-repair-'):
        sys.path.insert(0,str(Path(__file__).parent/'revisions'));from install_revisions import revision_audio_ref
        if not revision_audio_ref(exam,source['id'],raw):return None
    elif exam in LEGACY_AUDIO_PREFIX and not legacy_audio_ref(exam, source.get("id"), raw):
        return None
    path = (site / "v86" / raw).resolve()
    if not path.is_relative_to(site) or not path.is_file():
        return None
    if path.stat().st_size < 128:
        return None
    # ID3-tagged or raw MPEG-frame audio, never an empty file or error page.
    with path.open("rb") as f:
        b = f.read(3)
    if not (b == b"ID3" or (len(b) >= 2 and b[0] == 0xFF and b[1] & 0xE0 == 0xE0)):
        return None
    return path


def _split_count(cues: dict, source: dict, group: dict, path: Path | None, errors: list[str]) -> int:
    sid = source["id"]
    row = cues.get(sid)
    if not row:
        return 0
    segments = row.get("cues")
    raw_audio = source.get("plannedAudio") or source.get("audio")
    try:
        text = re.sub(r"^[WMBFAN](?:[0-9]+)?:\s*", "", str(source.get("en") or "")).strip()
        if path is None:
            raise ValueError("cue has no MP3")
        if not isinstance(segments, list) or not segments:
            raise ValueError("missing cue rows")
        if row.get("sourceId") != sid or row.get("audio") != raw_audio or row.get("exam") != group["exam"] or row.get("part") != group["part"] or row.get("group") != group["id"]:
            raise ValueError("cue/source identity mismatch")
        if group["part"] not in [3, 4] or hashlib.sha256(path.read_bytes()).hexdigest() != row.get("sha256"):
            raise ValueError("cue source hash mismatch")
        if " ".join(c["en"] for c in segments) != text:
            raise ValueError("cue/source transcript mismatch")
        duration = float(row["duration"])
        if any(not 0 <= float(c["start"]) < float(c["end"]) <= duration + .02 for c in segments):
            raise ValueError("invalid cue times")
        if any(float(x["end"]) > float(y["start"]) + .02 for x, y in zip(segments, segments[1:])):
            raise ValueError("overlapping cues")
        if len(segments) == 1:
            if not row.get("single"):
                raise ValueError("unverified single-segment row")
            return 0  # Already an original single-sentence MP3, not an extra split cue.
        if row.get("single"):
            raise ValueError("split cues marked as single")
        return len(segments)
    except (KeyError, ValueError, TypeError) as exc:
        errors.append(f"{sid}: {exc}")
        return 0


def build(site: Path, allow_missing: bool = False) -> dict:
    site = site.resolve()
    data = json.loads((site / "v86/v86-toeic.json").read_text(encoding="utf-8"))
    cues = _read_cues(site)
    exams = {}
    seen = set()
    seen_groups = set()
    invalid = []
    missing = []
    lessons=data["lessons"]
    if (site/"v700/revision-data.js").is_file():
        root=Path(__file__).parent/'revisions'
        sys.path.insert(0,str(root));from install_revisions import active_bank,read_published,registry,verify_duration_proof
        published=read_published(site)
        baseline=lessons
        lessons=active_bank(site,baseline)
        if published.get('qualityAudioRevisions'):
            # Old timing proof still describes archived r1; verify its unchanged clips
            # against that exact historical registry, never the new r2 plan.
            old=json.loads((root/'manifest.json').read_bytes())
            historical,_=registry(baseline,old)
            assert published['revisions'][:len(old['revisions'])]==old['revisions']
            verify_duration_proof(site,root,historical,strict=not allow_missing)
            report=json.loads((site/'v700/quality-listening-report.json').read_bytes())
            if not allow_missing:
                assert report['fullTimingVerified'] is True
                assert all(x['actualFiles']>200 and x['scheduledSeconds']<2700 for x in report['strictTiming'].values())
            assert report['groups']==published['qualityAudioRevisions']['newGroups']
            assert report['audioClips']==published['qualityAudioRevisions']['newAudioCount']
        else:
            verify_duration_proof(site,root,lessons,strict=not allow_missing)
        if published.get('part2LR06QualityRevisions'):
            report=json.loads((site/'v700/quality-lr06-part2-report.json').read_bytes())
            assert report['groups']==published['part2LR06QualityRevisions']['newGroups']==25
            assert report['audioClips']==published['part2LR06QualityRevisions']['newAudioCount']==100
            if not allow_missing:
                assert report['fullTimingVerified'] is True
                assert set(report['strictTiming'])=={'LR06'} and report['strictTiming']['LR06']['actualFiles']>200 and report['strictTiming']['LR06']['scheduledSeconds']<2700
    for group in lessons:
        part = group.get("part")
        if group.get("exam_type") != "LR" or group.get("track") != "toeic" or part not in [1, 2, 3, 4]:
            continue
        exam = group["exam"]
        gid = group["id"]
        if not isinstance(exam, str) or not re.fullmatch(r"LR\d+", exam) or gid in seen_groups:
            raise ValueError(f"Invalid or duplicate group: {exam}/{gid}")
        seen_groups.add(gid)
        rows = exams.setdefault(exam, {}).setdefault(str(part), [])
        out = {"id": gid, "questions": len(group["questions"]), "lines": []}
        for source in group["source"]:
            sid = source["id"]
            if sid in seen:
                raise ValueError(f"Duplicate Listening source ID: {sid}")
            seen.add(sid)
            audio = _get_audio(site, source, exam)
            if audio is None:
                missing.append(sid)
            out["lines"].append({
                "id": sid,
                "mp3": audio is not None,
                "cues": _split_count(cues, source, group, audio, invalid),
            })
        rows.append(out)
    if not exams:
        raise ValueError("No Listening exams found")
    # Orphan cue rows are not advertised, but stale dataset records fail strict CI.
    if set(cues) - seen:
        invalid.append(f"Cue IDs not in bank: {sorted(set(cues)-seen)[:5]}")
    if invalid or missing:
        msg = f"{len(missing)} missing MP3s, {len(invalid)} invalid cue rows."
        examples = (missing[:4] + invalid[:4])
        if not allow_missing:
            raise ValueError(msg + " " + "; ".join(examples))
        print("SPARSE FIXTURE WARNING: " + msg + " " + "; ".join(examples), file=sys.stderr)
    exam_rows = [{"id": exam, "parts": exams[exam]} for exam in sorted(exams, key=lambda e: int(e[2:]))]
    result = {"version": 1, "exams": exam_rows}
    target = site / "v700/listening-availability.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Listening catalog: {len(exam_rows)} exams, {len(seen)-len(missing)} available of {len(seen)} MP3 source rows, "
          f"{sum(line['cues'] for ex in exam_rows for groups in ex['parts'].values() for g in groups for line in g['lines'])} verified split cues")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, help="assembled static site, not the source repo")
    parser.add_argument("--allow-missing", action="store_true", help="for sparse local fixtures only")
    args = parser.parse_args()
    build(args.site, args.allow_missing)
