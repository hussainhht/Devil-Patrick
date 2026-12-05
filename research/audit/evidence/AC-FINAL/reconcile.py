"""Recompute candidate record counts and inspect artifact metadata offline."""
import csv
from collections import Counter
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import subprocess


OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[3]
RESEARCH = ROOT / "research"
LEAD = RESEARCH / "evidence"
FIXTURE = OUT / "node_modules" / "ac-final-candidate"
CANDIDATE = "bcba0c8210cb168d4d48c54a9bc8a53f6cc50dbc"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def rows(name, ref=CANDIDATE):
    content = git("show", f"{ref}:research/{name}.csv").decode("utf-8-sig")
    return list(csv.DictReader(content.splitlines(keepends=True)))


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def manifest(path):
    return {p.relative_to(path).as_posix(): {"bytes": p.stat().st_size, "sha256": digest(p)}
            for p in sorted(path.rglob("*")) if p.is_file()}


def run_all(stamp):
    base = LEAD / "test-outputs"
    summary = read_json(base / f"run-all_{stamp}_summary.json")
    return {
        "source": summary["source"],
        "summaryPassed": summary["passed"],
        "suites": [{"name": row["name"], "reportedPass": row["pass"],
                    "detail": row.get("detail"), "artifactExists": (ROOT / row["file"]).is_file()}
                   for row in summary["results"]],
    }


bugs = rows("BUG_REPORT")
tests = rows("TEST_RESULTS")
tasks = rows("AGENT_TASKS")
bug_links = {}
for row in bugs:
    links = re.findall(r"research/[^,;\s()]+(?:\.[a-z0-9]+)", " ".join([row["evidence"], row["verification_evidence"]]))
    bug_links[row["bug_id"]] = {link: (ROOT / link).exists() for link in links}
dispositions = Counter(
    next((label for label in ["fixed", "mitigated", "not reproducible"] if row["status"].startswith(label)), row["status"])
    for row in bugs
)
durations = {
    row["task_id"]: int((datetime.fromisoformat(row["completed_utc"].replace("Z", "+00:00")) -
                         datetime.fromisoformat(row["assigned_utc"].replace("Z", "+00:00"))).total_seconds())
    for row in tasks if row["task_id"] >= "T-004"
}
previous_tasks = {row["task_id"]: row for row in rows("AGENT_TASKS", "b9424d5")}
time_revisions = {
    row["task_id"]: {field: [previous_tasks[row["task_id"]][field], row[field]]
                     for field in ("assigned_utc", "completed_utc")
                     if previous_tasks[row["task_id"]][field] != row[field]}
    for row in tasks if row["task_id"] in previous_tasks
}
time_revisions = {key: value for key, value in time_revisions.items() if value}
token = read_json(LEAD / "agent-usage" / "token_usage_2026-12-05.json")
codex = {row["task"]: {"arithmeticTotal": row["input_tokens"] + row["output_tokens"],
                       "reportedTotal": row["total_tokens"]}
         for row in token["delegates"] if row["provider"] == "codex"}

rebuild = manifest(FIXTURE / "dist")
live = manifest(ROOT / "dist")
(OUT / "build-manifest.json").write_text(json.dumps(rebuild, indent=2) + "\n", encoding="utf-8")
lead_inventory = LEAD / "performance-data" / "build_ce6a8da_files.tsv"
listed = {}
for line in lead_inventory.read_text(encoding="utf-8-sig").splitlines()[2:]:
    number, sep, filename = line.partition("\t")
    if sep and number.isnumeric():
        listed[filename.removeprefix("dist/")] = int(number)

perf = read_json(LEAD / "performance-data" / "P02_perf_final_dist.json")
uncapped = read_json(LEAD / "performance-data" / "P03_uncapped_dist.json")
soak = read_json(LEAD / "test-outputs" / "soak_final" / "soak.json")
leak_dev = read_json(LEAD / "test-outputs" / "lead-dev" / "011_leak_probe_dev.json")
leak_final = read_json(LEAD / "test-outputs" / "run-all_2026-12-05T16-23-08-876Z_leak.json")
videos = sorted((LEAD / "recordings").glob("*.webm"))
video = json.loads(subprocess.check_output(
    ["ffprobe", "-v", "error", "-show_entries", "format=duration,size:stream=codec_type,width,height", "-of", "json",
     str(videos[0])], cwd=ROOT
))
result = {
    "candidate": CANDIDATE,
    "freezeCommit": git("rev-parse", "cp-05-game-freeze^{commit}").decode().strip(),
    "cp03CommitterTime": git("show", "-s", "--format=%cI", "fac8a38").decode().strip(),
    "freezeCommitterTime": git("show", "-s", "--format=%cI", "ce6a8da").decode().strip(),
    "commitCount": int(git("rev-list", "--count", CANDIDATE)),
    "remotes": git("remote").decode().splitlines(),
    "requirements": {"rows": len(rows("REQUIREMENTS")), "priorities": Counter(r["priority"] for r in rows("REQUIREMENTS"))},
    "bugs": {"rows": len(bugs), "dispositions": dispositions, "severities": Counter(r["severity"] for r in bugs),
             "finders": Counter(r["discovered_by"] for r in bugs), "fixAttempts": len(rows("BUG_FIX_ATTEMPTS")),
             "allArtifactPaths": bug_links},
    "tests": {"counts": Counter(r["result"] for r in tests),
              "TR017": run_all("2026-12-05T15-49-54-798Z"), "TR024": run_all("2026-12-05T16-23-08-876Z")},
    "tasks": {"durationsSeconds": durations, "sumSeconds": sum(durations.values()), "committedRevisions": time_revisions,
              "states": Counter(r["status"] for r in tasks if r["task_id"] >= "T-004")},
    "tokens": {"codex": codex, "codexSum": sum(row["arithmeticTotal"] for row in codex.values()),
               "leadInputSum": sum(token["lead"][field] for field in
                                   ("input_tokens_uncached", "cache_creation_input_tokens", "cache_read_input_tokens"))},
    "build": {"files": len(rebuild), "bytes": sum(item["bytes"] for item in rebuild.values()),
              "liveDistFiles": len(live), "liveDistMatches": live == rebuild,
              "leadListedFiles": len(listed),
              "leadListedSizeMismatches": [name for name, size in listed.items()
                                           if rebuild.get(name, {}).get("bytes") != size],
              "lockfileViteNode": read_json(ROOT / "package-lock.json")["packages"]["node_modules/vite"]["engines"]["node"]},
    "perf": {"P02Keys": list(perf), "P02Seconds": perf["secs"], "P02LoadMs": perf["loadMs"], "P03Scenes": uncapped["scenes"],
             "soakSummary": {key: soak[key] for key in ("secs", "frames", "avgFps", "p95", "p99", "max", "over50ms",
                                                       "maxNpcs", "maxParticles", "maxDecals", "restarts", "finalState",
                                                       "errors", "pass")},
             "crowdWindows": [{**{key: s[key] for key in ("atSec", "frames", "p95", "npcs", "alive")}}
                              for s in soak["crowded"]], "devLeakGrowth": leak_dev["heapGrowthFromCycle2MB"],
             "finalLeakGrowth": leak_final["heapGrowthFromCycle2MB"]},
    "TR023Video": video,
    "audioOriginalRestored": git("show", "fac8a38:research/evidence/test-outputs/E01_audio_check.json") ==
                            git("show", f"{CANDIDATE}:research/evidence/test-outputs/E01_audio_check_T006_original_fac8a38.json"),
}
(OUT / "record-reconciliation.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
