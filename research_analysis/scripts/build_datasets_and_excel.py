#!/usr/bin/env python3
"""
Reproducible Research Data Extraction, CSV Dataset Builder, and Excel Workbook Generator
Project: The Impact of Generative AI on Indie Game Development ("Devil Patrick")
Snapshot Baseline: 2026-12-05T17:10:23Z (2026-12-05T20:10:23+03:00)

Usage (to refresh if additional commits/logs are added later):
    python research_analysis/scripts/build_datasets_and_excel.py

Operational Guarantee:
    Strictly READ-ONLY on project source/research files. Writes ONLY under research_analysis/.
"""

import csv
import json
import math
import pathlib
import subprocess
from collections import Counter, defaultdict
from datetime import datetime, timezone

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT = pathlib.Path(__file__).resolve().parents[2]
RES = ROOT / "research"
AUD = RES / "audit"
OUT = ROOT / "research_analysis"
GRAPH_DIR = OUT / "GRAPH_DATA"

SNAPSHOT_UTC = "2026-12-05T18:32:00Z"
SNAPSHOT_LOCAL = "2026-12-05T21:32:00+03:00"
LAST_ACTIVITY_UTC = "2026-12-05T18:03:01Z"  # Completion of soak900_01bebb7.stdout.json


def read_csv_rows(path: pathlib.Path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def write_csv_rows(path: pathlib.Path, fieldnames: list[str], rows: list[dict]):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for r in rows:
            writer.writerow(r)


def parse_ts(ts_str: str) -> datetime:
    s = ts_str.strip()
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    return datetime.fromisoformat(s)


# Finder-assigned severity mapping from CR01_code_review.md (T-011 Gemini 4 Carbon)
CR01_FINDER_SEVERITY = {
    "BUG-110": "high",    # CR-001 (Lead downgraded to medium)
    "BUG-111": "high",    # CR-002 (Lead downgraded to medium)
    "BUG-112": "high",    # CR-003 (Lead downgraded to medium)
    "BUG-113": "high",    # CR-004 (Lead downgraded to low)
    "BUG-114": "medium",  # CR-005 (Lead downgraded to low)
    "BUG-115": "medium",  # CR-006 (Lead downgraded to low)
    "BUG-116": "medium",  # CR-007 (Lead downgraded to low)
    "BUG-117": "medium",  # CR-008 (Lead downgraded to low)
    "BUG-118": "medium",  # CR-009 (Lead downgraded to low)
    "BUG-119": "medium",  # CR-010 (Lead downgraded to low)
    "BUG-120": "low",     # CR-011 (match)
    "BUG-121": "low",     # CR-012 (match)
    "BUG-122": "low",     # CR-013 (Lead downgraded to nit)
    "BUG-123": "low",     # CR-014 (Lead downgraded to nit)
    "BUG-124": "low",     # CR-015 (Lead downgraded to nit)
    "BUG-125": "nit",     # CR-016 (match)
    "BUG-126": "low",     # CR-017 (match)
    "BUG-127": "low",     # CR-018 (Lead downgraded to nit)
}

# Technical category classification for all 43 recorded BUG_REPORT.csv entries (35 through AC-FINAL + 8 post-AC-FINAL)
BUG_TECH_CATEGORY = {
    "BUG-001": "Rendering & Shader Defect",
    "BUG-002": "Visual / Procedural Modeling Defect",
    "BUG-003": "Physics & Collision Error",
    "BUG-004": "Runtime Crash / Initialization Order",
    "BUG-005": "Rendering & Geometry NaN Defect",
    "BUG-006": "Agent Coordination / Workspace Interference",
    "BUG-007": "Logical / Numerical Edge Case",
    "BUG-008": "Syntax / Identifier Shadowing",
    "BUG-101": "Physics & Collision Error",
    "BUG-102": "Physics & Collision Error",
    "BUG-103": "Logical / Numerical Edge Case",
    "BUG-104": "Tooling & Test Defect",
    "BUG-105": "Runtime / Async Promise Error",
    "BUG-106": "Physics & Camera Collision Error",
    "BUG-107": "UI / Input & Accessibility Defect",
    "BUG-108": "UI / Input & Accessibility Defect",
    "BUG-109": "Visual / Procedural Modeling Defect",
    "BUG-110": "UI / Input & Accessibility Defect",
    "BUG-111": "State Management & Reset Leak",
    "BUG-112": "Logical / Numerical Edge Case",
    "BUG-113": "Physics & Collision Error",
    "BUG-114": "State Management & Reset Leak",
    "BUG-115": "Frame-Rate Dependence / Timing Logic",
    "BUG-116": "Physics & Collision Error",
    "BUG-117": "Physics & Collision Error",
    "BUG-118": "Audio Lifecycle & Resource Leak",
    "BUG-119": "Audio Lifecycle & Resource Leak",
    "BUG-120": "Logical / Numerical Edge Case",
    "BUG-121": "Performance / Per-Frame Allocation",
    "BUG-122": "Logical / Numerical Edge Case",
    "BUG-123": "State Management & Reset Leak",
    "BUG-124": "State Management & Reset Leak",
    "BUG-125": "Code Hygiene, Docs & Packaging",
    "BUG-126": "Audio Compatibility / Codec Fallback",
    "BUG-127": "Rendering & Shader Defect",
    "BUG-128": "Physics & Camera Collision Error",
    "BUG-129": "UI / Input & Accessibility Defect",
    "BUG-130": "Tooling & Test Defect",
    "BUG-131": "Tooling & Test Defect",
    "BUG-132": "Tooling & Test Defect",
    "BUG-133": "Tooling & Test Defect",
    "BUG-134": "Code Hygiene, Docs & Packaging",
    "BUG-135": "Code Hygiene, Docs & Packaging",
}


def classify_discovery_method(disc_str: str, introduced_by: str = "") -> str:
    d = disc_str.lower()
    if "code reviewer" in d:
        return "Independent Cross-Model Code Review (Static)"
    if "auditor" in d:
        return "Independent Browser & UX Audit"
    if "test-engineer" in d:
        return "Independent Automated Unit Testing"
    if "self code review" in d:
        return "Creator Pre-Execution Self-Review"
    if "visual review" in d or "viewer" in d:
        return "Creator Visual Inspection"
    if "log-020" in d and "engineer-audio" in introduced_by.lower():
        return "Lead Audit of Delegate Output (Cross-Agent)"
    return "Creator Automated E2E / Smoke Execution"


def build_all():
    OUT.mkdir(parents=True, exist_ok=True)
    GRAPH_DIR.mkdir(parents=True, exist_ok=True)

    tasks = read_csv_rows(RES / "AGENT_TASKS.csv")
    timeline = read_csv_rows(RES / "PROJECT_TIMELINE.csv")
    bugs = read_csv_rows(RES / "BUG_REPORT.csv")
    fixes = read_csv_rows(RES / "BUG_FIX_ATTEMPTS.csv")
    reqs = read_csv_rows(RES / "REQUIREMENTS.csv")
    req_changes = read_csv_rows(RES / "REQUIREMENT_CHANGES.csv")
    tests = read_csv_rows(RES / "TEST_RESULTS.csv")
    skills = read_csv_rows(RES / "SKILLS_LOG.csv")
    assets = read_csv_rows(RES / "ASSET_SOURCES.csv")
    r01_assets = read_csv_rows(RES / "evidence/agent-outputs/R01_assets.csv")
    metrics = read_csv_rows(RES / "EXPERIMENT_METRICS.csv")

    req_ver = read_csv_rows(AUD / "REQUIREMENT_VERIFICATION.csv")
    ind_tests = read_csv_rows(AUD / "INDEPENDENT_TEST_RESULTS.csv")
    ai_mistakes = read_csv_rows(AUD / "AI_MISTAKES.csv")
    bug_ver = read_csv_rows(AUD / "BUG_VERIFICATION.csv")
    qual_comp = read_csv_rows(AUD / "QUALITY_COMPARISON.csv")
    dec_aud = read_csv_rows(AUD / "DECISION_AUDIT.csv")
    hum_int = read_csv_rows(AUD / "HUMAN_INTERVENTIONS.csv")
    ag_rev = read_csv_rows(AUD / "AGENT_REVIEWS.csv")
    ev_idx_aud = read_csv_rows(AUD / "EVIDENCE_INDEX.csv")

    tok = json.loads((RES / "evidence/agent-usage/token_usage_2026-12-05.json").read_text(encoding="utf-8"))
    p01 = json.loads((RES / "evidence/test-outputs/lead-dev/P01_perf_baseline_dev.json").read_text(encoding="utf-8"))
    p02 = json.loads((RES / "evidence/performance-data/P02_perf_final_dist.json").read_text(encoding="utf-8"))
    p03 = json.loads((RES / "evidence/performance-data/P03_uncapped_dist.json").read_text(encoding="utf-8"))
    soak_lead = json.loads((RES / "evidence/test-outputs/soak_final/soak.json").read_text(encoding="utf-8"))
    soak_aud = json.loads((AUD / "evidence/AC-FINAL/soak/soak.json").read_text(encoding="utf-8"))
    leak_dev = json.loads((RES / "evidence/test-outputs/lead-dev/011_leak_probe_dev.json").read_text(encoding="utf-8"))
    leak_prod_lead = json.loads((RES / "evidence/test-outputs/run-all_2026-12-05T16-23-08-876Z_leak.json").read_text(encoding="utf-8"))
    leak_aud = json.loads((AUD / "evidence/AC-FINAL/leak.json").read_text(encoding="utf-8"))

    t0 = parse_ts("2026-12-05T13:22:33Z")

    # =========================================================================
    # 01_token_usage_by_model.csv
    # =========================================================================
    lead_u = tok["lead"]["input_tokens_uncached"]
    lead_cw = tok["lead"]["cache_creation_input_tokens"]
    lead_cr = tok["lead"]["cache_read_input_tokens"]
    lead_in = lead_u + lead_cw + lead_cr
    lead_out = tok["lead"]["output_tokens"]
    lead_tot = lead_in + lead_out

    son_d = [d for d in tok["delegates"] if d["model"] == "claude-sonnet-5-5"][0]
    son_in = son_d["input_tokens_uncached"] + son_d["cache_creation_input_tokens"] + son_d["cache_read_input_tokens"]
    son_out = son_d["output_tokens"]
    son_tot = son_in + son_out

    sol_ds = [d for d in tok["delegates"] if d["model"] == "gpt-6.2-sol"]
    sol_in = sum(d["input_tokens"] for d in sol_ds)
    sol_cr = sum(d["cached_input_tokens"] for d in sol_ds)
    sol_u = sol_in - sol_cr
    sol_out = sum(d["output_tokens"] for d in sol_ds)
    sol_reas = sum(d["reasoning_output_tokens"] for d in sol_ds)
    sol_tot = sum(d["total_tokens"] for d in sol_ds)

    ast_ds = [d for d in tok["delegates"] if d["model"] == "gpt-6.2-astra"]
    ast_in = sum(d["input_tokens"] for d in ast_ds)
    ast_cr = sum(d["cached_input_tokens"] for d in ast_ds)
    ast_u = ast_in - ast_cr
    ast_out = sum(d["output_tokens"] for d in ast_ds)
    ast_reas = sum(d["reasoning_output_tokens"] for d in ast_ds)
    ast_tot = sum(d["total_tokens"] for d in ast_ds)

    recorded_total = lead_tot + sol_tot + son_tot + ast_tot
    recorded_out_total = lead_out + sol_out + son_out + ast_out

    ds_01 = [
        {
            "model": "claude-opus-5-5",
            "provider": "Claude Code (claudeAgent)",
            "roles": "Lead Orchestrator & Core Developer",
            "tasks_covered": "Lead session to 16:16:28Z (incl. T-001..T-003)",
            "tasks_missing_tokens": "Lead close-out & post-audit work after 16:16:28Z",
            "uncached_input_tokens": lead_u,
            "cache_write_input_tokens": lead_cw,
            "cached_read_input_tokens": lead_cr,
            "total_input_tokens": lead_in,
            "output_tokens": lead_out,
            "reasoning_tokens_subset": "",
            "total_processed_tokens": lead_tot,
            "cached_input_pct": round(lead_cr / lead_in * 100, 2),
            "share_of_recorded_total_pct": round(lead_tot / recorded_total * 100, 2),
            "share_of_recorded_output_pct": round(lead_out / recorded_out_total * 100, 2),
            "data_status": "measured (partial window to 16:16:28Z)",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "model": "gpt-6.2-sol (high)",
            "provider": "Codex",
            "roles": "Independent Research Auditor",
            "tasks_covered": "T-004 (AC-01), T-009 (AC-02)",
            "tasks_missing_tokens": "T-013 (AC-FINAL, ran 16:27-16:52Z after export)",
            "uncached_input_tokens": sol_u,
            "cache_write_input_tokens": "",
            "cached_read_input_tokens": sol_cr,
            "total_input_tokens": sol_in,
            "output_tokens": sol_out,
            "reasoning_tokens_subset": sol_reas,
            "total_processed_tokens": sol_tot,
            "cached_input_pct": round(sol_cr / sol_in * 100, 2),
            "share_of_recorded_total_pct": round(sol_tot / recorded_total * 100, 2),
            "share_of_recorded_output_pct": round(sol_out / recorded_out_total * 100, 2),
            "data_status": "measured (2 of 3 auditor runs)",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "model": "claude-sonnet-5-5",
            "provider": "Claude Code (claudeAgent)",
            "roles": "Independent Test Engineer",
            "tasks_covered": "T-008",
            "tasks_missing_tokens": "none",
            "uncached_input_tokens": son_d["input_tokens_uncached"],
            "cache_write_input_tokens": son_d["cache_creation_input_tokens"],
            "cached_read_input_tokens": son_d["cache_read_input_tokens"],
            "total_input_tokens": son_in,
            "output_tokens": son_d["output_tokens"],
            "reasoning_tokens_subset": "",
            "total_processed_tokens": son_tot,
            "cached_input_pct": round(son_d["cache_read_input_tokens"] / son_in * 100, 2),
            "share_of_recorded_total_pct": round(son_tot / recorded_total * 100, 2),
            "share_of_recorded_output_pct": round(son_d["output_tokens"] / recorded_out_total * 100, 2),
            "data_status": "measured (complete)",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "model": "gpt-6.2-astra (high)",
            "provider": "Codex",
            "roles": "Audio Software Engineer",
            "tasks_covered": "T-006 (E-01), T-012 (E-01b)",
            "tasks_missing_tokens": "none",
            "uncached_input_tokens": ast_u,
            "cache_write_input_tokens": "",
            "cached_read_input_tokens": ast_cr,
            "total_input_tokens": ast_in,
            "output_tokens": ast_out,
            "reasoning_tokens_subset": ast_reas,
            "total_processed_tokens": ast_tot,
            "cached_input_pct": round(ast_cr / ast_in * 100, 2),
            "share_of_recorded_total_pct": round(ast_tot / recorded_total * 100, 2),
            "share_of_recorded_output_pct": round(ast_out / recorded_out_total * 100, 2),
            "data_status": "measured (complete)",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "model": "gemini-4-neon (high)",
            "provider": "Antigravity",
            "roles": "Researcher (R-01) & 3D Fish Modeller (E-02)",
            "tasks_covered": "none",
            "tasks_missing_tokens": "T-005, T-007 (shared SQLite DB not opened)",
            "uncached_input_tokens": "",
            "cache_write_input_tokens": "",
            "cached_read_input_tokens": "",
            "total_input_tokens": "",
            "output_tokens": "",
            "reasoning_tokens_subset": "",
            "total_processed_tokens": "",
            "cached_input_pct": "",
            "share_of_recorded_total_pct": "",
            "share_of_recorded_output_pct": "",
            "data_status": "unavailable (privacy boundary)",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "model": "gemini-4-carbon (high)",
            "provider": "Antigravity",
            "roles": "Senior Code Reviewer (CR-01b)",
            "tasks_covered": "none",
            "tasks_missing_tokens": "T-011 (shared SQLite DB not opened)",
            "uncached_input_tokens": "",
            "cache_write_input_tokens": "",
            "cached_read_input_tokens": "",
            "total_input_tokens": "",
            "output_tokens": "",
            "reasoning_tokens_subset": "",
            "total_processed_tokens": "",
            "cached_input_pct": "",
            "share_of_recorded_total_pct": "",
            "share_of_recorded_output_pct": "",
            "data_status": "unavailable (privacy boundary)",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "model": "deepseek-v4-pro (high)",
            "provider": "DeepSeek Harness",
            "roles": "Attempted Code Reviewer (CR-01)",
            "tasks_covered": "T-010 (failed before model turn)",
            "tasks_missing_tokens": "none (aborted on Insufficient Balance)",
            "uncached_input_tokens": 0,
            "cache_write_input_tokens": 0,
            "cached_read_input_tokens": 0,
            "total_input_tokens": 0,
            "output_tokens": 0,
            "reasoning_tokens_subset": 0,
            "total_processed_tokens": 0,
            "cached_input_pct": "",
            "share_of_recorded_total_pct": 0.0,
            "share_of_recorded_output_pct": 0.0,
            "data_status": "measured (0 tokens; provider billing block)",
            "source": "research/AGENT_TASKS.csv; token_usage_2026-12-05.json",
        },
    ]
    write_csv_rows(GRAPH_DIR / "01_token_usage_by_model.csv", list(ds_01[0].keys()), ds_01)

    # Note: 02_estimated_cost_by_model.csv is intentionally omitted per Section 15 & 18
    # because per-token API tariffs and subscription invoices do not exist in project evidence.

    # =========================================================================
    # 03_token_type_distribution.csv
    # =========================================================================
    tot_cr = lead_cr + son_d["cache_read_input_tokens"] + sol_cr + ast_cr
    tot_cw = lead_cw + son_d["cache_creation_input_tokens"]
    tot_u = lead_u + son_d["input_tokens_uncached"] + sol_u + ast_u
    tot_reas = sol_reas + ast_reas
    tot_nonreas_out = recorded_out_total - tot_reas

    ds_03 = [
        {
            "token_type": "Cached Input (Cache Read)",
            "claude_tokens": lead_cr + son_d["cache_read_input_tokens"],
            "codex_tokens": sol_cr + ast_cr,
            "total_recorded_tokens": tot_cr,
            "pct_of_recorded_tokens": round(tot_cr / recorded_total * 100, 3),
            "unit": "tokens",
            "notes": "Reused prompt/context prefix tokens across turns",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "token_type": "Cache-Write Input (Cache Creation)",
            "claude_tokens": tot_cw,
            "codex_tokens": "",
            "total_recorded_tokens": tot_cw,
            "pct_of_recorded_tokens": round(tot_cw / recorded_total * 100, 3),
            "unit": "tokens",
            "notes": "Separately metered by Claude; Codex groups non-cached input together",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "token_type": "Uncached Input",
            "claude_tokens": lead_u + son_d["input_tokens_uncached"],
            "codex_tokens": sol_u + ast_u,
            "total_recorded_tokens": tot_u,
            "pct_of_recorded_tokens": round(tot_u / recorded_total * 100, 3),
            "unit": "tokens",
            "notes": "Codex uncached = input_tokens - cached_input_tokens",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "token_type": "Output (Standard + Claude Thinking)",
            "claude_tokens": lead_out + son_d["output_tokens"],
            "codex_tokens": (sol_out - sol_reas) + (ast_out - ast_reas),
            "total_recorded_tokens": tot_nonreas_out,
            "pct_of_recorded_tokens": round(tot_nonreas_out / recorded_total * 100, 3),
            "unit": "tokens",
            "notes": "Claude output_tokens bundles extended thinking; Codex non-reasoning output separated",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
        {
            "token_type": "Output (Codex Reasoning Subset)",
            "claude_tokens": "",
            "codex_tokens": tot_reas,
            "total_recorded_tokens": tot_reas,
            "pct_of_recorded_tokens": round(tot_reas / recorded_total * 100, 3),
            "unit": "tokens",
            "notes": "Separately reported reasoning_output_tokens for T-004, T-006, T-009, T-012",
            "source": "research/evidence/agent-usage/token_usage_2026-12-05.json",
        },
    ]
    write_csv_rows(GRAPH_DIR / "03_token_type_distribution.csv", list(ds_03[0].keys()), ds_03)

    # =========================================================================
    # 04_development_time_by_phase.csv (Total active span to 18:03:01Z = 280.47 min = 16,828 s)
    # =========================================================================
    tot_active_sec = 16828  # 13:22:33Z -> 18:03:01Z (soak900_01bebb7 completion)
    ds_04 = [
        {
            "phase_id": "P1",
            "phase_name": "Setup, Environment Discovery & Record Bootstrap",
            "activity_group": "Planning & Setup",
            "start_utc": "2026-12-05T13:22:33Z",
            "end_utc": "2026-12-05T13:27:39Z",
            "wall_clock_minutes": 5.10,
            "share_of_active_280m_pct": round(306 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 0.28,
            "notes": "Lead T-001..T-003; T-004 AC-01 launched at 13:27:22Z and overlapped Phase 2",
            "source": "PROJECT_TIMELINE.csv; AGENT_TASKS.csv",
        },
        {
            "phase_id": "P2",
            "phase_name": "Research, Tech Selection, Assets & Skills",
            "activity_group": "Research & Planning",
            "start_utc": "2026-12-05T13:27:39Z",
            "end_utc": "2026-12-05T13:43:36Z",
            "wall_clock_minutes": 15.95,
            "share_of_active_280m_pct": round(957 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 19.40,
            "notes": "Includes D-002 matrix, GDD v1.0, Kenney/Incompetech downloads, threejs-skills, R-01 (7.5m) & AC-01 (11.9m)",
            "source": "PROJECT_TIMELINE.csv; DEVELOPMENT_LOG.md LOG-007..012",
        },
        {
            "phase_id": "P3a",
            "phase_name": "Core Implementation & Parallel Subsystem Build",
            "activity_group": "Implementation",
            "start_utc": "2026-12-05T13:43:36Z",
            "end_utc": "2026-12-05T14:05:00Z",
            "wall_clock_minutes": 21.40,
            "share_of_active_280m_pct": round(1284 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 29.60,
            "notes": "Lead core + pre-pivot character/houses; parallel Codex E-01 audio (8.57m) & Gemini E-02 fish (21.03m of 30.22m); first smoke boot",
            "source": "DEVELOPMENT_LOG.md LOG-013; AGENT_TASKS.csv",
        },
        {
            "phase_id": "P3b",
            "phase_name": "Autonomous IP Redesign Pivot & First Playable Tag",
            "activity_group": "Rework (IP Policy Pivot)",
            "start_utc": "2026-12-05T14:05:00Z",
            "end_utc": "2026-12-05T14:17:42Z",
            "wall_clock_minutes": 12.70,
            "share_of_active_280m_pct": round(762 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 9.18,
            "notes": "Rebuilt original wrestler + Coral Row houses (RC-001..003), lighting tweaks, gameplay e2e 17/17 -> cp-03-first-playable (fac8a38)",
            "source": "DEVELOPMENT_LOG.md LOG-014; REQUIREMENT_CHANGES.csv",
        },
        {
            "phase_id": "P4",
            "phase_name": "Independent Unit Testing & E2E Strengthening",
            "activity_group": "Testing & Debugging",
            "start_utc": "2026-12-05T14:17:42Z",
            "end_utc": "2026-12-05T14:29:31Z",
            "wall_clock_minutes": 11.82,
            "share_of_active_280m_pct": round(709 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 16.77,
            "notes": "Sonnet T-008 74 unit tests (5.97m), Lead fixed BUG-101..103 & strengthened e2e/UI/P01 in dev-polish worktree; AC-02 running in parallel",
            "source": "DEVELOPMENT_LOG.md LOG-015; AGENT_TASKS.csv",
        },
        {
            "phase_id": "P5",
            "phase_name": "Cross-Model Code Review, AC-02 Audit & Defect Fixes",
            "activity_group": "Debugging & Rework",
            "start_utc": "2026-12-05T14:29:31Z",
            "end_utc": "2026-12-05T15:43:03Z",
            "wall_clock_minutes": 73.53,
            "share_of_active_280m_pct": round(4412 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 39.10,
            "notes": "DeepSeek T-010 block (0.35m), Gemini CR-01b 18 findings (17.55m), AC-02 finish (15.30m), Codex T-012 audio fixes (5.90m), Lead fixes + regressions R1-R9 -> cp-04",
            "source": "DEVELOPMENT_LOG.md LOG-016..017; PROJECT_TIMELINE.csv",
        },
        {
            "phase_id": "P6a",
            "phase_name": "Visual Tuning, Shader Warm-Up & Initial Code Freeze",
            "activity_group": "Optimization & Polish",
            "start_utc": "2026-12-05T15:43:03Z",
            "end_utc": "2026-12-05T15:51:31Z",
            "wall_clock_minutes": 8.47,
            "share_of_active_280m_pct": round(508 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 0.00,
            "notes": "Warmer sand tint, -25% terrain caustics, boot NPC shader warm-up, run-all pass -> cp-05-game-freeze (ce6a8da)",
            "source": "DEVELOPMENT_LOG.md LOG-018; git commit ce6a8da",
        },
        {
            "phase_id": "P6b",
            "phase_name": "Post-Freeze Acceptance Soak, Perf Probes & Media",
            "activity_group": "Testing & Evidence",
            "start_utc": "2026-12-05T15:51:31Z",
            "end_utc": "2026-12-05T16:05:10Z",
            "wall_clock_minutes": 13.65,
            "share_of_active_280m_pct": round(819 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 0.00,
            "notes": "300s soak, R10-R12 regressions, 10-cycle leak probe, P02/P03 perf probes, 48.4s WebM video, frame extraction (v1 hung, v2 ok), final screenshots",
            "source": "PROJECT_TIMELINE.csv EV-031..039; LOG-018",
        },
        {
            "phase_id": "P7a",
            "phase_name": "Research Reports, Record Audit & Final Candidate Tag",
            "activity_group": "Documentation",
            "start_utc": "2026-12-05T16:05:10Z",
            "end_utc": "2026-12-05T16:27:08Z",
            "wall_clock_minutes": 21.97,
            "share_of_active_280m_pct": round(1318 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 0.00,
            "notes": "Drafted & fact-checked reports (10+ self-corrections), token export, transcript time reconciliation, TR-024 -> cp-06 (bcba0c8)",
            "source": "DEVELOPMENT_LOG.md LOG-018..020; PROJECT_TIMELINE.csv EV-040..044",
        },
        {
            "phase_id": "P7b",
            "phase_name": "Final Independent Audit Gate (AC-FINAL) & Commit",
            "activity_group": "Independent Auditing",
            "start_utc": "2026-12-05T16:27:08Z",
            "end_utc": "2026-12-05T16:53:53Z",
            "wall_clock_minutes": 26.75,
            "share_of_active_280m_pct": round(1605 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 24.93,
            "notes": "Codex T-013 AC-FINAL independent rebuild/play/soak/scoring (Accept with conditions; hit ChatGPT usage limit at 16:52:04Z); committed 879b019",
            "source": "AGENT_TASKS.csv T-013; FINAL_INDEPENDENT_AUDIT.md",
        },
        {
            "phase_id": "P8a",
            "phase_name": "Post-Audit Remediation Commits (BUG-128..135)",
            "activity_group": "Post-Audit Rework",
            "start_utc": "2026-12-05T16:53:53Z",
            "end_utc": "2026-12-05T17:27:48Z",
            "wall_clock_minutes": 33.92,
            "share_of_active_280m_pct": round(2035 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 0.00,
            "notes": "Commits 038ad59, 389b241, 01bebb7: camera wall boom (R13), comic placement (R14), NPC LOD, C4h/C4 + fx-mutation, orphan leak probe, licenses, README",
            "source": "git log 038ad59..01bebb7; BUG_FIX_ATTEMPTS.csv FA-115..122",
        },
        {
            "phase_id": "P8b",
            "phase_name": "Post-Remediation Benchmark, 300s & 900s Soaks",
            "activity_group": "Post-Audit Verification & Records (Uncommitted)",
            "start_utc": "2026-12-05T17:27:48Z",
            "end_utc": LAST_ACTIVITY_UTC,
            "wall_clock_minutes": 35.22,
            "share_of_active_280m_pct": round(2113 / tot_active_sec * 100, 2),
            "parallel_delegate_minutes_in_window": 0.00,
            "notes": "run-all 9/9 (17:30Z), 3x60s bench_01bebb7 (17:42Z), soak300 (17:47Z), soak900 (18:03:01Z), uncommitted edits in 9 research/ files (no re-audit yet)",
            "source": "evidence/test-outputs/*_01bebb7*; git status",
        },
    ]
    write_csv_rows(GRAPH_DIR / "04_development_time_by_phase.csv", list(ds_04[0].keys()), ds_04)

    # =========================================================================
    # 05_bug_count_by_category.csv (All 43 BUG_REPORT.csv rows + N=35 AC-FINAL subset)
    # =========================================================================
    n_bugs = len(bugs)  # 43
    bugs_35 = [b for b in bugs if int(b["bug_id"].split("-")[1]) <= 127]
    cat_counts = Counter(BUG_TECH_CATEGORY[b["bug_id"]] for b in bugs)
    cat_counts_35 = Counter(BUG_TECH_CATEGORY[b["bug_id"]] for b in bugs_35)
    cat_bugs = defaultdict(list)
    for b in bugs:
        cat_bugs[BUG_TECH_CATEGORY[b["bug_id"]]].append(b["bug_id"])

    ds_05 = []
    for cat, cnt in cat_counts.most_common():
        c35 = cat_counts_35[cat]
        ds_05.append({
            "error_category": cat,
            "unique_bug_count_all_43": cnt,
            "percentage_of_43_bugs": round(cnt / n_bugs * 100, 2),
            "ac_final_subset_count_35": c35,
            "percentage_of_35_bugs": round(c35 / 35 * 100, 2),
            "bug_ids": ";".join(cat_bugs[cat]),
            "denominator_all": n_bugs,
            "source": "research/BUG_REPORT.csv; CR01_code_review.md",
        })
    write_csv_rows(GRAPH_DIR / "05_bug_count_by_category.csv", list(ds_05[0].keys()), ds_05)

    # =========================================================================
    # 06_bug_count_by_severity.csv
    # =========================================================================
    lead_sev = Counter(b["severity"].lower() for b in bugs)
    finder_sev = Counter(CR01_FINDER_SEVERITY.get(b["bug_id"], b["severity"].lower()) for b in bugs)
    lead_sev_35 = Counter(b["severity"].lower() for b in bugs_35)
    finder_sev_35 = Counter(CR01_FINDER_SEVERITY.get(b["bug_id"], b["severity"].lower()) for b in bugs_35)
    sev_order = [
        ("critical", "Critical (Blocks Boot / Core Loop)"),
        ("high", "High / Major (Breaks Core Feature or Mechanic)"),
        ("medium", "Medium (Material Functional or UX Defect)"),
        ("low", "Low / Minor (Localized Edge Case, Test, or Leak)"),
        ("nit", "Nit / Cosmetic (Polish, Docs, Predicates)"),
    ]
    ds_06 = []
    for key, label in sev_order:
        lc = lead_sev[key]
        fc = finder_sev[key]
        ds_06.append({
            "severity_key": key,
            "severity_label": label,
            "lead_bug_report_count_43": lc,
            "lead_bug_report_pct_43": round(lc / n_bugs * 100, 2),
            "finder_original_count_43": fc,
            "finder_original_pct_43": round(fc / n_bugs * 100, 2),
            "ac_final_35_lead_count": lead_sev_35[key],
            "ac_final_35_finder_count": finder_sev_35[key],
            "count_discrepancy_finder_minus_lead": fc - lc,
            "denominator": n_bugs,
            "notes": "Lead downgraded 14 of 18 Gemini CR-01b severities by 1-2 tiers when copying into BUG_REPORT.csv",
            "source": "research/BUG_REPORT.csv vs research/evidence/agent-outputs/CR01_code_review.md",
        })
    write_csv_rows(GRAPH_DIR / "06_bug_count_by_severity.csv", list(ds_06[0].keys()), ds_06)

    # =========================================================================
    # 07_resolved_vs_unresolved_bugs.csv
    # =========================================================================
    ds_07 = [
        {
            "disposition": "Fixed & Independently Verified by Auditor (AC-FINAL)",
            "lead_reported_count_43": 41,
            "lead_reported_pct_43": round(41 / n_bugs * 100, 2),
            "reconciled_verified_count_43": 32,
            "reconciled_verified_pct_43": round(32 / n_bugs * 100, 2),
            "ac_final_35_lead_count": 33,
            "ac_final_35_auditor_count": 32,
            "bug_ids_notes": "32 pre-AC-FINAL fixes verified closed by Auditor; Lead marks 41/43 fixed overall",
            "source": "BUG_REPORT.csv; audit/BUG_VERIFICATION.csv; FINAL_INDEPENDENT_AUDIT.md",
        },
        {
            "disposition": "Fixed Post-AC-FINAL (Lead E2E Verified; Unaudited by Auditor)",
            "lead_reported_count_43": 0,
            "lead_reported_pct_43": 0.00,
            "reconciled_verified_count_43": 9,
            "reconciled_verified_pct_43": round(9 / n_bugs * 100, 2),
            "ac_final_35_lead_count": 0,
            "ac_final_35_auditor_count": 1,
            "bug_ids_notes": "BUG-106 (partly fixed at AC-FINAL) + BUG-128..135 fixed in 038ad59..01bebb7; pass run-all 9/9 & soak900, no post-fix audit run",
            "source": "BUG_REPORT.csv BUG-128..135; run-all_2026-12-05T17-27-53-946Z_summary.json",
        },
        {
            "disposition": "Mitigated (Process / Build Isolation; HMR Unconfirmed)",
            "lead_reported_count_43": 1,
            "lead_reported_pct_43": round(1 / n_bugs * 100, 2),
            "reconciled_verified_count_43": 1,
            "reconciled_verified_pct_43": round(1 / n_bugs * 100, 2),
            "ac_final_35_lead_count": 1,
            "ac_final_35_auditor_count": 1,
            "bug_ids_notes": "BUG-006: Suspected Vite HMR reload (inferred, not captured: M-L10); mitigated via git worktree + --dist builds",
            "source": "BUG_REPORT.csv; FA-114; audit/BUG_VERIFICATION.csv BV-ACF-003",
        },
        {
            "disposition": "Not Reproducible (Root Cause Unconfirmed)",
            "lead_reported_count_43": 1,
            "lead_reported_pct_43": round(1 / n_bugs * 100, 2),
            "reconciled_verified_count_43": 1,
            "reconciled_verified_pct_43": round(1 / n_bugs * 100, 2),
            "ac_final_35_lead_count": 1,
            "ac_final_35_auditor_count": 1,
            "bug_ids_notes": "BUG-005: Pre-pivot merged geometry NaN bounding sphere; disappeared after house replacement without causal isolation",
            "source": "BUG_REPORT.csv; FA-005; audit/BUG_VERIFICATION.csv BV-ACF-002",
        },
    ]
    write_csv_rows(GRAPH_DIR / "07_resolved_vs_unresolved_bugs.csv", list(ds_07[0].keys()), ds_07)

    # =========================================================================
    # 08_bug_fix_attempts.csv (All 30 rows in BUG_FIX_ATTEMPTS.csv)
    # =========================================================================
    ds_08 = []
    for fa in fixes:
        aid = fa["attempt_id"]
        bid_num = int(aid.split("-")[1])
        if aid in ("FA-112", "FA-113", "FA-114"):
            atype = "Administrative Closure Record (No Code Edit)"
        elif aid == "FA-111":
            atype = "Regression Test Correction (M-L06)"
        elif aid == "FA-005":
            atype = "No Targeted Fix (Disappeared After IP Pivot)"
        elif aid == "FA-006":
            atype = "Process Mitigation Plan"
        elif aid in ("FA-109", "FA-110"):
            atype = "Batched Multi-Bug Code Fix"
        elif aid in ("FA-115", "FA-116"):
            atype = "Post-Audit Multi-Iteration Code Fix"
        elif bid_num >= 117:
            atype = "Post-Audit Code / Test / Packaging Fix"
        else:
            atype = "Single-Bug Code Fix"
        aud_st = (
            "Partly fixed at AC-FINAL -> Remediated in FA-115 (unaudited)" if fa["bug_id"] == "BUG-106" else
            "Post-AC-FINAL Lead E2E Verified (Not Re-Audited)" if bid_num >= 115 else
            "Verified / Accepted at AC-FINAL"
        )
        ds_08.append({
            "attempt_id": aid,
            "bug_id": fa["bug_id"],
            "attempt_type": atype,
            "timestamp_utc": fa["timestamp_utc"],
            "agent": fa["agent"],
            "model": fa["model"],
            "outcome_lead": fa["outcome"],
            "auditor_status": aud_st,
            "duration_raw": fa["duration_min"],
            "source": "research/BUG_FIX_ATTEMPTS.csv",
        })
    write_csv_rows(GRAPH_DIR / "08_bug_fix_attempts.csv", list(ds_08[0].keys()), ds_08)

    # =========================================================================
    # 09_bug_discovery_methods.csv
    # =========================================================================
    disc_counts = Counter(classify_discovery_method(b["discovered_by"], b["introduced_by"]) for b in bugs)
    disc_counts_35 = Counter(classify_discovery_method(b["discovered_by"], b["introduced_by"]) for b in bugs_35)
    disc_bugs = defaultdict(list)
    for b in bugs:
        disc_bugs[classify_discovery_method(b["discovered_by"], b["introduced_by"])].append(b["bug_id"])

    ds_09 = []
    for method, cnt in disc_counts.most_common():
        is_ext = ("Independent" in method) or ("Cross-Agent" in method)
        c35 = disc_counts_35[method]
        ds_09.append({
            "discovery_method": method,
            "discovering_role": (
                "Gemini 4 Carbon (CR-01b)" if "Code Review" in method else
                "Codex gpt-6.2-sol (AC-02 & AC-FINAL)" if "UX Audit" in method else
                "Claude Sonnet 5.5 (T-008)" if "Unit Testing" in method else
                "Claude Opus 5.5 (Lead auditing T-006)" if "Cross-Agent" in method else
                "Claude Opus 5.5 (Lead)"
            ),
            "independent_of_author": "yes" if is_ext else "no",
            "bug_count_all_43": cnt,
            "percentage_of_43_bugs": round(cnt / n_bugs * 100, 2),
            "ac_final_35_count": c35,
            "percentage_of_35_bugs": round(c35 / 35 * 100, 2),
            "bug_ids": ";".join(disc_bugs[method]),
            "denominator": n_bugs,
            "source": "research/BUG_REPORT.csv",
        })
    write_csv_rows(GRAPH_DIR / "09_bug_discovery_methods.csv", list(ds_09[0].keys()), ds_09)

    # =========================================================================
    # 10_agent_task_completion.csv
    # =========================================================================
    ds_10 = [
        {
            "agent_role": "Lead Orchestrator & Core Dev",
            "provider": "Claude Code (claudeAgent)",
            "model": "claude-opus-5-5",
            "tasks_assigned": 3,
            "tasks_completed_lead": 3,
            "tasks_failed_or_blocked": 0,
            "auditor_verified_successful": 1,
            "auditor_partially_successful": 2,
            "auditor_blocked": 0,
            "unregistered_workstreams": "Core implementation (LOG-013/014) + fixes/close-out (LOG-017..020): both Partially Successful per Auditor",
            "wall_clock_task_seconds": 205,
            "wall_clock_task_minutes": 3.42,
            "source": "AGENT_TASKS.csv; audit/AGENT_REVIEWS.csv",
        },
        {
            "agent_role": "Independent Research Auditor",
            "provider": "Codex",
            "model": "gpt-6.2-sol (high)",
            "tasks_assigned": 3,
            "tasks_completed_lead": 3,
            "tasks_failed_or_blocked": 0,
            "auditor_verified_successful": 2,
            "auditor_partially_successful": 0,
            "auditor_blocked": 0,
            "unregistered_workstreams": "T-004 AC-01, T-009 AC-02, T-013 AC-FINAL (T-013 completed files then hit ChatGPT usage limit; not self-adjudicated)",
            "wall_clock_task_seconds": 3793,
            "wall_clock_task_minutes": 63.22,
            "source": "AGENT_TASKS.csv; audit/AGENT_REVIEWS.csv",
        },
        {
            "agent_role": "Audio Software Engineer",
            "provider": "Codex",
            "model": "gpt-6.2-astra (high)",
            "tasks_assigned": 2,
            "tasks_completed_lead": 2,
            "tasks_failed_or_blocked": 0,
            "auditor_verified_successful": 2,
            "auditor_partially_successful": 0,
            "auditor_blocked": 0,
            "unregistered_workstreams": "T-006 E-01 AudioEngine + T-012 E-01b lifecycle/codec fixes",
            "wall_clock_task_seconds": 868,
            "wall_clock_task_minutes": 14.47,
            "source": "AGENT_TASKS.csv; audit/AGENT_REVIEWS.csv",
        },
        {
            "agent_role": "Researcher & Discovery (R-01)",
            "provider": "Antigravity",
            "model": "gemini-4-neon (high)",
            "tasks_assigned": 1,
            "tasks_completed_lead": 1,
            "tasks_failed_or_blocked": 0,
            "auditor_verified_successful": 0,
            "auditor_partially_successful": 1,
            "auditor_blocked": 0,
            "unregistered_workstreams": "T-005: 37 asset rows + 9 skills; 1 inaccurate Kenney direct-ZIP claim (M-009)",
            "wall_clock_task_seconds": 450,
            "wall_clock_task_minutes": 7.50,
            "source": "AGENT_TASKS.csv; audit/AGENT_REVIEWS.csv",
        },
        {
            "agent_role": "3D Character Modeller (E-02)",
            "provider": "Antigravity",
            "model": "gemini-4-neon (high)",
            "tasks_assigned": 1,
            "tasks_completed_lead": 1,
            "tasks_failed_or_blocked": 0,
            "auditor_verified_successful": 0,
            "auditor_partially_successful": 1,
            "auditor_blocked": 0,
            "unregistered_workstreams": "T-007: 6 citizen types + tough + police (3 iterations); minor lead IP guard; HMR overlap BUG-006",
            "wall_clock_task_seconds": 1813,
            "wall_clock_task_minutes": 30.22,
            "source": "AGENT_TASKS.csv; audit/AGENT_REVIEWS.csv",
        },
        {
            "agent_role": "Independent Test Engineer",
            "provider": "Claude Code (claudeAgent)",
            "model": "claude-sonnet-5-5",
            "tasks_assigned": 1,
            "tasks_completed_lead": 1,
            "tasks_failed_or_blocked": 0,
            "auditor_verified_successful": 0,
            "auditor_partially_successful": 1,
            "auditor_blocked": 0,
            "unregistered_workstreams": "T-008: 74 unit tests + run-all + TEST_PLAN; 1 disclosed out-of-scope package.json fix (BUG-104)",
            "wall_clock_task_seconds": 358,
            "wall_clock_task_minutes": 5.97,
            "source": "AGENT_TASKS.csv; audit/AGENT_REVIEWS.csv",
        },
        {
            "agent_role": "Senior Code Reviewer (CR-01b)",
            "provider": "Antigravity",
            "model": "gemini-4-carbon (high)",
            "tasks_assigned": 1,
            "tasks_completed_lead": 1,
            "tasks_failed_or_blocked": 0,
            "auditor_verified_successful": 1,
            "auditor_partially_successful": 0,
            "auditor_blocked": 0,
            "unregistered_workstreams": "T-011: 16 confirmed + 2 suspected findings across src/; 0 rejected as false",
            "wall_clock_task_seconds": 1053,
            "wall_clock_task_minutes": 17.55,
            "source": "AGENT_TASKS.csv; audit/AGENT_REVIEWS.csv",
        },
        {
            "agent_role": "Attempted Code Reviewer (CR-01)",
            "provider": "DeepSeek Harness",
            "model": "deepseek-v4-pro (high)",
            "tasks_assigned": 1,
            "tasks_completed_lead": 0,
            "tasks_failed_or_blocked": 1,
            "auditor_verified_successful": 0,
            "auditor_partially_successful": 0,
            "auditor_blocked": 1,
            "unregistered_workstreams": "T-010: 3 rejected model-id calls + provider Insufficient Balance block; replaced by T-011",
            "wall_clock_task_seconds": 21,
            "wall_clock_task_minutes": 0.35,
            "source": "AGENT_TASKS.csv; audit/AGENT_REVIEWS.csv",
        },
    ]
    write_csv_rows(GRAPH_DIR / "10_agent_task_completion.csv", list(ds_10[0].keys()), ds_10)

    # =========================================================================
    # 11_agent_errors.csv (All 43 BUG_REPORT.csv rows + M-L01..M-L10)
    # =========================================================================
    ds_11 = [
        {
            "agent_or_role": "Claude Opus 5.5 (Lead)",
            "bugs_introduced_bug_report": 38,
            "bugs_discovered_bug_report": 11,
            "bugs_resolved_bug_report": 37,
            "process_and_record_mistakes": 10,
            "notes": "Wrote ~70% of codebase (38/43 bugs; 31/35 at AC-FINAL); found 10 own + 1 Codex BUG-132; 10 logged mistakes M-L01..10 (5 timestamp errors + M-L10 inferred HMR quote)",
            "source": "BUG_REPORT.csv; DEVELOPMENT_LOG.md; AGENT_PERFORMANCE.md",
        },
        {
            "agent_or_role": "Codex gpt-6.2-astra (Audio Engineer)",
            "bugs_introduced_bug_report": 4,
            "bugs_discovered_bug_report": 0,
            "bugs_resolved_bug_report": 3,
            "process_and_record_mistakes": 0,
            "notes": "Introduced CR-009/010/017 (fixed in T-012) + BUG-132 hard-coded E01_audio_check.json path (fixed by Lead in 01bebb7)",
            "source": "BUG_REPORT.csv BUG-118,119,126,132; E01b_audio_fixes.md",
        },
        {
            "agent_or_role": "Gemini 4 Carbon (Code Reviewer)",
            "bugs_introduced_bug_report": 0,
            "bugs_discovered_bug_report": 18,
            "bugs_resolved_bug_report": 0,
            "process_and_record_mistakes": 0,
            "notes": "Read-only review T-011 found 15 bugs in Lead code and 3 in Codex audio code (41.9% of 43 bugs; 51.4% of AC-FINAL 35)",
            "source": "BUG_REPORT.csv BUG-110..127; CR01_code_review.md",
        },
        {
            "agent_or_role": "Codex gpt-6.2-sol (Auditor)",
            "bugs_introduced_bug_report": 0,
            "bugs_discovered_bug_report": 10,
            "bugs_resolved_bug_report": 0,
            "process_and_record_mistakes": 2,
            "notes": "Found BUG-106..109 at AC-02 (4) + BUG-128..130,133..135 at AC-FINAL (6); 2 self-corrected probe slips (IT-AC02-001; M-ACF-05)",
            "source": "BUG_REPORT.csv; audit/AI_MISTAKES.csv; INDEPENDENT_TEST_RESULTS.csv",
        },
        {
            "agent_or_role": "Claude Sonnet 5.5 (Test Engineer)",
            "bugs_introduced_bug_report": 0,
            "bugs_discovered_bug_report": 4,
            "bugs_resolved_bug_report": 1,
            "process_and_record_mistakes": 2,
            "notes": "Found BUG-101..104 + 4 weak lead e2e checks; fixed BUG-104 out-of-scope (disclosed); 1 own unit assertion bug U-211 fixed in TR-102",
            "source": "BUG_REPORT.csv; TEST_RESULTS.csv TR-101..106",
        },
        {
            "agent_or_role": "Gemini 4 Neon (Researcher & Fish Modeller)",
            "bugs_introduced_bug_report": 0,
            "bugs_discovered_bug_report": 0,
            "bugs_resolved_bug_report": 0,
            "process_and_record_mistakes": 3,
            "notes": "1 wrong Kenney URL claim in R-01 (M-009); 2 internal FishModel v1/v2 iterations fixed pre-handoff; shared-checkout edit linked to suspected BUG-006",
            "source": "E02_fish_report.md; audit/AI_MISTAKES.csv M-009, M-010",
        },
        {
            "agent_or_role": "Shared Multi-Agent Process / DeepSeek Provider",
            "bugs_introduced_bug_report": 1,
            "bugs_discovered_bug_report": 0,
            "bugs_resolved_bug_report": 0,
            "process_and_record_mistakes": 1,
            "notes": "BUG-006 suspected shared workspace HMR (inferred, M-L10); T-010 DeepSeek blocked by provider Insufficient Balance",
            "source": "BUG_REPORT.csv BUG-006; AGENT_TASKS.csv T-010",
        },
    ]
    write_csv_rows(GRAPH_DIR / "11_agent_errors.csv", list(ds_11[0].keys()), ds_11)

    # =========================================================================
    # 12_agent_resource_consumption.csv
    # =========================================================================
    tok_by_task = {d["task"].split()[0]: d for d in tok["delegates"]}
    ds_12 = [
        {
            "task_id": "LEAD-SESSION",
            "agent_name": "Lead (Full Session to 16:16:28Z)",
            "provider": "claudeAgent",
            "model": "claude-opus-5-5",
            "duration_seconds": 10435,
            "duration_minutes": 173.92,
            "input_tokens": lead_in,
            "cached_input_tokens": lead_cr,
            "output_tokens": lead_out,
            "total_tokens": lead_tot,
            "verified_incremental_cost_usd": 0.0,
            "estimated_api_cost_usd": "",
            "token_status": "measured (to 16:16:28Z; excludes later close-out & post-audit)",
            "source": "token_usage_2026-12-05.json; EXPERIMENT_METRICS.csv",
        }
    ]
    for t in tasks:
        tid = t["task_id"]
        dur_s = int((parse_ts(t["completed_utc"]) - parse_ts(t["assigned_utc"])).total_seconds())
        td = tok_by_task.get(tid)
        if tid in ("T-001", "T-002", "T-003"):
            in_t, cr_t, out_t, tot_t = "", "", "", ""
            t_stat = "included in LEAD-SESSION aggregate"
        elif tid == "T-010":
            in_t, cr_t, out_t, tot_t = 0, 0, 0, 0
            t_stat = "measured (0 tokens; failed pre-turn on balance)"
        elif td:
            if "input_tokens_uncached" in td:
                in_t = td["input_tokens_uncached"] + td["cache_creation_input_tokens"] + td["cache_read_input_tokens"]
                cr_t = td["cache_read_input_tokens"]
                out_t = td["output_tokens"]
                tot_t = in_t + out_t
            else:
                in_t = td["input_tokens"]
                cr_t = td["cached_input_tokens"]
                out_t = td["output_tokens"]
                tot_t = td["total_tokens"]
            t_stat = "measured"
        else:
            in_t, cr_t, out_t, tot_t = "", "", "", ""
            t_stat = "unavailable (shared Gemini SQLite or post-16:16Z T-013)"

        ds_12.append({
            "task_id": tid,
            "agent_name": t["agent_name"],
            "provider": t["provider"],
            "model": t["model"],
            "duration_seconds": dur_s,
            "duration_minutes": round(dur_s / 60, 2),
            "input_tokens": in_t,
            "cached_input_tokens": cr_t,
            "output_tokens": out_t,
            "total_tokens": tot_t,
            "verified_incremental_cost_usd": 0.0,
            "estimated_api_cost_usd": "",
            "token_status": t_stat,
            "source": "AGENT_TASKS.csv; token_usage_2026-12-05.json",
        })
    write_csv_rows(GRAPH_DIR / "12_agent_resource_consumption.csv", list(ds_12[0].keys()), ds_12)

    # =========================================================================
    # 13_test_pass_fail_distribution.csv
    # =========================================================================
    ds_13 = [
        {"ledger_or_suite": "Lead TEST_RESULTS.csv (Execution Rows)", "outcome": "PASS", "count": 23, "denominator": 32, "percentage": round(23/32*100, 2), "notes": "Includes TR-024 final candidate run-all (EXPERIMENT_METRICS.csv had stale 22/31)", "source": "research/TEST_RESULTS.csv"},
        {"ledger_or_suite": "Lead TEST_RESULTS.csv (Execution Rows)", "outcome": "FAIL (Initial Defect Exposure)", "count": 5, "denominator": 32, "percentage": round(5/32*100, 2), "notes": "TR-001 boot crash, TR-101 Node 22 runner, TR-102 test bug, TR-103 wrapAngle, TR-106 Colliders", "source": "research/TEST_RESULTS.csv"},
        {"ledger_or_suite": "Lead TEST_RESULTS.csv (Execution Rows)", "outcome": "PARTIAL", "count": 1, "denominator": 32, "percentage": round(1/32*100, 2), "notes": "TR-002 first boot with NaN bounding-sphere console error", "source": "research/TEST_RESULTS.csv"},
        {"ledger_or_suite": "Lead TEST_RESULTS.csv (Execution Rows)", "outcome": "EXPECTED FAIL (Pre-Fix Validation)", "count": 1, "denominator": 32, "percentage": round(1/32*100, 2), "notes": "TR-013 regressions R1-R9 on pre-fix commit 8f60109 (1/9 pass, proving discrimination)", "source": "research/TEST_RESULTS.csv"},
        {"ledger_or_suite": "Lead TEST_RESULTS.csv (Execution Rows)", "outcome": "INFO (Diagnostic / Trial)", "count": 2, "denominator": 32, "percentage": round(2/32*100, 2), "notes": "TR-016 45s soak trial; TR-020 uncapped FPS probe", "source": "research/TEST_RESULTS.csv"},
        {"ledger_or_suite": "Auditor INDEPENDENT_TEST_RESULTS.csv (AC-FINAL)", "outcome": "Pass", "count": 11, "denominator": 15, "percentage": round(11/15*100, 2), "notes": "Build, 74 unit, smoke, 17 gameplay, 12 regressions, 9 UI, 10-cycle leak, 2 audio, FX stages, collider replay", "source": "research/audit/INDEPENDENT_TEST_RESULTS.csv"},
        {"ledger_or_suite": "Auditor INDEPENDENT_TEST_RESULTS.csv (AC-FINAL)", "outcome": "Fail", "count": 2, "denominator": 15, "percentage": round(2/15*100, 2), "notes": "IT-ACF-010 exact wall contact camera clip/avatar hidden; IT-ACF-013 soak crowd burst p95 33.40ms vs <33.4ms", "source": "research/audit/INDEPENDENT_TEST_RESULTS.csv"},
        {"ledger_or_suite": "Auditor INDEPENDENT_TEST_RESULTS.csv (AC-FINAL)", "outcome": "Partial", "count": 1, "denominator": 15, "percentage": round(1/15*100, 2), "notes": "IT-ACF-015 native defeat SPLAT! graphic overlaps avatar at close zoom; rim bounds pass", "source": "research/audit/INDEPENDENT_TEST_RESULTS.csv"},
        {"ledger_or_suite": "Auditor INDEPENDENT_TEST_RESULTS.csv (AC-FINAL)", "outcome": "Reviewed (Observational)", "count": 1, "denominator": 15, "percentage": round(1/15*100, 2), "notes": "IT-ACF-014 live browser keyboard/mouse play encounters (retry after auditor audio().ready fix)", "source": "research/audit/INDEPENDENT_TEST_RESULTS.csv"},
    ]
    write_csv_rows(GRAPH_DIR / "13_test_pass_fail_distribution.csv", list(ds_13[0].keys()), ds_13)

    # =========================================================================
    # 14_initial_vs_final_test_results.csv
    # =========================================================================
    ds_14 = [
        {"suite_name": "Unit Tests (Combat, Rules, RNG, Colliders)", "unique_cases": 74, "initial_passed": 71, "initial_pass_rate_pct": round(71/74*100, 2), "ac_final_auditor_passed": 74, "post_remediation_lead_passed": 74, "final_pass_rate_pct": 100.0, "notes": "TR-101 initially 0/1 runner error; first valid run 71/74 exposed BUG-101..103; final 74/74", "source": "TEST_RESULTS.csv TR-103..106; IT-ACF-002; run-all 17:27Z"},
        {"suite_name": "Smoke Boot & Walk Suite", "unique_cases": 4, "initial_passed": 0, "initial_pass_rate_pct": 0.0, "ac_final_auditor_passed": 4, "post_remediation_lead_passed": 4, "final_pass_rate_pct": 100.0, "notes": "TR-001 crashed at boot (BUG-004); initial smoke had 0 assertions until strengthened in TR-008", "source": "TEST_RESULTS.csv TR-001, TR-008; IT-ACF-003; run-all 17:27Z"},
        {"suite_name": "Gameplay E2E Suite (C1-C17 + C4h)", "unique_cases": 18, "initial_passed": 17, "initial_pass_rate_pct": round(17/17*100, 2), "ac_final_auditor_passed": 17, "post_remediation_lead_passed": 18, "final_pass_rate_pct": 100.0, "notes": "17/17 at AC-FINAL (Auditor noted C4 aggregated stages); split into C4h + C4 (18/18) + fx-mutation.mjs at 038ad59", "source": "IT-ACF-004; run-all_2026-12-05T17-27-53-946Z_gameplay.json"},
        {"suite_name": "UI Screens & Keyboard Flow", "unique_cases": 9, "initial_passed": 2, "initial_pass_rate_pct": round(2/6*100, 2), "ac_final_auditor_passed": 9, "post_remediation_lead_passed": 9, "final_pass_rate_pct": 100.0, "notes": "Initial 6-case draft passed 2/6 (TR-010); Tab focus failed at AC-02 (BUG-107); final 9/9 + Auditor 720p/1080p keyboard pass", "source": "TEST_RESULTS.csv TR-010; IT-ACF-006; run-all 17:27Z"},
        {"suite_name": "Audited Defect Regressions (R1-R14)", "unique_cases": 14, "initial_passed": 1, "initial_pass_rate_pct": round(1/9*100, 2), "ac_final_auditor_passed": 12, "post_remediation_lead_passed": 14, "final_pass_rate_pct": 100.0, "notes": "R1-R9 1/9 on pre-fix 8f60109; 12/12 at AC-FINAL; R13 (7,488 wall-orbit frames) & R14 (close-zoom SPLAT!) added at 038ad59 -> 14/14", "source": "TR-013; IT-ACF-005; run-all_2026-12-05T17-27-53-946Z_regressions.json"},
        {"suite_name": "Audio Cue & Offline Synth Suite", "unique_cases": 27, "initial_passed": 27, "initial_pass_rate_pct": 100.0, "ac_final_auditor_passed": 27, "post_remediation_lead_passed": 27, "final_pass_rate_pct": 100.0, "notes": "27 live cues, 9 byte-matched samples, 18 offline synth renders; BUG-132 fixed --out= overwrite in 01bebb7", "source": "E01_audio_check_T006_original_fac8a38.json; IT-ACF-008; run-all 17:27Z"},
        {"suite_name": "Audio Visibility, Cleanup & Fallback", "unique_cases": 5, "initial_passed": "", "initial_pass_rate_pct": "", "ac_final_auditor_passed": 5, "post_remediation_lead_passed": 5, "final_pass_rate_pct": 100.0, "notes": "Added in T-012 for CR-009/010/017 (30 node disconnects + 2 simulated Ogg fallbacks)", "source": "TEST_RESULTS.csv TR-015; IT-ACF-009; run-all 17:27Z"},
        {"suite_name": "Forced-GC Restart Memory Leak Probe", "unique_cases": 1, "initial_passed": "", "initial_pass_rate_pct": "", "ac_final_auditor_passed": 1, "post_remediation_lead_passed": 1, "final_pass_rate_pct": 100.0, "notes": "AC-FINAL: +0.09 MiB; 389b241 tracks orphaned geometries after lazy LOD (0 orphans / +0.2 MB; nodispose mutation = 2,600 orphans)", "source": "IT-ACF-007; run-all_2026-12-05T17-27-53-946Z_leak.json"},
        {"suite_name": "Continuous Bot Soak Stress Tests (300s & 900s)", "unique_cases": 2, "initial_passed": "", "initial_pass_rate_pct": "", "ac_final_auditor_passed": 0, "post_remediation_lead_passed": 2, "final_pass_rate_pct": 100.0, "notes": "AC-FINAL Auditor 300s soak missed strict <33.4ms at 89 NPCs (33.40ms); post-LOD 01bebb7 passed both 300s (p95 17.0ms @ 92 NPCs) & 900s (60.0 fps, p95 17.0ms @ 87 NPCs)", "source": "IT-ACF-013; soak300_01bebb7.stdout.json; soak900_01bebb7.stdout.json"},
    ]
    write_csv_rows(GRAPH_DIR / "14_initial_vs_final_test_results.csv", list(ds_14[0].keys()), ds_14)

    # =========================================================================
    # 15_initial_vs_final_game_performance.csv
    # =========================================================================
    ds_15 = [
        {"metric": "Average FPS (Normal Play, 16-30 NPCs, Vsync 60Hz)", "unit": "fps", "initial_cp03_dev_p01": round(p01["avgFps"], 2), "initial_cp03_prod_ac02": "", "final_ce6a8da_prod_p02": round(p02["avgFps"], 2), "auditor_ac_final_ce6a8da": 58.6, "post_lod_01bebb7_bench": 59.97, "comparability_note": "P01 (dev), P02 (dist), and bench_01bebb7 (3x60s median) vsync-capped at 60Hz; Auditor 58.6 fps is 300s soak", "source": "P01; P02; AC-FINAL/soak.json; bench_01bebb7/bench_summary.json"},
        {"metric": "Frame Time p50 (Normal Play, Vsync On)", "unit": "ms", "initial_cp03_dev_p01": round(p01["p50ms"], 2), "initial_cp03_prod_ac02": 16.70, "final_ce6a8da_prod_p02": round(p02["p50ms"], 2), "auditor_ac_final_ce6a8da": 16.70, "post_lod_01bebb7_bench": 16.70, "comparability_note": "Comparable 1280x720 DPR 1 High preset on AMD Radeon D3D11", "source": "P01; AC02/soak.json; P02; bench_summary.json"},
        {"metric": "Frame Time p95 (Busiest / Crowd Burst, Vsync On)", "unit": "ms", "initial_cp03_dev_p01": "", "initial_cp03_prod_ac02": 17.00, "final_ce6a8da_prod_p02": 16.90, "auditor_ac_final_ce6a8da": 33.40, "post_lod_01bebb7_bench": 16.90, "comparability_note": "Auditor ce6a8da 89-NPC burst hit 33.40ms; post-LOD 01bebb7 achieved 16.9ms (bench 44 NPCs) and 17.0ms (soak300 92 NPCs & soak900 87 NPCs)", "source": "AC-FINAL/soak.json; bench_summary.json; soak300/soak900"},
        {"metric": "Frame Time p99 (300s/900s Soak, Vsync On)", "unit": "ms", "initial_cp03_dev_p01": round(p01["p99ms"], 2), "initial_cp03_prod_ac02": "", "final_ce6a8da_prod_p02": 33.30, "auditor_ac_final_ce6a8da": 33.40, "post_lod_01bebb7_bench": 17.20, "comparability_note": "900s post-LOD soak p99 dropped from 33.3-33.4ms to 17.2ms (300s post-LOD p99 = 18.5ms)", "source": "soak_final/soak.json; AC-FINAL/soak.json; soak900_01bebb7.stdout.json"},
        {"metric": "Draw Calls per Frame (16-30 NPCs, incl. Shadows)", "unit": "calls", "initial_cp03_dev_p01": p01["perf"]["calls"], "initial_cp03_prod_ac02": 220, "final_ce6a8da_prod_p02": p02["perf"]["calls"], "auditor_ac_final_ce6a8da": "", "post_lod_01bebb7_bench": 194, "comparability_note": "NPC render LOD (off-screen fish cast no shadows, faces never cast) lowered ordinary mean calls to 153-246", "source": "P01; AC02/smoke.json; P02; bench_summary.json"},
        {"metric": "Triangles per Frame (16-30 NPCs, incl. Shadows & Outlines)", "unit": "triangles", "initial_cp03_dev_p01": p01["perf"]["triangles"], "initial_cp03_prod_ac02": 521888, "final_ce6a8da_prod_p02": p02["perf"]["triangles"], "auditor_ac_final_ce6a8da": "", "post_lod_01bebb7_bench": 455963, "comparability_note": "Inverted-hull outlines roughly double triangle counts on props/houses; LOD cut shadow tris", "source": "P01; AC02/smoke.json; P02; bench_summary.json"},
        {"metric": "Cold Load-to-Playable Time", "unit": "ms", "initial_cp03_dev_p01": p01["loadMs"], "initial_cp03_prod_ac02": 5345, "final_ce6a8da_prod_p02": p02["loadMs"], "auditor_ac_final_ce6a8da": 4768, "post_lod_01bebb7_bench": 2643, "comparability_note": "6-sample cold-launch median in bench_01bebb7 = 2,642.65 ms (min 2,468 ms, max 3,206 ms)", "source": "P01; AC02/soak.json; P02; bench_summary.json"},
        {"metric": "JS Heap Memory (Normal Play / Post-Restart)", "unit": "MB", "initial_cp03_dev_p01": round(p01["perf"]["heapMB"], 2), "initial_cp03_prod_ac02": 34.62, "final_ce6a8da_prod_p02": round(p02["perf"]["heapMB"], 2), "auditor_ac_final_ce6a8da": 28.13, "post_lod_01bebb7_bench": 31.95, "comparability_note": "5-restart delta in bench_01bebb7 = -0.01 MB; 10-cycle leak probe at 01bebb7 = +0.2 MB, 0 orphan geometries", "source": "P01; P02; AC-FINAL/leak.json; bench_summary.json"},
        {"metric": "Production Bundle Total Size", "unit": "MB (10^6 B)", "initial_cp03_dev_p01": "", "initial_cp03_prod_ac02": "", "final_ce6a8da_prod_p02": 7.45, "auditor_ac_final_ce6a8da": 7.45, "post_lod_01bebb7_bench": 7.46, "comparability_note": "ce6a8da exact 7,447,320 B (JS 751.8 kB); 01bebb7 JS = 758.0 kB + public/licenses/ texts", "source": "build_ce6a8da_files.tsv; bench_summary.json"},
    ]
    write_csv_rows(GRAPH_DIR / "15_initial_vs_final_game_performance.csv", list(ds_15[0].keys()), ds_15)

    # =========================================================================
    # 16_npc_count_vs_performance.csv
    # =========================================================================
    ds_16 = [
        {"run_id": "P02_normal_ce6a8da", "vsync_mode": "vsync_60hz", "total_npcs": 16, "alive_npcs": 16, "avg_fps": round(p02["avgFps"], 1), "p50_ms": round(p02["p50ms"], 1), "p95_ms": round(p02["p95ms"], 1), "p99_ms": round(p02["p99ms"], 1), "draw_calls": p02["perf"]["calls"], "triangles": p02["perf"]["triangles"], "heap_mb": round(p02["perf"]["heapMB"], 1), "source": "P02_perf_final_dist.json"},
        {"run_id": "P03_uncapped_16_ce6a8da", "vsync_mode": "uncapped", "total_npcs": 16, "alive_npcs": 16, "avg_fps": 94.2, "p50_ms": 9.4, "p95_ms": 17.2, "p99_ms": 33.5, "draw_calls": 265, "triangles": 498670, "heap_mb": "", "source": "P03_uncapped_dist.json"},
        {"run_id": "Bench_ordinary_01bebb7_med", "vsync_mode": "vsync_60hz (post-LOD)", "total_npcs": 24, "alive_npcs": 24, "avg_fps": 59.97, "p50_ms": 16.7, "p95_ms": 16.9, "p99_ms": 17.2, "draw_calls": 194, "triangles": 455963, "heap_mb": 31.9, "source": "bench_01bebb7/bench_summary.json"},
        {"run_id": "Bench_busiest_01bebb7_med", "vsync_mode": "vsync_60hz (post-LOD)", "total_npcs": 44, "alive_npcs": 42, "avg_fps": 59.85, "p50_ms": 16.7, "p95_ms": 16.9, "p99_ms": 17.2, "draw_calls": 490, "triangles": 579701, "heap_mb": 32.0, "source": "bench_01bebb7/bench_summary.json"},
        {"run_id": "P03_uncapped_56_ce6a8da", "vsync_mode": "uncapped (pre-LOD)", "total_npcs": 56, "alive_npcs": 56, "avg_fps": 56.4, "p50_ms": 16.8, "p95_ms": 34.7, "p99_ms": 35.9, "draw_calls": 666, "triangles": 638430, "heap_mb": "", "source": "P03_uncapped_dist.json"},
        {"run_id": "Lead_soak_w2_ce6a8da", "vsync_mode": "vsync_60hz (pre-LOD)", "total_npcs": 77, "alive_npcs": 53, "avg_fps": 59.9, "p50_ms": 16.7, "p95_ms": 16.9, "p99_ms": 17.6, "draw_calls": 788, "triangles": 705408, "heap_mb": 68.4, "source": "evidence/test-outputs/soak_final/soak.json"},
        {"run_id": "Soak900_w3_01bebb7", "vsync_mode": "vsync_60hz (post-LOD)", "total_npcs": 87, "alive_npcs": "", "avg_fps": 60.0, "p50_ms": 16.7, "p95_ms": 17.0, "p99_ms": 17.2, "draw_calls": "", "triangles": "", "heap_mb": "", "source": "soak900_01bebb7.stdout.json"},
        {"run_id": "Auditor_soak_w3_ce6a8da", "vsync_mode": "vsync_60hz (pre-LOD)", "total_npcs": 89, "alive_npcs": 65, "avg_fps": 51.1, "p50_ms": 16.7, "p95_ms": 33.4, "p99_ms": 33.5, "draw_calls": 1276, "triangles": 822354, "heap_mb": 70.7, "source": "audit/evidence/AC-FINAL/soak/soak.json"},
        {"run_id": "Soak300_w3_01bebb7", "vsync_mode": "vsync_60hz (post-LOD)", "total_npcs": 92, "alive_npcs": "", "avg_fps": 59.3, "p50_ms": 16.7, "p95_ms": 17.0, "p99_ms": 18.5, "draw_calls": "", "triangles": "", "heap_mb": "", "source": "soak300_01bebb7.stdout.json"},
        {"run_id": "Lead_soak_w3_ce6a8da", "vsync_mode": "vsync_60hz (pre-LOD)", "total_npcs": 97, "alive_npcs": 71, "avg_fps": 59.6, "p50_ms": 16.7, "p95_ms": 16.9, "p99_ms": 49.9, "draw_calls": 664, "triangles": 545828, "heap_mb": 77.0, "source": "evidence/test-outputs/soak_final/soak.json"},
    ]
    write_csv_rows(GRAPH_DIR / "16_npc_count_vs_performance.csv", list(ds_16[0].keys()), ds_16)

    # =========================================================================
    # 17_requirement_completion.csv
    # =========================================================================
    acf_rows = [r for r in req_ver if r["checkpoint"] == "AC-FINAL"]
    ac02_rows = {r["req_id"]: r for r in req_ver if r["checkpoint"] == "AC-02"}
    cat_req = defaultdict(lambda: {"total_rows": 0, "canonical_rows": 0, "ac02_verified": 0, "acf_verified": 0, "acf_partial": 0, "acf_deviated": 0})
    for r in acf_rows:
        cat = r["category"]
        rid = r["req_id"]
        is_dup = "Duplicate" in r["coverage_assessment"]
        cat_req[cat]["total_rows"] += 1
        if not is_dup:
            cat_req[cat]["canonical_rows"] += 1
            if ac02_rows[rid]["verification_status"] == "verified":
                cat_req[cat]["ac02_verified"] += 1
            st = r["verification_status"]
            if st == "verified":
                cat_req[cat]["acf_verified"] += 1
            elif st == "partial":
                cat_req[cat]["acf_partial"] += 1
            elif st == "deviated":
                cat_req[cat]["acf_deviated"] += 1

    ds_17 = []
    for cat, d in sorted(cat_req.items()):
        den = d["canonical_rows"]
        ds_17.append({
            "category": cat,
            "total_ledger_rows": d["total_rows"],
            "canonical_denominator": den,
            "ac02_verified_canonical": d["ac02_verified"],
            "ac02_verified_pct": round(d["ac02_verified"] / den * 100, 2) if den else "",
            "ac_final_verified_canonical": d["acf_verified"],
            "ac_final_partial_canonical": d["acf_partial"],
            "ac_final_deviated_canonical": d["acf_deviated"],
            "ac_final_verified_pct": round(d["acf_verified"] / den * 100, 2) if den else "",
            "source": "research/audit/REQUIREMENT_VERIFICATION.csv",
        })
    write_csv_rows(GRAPH_DIR / "17_requirement_completion.csv", list(ds_17[0].keys()), ds_17)

    # =========================================================================
    # 18_human_interventions.csv
    # =========================================================================
    ds_18 = [
        {"intervention_category": "Initial Experiment Prompt (Stimulus)", "confirmed_count": 1, "unverified_possible_count": 0, "ai_requested": "n/a", "notes": "Single 23-section brief at 2026-12-05T13:22:29.893Z / 13:22:33Z", "source": "HUMAN_INTERVENTIONS.md; audit/HUMAN_INTERVENTIONS.csv"},
        {"intervention_category": "Technical Assistance / Debugging", "confirmed_count": 0, "unverified_possible_count": 0, "ai_requested": "no", "notes": "Zero human code edits, config fixes, or technical answers", "source": "HUMAN_INTERVENTIONS.md"},
        {"intervention_category": "Creative / Requirement Corrections", "confirmed_count": 0, "unverified_possible_count": 0, "ai_requested": "no", "notes": "IP redesign pivot (RC-001..003) made autonomously without consulting human", "source": "REQUIREMENT_CHANGES.csv; HUMAN_INTERVENTIONS.md"},
        {"intervention_category": "Permission / Tool Approvals", "confirmed_count": 0, "unverified_possible_count": 0, "ai_requested": "no", "notes": "T3 Code ran in full-access mode; 0 approval prompts recorded", "source": "HUMAN_INTERVENTIONS.md"},
        {"intervention_category": "Continuation / Resume Messages", "confirmed_count": 0, "unverified_possible_count": 1, "ai_requested": "no", "notes": "'Continue where you left off.' at 15:23:58Z; origin ambiguous between human click vs T3 auto-resume", "source": "HUMAN_INTERVENTIONS.md #2; HI-ACF-002"},
        {"intervention_category": "Administrative / Formatting Touches", "confirmed_count": 0, "unverified_possible_count": 1, "ai_requested": "no", "notes": "Formatting-only save on README.md at 16:19:54Z (likely editor Markdown auto-formatter)", "source": "HUMAN_INTERVENTIONS.md #3; HI-ACF-003"},
        {"intervention_category": "Experiment Termination Instructions", "confirmed_count": 0, "unverified_possible_count": 0, "ai_requested": "no", "notes": "None as of snapshot; lead agent still active post-AC-FINAL", "source": "HUMAN_INTERVENTIONS.md; git status"},
    ]
    write_csv_rows(GRAPH_DIR / "18_human_interventions.csv", list(ds_18[0].keys()), ds_18)

    # =========================================================================
    # 19_autonomous_decisions.csv
    # =========================================================================
    ds_19 = [
        {"decision_id": "D-001", "phase": 1, "domain": "Multi-Agent Governance", "summary": "Select cross-vendor Codex gpt-6.2-sol (high) as checkpoint-reinvoked Independent Auditor", "rework_caused": "no", "reversed": "no", "auditor_verdict": "Supported (feasibility & vendor separation)", "source": "DEVELOPMENT_LOG.md LOG-005; DECISION_AUDIT.csv"},
        {"decision_id": "D-002", "phase": 2, "domain": "Technology Stack", "summary": "Select Three.js r187 + Vite 8 + plain ES modules over Godot 4 and raw WebGL2 (105 vs 87 vs 64/120)", "rework_caused": "no", "reversed": "no", "auditor_verdict": "Supported (offline build & Playwright automation verified)", "source": "TECHNOLOGY_SELECTION.md; DECISION_AUDIT.csv"},
        {"decision_id": "D-SKILL", "phase": 2, "domain": "Skills & Security", "summary": "Install 8 instruction-only CloudAI-X threejs-skills after quarantine check; reject 5 executable MCP/skill repos", "rework_caused": "no (installed skills went unused)", "reversed": "no", "auditor_verdict": "Verified safe; 0 runtime invocations", "source": "SKILLS_LOG.csv"},
        {"decision_id": "D-ASSET", "phase": 2, "domain": "Asset Acquisition", "summary": "Acquire Kenney CC0 SFX via Playwright public flow + Incompetech CC-BY music; skip .7z pack; generate all 3D models procedurally", "rework_caused": "minor (~6m download/unzip retries)", "reversed": "no", "auditor_verdict": "Verified licenses & SHA-256 sample matches", "source": "ASSET_SOURCES.csv; TECHNICAL_DECISIONS.md TD-01"},
        {"decision_id": "TD-02..06", "phase": 3, "domain": "Engine Architecture", "summary": "MeshToonMaterial + inverted-hull outlines, custom spatial-hash prism colliders, event bus, deterministic window.__GAME__ API", "rework_caused": "minor (3 collider/angle unit bugs fixed)", "reversed": "no", "auditor_verdict": "Supported (clean modular boundaries)", "source": "TECHNICAL_DECISIONS.md"},
        {"decision_id": "RC-001..003", "phase": 3, "domain": "IP & Creative Direction", "summary": "Replace copyrighted Patrick Star & Bikini Bottom houses with original sea-star wrestler & Coral Row neighborhood", "rework_caused": "yes (~17-25m prototype discarded + 9m rebuild)", "reversed": "yes (reversed Phase 3 v1/v2 art)", "auditor_verdict": "Documented scope deviation (5 canonical non-passes)", "source": "REQUIREMENT_CHANGES.csv; DECISION_AUDIT.csv"},
        {"decision_id": "TD-07..08", "phase": 4, "domain": "Process Isolation", "summary": "Move lead coding to git worktree (dev-polish) and run acceptance suites against immutable --dist builds after BUG-006", "rework_caused": "no", "reversed": "no", "auditor_verdict": "Supported (eliminated HMR test interference)", "source": "TECHNICAL_DECISIONS.md; DECISION_AUDIT.csv"},
        {"decision_id": "D-CR-SUB", "phase": 5, "domain": "Agent Substitution", "summary": "Do not top up DeepSeek balance on T-010 failure; substitute Gemini 4 Carbon (T-011) for independent code review", "rework_caused": "minor (~2.4m retries)", "reversed": "yes (replaced provider)", "auditor_verdict": "Supported (complied with $0 cost rule; 18 findings)", "source": "DEVELOPMENT_LOG.md LOG-016; AGENT_TASKS.csv"},
        {"decision_id": "TD-09..15", "phase": 6, "domain": "Visual & Perf Polish", "summary": "Camera 0.35m floor + hide player <1.9m, two-sided auto-fit signs, boot shader warm-up, warmer sand/caustic tuning", "rework_caused": "partial (BUG-106 exact-contact camera residual open)", "reversed": "partial (post-AC-FINAL camera rework active)", "auditor_verdict": "Mixed (UI/signs met; camera & soak thresholds partial)", "source": "TECHNICAL_DECISIONS.md; FINAL_INDEPENDENT_AUDIT.md"},
    ]
    write_csv_rows(GRAPH_DIR / "19_autonomous_decisions.csv", list(ds_19[0].keys()), ds_19)

    # =========================================================================
    # 20_usage_limit_interruptions.csv
    # =========================================================================
    ds_20 = [
        {"event_id": "LIM-01", "timestamp_utc": "2026-12-05T14:05:36Z", "provider_or_system": "Claude Code Harness", "model": "claude-opus-5-5", "event_type": "Context Compaction #1", "impact_on_experiment": "Automatic context summary; uncounted compaction tokens; work continued", "measured_wait_minutes": "", "source": "HUMAN_INTERVENTIONS.md; token_usage_2026-12-05.json"},
        {"event_id": "LIM-02", "timestamp_utc": "2026-12-05T14:28:00Z", "provider_or_system": "T3 / DeepSeek Harness", "model": "deepseek-v4-pro", "event_type": "3 Rejected Delegate Calls (Model-ID Format)", "impact_on_experiment": "Display labels rejected; required JSON pair ['deepseek-account','deepseek-v4-pro'] (~2m lost)", "measured_wait_minutes": 2.0, "source": "DEVELOPMENT_LOG.md LOG-016 (M-L04)"},
        {"event_id": "LIM-03", "timestamp_utc": "2026-12-05T14:29:52Z", "provider_or_system": "DeepSeek Provider", "model": "deepseek-v4-pro", "event_type": "Insufficient Account Balance Block (T-010)", "impact_on_experiment": "Turn failed after 21s; not topped up ($0 rule); substituted Gemini 4 Carbon 19s later", "measured_wait_minutes": 0.67, "source": "AGENT_TASKS.csv T-010, T-011"},
        {"event_id": "LIM-04", "timestamp_utc": "2026-12-05T15:23:58Z", "provider_or_system": "T3 Code Session Host", "model": "claude-opus-5-5", "event_type": "Session Pause / Resume ('Continue where you left off.')", "impact_on_experiment": "Occurred near end of Phase 5 fixes; exact idle vs coding split between 14:48Z and 15:24Z unavailable", "measured_wait_minutes": "", "source": "HUMAN_INTERVENTIONS.md #2"},
        {"event_id": "LIM-05", "timestamp_utc": "2026-12-05T15:29:10Z", "provider_or_system": "Claude Code Harness", "model": "claude-opus-5-5", "event_type": "Context Compaction #2", "impact_on_experiment": "Automatic context summary during Phase 5 integration", "measured_wait_minutes": "", "source": "HUMAN_INTERVENTIONS.md"},
        {"event_id": "LIM-06", "timestamp_utc": "2026-12-05T16:11:43Z", "provider_or_system": "Claude Code Harness", "model": "claude-opus-5-5", "event_type": "Context Compaction #3", "impact_on_experiment": "Automatic context summary during Phase 7 report writing", "measured_wait_minutes": "", "source": "HUMAN_INTERVENTIONS.md"},
        {"event_id": "LIM-07", "timestamp_utc": "2026-12-05T16:52:04Z", "provider_or_system": "Codex / ChatGPT Subscription", "model": "gpt-6.2-sol (high)", "event_type": "Provider Usage Limit Hit at End of AC-FINAL (T-013)", "impact_on_experiment": "Terminated T-013 return summary after all 17 audit files were written (16:51:07Z); may block immediate re-audit until quota resets", "measured_wait_minutes": "", "source": "PROJECT_TIMELINE.csv EV-045; AGENT_TASKS.csv T-013"},
    ]
    write_csv_rows(GRAPH_DIR / "20_usage_limit_interruptions.csv", list(ds_20[0].keys()), ds_20)

    # =========================================================================
    # 21_development_timeline.csv
    # =========================================================================
    ds_21 = []
    for r in timeline:
        ts = parse_ts(r["timestamp_utc"])
        elapsed_m = round((ts - t0).total_seconds() / 60, 2)
        ds_21.append({
            "event_id": r["event_id"],
            "timestamp_utc": r["timestamp_utc"],
            "elapsed_minutes_from_stimulus": elapsed_m,
            "phase": r["phase"],
            "agent": r["agent"],
            "model": r["model"],
            "status": r["status"],
            "event": r["event"],
            "evidence": r["evidence"],
            "source": "research/PROJECT_TIMELINE.csv",
        })
    ds_21.append({
        "event_id": "EV-046-GIT",
        "timestamp_utc": "2026-12-05T16:53:53Z",
        "elapsed_minutes_from_stimulus": 211.33,
        "phase": "7",
        "agent": "lead",
        "model": "claude-opus-5-5",
        "status": "milestone",
        "event": "Committed AC-FINAL audit artifacts and T-013 record on main (879b019)",
        "evidence": "git log 879b019",
        "source": "git log",
    })
    ds_21.append({
        "event_id": "EV-047-GIT",
        "timestamp_utc": "2026-12-05T17:21:23Z",
        "elapsed_minutes_from_stimulus": 238.83,
        "phase": "8",
        "agent": "lead",
        "model": "claude-opus-5-5",
        "status": "success",
        "event": "Committed AC-FINAL remediation (038ad59): wall-contact boom R13, comic placement R14, NPC LOD, C4h/C4 + fx-mutation, bench tool, licenses",
        "evidence": "git log 038ad59; BUG_FIX_ATTEMPTS.csv FA-115..117,120..122",
        "source": "git log",
    })
    ds_21.append({
        "event_id": "EV-048-GIT",
        "timestamp_utc": "2026-12-05T17:27:48Z",
        "elapsed_minutes_from_stimulus": 245.25,
        "phase": "8",
        "agent": "lead",
        "model": "claude-opus-5-5",
        "status": "milestone",
        "event": "Committed orphan-geometry leak probe (389b241, BUG-131) and audio-check --out= guard (01bebb7, BUG-132); run-all 9/9 passed at 17:30Z",
        "evidence": "git log 389b241..01bebb7; run-all_2026-12-05T17-27-53-946Z_summary.json",
        "source": "git log",
    })
    ds_21.append({
        "event_id": "EV-049-SOAK",
        "timestamp_utc": LAST_ACTIVITY_UTC,
        "elapsed_minutes_from_stimulus": 280.47,
        "phase": "8",
        "agent": "lead",
        "model": "claude-opus-5-5",
        "status": "success",
        "event": "Completed post-LOD bench_01bebb7 (17:42Z), soak300_01bebb7 (17:47Z), and 900s soak900_01bebb7 (60.0 fps, p95 17.0ms @ 87 NPCs); 9 research/ files uncommitted",
        "evidence": "research/evidence/test-outputs/soak900_01bebb7.stdout.json",
        "source": "Workspace evidence mtimes",
    })
    ds_21.append({
        "event_id": "EV-050-SNAP",
        "timestamp_utc": SNAPSHOT_UTC,
        "elapsed_minutes_from_stimulus": 309.45,
        "phase": "8 (quiescent)",
        "agent": "research-analyst",
        "model": "gemini-4-carbon",
        "status": "snapshot",
        "event": "Research analysis snapshot taken (no new workspace writes since 18:03:01Z; 9 modified research/ files uncommitted, no post-01bebb7 re-audit)",
        "evidence": "git status; file mtimes",
        "source": "Independent Research Analysis Snapshot",
    })
    ds_21.sort(key=lambda x: x["timestamp_utc"])
    write_csv_rows(GRAPH_DIR / "21_development_timeline.csv", list(ds_21[0].keys()), ds_21)

    # =========================================================================
    # 22_initial_vs_final_quality.csv
    # =========================================================================
    ds_22 = []
    for r in [q for q in qual_comp if q["event_id"].startswith("QC-ACF-")]:
        init_s = int(r["initial_score"]) if r["initial_score"].isdigit() else ""
        fin_s = int(r["final_score"]) if r["final_score"].isdigit() else ""
        delta = (fin_s - init_s) if (isinstance(init_s, int) and isinstance(fin_s, int)) else ""
        ds_22.append({
            "category_id": r["category_id"],
            "category": r["category"],
            "rubric_scale": "1-10 (AI Auditor Rubric v1.0)",
            "initial_ac02_cp03_score": init_s,
            "final_ac_final_bcba0c8_score": fin_s,
            "score_delta": delta,
            "comparison_status": r["comparison_status"],
            "evaluation_type": "AI-generated assessment (Codex gpt-6.2-sol; NOT human validation)",
            "notes": r["notes"],
            "source": "research/audit/QUALITY_COMPARISON.csv",
        })
    write_csv_rows(GRAPH_DIR / "22_initial_vs_final_quality.csv", list(ds_22[0].keys()), ds_22)

    # =========================================================================
    # 23_resource_usage_over_time.csv (300s Soak Heap Memory Time-Series, Both Runs)
    # =========================================================================
    ds_23 = []
    lead_heap = soak_lead["heap"]
    aud_heap = soak_aud["heap"]
    for i in range(max(len(lead_heap), len(aud_heap))):
        lh = lead_heap[i] if i < len(lead_heap) else {"t": "", "mb": ""}
        ah = aud_heap[i] if i < len(aud_heap) else {"t": "", "mb": ""}
        ds_23.append({
            "sample_index": i + 1,
            "lead_soak_elapsed_sec": lh["t"],
            "lead_soak_js_heap_mb": lh["mb"],
            "auditor_soak_elapsed_sec": ah["t"],
            "auditor_soak_js_heap_mb": ah["mb"],
            "crowd_burst_note": (
                "+20 NPCs spawned at 60s" if lh["t"] == 65 else
                "+20 NPCs spawned at 150s" if lh["t"] == 155 else
                "+20 NPCs spawned at 240s" if lh["t"] == 245 else ""
            ),
            "unit": "MB",
            "source": "soak_final/soak.json; audit/evidence/AC-FINAL/soak/soak.json",
        })
    write_csv_rows(GRAPH_DIR / "23_resource_usage_over_time.csv", list(ds_23[0].keys()), ds_23)

    # =========================================================================
    # 24_skills_and_external_assets.csv
    # =========================================================================
    ds_24 = [
        {"resource_group": "Skills & Dev Tools", "status_category": "Pre-existing / Host Tools Discovered", "count": 5, "unit": "tool groups", "notes": "User academic skills (unused), Claude built-ins (unused), T3 preview/MCP, cached Playwright browsers", "source": "SKILLS_LOG.csv"},
        {"resource_group": "Skills & Dev Tools", "status_category": "External Skills Installed (Project-Local)", "count": 8, "unit": "SKILL.md files", "notes": "CloudAI-X/threejs-skills (8 of 13 modules installed after security check; 0 runtime invocations)", "source": "SKILLS_LOG.csv"},
        {"resource_group": "Skills & Dev Tools", "status_category": "External Skills / MCP Servers Rejected", "count": 5, "unit": "repositories", "notes": "chrome-devtools-mcp, playwright-mcp, threejs-game-skills (install.sh), blender-mcp, anthropics/skills", "source": "SKILLS_LOG.csv"},
        {"resource_group": "Skills & Dev Tools", "status_category": "Core Workflow Tools Actively Used", "count": 3, "unit": "tool stacks", "notes": "Playwright 1.65.2 + Chrome 158 + cached ffmpeg, T3 delegate_task, git worktree", "source": "SKILLS_LOG.csv"},
        {"resource_group": "External Assets", "status_category": "Candidate Asset Sources Researched (R-01)", "count": 37, "unit": "catalog rows", "notes": "35 no-login CC0/CC-BY candidates + 2 login-gated catalogues excluded (Sketchfab, Freesound)", "source": "R01_assets.csv"},
        {"resource_group": "External Assets", "status_category": "External Asset Packs/Tracks Integrated", "count": 6, "unit": "asset entries", "notes": "3 Kenney CC0 audio packs (9 SFX shipped), 2 Incompetech CC-BY tracks, 2 @fontsource font packages (A-001..005, A-007)", "source": "ASSET_SOURCES.csv"},
        {"resource_group": "External Assets", "status_category": "Asset Downloads Failed / Skipped due to Tooling", "count": 1, "unit": "asset entries", "notes": "A-006 OGA '8 Wet Squish' (.7z archive, no 7-Zip installed; replaced by procedural synthesis)", "source": "ASSET_SOURCES.csv"},
        {"resource_group": "External Assets", "status_category": "Procedural 3D Visuals & Synth Cues Created", "count": 2, "unit": "subsystems", "notes": "A-008: 100% of 3D models/textures procedural in src/; 18 of 27 audio cues synthesized via Web Audio", "source": "ASSET_SOURCES.csv; E01_audio_report.md"},
    ]
    write_csv_rows(GRAPH_DIR / "24_skills_and_external_assets.csv", list(ds_24[0].keys()), ds_24)

    # =========================================================================
    # 25_development_vs_documentation_time.csv
    # =========================================================================
    ds_25 = [
        {"macro_category": "Pre-Build Setup, Research, Planning & Asset Acquisition", "wall_clock_minutes": 21.05, "share_of_ac_final_211m_pct": round(21.05/211.33*100, 2), "share_of_active_280m_pct": round(21.05/280.47*100, 2), "includes": "Phases 1-2 (13:22:33Z-13:43:36Z): env/agent discovery, protocol, requirements, D-002, GDD, audio/skills, R-01, AC-01", "source": "04_development_time_by_phase.csv"},
        {"macro_category": "Active Game Implementation & IP Redesign (to First Playable)", "wall_clock_minutes": 34.10, "share_of_ac_final_211m_pct": round(34.10/211.33*100, 2), "share_of_active_280m_pct": round(34.10/280.47*100, 2), "includes": "Phase 3 (13:43:36Z-14:17:42Z): core game + parallel audio/fish + original-art pivot -> cp-03", "source": "04_development_time_by_phase.csv"},
        {"macro_category": "Testing, Cross-Agent Review, Debugging & Polish (to Initial Freeze)", "wall_clock_minutes": 93.82, "share_of_ac_final_211m_pct": round(93.82/211.33*100, 2), "share_of_active_280m_pct": round(93.82/280.47*100, 2), "includes": "Phases 4-6a (14:17:42Z-15:51:31Z): T-008 unit tests, AC-02 audit, CR-01b review, bug fixes, visual tuning, shader warm-up -> ce6a8da", "source": "04_development_time_by_phase.csv"},
        {"macro_category": "Post-Freeze Acceptance Probes & Gameplay Media Capture", "wall_clock_minutes": 13.65, "share_of_ac_final_211m_pct": round(13.65/211.33*100, 2), "share_of_active_280m_pct": round(13.65/280.47*100, 2), "includes": "Phase 6b (15:51:31Z-16:05:10Z): 300s soak, R10-R12, leak probe, P02/P03, WebM video, final screenshots", "source": "04_development_time_by_phase.csv"},
        {"macro_category": "Research Documentation, Record Reconciliation & Final Audit Gate", "wall_clock_minutes": 48.72, "share_of_ac_final_211m_pct": round(48.72/211.33*100, 2), "share_of_active_280m_pct": round(48.72/280.47*100, 2), "includes": "Phase 7a-7b (16:05:10Z-16:53:53Z): reports, transcript checks, token export, TR-024, T-013 AC-FINAL audit -> 879b019", "source": "04_development_time_by_phase.csv"},
        {"macro_category": "Post-AC-FINAL Remediation, LOD Benchmark & 900s Soak", "wall_clock_minutes": 69.13, "share_of_ac_final_211m_pct": "", "share_of_active_280m_pct": round(69.13/280.47*100, 2), "includes": "Phase 8a-8b (16:53:53Z-18:03:01Z): commits 038ad59..01bebb7 (BUG-128..135), run-all 9/9, bench_01bebb7, soak300 & soak900", "source": "04_development_time_by_phase.csv"},
    ]
    write_csv_rows(GRAPH_DIR / "25_development_vs_documentation_time.csv", list(ds_25[0].keys()), ds_25)

    # Write dataset documentation & missing-data note for 02_estimated_cost_by_model.csv
    (GRAPH_DIR / "DATASET_NOTES_AND_MISSING_DATA.md").write_text(
        f"""# Graph-Ready Datasets — Provenance & Missing Data Explanation

**Snapshot Timestamp:** `{SNAPSHOT_UTC}` (`{SNAPSHOT_LOCAL}`)  
**Last Observed Development Activity:** `{LAST_ACTIVITY_UTC}` (`280.47 min` from `13:22:33Z` stimulus; HEAD `01bebb7` + 9 uncommitted `research/` files)

## Summary of Generated Datasets
24 of the 25 candidate datasets (`01`, `03`–`25`) are generated from verified experimental records in `research/` and `research/audit/`. Numeric cells for unavailable measurements are left blank (`""`) rather than zero-filled. Where post-`AC-FINAL` remediation (`038ad59..01bebb7`) expanded ledgers beyond the independently audited candidate (`bcba0c8` / `879b019`), both the full 43-bug ledger and the audited 35-bug `AC-FINAL` baseline are preserved side-by-side.

## Intentionally Omitted Dataset (`02_estimated_cost_by_model.csv`)
Per **Section 5**, **Section 15** (*"Only generate datasets supported by available evidence. For unsupported charts, explain which data is missing. Do not fabricate data to complete a chart"*), and **Section 18** (*"Never fabricate: Costs"*), `02_estimated_cost_by_model.csv` is **not generated** because:
1. **No Per-Token API Tariff Sheets Exist in Experimental Evidence:** As recorded in `research/evidence/agent-usage/token_usage_2026-12-05.json` (`"an API-price equivalent was not computed because current price lists were not checked"`) and `research/audit/EXPERIMENT_STATISTICS.json` (`total_development_cost: null, status: "unavailable"`), no verified per-token pricing exists in the repository for the participating late-2026 models (`claude-opus-5-5`, `claude-sonnet-5-5`, `gpt-6.2-sol`, `gpt-6.2-astra`, `gemini-4-neon`, `gemini-4-carbon`, `deepseek-v4-pro`).
2. **Incomplete Token Denominator:** Antigravity/Gemini token counters (`T-005`, `T-007`, `T-011`) reside in shared SQLite databases containing unrelated private conversations and were properly left unopened; Codex `T-013` (`AC-FINAL`) and post-`16:16:28Z` Lead turns (including `038ad59..01bebb7`) ran after the token snapshot.
3. **Subscription Billing Without Invoices:** Claude and Codex ran under pre-existing flat-rate subscriptions whose monthly fees are not documented in project records. Verified incremental expenditure for the experiment was **$0.00 USD** (`EXPERIMENT_METRICS.csv`, `ASSET_SOURCES.csv`).

## Partial-Coverage Caveats in Included Datasets
- **`01_token_usage_by_model.csv` & `12_agent_resource_consumption.csv`:** Cover **95,421,728** recorded tokens across Claude (`claude-opus-5-5`, `claude-sonnet-5-5`) and Codex (`gpt-6.2-sol`, `gpt-6.2-astra`) up to `16:16:28Z`, plus `0` tokens for blocked DeepSeek `T-010`. Gemini tasks and `T-013` have blank token fields marked `unavailable`.
- **`04_development_time_by_phase.csv` & `25_development_vs_documentation_time.csv`:** Report sequential wall-clock milestone partitions summing to `280.47 min` (`13:22:33Z` to `18:03:01Z` `soak900_01bebb7` completion; `211.33 min` through `AC-FINAL` commit `879b019`), alongside overlapping parallel delegate task durations (`139.27 min` across 10 delegated tasks).
- **`05`–`09` Bug Datasets:** Reflect all **43** bugs in the updated `BUG_REPORT.csv` (`BUG-001..008`, `BUG-101..135`), alongside explicit `AC-FINAL` `N=35` columns (`EXPERIMENT_METRICS.csv` remained un-updated at `35`). Post-`AC-FINAL` fixes (`BUG-128..135` in `038ad59..01bebb7`) passed Lead E2E suites (`run-all` 9/9, `bench_01bebb7`, `soak300`, `soak900`) but did **not** undergo a second Independent Auditor (`T-014`) run.
- **`23_resource_usage_over_time.csv`:** Reports the verified 300-second time-series of runtime JS heap memory (`t = 4..305 s`) across both the Lead (`soak_final/soak.json`) and Independent Auditor (`AC-FINAL/soak/soak.json`) production stress tests. Minute-by-minute LLM token burn rate was not persisted in repository artifacts.
""",
        encoding="utf-8",
    )

    # =========================================================================
    # Build Mandatory 20-Sheet (+ Data Dictionary) Excel Workbook
    # =========================================================================
    wb = openpyxl.Workbook()
    wb.remove(wb.active)

    navy_fill = PatternFill("solid", fgColor="1B365D")
    sub_fill = PatternFill("solid", fgColor="E8EEF5")
    zebra_fill = PatternFill("solid", fgColor="F7F9FC")
    warn_fill = PatternFill("solid", fgColor="FFF4E5")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    title_font = Font(name="Calibri", size=14, bold=True, color="1B365D")
    sub_font = Font(name="Calibri", size=10, italic=True, color="334E68")
    bold_font = Font(name="Calibri", size=10, bold=True, color="102A43")
    reg_font = Font(name="Calibri", size=10, color="102A43")
    thin_side = Side(style="thin", color="D9E2EC")
    cell_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

    def make_sheet(title: str, subtitle: str, headers: list[str], rows: list[list], col_formats: dict[int, str] | None = None):
        ws = wb.create_sheet(title=title)
        ws.views.sheetView[0].showGridLines = True
        ws.cell(row=1, column=1, value=f"Devil Patrick Autonomous AI Experiment — {title}").font = title_font
        ws.cell(row=2, column=1, value=f"Snapshot: {SNAPSHOT_UTC} (HEAD 01bebb7 + uncommitted records; last activity {LAST_ACTIVITY_UTC}) | {subtitle}").font = sub_font

        header_row = 4
        for c_idx, h in enumerate(headers, start=1):
            cell = ws.cell(row=header_row, column=c_idx, value=h)
            cell.font = header_font
            cell.fill = navy_fill
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            cell.border = cell_border
        ws.row_dimensions[header_row].height = 26

        for r_offset, r_vals in enumerate(rows, start=1):
            r_idx = header_row + r_offset
            is_total = bool(r_vals and isinstance(r_vals[0], str) and r_vals[0].upper().startswith(("TOTAL", "MEAN", "SUMMARY", "OVERALL")))
            for c_idx, val in enumerate(r_vals, start=1):
                if val == "":
                    val = None
                cell = ws.cell(row=r_idx, column=c_idx, value=val)
                cell.font = bold_font if is_total else reg_font
                if is_total:
                    cell.fill = sub_fill
                elif r_offset % 2 == 0:
                    cell.fill = zebra_fill
                cell.border = cell_border
                if isinstance(val, (int, float)) or (isinstance(val, str) and val.startswith("=")):
                    cell.alignment = Alignment(horizontal="right", vertical="center")
                else:
                    cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
                if col_formats and c_idx in col_formats and val is not None:
                    cell.number_format = col_formats[c_idx]

        last_row = header_row + max(len(rows), 1)
        last_col_letter = get_column_letter(len(headers))
        ws.freeze_panes = "A5"
        if rows:
            ws.auto_filter.ref = f"A4:{last_col_letter}{last_row}"

        for c_idx, h in enumerate(headers, start=1):
            col_letter = get_column_letter(c_idx)
            max_len = len(str(h))
            for r_idx in range(5, last_row + 1):
                v = ws.cell(row=r_idx, column=c_idx).value
                if v is not None and not str(v).startswith("="):
                    max_len = max(max_len, min(len(str(v)), 52))
            ws.column_dimensions[col_letter].width = max(max_len + 4, 13)
        return ws

    # 1. Executive Summary
    make_sheet(
        "Executive Summary",
        "High-level snapshot overview, status, and headline findings for ENGL219",
        ["Dimension", "Verified Headline Result", "Quantitative Summary", "Verification Status", "Primary Evidence Source"],
        [
            ["Experiment Status", "Post-Audit Remediation Complete in Code; Records Uncommitted", "HEAD 01bebb7 (28 commits, 245.3m); soak900 ended 18:03:01Z (280.5m); 9 research/ files uncommitted, no re-audit", "Measured (git + mtimes)", "git log; git status; soak900"],
            ["Autonomous Playability", "Playable 3D browser action sandbox built from 1 prompt", "55.2m to cp-03; 149.0m to ce6a8da freeze (6,668 JS LOC); 245.3m to 01bebb7 post-audit remediation (6,849 JS LOC)", "Independently Verified + Remediated", "FINAL_INDEPENDENT_AUDIT.md; 01bebb7"],
            ["Requirement Compliance", "Core mechanics verified; literal IP setting deviated", "AC-FINAL (bcba0c8): 46/64 canonical verified (71.9%), 13 partial (20.3%), 5 IP deviations (7.8%); post-01bebb7 fixes unaudited", "Auditor Verified (AI)", "audit/REQUIREMENT_VERIFICATION.csv"],
            ["Multi-Agent Collaboration", "6 active models across 3 providers (+1 blocked provider)", "13 delegate_task calls -> 10 tasks started -> 9 delivered outputs (90%); 76.7% (33/43; 26/35 at AC-FINAL) cross-agent bug finds", "Measured & Reconciled", "AGENT_TASKS.csv; BUG_REPORT.csv"],
            ["Bug & Debugging Record", "43 total bugs (35 at AC-FINAL + 8 post-audit); 14 severities downgraded", "AC-FINAL: 32/35 closed by Auditor (BUG-106 open residual); Post-audit 01bebb7: 41/43 marked fixed (9 post-audit fixes E2E-verified, unaudited)", "Cross-Referenced", "BUG_REPORT.csv; CR01_code_review.md"],
            ["Testing Reliability", "Expanded from 17/12 to 18/14 E2E checks + mutation & 900s soak", "74/74 unit, 18/18 gameplay (+fx-mutation), 14/14 regressions, 0-orphan leak probe, 3x60s bench (p95 16.9ms), 900s soak (60.0 fps, 0 errors)", "Auditor + Post-LOD Lead E2E", "INDEPENDENT_TEST_RESULTS.csv; run-all 17:27Z"],
            ["Token Usage & Caching", "95.42M recorded tokens; 98.29% of input served from cache", "Lead Opus 83.49M (87.5%), Codex 9.67M (10.1%), Sonnet 2.25M (2.4%); Output = 710,365 tokens (to 16:16Z); Gemini & T-013 unavailable", "Measured (Partial Log)", "token_usage_2026-12-05.json"],
            ["Financial & Resource Limits", "$0.00 incremental cost; 2 provider quota/billing blocks", "Ran on existing subscriptions; DeepSeek T-010 failed on Insufficient Balance; Codex T-013 hit ChatGPT usage limit after writing audit", "Measured (API $ unavailable)", "AGENT_TASKS.csv; EXPERIMENT_METRICS.csv"],
            ["Game Quality Progression", "Improved in 10 of 14 paired rubric categories (0 declines)", "Mean paired AI rubric score rose from 6.64/10 (AC-02) to 7.79/10 (AC-FINAL on bcba0c8); UI +3, Maintainability +3; Audio & Perf unscored", "AI Subjective Rubric", "audit/QUALITY_COMPARISON.csv"],
            ["Human Intervention", "Near-complete operational autonomy", "1 confirmed initial prompt, 0 approvals, 0 technical/creative edits, 2 unverified minor events (resume message, README format)", "Measured (Bounded)", "HUMAN_INTERVENTIONS.md; HI-ACF-001..003"],
        ],
    )

    # 2. Key Metrics
    make_sheet(
        "Key Metrics",
        "Master reconciled metrics table with explicit denominators, units, and data-type classifications",
        ["Metric ID", "Category", "Metric Name", "EXPERIMENT_METRICS (Stale 16:21Z)", "Reconciled / Verified Value", "Unit", "Denominator", "Data Type", "Calculation / Discrepancy Note"],
        [
            ["M-TIME-01", "Time", "Time to First Playable (cp-03 fac8a38)", 55.2, 55.15, "minutes", "13:22:33Z stimulus", "measured", "(14:17:42Z - 13:22:33Z) / 60 = 3,309s"],
            ["M-TIME-02", "Time", "Time to Initial Game-Code Freeze (cp-05 ce6a8da)", 149.0, 148.97, "minutes", "13:22:33Z stimulus", "measured", "(15:51:31Z - 13:22:33Z) / 60 = 8,938s"],
            ["M-TIME-03", "Time", "Time to AC-FINAL Audit Commit (879b019)", "", 211.33, "minutes", "13:22:33Z stimulus", "measured", "(16:53:53Z - 13:22:33Z) / 60 = 12,680s"],
            ["M-TIME-04", "Time", "Time to Post-Audit Remediation HEAD (01bebb7)", "", 245.25, "minutes", "13:22:33Z stimulus", "measured", "(17:27:48Z - 13:22:33Z) / 60 = 14,715s (28 commits)"],
            ["M-TIME-05", "Time", "Total Active Experiment Span (to soak900 end)", "", 280.47, "minutes", "13:22:33Z stimulus", "measured", "(18:03:01Z - 13:22:33Z) / 60 = 16,828s (4h 40m 28s)"],
            ["M-TIME-06", "Time", "Summed Parallel Delegated Task Duration", 114.3, 139.27, "minutes", "10 delegated tasks", "measured", "114.33m for T-004..T-012 (9 tasks) + 24.93m for T-013 AC-FINAL"],
            ["M-TOK-01", "Tokens", "Total Recorded Processed Tokens (to 16:16Z)", "", 95421728, "tokens", "Claude + Codex (6 runs)", "measured (partial)", "83,494,508 Lead + 9,674,954 Codex + 2,252,266 Sonnet; excludes Gemini, T-013 & post-16:16Z"],
            ["M-TOK-02", "Tokens", "Total Recorded Input Tokens", "", 94711363, "tokens", "95,421,728 total", "measured (partial)", "93,094,073 cache read (98.29%) + 1,227,810 cache write + 389,480 uncached"],
            ["M-TOK-03", "Tokens", "Total Recorded Output Tokens", "", 710365, "tokens", "95,421,728 total", "measured (partial)", "0.74% of processed tokens (553,601 Lead + 81,463 Sol + 47,832 Sonnet + 27,469 Astra)"],
            ["M-COST-01", "Cost", "Verified Incremental Monetary Outlay", 0.0, 0.0, "USD", "Experiment scope", "measured (lead)", "Existing subscriptions + CC0/CC-BY assets; API-equivalent & subscription fees unavailable"],
            ["M-BUG-01", "Bugs", "Total Unique Recorded Bugs (BUG_REPORT.csv)", 35, 43, "bugs", "BUG_REPORT.csv", "reconciled", "35 through AC-FINAL + 8 post-audit entries (BUG-128..135); EXPERIMENT_METRICS stale at 35"],
            ["M-BUG-02", "Bugs", "Auditor-Verified Bug Closure Rate (AC-FINAL)", 0.9429, 0.9143, "ratio", "35 AC-FINAL bugs", "auditor verified", "32/35 closed at AC-FINAL (BUG-106 open residual); 41/43 (95.35%) Lead-marked fixed at 01bebb7"],
            ["M-BUG-03", "Bugs", "Cross-Agent Bug Discovery Rate", 0.7429, 0.7674, "ratio", "43 total bugs", "measured", "33/43 (76.74%) found by non-author (Gemini 18, Codex Sol 10, Sonnet 4, Lead->Astra 1); 26/35 (74.29%) at AC-FINAL"],
            ["M-BUG-04", "Bugs", "High+Critical Bugs (Lead vs Finder Severity)", 4, 8, "bugs", "43 total / 35 AC-FINAL", "cross-referenced", "Lead recorded 1 Crit + 3 High; original finder ratings had 1 Crit + 7 High (CR-001..004 downgraded)"],
            ["M-TEST-01", "Testing", "Unit / Gameplay / Regression Final Checks", 103, 106, "checks", "74 unit + 18 gp + 14 reg", "measured", "Expanded from 74+17+12 (103) at AC-FINAL to 74+18+14 (106) + fx-mutation & orphan-leak at 01bebb7"],
            ["M-TEST-02", "Testing", "Lead Recorded Process/Record Mistakes", 9, 10, "mistakes", "M-L01..M-L10", "reconciled", "M-L10 added post-AC-FINAL after Auditor exposed uncaptured BUG-006 HMR quote"],
            ["M-REQ-01", "Requirements", "Verified Canonical Requirement Rate (AC-02)", 0.5625, 0.5625, "ratio", "64 canonical reqs", "auditor verified", "36/64 verified, 15 partial, 5 deviated, 8 pending at cp-03"],
            ["M-REQ-02", "Requirements", "Verified Canonical Requirement Rate (AC-FINAL)", "", 0.7188, "ratio", "64 canonical reqs", "auditor verified", "46/64 verified, 13 partial, 5 policy deviations at bcba0c8 (01bebb7 remediations unaudited)"],
            ["M-PERF-01", "Performance", "Busiest / Crowd Frame Time p95 (Pre- vs Post-LOD)", 17.0, 16.9, "ms", "44-92 NPCs, 1280x720", "measured", "Auditor ce6a8da 89-NPC burst hit 33.40ms; post-LOD 01bebb7 = 16.9ms (bench) & 17.0ms (92-NPC soak300 / 87-NPC soak900)"],
            ["M-PERF-02", "Performance", "Production Build Exact Size (ce6a8da)", 7.2, 7.45, "MB (10^6 B)", "27 dist/ files", "measured", "7,447,320 bytes = 7.45 MB decimal (7.10 MiB binary); 01bebb7 adds dist/licenses/ texts"],
            ["M-QUAL-01", "Quality", "Mean Paired AI Quality Score (AC-02 -> AC-FINAL)", "", 7.79, "score (1-10)", "14 paired categories", "AI subjective", "Rose from 6.64 (AC-02) to 7.79 (AC-FINAL), +1.14 mean gain; Audio & Final Perf unscored"],
            ["M-AUTO-01", "Autonomy", "Confirmed Human Prompts / Approvals", 1, 1, "events", "Full lifecycle", "measured (bounded)", "1 initial stimulus prompt; 0 approvals; 2 unverified minor events"],
        ],
        col_formats={4: "0.00", 5: "0.00"},
    )

    # 3. Development Timeline
    make_sheet(
        "Development Timeline",
        "Chronological event log (46 PROJECT_TIMELINE events + HEAD commit + analysis snapshot)",
        ["Event ID", "Timestamp (UTC)", "Elapsed Min", "Phase", "Agent", "Model", "Status", "Event Description", "Evidence Path"],
        [[r["event_id"], r["timestamp_utc"], r["elapsed_minutes_from_stimulus"], r["phase"], r["agent"], r["model"], r["status"], r["event"], r["evidence"]] for r in ds_21],
        col_formats={3: "0.00"},
    )

    # 4. Token Usage
    tok_rows = []
    for idx, r in enumerate(ds_01, start=5):
        tok_rows.append([
            r["model"], r["provider"], r["roles"], r["tasks_covered"],
            r["uncached_input_tokens"], r["cache_write_input_tokens"], r["cached_read_input_tokens"],
            f"=IF(COUNT(E{idx}:G{idx})>0,SUM(E{idx}:G{idx}),\"\")" if r["total_input_tokens"] != "" else "",
            r["output_tokens"], r["reasoning_tokens_subset"],
            f"=IF(ISNUMBER(H{idx}),H{idx}+I{idx},\"\")" if r["total_processed_tokens"] != "" else "",
            f"=IF(AND(ISNUMBER(G{idx}),H{idx}>0),G{idx}/H{idx},\"\")" if r["cached_input_pct"] != "" else "",
            f"=IF(ISNUMBER(K{idx}),K{idx}/$K$12,\"\")" if r["total_processed_tokens"] != "" else "",
            r["data_status"],
        ])
    tok_rows.append([
        "TOTAL RECORDED (to 16:16:28Z)", "Claude + Codex", "6 measured sessions/tasks", "Excludes Gemini (3) & T-013",
        "=SUM(E5:E11)", "=SUM(F5:F11)", "=SUM(G5:G11)", "=SUM(H5:H11)",
        "=SUM(I5:I11)", "=SUM(J5:J11)", "=SUM(K5:K11)", "=G12/H12", "=SUM(M5:M11)",
        "Partial project total",
    ])
    make_sheet(
        "Token Usage",
        "Model-level token breakdown with Excel formulas (blank cells = unavailable; never zero-filled)",
        ["Model", "Provider", "Role", "Tasks Covered", "Uncached Input", "Cache-Write Input", "Cached Read Input", "Total Input", "Output Tokens", "Reasoning Subset", "Total Processed", "Cached Input %", "Share of Recorded %", "Data Status"],
        tok_rows,
        col_formats={5: "#,##0", 6: "#,##0", 7: "#,##0", 8: "#,##0", 9: "#,##0", 10: "#,##0", 11: "#,##0", 12: "0.00%", 13: "0.00%"},
    )

    # 5. Model Costs
    make_sheet(
        "Model Costs",
        "Verified monetary expenditure vs unavailable API-equivalent / subscription valuations",
        ["Model", "Provider", "Billing Mechanism", "Recorded Processed Tokens", "Recorded Output Tokens", "Verified Incremental Charge (USD)", "Subscription Fee (USD)", "Estimated API-Equivalent (USD)", "Cache Savings (USD)", "Availability & Integrity Note"],
        [
            ["claude-opus-5-5", "Claude Code", "Existing Subscription", lead_tot, lead_out, 0.00, None, None, None, "No per-token billing; 98.68% cache-read ratio greatly reduced compute load; API price sheet not in evidence"],
            ["gpt-6.2-sol (high)", "Codex", "Existing Subscription", sol_tot, sol_out, 0.00, None, None, None, "T-004 + T-009 tokens recorded; T-013 hit ChatGPT subscription usage limit at 16:52:04Z"],
            ["claude-sonnet-5-5", "Claude Code", "Existing Subscription", son_tot, son_d["output_tokens"], 0.00, None, None, None, "T-008 ran under same Claude subscription; 93.79% cache-read ratio"],
            ["gpt-6.2-astra (high)", "Codex", "Existing Subscription", ast_tot, ast_out, 0.00, None, None, None, "T-006 + T-012 ran under Codex subscription; 93.39% cache-read ratio"],
            ["gemini-4-neon (high)", "Antigravity", "Existing Account", None, None, 0.00, None, None, None, "T-005 + T-007 tokens unavailable (shared SQLite DB); $0 incremental charge"],
            ["gemini-4-carbon (high)", "Antigravity", "Existing Account", None, None, 0.00, None, None, None, "T-011 tokens unavailable (shared SQLite DB); $0 incremental charge"],
            ["deepseek-v4-pro (high)", "DeepSeek Harness", "Prepaid API Balance", 0, 0, 0.00, None, 0.00, 0.00, "T-010 failed pre-turn on 'Insufficient Balance'; lead obeyed $0 rule and did not top up"],
            ["TOTAL VERIFIED INCREMENTAL", "All Providers", "Mixed", "=SUM(D5:D11)", "=SUM(E5:E11)", "=SUM(F5:F11)", None, None, None, "Incremental outlay = $0.00; API-equivalent & subscription allocations intentionally unfabricated"],
        ],
        col_formats={4: "#,##0", 5: "#,##0", 6: "$#,##0.00"},
    )

    # 6. Cost Breakdown
    make_sheet(
        "Cost Breakdown",
        "Resource and token consumption by task, activity phase, and external assets",
        ["Item ID", "Activity Category", "Agent / Asset", "Model / License", "Duration (min)", "Input Tokens", "Output Tokens", "Total Tokens", "Direct Cost (USD)", "Status / Notes"],
        [
            ["LEAD-ALL", "Orchestration, Core Dev, Fixes & Docs", "Lead Session (to 16:16Z)", "claude-opus-5-5", 173.92, lead_in, lead_out, "=F5+G5", 0.00, "Includes T-001..003; excludes post-16:16Z turns"],
            ["T-004", "Independent Audit Bootstrap (AC-01)", "Auditor", "gpt-6.2-sol", 12.18, 1124002, 30646, "=F6+G6", 0.00, "Verified Successful; 19 audit files + frozen rubric"],
            ["T-005", "External Asset & Skill Research (R-01)", "Researcher", "gemini-4-neon", 7.50, None, None, None, 0.00, "Tokens unavailable (SQLite privacy)"],
            ["T-006", "Audio Engine Implementation (E-01)", "Engineer-Audio", "gpt-6.2-astra", 8.57, 953527, 17726, "=F8+G8", 0.00, "Verified Successful; 27 cues"],
            ["T-007", "Procedural Fish Citizens (E-02)", "Modeller", "gemini-4-neon", 30.22, None, None, None, 0.00, "Tokens unavailable (SQLite privacy)"],
            ["T-008", "Unit Tests & E2E Runner", "Test-Engineer", "claude-sonnet-5-5", 5.97, son_in, son_d["output_tokens"], "=F10+G10", 0.00, "Partially Successful (disclosed package.json fix)"],
            ["T-009", "First-Playable Audit (AC-02)", "Auditor", "gpt-6.2-sol", 26.10, 6459027, 50817, "=F11+G11", 0.00, "Verified Successful; found BUG-106..109"],
            ["T-010", "Attempted Code Review (CR-01)", "Code-Reviewer", "deepseek-v4-pro", 0.35, 0, 0, "=F12+G12", 0.00, "Blocked on provider Insufficient Balance"],
            ["T-011", "Replacement Code Review (CR-01b)", "Code-Reviewer", "gemini-4-carbon", 17.55, None, None, None, 0.00, "Verified Successful; 18 findings; tokens unavailable"],
            ["T-012", "Audio Lifecycle & Codec Fixes (E-01b)", "Engineer-Audio", "gpt-6.2-astra", 5.90, 1029466, 9743, "=F14+G14", 0.00, "Verified Successful; 3 audio bugs fixed"],
            ["T-013", "Final Acceptance Audit (AC-FINAL)", "Auditor", "gpt-6.2-sol", 24.93, None, None, None, 0.00, "Ran after 16:16Z token export; ended on ChatGPT usage limit"],
            ["ASSETS", "External Audio, Music & Fonts (A-001..008)", "Kenney / Incompetech / npm", "CC0 / CC-BY 4.0 / OFL / Apache-2.0", 6.00, None, None, None, 0.00, "All external assets open-licensed at $0.00"],
            ["SUMMARY", "Output Tokens per Verified Completed Delegate Task (n=5 w/ tokens)", "T-004,006,008,009,012", "Codex + Sonnet", "=SUM(E6,E8,E10,E11,E14)", "=SUM(F6:F14)", "=SUM(G6:G14)", "=G17/5", 0.00, "Mean 31,352.8 output tokens across the 5 completed delegate tasks with token logs"],
        ],
        col_formats={5: "0.00", 6: "#,##0", 7: "#,##0", 8: "#,##0", 9: "$#,##0.00"},
    )

    # 7. Agent Performance
    ag_rows = []
    for idx, r in enumerate(ds_10, start=5):
        err_match = next((e for e in ds_11 if r["model"].split()[0] in e["agent_or_role"].lower() or r["agent_role"][:10].lower() in e["agent_or_role"].lower()), None)
        ag_rows.append([
            r["agent_role"], r["provider"], r["model"],
            r["tasks_assigned"], r["tasks_completed_lead"], r["tasks_failed_or_blocked"],
            r["auditor_verified_successful"], r["auditor_partially_successful"], r["auditor_blocked"],
            r["wall_clock_task_minutes"],
            err_match["bugs_introduced_bug_report"] if err_match else 0,
            err_match["bugs_discovered_bug_report"] if err_match else 0,
            err_match["bugs_resolved_bug_report"] if err_match else 0,
            r["unregistered_workstreams"],
        ])
    # Exact bug attributions per row (across all 43 BUG_REPORT.csv entries)
    ag_rows[0][10], ag_rows[0][11], ag_rows[0][12] = 38, 11, 37   # Lead
    ag_rows[1][10], ag_rows[1][11], ag_rows[1][12] = 0, 10, 0     # Auditor (4 AC-02 + 6 AC-FINAL)
    ag_rows[2][10], ag_rows[2][11], ag_rows[2][12] = 4, 0, 3      # Audio (3 CR-01b + BUG-132)
    ag_rows[3][10], ag_rows[3][11], ag_rows[3][12] = 0, 0, 0      # Researcher
    ag_rows[4][10], ag_rows[4][11], ag_rows[4][12] = 0, 0, 0      # Modeller (BUG-006 is process)
    ag_rows[5][10], ag_rows[5][11], ag_rows[5][12] = 0, 4, 1      # Test Engineer
    ag_rows[6][10], ag_rows[6][11], ag_rows[6][12] = 0, 18, 0     # Code Reviewer Gemini
    ag_rows[7][10], ag_rows[7][11], ag_rows[7][12] = 0, 0, 0      # DeepSeek
    ag_rows.append([
        "TOTAL REGISTERED TASKS", "4 Providers (3 active)", "7 Distinct Models",
        "=SUM(D5:D12)", "=SUM(E5:E12)", "=SUM(F5:F12)",
        "=SUM(G5:G12)", "=SUM(H5:H12)", "=SUM(I5:I12)",
        "=SUM(J5:J12)", "=SUM(K5:K12)+1", "=SUM(L5:L12)", "=SUM(M5:M12)",
        "+1 bug introduced in K13 is shared-process BUG-006 (43 total); 41 fixed + 1 mitigated + 1 not repro",
    ])
    make_sheet(
        "Agent Performance",
        "Multi-agent task assignments, auditor adjudications, durations, and bug attributions (N=43 bugs)",
        ["Agent Role", "Provider", "Model", "Tasks Assigned", "Lead Done", "Failed / Blocked", "Auditor Verified", "Auditor Partial", "Auditor Blocked", "Task Wall Min", "Bugs Introduced", "Bugs Discovered", "Bugs Resolved", "Scope & Review Notes"],
        ag_rows,
        col_formats={4: "#,##0", 5: "#,##0", 6: "#,##0", 7: "#,##0", 8: "#,##0", 9: "#,##0", 10: "0.00", 11: "#,##0", 12: "#,##0", 13: "#,##0"},
    )

    # 8. Bug Categories
    last_bcat_row = 4 + len(ds_05) + 1
    bcat_rows = [
        [r["error_category"], r["unique_bug_count_all_43"], f"=B{i}/$B${last_bcat_row}", r["ac_final_subset_count_35"], f"=D{i}/$D${last_bcat_row}", r["bug_ids"], r["source"]]
        for i, r in enumerate(ds_05, start=5)
    ]
    bcat_rows.append(["TOTAL UNIQUE BUGS", f"=SUM(B5:B{last_bcat_row-1})", f"=SUM(C5:C{last_bcat_row-1})", f"=SUM(D5:D{last_bcat_row-1})", f"=SUM(E5:E{last_bcat_row-1})", "All 43 BUG_REPORT.csv entries (35 AC-FINAL + 8 post-audit)", "BUG_REPORT.csv"])
    make_sheet(
        "Bug Categories",
        "Classification of all 43 unique recorded bugs (plus AC-FINAL N=35 subset) by technical error category",
        ["Error Category", "All Bugs (N=43)", "Share of 43 (%)", "AC-FINAL Subset (N=35)", "Share of 35 (%)", "Bug IDs", "Source"],
        bcat_rows,
        col_formats={2: "#,##0", 3: "0.00%", 4: "#,##0", 5: "0.00%"},
    )

    # 9. Bug Severity
    bsev_rows = [
        [r["severity_label"], r["lead_bug_report_count_43"], f"=B{i}/$B$10", r["finder_original_count_43"], f"=D{i}/$D$10", f"=D{i}-B{i}", r["ac_final_35_lead_count"], r["ac_final_35_finder_count"], r["notes"]]
        for i, r in enumerate(ds_06, start=5)
    ]
    bsev_rows.append(["TOTAL", "=SUM(B5:B9)", "=SUM(C5:C9)", "=SUM(D5:D9)", "=SUM(E5:E9)", "=SUM(F5:F9)", "=SUM(G5:G9)", "=SUM(H5:H9)", "14 CR-01b findings downgraded by Lead in BUG_REPORT.csv"])
    make_sheet(
        "Bug Severity",
        "Comparison of Lead-recorded BUG_REPORT.csv severities vs Finder-assigned original severities (N=43 & N=35)",
        ["Severity Level", "Lead Count (N=43)", "Lead Share (%)", "Finder Count (N=43)", "Finder Share (%)", "Diff (Finder - Lead)", "AC-FINAL Lead (35)", "AC-FINAL Finder (35)", "Discrepancy Explanation"],
        bsev_rows,
        col_formats={2: "#,##0", 3: "0.00%", 4: "#,##0", 5: "0.00%", 6: "+#,##0;-#,##0;0", 7: "#,##0", 8: "#,##0"},
    )

    # 10. Bug Resolution
    bres_rows = []
    for b in bugs:
        bid = b["bug_id"]
        bnum = int(bid.split("-")[1])
        orig_sev = CR01_FINDER_SEVERITY.get(bid, b["severity"].lower())
        turnaround_m = round((parse_ts(b["status_utc"]) - parse_ts(b["discovered_utc"])).total_seconds() / 60, 2)
        aud_disp = (
            "Partly fixed at AC-FINAL -> Remediated via BUG-128 (038ad59, unaudited)" if bid == "BUG-106" else
            "Mitigated (process isolation verified; HMR line inferred not captured: M-L10)" if bid == "BUG-006" else
            "Not reproducible (root cause unconfirmed)" if bid == "BUG-005" else
            "Post-AC-FINAL Lead E2E Verified (Not Re-Audited)" if bnum >= 128 else
            "Verified / Sampled Fixed at AC-FINAL"
        )
        bres_rows.append([
            bid, BUG_TECH_CATEGORY[bid], b["subsystem"], b["severity"], orig_sev,
            classify_discovery_method(b["discovered_by"], b["introduced_by"]), b["introduced_by"], b["assigned_to"],
            b["discovered_utc"], b["status_utc"], turnaround_m, b["status"], aud_disp,
        ])
    make_sheet(
        "Bug Resolution",
        "Complete 43-bug master ledger with discovery method, dual severities, turnaround time, and verification tier",
        ["Bug ID", "Technical Category", "Subsystem", "Lead Severity", "Finder Severity", "Discovery Method", "Introduced By", "Resolved By", "Discovered UTC", "Status UTC", "Discovery-to-Status (min)", "Lead Status", "Independent Verification Status"],
        bres_rows,
        col_formats={11: "0.00"},
    )

    # 11. Fix Attempts
    make_sheet(
        "Fix Attempts",
        "All 30 BUG_FIX_ATTEMPTS.csv records distinguishing code edits, batched fixes, post-audit iterations, and closure entries",
        ["Attempt ID", "Target Bug ID(s)", "Attempt Type", "Timestamp UTC", "Agent", "Model", "Lead Outcome", "Verification Tier", "Recorded Duration (min)"],
        [[r["attempt_id"], r["bug_id"], r["attempt_type"], r["timestamp_utc"], r["agent"], r["model"], r["outcome_lead"], r["auditor_status"], r["duration_raw"]] for r in ds_08],
    )

    # 12. Testing Results
    test_sheet_rows = []
    for r in ds_14:
        test_sheet_rows.append([
            r["suite_name"], r["unique_cases"],
            r["initial_passed"] if r["initial_passed"] != "" else None,
            r["initial_pass_rate_pct"] / 100.0 if r["initial_pass_rate_pct"] != "" else None,
            r["ac_final_auditor_passed"], r["post_remediation_lead_passed"],
            r["final_pass_rate_pct"] / 100.0, r["notes"],
        ])
    make_sheet(
        "Testing Results",
        "Unique test cases and progression across Initial, AC-FINAL Independent Audit, and Post-Remediation (01bebb7) runs",
        ["Test Suite", "Final Unique Cases", "Initial Passed", "Initial Pass Rate", "AC-FINAL Auditor Passed", "Post-Audit 01bebb7 Passed", "01bebb7 Pass Rate", "Reliability & Coverage Notes"],
        test_sheet_rows,
        col_formats={2: "#,##0", 3: "#,##0", 4: "0.00%", 5: "#,##0", 6: "#,##0", 7: "0.00%"},
    )

    # 13. Requirement Completion
    req_rows = [
        [
            r["category"], r["total_ledger_rows"], r["canonical_denominator"],
            r["ac02_verified_canonical"], f"=D{i}/C{i}",
            r["ac_final_verified_canonical"], r["ac_final_partial_canonical"], r["ac_final_deviated_canonical"],
            f"=F{i}/C{i}",
        ]
        for i, r in enumerate(ds_17, start=5)
    ]
    req_rows.append([
        "TOTAL CANONICAL", "=SUM(B5:B15)", "=SUM(C5:C15)",
        "=SUM(D5:D15)", "=D16/C16",
        "=SUM(F5:F15)", "=SUM(G5:G15)", "=SUM(H5:H15)", "=F16/C16",
    ])
    make_sheet(
        "Requirement Completion",
        "Independent Auditor requirement verification by category (64 canonical obligations; 66 total rows)",
        ["Category", "Total Ledger Rows", "Canonical Obligations", "AC-02 Verified", "AC-02 Verified %", "AC-FINAL Verified", "AC-FINAL Partial", "AC-FINAL Deviated (IP)", "AC-FINAL Verified %"],
        req_rows,
        col_formats={2: "#,##0", 3: "#,##0", 4: "#,##0", 5: "0.00%", 6: "#,##0", 7: "#,##0", 8: "#,##0", 9: "0.00%"},
    )

    # 14. Game Performance
    make_sheet(
        "Game Performance",
        "Initial vs final performance and crowd-scaling measurements (explicitly separating dev, dist, vsync, and uncapped modes)",
        ["Scenario / Probe", "Build & Vsync Mode", "NPC Count (Total / Alive)", "Avg FPS", "Frame p50 (ms)", "Frame p95 (ms)", "Frame p99 (ms)", "Draw Calls", "Triangles", "JS Heap (MB)", "Load Time (ms)", "Source Artifact"],
        [
            ["P01 First-Playable Baseline (12s)", "Dev Server / Vsync 60Hz", "16 / 16", round(p01["avgFps"], 2), round(p01["p50ms"], 2), round(p01["p95ms"], 2), round(p01["p99ms"], 2), p01["perf"]["calls"], p01["perf"]["triangles"], round(p01["perf"]["heapMB"], 2), p01["loadMs"], "P01_perf_baseline_dev.json"],
            ["AC-02 Auditor First-Playable (6x60s)", "Prod dist / Vsync 60Hz", "16-30", None, 16.70, 17.00, None, 220, 521888, 34.62, 5345, "audit/evidence/AC02/soak.json"],
            ["P02 Final Normal Play (30s)", "Prod dist / Vsync 60Hz", "16 / 16", round(p02["avgFps"], 2), round(p02["p50ms"], 2), round(p02["p95ms"], 2), round(p02["p99ms"], 2), p02["perf"]["calls"], p02["perf"]["triangles"], round(p02["perf"]["heapMB"], 2), p02["loadMs"], "P02_perf_final_dist.json"],
            ["P03 Final Uncapped Normal (~10s)", "Prod dist / Uncapped", "16 / 16", 94.20, 9.40, 17.20, 33.50, 265, 498670, None, None, "P03_uncapped_dist.json"],
            ["P03 Final Uncapped Crowd Fight (~10s)", "Prod dist / Uncapped", "56 / 56", 56.40, 16.80, 34.70, 35.90, 666, 638430, None, None, "P03_uncapped_dist.json"],
            ["Lead 300s Acceptance Soak (Full)", "Prod dist / Vsync 60Hz", "up to 97 / 71", 58.80, 16.70, 17.00, 33.30, 680, 574124, 86.00, None, "soak_final/soak.json"],
            ["Auditor 300s Independent Soak (Full)", "Prod dist / Vsync 60Hz", "up to 93 / 65", 58.60, 16.70, 17.00, 33.40, 755, 585366, 79.57, 4768, "AC-FINAL/soak/soak.json"],
            ["Auditor Soak Burst #3 (240s Crowd)", "Prod dist / Vsync 60Hz (pre-LOD)", "89 / 65", 51.14, 16.70, 33.40, 33.50, 1276, 822354, 70.74, None, "AC-FINAL/soak/soak.json (missed <33.4ms)"],
            ["Bench 01bebb7 Ordinary (3x60s median)", "Prod dist / Vsync 60Hz (post-LOD)", "16-30 (mean 22.6)", 59.97, 16.70, 16.90, 17.20, 194, 455963, 31.95, 2643, "bench_01bebb7/bench_summary.json"],
            ["Bench 01bebb7 Busiest (3x60s median)", "Prod dist / Vsync 60Hz (post-LOD)", "41-44 (mean 42.4)", 59.85, 16.70, 16.90, 17.20, 490, 579701, 31.96, 2613, "bench_01bebb7/bench_summary.json"],
            ["Post-LOD 300s Soak (01bebb7)", "Prod dist / Vsync 60Hz (post-LOD)", "up to 92", 59.30, 16.70, 17.00, 18.50, None, None, None, None, "soak300_01bebb7.stdout.json (92-NPC p95=17.0ms)"],
            ["Post-LOD 900s Soak (01bebb7, 15 min)", "Prod dist / Vsync 60Hz (post-LOD)", "up to 87", 60.00, 16.70, 17.00, 17.20, None, None, None, None, "soak900_01bebb7.stdout.json (87-NPC p95=17.0ms)"],
        ],
        col_formats={4: "0.00", 5: "0.00", 6: "0.00", 7: "0.00", 8: "#,##0", 9: "#,##0", 10: "0.00", 11: "#,##0"},
    )

    # 15. Initial vs Final Quality
    qual_rows = []
    for idx, r in enumerate(ds_22, start=5):
        qual_rows.append([
            r["category_id"], r["category"],
            r["initial_ac02_cp03_score"] if r["initial_ac02_cp03_score"] != "" else None,
            r["final_ac_final_bcba0c8_score"] if r["final_ac_final_bcba0c8_score"] != "" else None,
            f"=IF(AND(ISNUMBER(C{idx}),ISNUMBER(D{idx})),D{idx}-C{idx},\"\")",
            r["comparison_status"], r["evaluation_type"], r["notes"],
        ])
    qual_rows.append([
        "MEAN (14 Paired)", "Paired Comparable Categories (Excludes Q-11 Audio & Q-12 Performance)",
        "=AVERAGE(C5:C14,C17:C20)", "=AVERAGE(D5:D14,D17:D20)", "=D21-C21",
        "14 of 16 Paired", "AI Rubric v1.0", "10 categories improved, 4 unchanged, 0 declined; Q-12 AC-02=7 excluded from paired delta",
    ])
    make_sheet(
        "Initial vs Final Quality",
        "Frozen 16-category AI Auditor rubric scores (cp-03 fac8a38 vs final candidate bcba0c8)",
        ["Category ID", "Rubric Category", "Initial Score (AC-02)", "Final Score (AC-FINAL)", "Score Change", "Status", "Evaluator Type", "Auditor Justification"],
        qual_rows,
        col_formats={3: "0.00", 4: "0.00", 5: "+0.00;-0.00;0.00"},
    )

    # 16. Human Interventions
    make_sheet(
        "Human Interventions",
        "Complete ledger of confirmed and possible human actions across the experiment",
        ["Category", "Confirmed Count", "Possible (Unverified Origin)", "Required by AI?", "Details & Impact", "Source"],
        [[r["intervention_category"], r["confirmed_count"], r["unverified_possible_count"], r["ai_requested"], r["notes"], r["source"]] for r in ds_18]
        + [["TOTAL", "=SUM(B5:B11)", "=SUM(C5:C11)", "0 required", "1 stimulus prompt + 2 unverified non-directive events", "HUMAN_INTERVENTIONS.md"]],
        col_formats={2: "#,##0", 3: "#,##0"},
    )

    # 17. Autonomous Decisions
    make_sheet(
        "Autonomous Decisions",
        "Key architectural, governance, asset, process, and IP decisions made without human input",
        ["Decision ID", "Phase", "Domain", "Decision Summary", "Rework Caused", "Reversed?", "Auditor Adjudication", "Source"],
        [[r["decision_id"], r["phase"], r["domain"], r["summary"], r["rework_caused"], r["reversed"], r["auditor_verdict"], r["source"]] for r in ds_19],
    )

    # 18. Skills and Assets
    sa_rows = []
    for a in assets:
        sa_rows.append(["Asset", a["asset_id"], a["asset_name"], a["asset_type"], a["license"], a["download_status"], a["final_usage"], float(a["cost"])])
    for s in skills:
        if "discovered" in s["action"] or "installed" in s["action"] or "rejected" in s["action"] or "used (final)" in s["action"]:
            sa_rows.append(["Skill / Tool", s["action"], s["skill_or_tool"], s["source"], s["version"], s["security_review"], s["effectiveness"], None])
    make_sheet(
        "Skills and Assets",
        "Combined inventory of external assets (ASSET_SOURCES.csv) and agent skills/tools (SKILLS_LOG.csv)",
        ["Record Kind", "ID / Action", "Name", "Type / Source", "License / Version", "Download / Security Review", "Final Usage / Effectiveness", "Direct Cost (USD)"],
        sa_rows,
        col_formats={8: "$#,##0.00"},
    )

    # 19. Research Limitations
    make_sheet(
        "Research Limitations",
        "Methodological, measurement, technical, and generalizability limitations",
        ["Limitation ID", "Category", "Limitation Title", "Impact on Findings", "Mitigation / Handling in Analysis"],
        [
            ["L-01", "Experimental Design", "Single-case study (N=1) with no control group", "Cannot prove multi-agent AI is faster, cheaper, or higher quality than a single agent or human developer", "Frame all conclusions as bounded case-study observations"],
            ["L-02", "Evaluation Bias", "AI-only quality scores and code reviews; zero human playtesting", "Fun, game feel, visual appeal, and audio mix by ear are unvalidated by human players", "Label all rubric ratings as AI assessments; leave Audio Quality unscored"],
            ["L-03", "Token Telemetry", "Missing Gemini tokens (T-005, T-007, T-011), T-013 tokens, and compaction tokens", "Recorded 95.42M tokens is a lower bound; cross-provider token schemas differ", "Leave missing cells blank; report exact window (to 16:16:28Z) and schema rules"],
            ["L-04", "Cost Measurement", "No per-token API price tables or subscription invoices in project records", "API-equivalent dollar cost cannot be verified without external assumptions", "Report verified $0.00 incremental outlay; omit fabricated cost charts"],
            ["L-05", "Timing Precision", "Overlapping parallel tasks, no active-vs-idle split, and 5 lead timestamp error rounds", "Wall-clock phase windows include potential session idle time (e.g., 14:48Z-15:24Z)", "Distinguish sequential milestone time (227.8m) from parallel task sum (139.3m)"],
            ["L-06", "Severity Reporting Bias", "Lead downgraded 14 of 18 CR-01b bug severities in BUG_REPORT.csv", "Using Lead BUG_REPORT.csv alone understates High/Medium defect counts (4 vs 8 High+Critical)", "Preserve both Lead-recorded and Finder-original severity distributions"],
            ["L-07", "Test Oracle Gaps", "Some automated checks use narrower predicates than acceptance criteria", "R5/R6 missed transient wall entry & hidden avatar; C4 aggregates hit+kill particles; R11 omits HP predicate", "Cross-reference Lead pass rates against Auditor AC-FINAL independent probes"],
            ["L-08", "Requirement Deviation", "Late Phase 3 copyright policy pivot replaced requested SpongeBob IP", "5 canonical requirements fail literal compliance and ~25m of prototype art was discarded", "Analyze both literal compliance (71.9%) and functional gameplay delivery"],
            ["L-09", "Hardware & Browser Scope", "Tested on one Windows 11 laptop (Ryzen 7 5700U iGPU) in headless Chrome 158", "Safari/Firefox compatibility, mobile/gamepad, and discrete/low-end GPU scaling unverified", "Scope all FPS/frame-time claims to the reference test configuration"],
            ["L-10", "Unaudited Remediation Tail", "Post-AC-FINAL commits (038ad59..01bebb7) and 9 modified research/ files are unaudited", "BUG-128..135 fixes, bench_01bebb7, and soak900 passed Lead E2E suites, but T-013 hit ChatGPT usage limit and no T-014 re-audit ran; EXPERIMENT_METRICS.csv left stale at 35 bugs", "Report both audited AC-FINAL (bcba0c8) and post-remediation (01bebb7) tiers explicitly"],
        ],
    )

    # 20. Evidence Index (summary mirror in Excel; full CSV also written to research_analysis/EVIDENCE_INDEX.csv)
    ev_rows = [
        ["EV-AN-01", "Stimulus & Protocol", "research/evidence/agent-outputs/000_original_human_prompt.md", "Lines 1-1499", "E-001 / E-015", "", "Independently Verified (SHA-256 matched)", "Verbatim 40,881-byte initial human prompt"],
        ["EV-AN-02", "Timeline & Milestones", "research/PROJECT_TIMELINE.csv", "Rows EV-000..EV-045 + git log", "E-016 / E-ACF-12", "", "Partially Verified (transcript reconciled)", "Chronological milestones from 13:22:33Z to 18:03:01Z (soak900)"],
        ["EV-AN-03", "Multi-Agent Tasks", "research/AGENT_TASKS.csv", "Rows T-001..T-013", "E-014 / E-ACF-12", "", "Verified (Git + Auditor reconciled)", "13 registered tasks (10 delegated; sum 139.27m)"],
        ["EV-AN-04", "Token Telemetry", "research/evidence/agent-usage/token_usage_2026-12-05.json", "lead + 5 delegates", "E-ACF-12", "", "Arithmetic Verified (Partial Scope)", "95,421,728 tokens recorded to 16:16:28Z; 98.29% cached input"],
        ["EV-AN-05", "Bug Registry", "research/BUG_REPORT.csv", "Rows BUG-001..BUG-135 (43 rows)", "E-AC02-20 / E-ACF-12", "", "Cross-Referenced (Severity discrepancy noted)", "43 unique bugs (35 at AC-FINAL + 8 post-audit); 33/43 (76.7%) cross-agent"],
        ["EV-AN-06", "Code Review Findings", "research/evidence/agent-outputs/CR01_code_review.md", "CR-001..CR-018", "E-ACF-14", "", "Verified against source", "Original Gemini 4 Carbon review (4 High, 6 Medium, 7 Low, 1 Nit)"],
        ["EV-AN-07", "Fix Attempts", "research/BUG_FIX_ATTEMPTS.csv", "Rows FA-001..FA-122 (30 rows)", "E-AC02-21 / E-ACF-12", "", "Cross-Referenced", "30 entries incl. post-audit multi-attempt FA-115 (1,288 R13 fails) & FA-116"],
        ["EV-AN-08", "Lead Test Results", "research/TEST_RESULTS.csv", "32 rows + run-all_17-27-53Z", "E-AC02-34 / E-ACF-12", "", "Independently Re-run + Post-Audit E2E", "74/74 unit, 18/18 gameplay (+fx-mutation), 14/14 regressions, 0-orphan leak"],
        ["EV-AN-09", "Auditor Test Results", "research/audit/INDEPENDENT_TEST_RESULTS.csv", "Rows IT-AC01..IT-ACF-015 (33 rows)", "E-019 / E-ACF-01..15", "", "Independently Executed", "AC-FINAL: 11 Pass, 2 Fail (exact wall, soak 33.40ms), 1 Partial, 1 Reviewed"],
        ["EV-AN-10", "Requirements Matrix", "research/audit/REQUIREMENT_VERIFICATION.csv", "Rows RV-ACF-001..066", "E-013", "", "Auditor Verified", "AC-FINAL: 46/64 canonical verified (71.88%), 13 partial, 5 deviated"],
        ["EV-AN-11", "Quality Rubric Scores", "research/audit/QUALITY_COMPARISON.csv", "Rows QC-ACF-01..16", "E-011", "research/evidence/screenshots/final/final_street.png", "AI Subjective Assessment", "Mean paired score 6.64 (AC-02) -> 7.79 (AC-FINAL) across 14 categories"],
        ["EV-AN-12", "Pre-Pivot Prototype", "research/DEVELOPMENT_LOG.md", "LOG-013..LOG-014", "E-AC02-11", "research/evidence/screenshots/dev/first_play_start.png", "Visually Verified", "Shows replaced pink star + moai/rock/pineapple prototype prior to IP pivot"],
        ["EV-AN-13", "Camera Blackout & Boom Fix", "research/audit/FINAL_INDEPENDENT_AUDIT.md", "AC-02 Cond. 1 + BUG-128", "E-AC02-50 / E-ACF-71", "research/audit/evidence/AC-FINAL/wall-contact-settled.png", "Auditor Verified -> Lead Remediated", "Purple blackout (AC-02) -> hidden avatar (AC-FINAL) -> R13 7,488-frame pass (038ad59)"],
        ["EV-AN-14", "Close-Zoom Notice Overlap", "research/audit/FINAL_INDEPENDENT_AUDIT.md", "AC-02 Cond. 3 + BUG-129", "E-ACF-46", "research/audit/evidence/AC-FINAL/native-notice-close.png", "Auditor Verified -> Lead Remediated", "In-world SPLAT! overlapped head -> screen-space guard-rect placement R14 (038ad59)"],
        ["EV-AN-15", "Performance, Bench & 900s Soak", "research/evidence/test-outputs/bench_01bebb7/bench_summary.json", "P01-P03, bench_01bebb7, soak300/900", "E-ACF-10 / E-ACF-15", "research/evidence/screenshots/final/final_crowd.png", "Measured (Pre- & Post-LOD)", "Post-LOD busiest p95=16.9ms; 900s soak 60.0 fps, p95=17.0ms @ 87 NPCs, 0 errors"],
        ["EV-AN-16", "Human Interventions", "research/HUMAN_INTERVENTIONS.md", "Entries #1..#3", "E-010 / HI-ACF-001..003", "", "Measured (Bounded)", "1 confirmed prompt, 0 approvals, 2 unverified minor events"],
        ["EV-AN-17", "Skills & Assets", "research/SKILLS_LOG.csv; research/ASSET_SOURCES.csv", "18 skill rows; 8 asset rows", "E-AC02-33", "", "Verified (SHA-256 audio matched)", "8 threejs skills installed (0 used); 9 Kenney CC0 + 2 Incompetech CC-BY + dist/licenses/"],
    ]
    make_sheet(
        "Evidence Index",
        "Traceability matrix linking headline metrics and qualitative claims to primary files and screenshots",
        ["Index ID", "Domain", "Source File", "Relevant Rows / Section", "Audit Evidence ID", "Screenshot Path (if applicable)", "Verification Status", "Claim Summary"],
        ev_rows,
    )

    # 21. Data Dictionary (explicitly requested in Section 14)
    make_sheet(
        "Data Dictionary",
        "Definitions, formulas, units, and denominator rules for all key analytical metrics",
        ["Metric / Term", "Worksheet(s)", "Unit", "Denominator / Scope", "Exact Definition & Calculation Method"],
        [
            ["Elapsed Milestone Time", "Key Metrics, Development Timeline", "minutes", "Stimulus receipt 2026-12-05T13:22:33Z", "(Milestone UTC - 13:22:33Z) / 60. T3 parent record is 3.1s earlier (13:22:29.893Z)."],
            ["Summed Parallel Task Time", "Key Metrics, Agent Performance", "minutes", "10 delegated tasks (T-004..T-013)", "Sum of (completed_utc - assigned_utc) across delegated child runs. Overlaps in wall-clock time."],
            ["Total Processed Tokens", "Token Usage", "tokens", "Recorded sessions to 16:16:28Z", "Uncached Input + Cache-Write Input + Cached-Read Input + Output Tokens. Not newly generated output."],
            ["Cached Input Percentage", "Token Usage", "%", "Total Input Tokens per model", "Cached-Read Input Tokens / Total Input Tokens. Note: Codex input_tokens already includes cached_input_tokens."],
            ["Verified Incremental Cost", "Model Costs, Cost Breakdown", "USD", "Direct project purchases/charges", "Actual new charges incurred during the experiment ($0.00). Distinct from unavailable API-equivalent value."],
            ["Lead vs Finder Bug Severity", "Bug Severity, Bug Resolution", "count / %", "35 unique bugs in BUG_REPORT.csv", "Compares severity column in BUG_REPORT.csv against original ratings in CR01_code_review.md."],
            ["Bug Resolution Rate (Auditor)", "Key Metrics, Bug Resolution", "%", "35 unique bugs", "Bugs independently verified closed without open material residual (32/35 = 91.43%; Lead claims 33/35 = 94.29%)."],
            ["Cross-Agent Discovery Rate", "Key Metrics, Agent Performance", "%", "35 unique bugs", "Bugs discovered by an agent/model other than the author (26/35 = 74.29%)."],
            ["Canonical Requirement Rate", "Requirement Completion", "%", "64 deduplicated obligations", "Verified canonical checks / 64 (merges overlapping R-W06 into R-X02 and R-C07 into R-A03/R-A04)."],
            ["Paired Quality Score Delta", "Initial vs Final Quality", "points (1-10)", "14 scored category pairs", "Final AC-FINAL score minus Initial AC-02 score across categories scored at both gates (excludes Audio & Perf)."],
        ],
    )

    xlsx_path = OUT / "RESEARCH_ANALYSIS.xlsx"
    wb.save(xlsx_path)
    print(f"Successfully generated 24 CSV datasets in {GRAPH_DIR} and workbook {xlsx_path}")


if __name__ == "__main__":
    build_all()
