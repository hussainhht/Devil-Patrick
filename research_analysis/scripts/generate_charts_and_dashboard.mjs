/**
 * Academic Chart Renderer & Self-Contained Research Dashboard Builder
 * Project: The Impact of Generative AI on Indie Game Development ("Devil Patrick")
 *
 * Uses project-local Playwright + installed Google Chrome (offline, zero local servers,
 * zero modifications outside research_analysis/) to render 10 high-resolution (2200px wide,
 * 2x DPI) publication-ready PNG charts and create RESEARCH_DASHBOARD.html + CHART_CATALOG.md.
 *
 * Usage:
 *   node research_analysis/scripts/generate_charts_and_dashboard.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../node_modules/playwright/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'research_analysis');
const CHARTS_DIR = path.join(OUT, 'CHARTS');
fs.mkdirSync(CHARTS_DIR, { recursive: true });

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1100px;
    background: #FFFFFF;
    color: #0F172A;
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif;
    padding: 28px 34px 24px 34px;
    -webkit-font-smoothing: antialiased;
  }
  .fig-header {
    border-bottom: 2px solid #1E3A8A;
    padding-bottom: 10px;
    margin-bottom: 18px;
  }
  .fig-kicker {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #1E3A8A;
    margin-bottom: 4px;
  }
  .fig-title {
    font-size: 20px;
    font-weight: 700;
    color: #0F172A;
    line-height: 1.25;
  }
  .fig-subtitle {
    font-size: 13px;
    color: #475569;
    margin-top: 4px;
  }
  .fig-footer {
    margin-top: 14px;
    padding-top: 8px;
    border-top: 1px solid #E2E8F0;
    font-size: 11px;
    color: #64748B;
    display: flex;
    justify-content: space-between;
    gap: 16px;
  }
  .panel-grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
  }
  .panel {
    background: #F8FAFC;
    border: 1px solid #E2E8F0;
    border-radius: 6px;
    padding: 16px 18px;
  }
  .panel-title {
    font-size: 14px;
    font-weight: 700;
    color: #1E293B;
    margin-bottom: 4px;
  }
  .panel-sub {
    font-size: 11.5px;
    color: #64748B;
    margin-bottom: 12px;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin-bottom: 12px;
    font-size: 12px;
    color: #334155;
  }
  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .swatch {
    width: 12px;
    height: 12px;
    border-radius: 2px;
    display: inline-block;
  }
  .hbar-row {
    display: grid;
    grid-template-columns: 235px 1fr 96px;
    align-items: center;
    gap: 10px;
    margin-bottom: 9px;
    font-size: 12.5px;
  }
  .hbar-label {
    color: #1E293B;
    font-weight: 500;
    text-align: right;
    line-height: 1.2;
  }
  .hbar-track {
    height: 22px;
    background: #E2E8F0;
    border-radius: 3px;
    overflow: hidden;
    display: flex;
    position: relative;
  }
  .hbar-fill {
    height: 100%;
  }
  .hbar-val {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: #0F172A;
    font-size: 12px;
  }
  .callout {
    margin-top: 12px;
    padding: 9px 12px;
    background: #EFF6FF;
    border-left: 3px solid #1D4ED8;
    font-size: 11.5px;
    color: #1E3A8A;
    line-height: 1.4;
  }
  .callout-warn {
    background: #FFFBEB;
    border-left-color: #D97706;
    color: #92400E;
  }
`;

function wrapDoc(kicker, title, subtitle, bodyHtml, sourceText, noteText) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><style>${BASE_CSS}</style></head>
<body>
  <div class="fig-header">
    <div class="fig-kicker">${kicker}</div>
    <div class="fig-title">${title}</div>
    <div class="fig-subtitle">${subtitle}</div>
  </div>
  ${bodyHtml}
  <div class="fig-footer">
    <span><strong>Source:</strong> ${sourceText}</span>
    <span>${noteText}</span>
  </div>
</body>
</html>`;
}

const CHARTS = [
  // FIG 01: Token Usage by Model
  {
    file: 'fig01_token_usage_by_model.png',
    title: 'Figure 1: Recorded Token Consumption by AI Model (Processed vs. Output Tokens)',
    caption: 'Figure 1. Recorded LLM token consumption across participating models up to 2026-12-05T16:16:28Z (N = 95,421,728 total processed tokens across 6 recorded runs). Panel A shows total processed tokens dominated by cached prompt reads (98.29% of all input tokens); Panel B isolates newly generated output tokens (710,365 total). Gemini tasks (T-005, T-007, T-011) and Codex T-013 are unavailable.',
    source: 'research/evidence/agent-usage/token_usage_2026-12-05.json; GRAPH_DATA/01_token_usage_by_model.csv',
    interpretation: 'Claude Opus 5.5 (Lead) accounted for 87.50% (83.49M) of recorded processed tokens and 77.93% (553.6k) of output tokens because it maintained full-session orchestration context across 383 API turns. However, 98.68% of Opus input tokens were cache reads rather than fresh uncached prompts (only 768 uncached input tokens).',
    limitations: 'Excludes Antigravity/Gemini SQLite logs (3 tasks, unopened for privacy), post-16:16:28Z Lead turns, context-compaction calls, and Codex T-013 (AC-FINAL). Provider tokenizers and reasoning-token accounting differ.',
    html: wrapDoc(
      'ENGL219 Research Analysis · Resource & Token Telemetry',
      'Recorded Token Consumption by AI Model: Processed Context vs. Generated Output',
      'Total recorded to 16:16:28Z: 95,421,728 processed tokens (98.29% cached input reads) vs. 710,365 output tokens',
      `<div class="panel-grid-2">
        <div class="panel">
          <div class="panel-title">A. Total Processed Tokens (Millions)</div>
          <div class="panel-sub">Includes cached reads, cache-writes, uncached input &amp; output</div>
          <div class="legend">
            <span class="legend-item"><span class="swatch" style="background:#1E3A8A"></span>Cached Input</span>
            <span class="legend-item"><span class="swatch" style="background:#60A5FA"></span>Cache-Write / Uncached / Output</span>
          </div>
          ${[
            { label: 'Claude Opus 5.5 (Lead)', cr: 81.85, other: 1.64, txt: '83.49M (87.5%)' },
            { label: 'Codex gpt-6.2-sol (T-004,009)', cr: 7.33, other: 0.34, txt: '7.66M (8.0%)' },
            { label: 'Claude Sonnet 5.5 (T-008)', cr: 2.07, other: 0.18, txt: '2.25M (2.4%)' },
            { label: 'Codex gpt-6.2-astra (T-006,012)', cr: 1.85, other: 0.16, txt: '2.01M (2.1%)' },
            { label: 'DeepSeek V4 Pro (T-010 blocked)', cr: 0, other: 0, txt: '0 (Billing block)' },
          ].map(r => `
            <div class="hbar-row" style="grid-template-columns: 185px 1fr 98px;">
              <div class="hbar-label">${r.label}</div>
              <div class="hbar-track">
                <div class="hbar-fill" style="width:${(r.cr/85)*100}%;background:#1E3A8A"></div>
                <div class="hbar-fill" style="width:${(r.other/85)*100}%;background:#60A5FA"></div>
              </div>
              <div class="hbar-val">${r.txt}</div>
            </div>
          `).join('')}
          <div class="hbar-row" style="grid-template-columns: 185px 1fr 98px;">
            <div class="hbar-label" style="color:#64748B;font-style:italic">Gemini 4 Neon &amp; Carbon (3 tasks)</div>
            <div class="hbar-track" style="background:repeating-linear-gradient(45deg,#F1F5F9,#F1F5F9 6px,#E2E8F0 6px,#E2E8F0 12px);align-items:center;padding-left:8px;font-size:11px;color:#475569;">Unavailable (shared SQLite store not opened)</div>
            <div class="hbar-val" style="color:#64748B">N/A</div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-title">B. Newly Generated Output Tokens (Thousands)</div>
          <div class="panel-sub">Actual model completions (incl. extended thinking / reasoning)</div>
          <div class="legend">
            <span class="legend-item"><span class="swatch" style="background:#0F766E"></span>Standard / Bundled Thinking Output</span>
            <span class="legend-item"><span class="swatch" style="background:#F59E0B"></span>Codex Reasoning Subset</span>
          </div>
          ${[
            { label: 'Claude Opus 5.5 (Lead)', std: 553.6, reas: 0, txt: '553,601 (77.9%)' },
            { label: 'Codex gpt-6.2-sol (T-004,009)', std: 68.4, reas: 13.0, txt: '81,463 (11.5%)' },
            { label: 'Claude Sonnet 5.5 (T-008)', std: 47.8, reas: 0, txt: '47,832 (6.7%)' },
            { label: 'Codex gpt-6.2-astra (T-006,012)', std: 22.8, reas: 4.7, txt: '27,469 (3.9%)' },
            { label: 'DeepSeek V4 Pro (T-010 blocked)', std: 0, reas: 0, txt: '0 (0.0%)' },
          ].map(r => `
            <div class="hbar-row" style="grid-template-columns: 185px 1fr 102px;">
              <div class="hbar-label">${r.label}</div>
              <div class="hbar-track">
                <div class="hbar-fill" style="width:${(r.std/580)*100}%;background:#0F766E"></div>
                <div class="hbar-fill" style="width:${(r.reas/580)*100}%;background:#F59E0B"></div>
              </div>
              <div class="hbar-val">${r.txt}</div>
            </div>
          `).join('')}
          <div class="callout" style="margin-top:18px;">
            <strong>Key Distinction:</strong> Newly generated output (710.4k) represents only <strong>0.74%</strong> of total processed tokens (95.42M). Treating processed cache reads as fresh generation would overstate generative volume by 134&times;.
          </div>
        </div>
      </div>`,
      'token_usage_2026-12-05.json (01_token_usage_by_model.csv)',
      'Snapshot: 2026-12-05T17:10:23Z · Missing values never zero-filled'
    ),
  },

  // FIG 02: Multi-Agent Timeline Gantt
  {
    file: 'fig02_development_timeline_gantt.png',
    title: 'Figure 2: Multi-Agent Execution Swimlanes and Checkpoint Timeline (UTC)',
    caption: 'Figure 2. Chronological execution timeline from initial human prompt (13:22:33Z) to current analysis snapshot (17:10:23Z; 227.8 minutes elapsed). Horizontal bars depict parallel agent execution intervals from AGENT_TASKS.csv (sum = 139.3 delegated minutes) alongside the Lead agent continuous session and tagged Git checkpoints.',
    source: 'research/AGENT_TASKS.csv; research/PROJECT_TIMELINE.csv; git log (21_development_timeline.csv)',
    interpretation: 'Parallel delegation compressed early research/auditing (T-004 + T-005), core subsystem construction (Lead core + T-006 audio + T-007 fish models), and verification (T-008 unit tests + T-009 AC-02 audit + T-011 code review) into 149.0 wall-clock minutes to game-code freeze, followed by 62.4 minutes of verification/documentation/final-audit and 16.5 minutes of ongoing post-audit fixes.',
    limitations: 'Task bars show wall-clock intervals from delegate_task dispatch to completion notice and cannot separate active model inference from network/queue wait or potential Lead session idle gaps (e.g., 14:48Z–15:20Z).',
    html: (() => {
      const totalMin = 230;
      const pct = m => ((m / totalMin) * 100).toFixed(2);
      const lanes = [
        { role: 'Lead (Claude Opus 5.5)', bars: [
          { start: 0, end: 21.1, color: '#1E3A8A', label: 'P1-2 Setup/Plan' },
          { start: 21.1, end: 42.5, color: '#2563EB', label: 'P3a Core' },
          { start: 42.5, end: 55.2, color: '#D97706', label: 'IP Pivot' },
          { start: 55.2, end: 149.0, color: '#1D4ED8', label: 'P4-6a Fixes, Regressions & Polish' },
          { start: 149.0, end: 184.6, color: '#64748B', label: 'Soak & Docs' },
          { start: 211.3, end: 227.8, color: '#9333EA', label: 'Post-Audit*' },
        ]},
        { role: 'Auditor (Codex gpt-6.2-sol)', bars: [
          { start: 4.8, end: 17.0, color: '#0F766E', label: 'T-004 AC-01' },
          { start: 56.2, end: 82.3, color: '#0F766E', label: 'T-009 AC-02' },
          { start: 184.6, end: 209.5, color: '#0D9488', label: 'T-013 AC-FINAL (Quota end)' },
        ]},
        { role: 'Research & Fish (Gemini 4 Neon)', bars: [
          { start: 5.1, end: 12.6, color: '#0284C7', label: 'T-005 R-01' },
          { start: 21.4, end: 51.6, color: '#0284C7', label: 'T-007 E-02 Fish Models (30.2m)' },
        ]},
        { role: 'Audio Eng. (Codex gpt-6.2-astra)', bars: [
          { start: 21.1, end: 29.6, color: '#059669', label: 'T-006 E-01' },
          { start: 122.7, end: 128.6, color: '#059669', label: 'T-012' },
        ]},
        { role: 'Tester (Claude Sonnet 5.5)', bars: [
          { start: 55.8, end: 61.7, color: '#4F46E5', label: 'T-008' },
        ]},
        { role: 'Reviewer (DeepSeek -> Gemini Carbon)', bars: [
          { start: 67.0, end: 67.8, color: '#DC2626', label: '!' },
          { start: 67.6, end: 85.2, color: '#7C3AED', label: 'T-011 CR-01b (18 bugs)' },
        ]},
      ];
      const milestones = [
        { m: 0, label: '0m Prompt (13:22Z)' },
        { m: 55.15, label: '55.2m cp-03 Playable' },
        { m: 140.5, label: '140.5m cp-04 Fixes' },
        { m: 148.97, label: '149.0m cp-05 Freeze' },
        { m: 183.88, label: '183.9m cp-06 Final' },
        { m: 211.33, label: '211.3m HEAD' },
        { m: 227.83, label: '227.8m Snapshot' },
      ];
      return wrapDoc(
        'ENGL219 Research Analysis · Chronological Multi-Agent Orchestration',
        'Multi-Agent Execution Swimlanes and Milestone Timeline (2026-12-05 UTC)',
        'Wall-clock elapsed: 227.8 min at snapshot (149.0 min to code freeze) vs. 139.3 min summed across 10 parallel delegated tasks',
        `<div class="panel" style="padding:20px 20px 16px 20px;">
          <div style="position:relative; margin-left:225px; height:32px; border-bottom:1px solid #CBD5E1; margin-bottom:10px;">
            ${[0, 30, 60, 90, 120, 150, 180, 210].map(t => `
              <div style="position:absolute;left:${pct(t)}%;top:12px;transform:translateX(-50%);font-size:11px;color:#475569;font-weight:600;">${t}m</div>
            `).join('')}
          </div>
          <div style="position:relative;">
            ${lanes.map(lane => `
              <div style="display:grid;grid-template-columns:215px 1fr;gap:10px;align-items:center;margin-bottom:12px;">
                <div style="text-align:right;font-size:12px;font-weight:600;color:#1E293B;">${lane.role}</div>
                <div style="position:relative;height:28px;background:#E2E8F0;border-radius:4px;">
                  ${milestones.slice(1).map(ms => `
                    <div style="position:absolute;left:${pct(ms.m)}%;top:0;bottom:0;border-left:1px dashed #94A3B8;z-index:1;"></div>
                  `).join('')}
                  ${lane.bars.map(b => `
                    <div style="position:absolute;left:${pct(b.start)}%;width:${Math.max(0.8, ((b.end-b.start)/totalMin)*100).toFixed(2)}%;top:3px;bottom:3px;background:${b.color};border-radius:3px;color:#FFF;font-size:10.5px;font-weight:600;display:flex;align-items:center;padding:0 5px;overflow:hidden;white-space:nowrap;z-index:2;">${b.label}</div>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:14px;padding-top:10px;border-top:1px solid #E2E8F0;font-size:11.5px;color:#334155;">
            ${milestones.map(ms => `<span style="background:#FFF;border:1px solid #CBD5E1;border-radius:4px;padding:3px 8px;"><strong>${ms.label}</strong></span>`).join('')}
          </div>
          <div class="callout" style="margin-top:12px;">
            <strong>Interruptions &amp; Live Tail (*):</strong> Red tick at <strong>67.0m</strong> marks T-010 DeepSeek billing block (replaced in 19s by Gemini Carbon). T-013 ended at <strong>209.5m</strong> on a ChatGPT usage limit after writing all 17 audit files. Purple bar (<strong>211.3–227.8m</strong>) shows active uncommitted Lead edits addressing AC-FINAL conditions.
          </div>
        </div>`,
        'AGENT_TASKS.csv; PROJECT_TIMELINE.csv; git log (21_development_timeline.csv)',
        'UTC+0 timeline · Stimulus = 2026-12-05T13:22:33Z'
      );
    })(),
  },

  // FIG 03: Development Time by Phase
  {
    file: 'fig03_development_time_by_phase.png',
    title: 'Figure 3: Wall-Clock Time Distribution by Development and Research Phase',
    caption: 'Figure 3. Sequential non-overlapping wall-clock duration across project phases from initial stimulus (13:22:33Z) to current snapshot (17:10:23Z; total = 227.83 minutes). Cross-agent review and debugging (Phase 5, 73.53 min) was the longest single phase, exceeding initial core implementation and IP redesign combined (46.80 min).',
    source: 'GRAPH_DATA/04_development_time_by_phase.csv; GRAPH_DATA/25_development_vs_documentation_time.csv',
    interpretation: 'Active pre-freeze software creation (setup, research, build, IP pivot, testing, review fixes, and polish) took 148.97 minutes (65.4% of snapshot elapsed time), whereas post-freeze stress testing, gameplay video/screenshot capture, academic documentation, and final independent auditing consumed 62.37 minutes (27.4%), plus 16.50 minutes (7.2%) of ongoing post-audit remediation.',
    limitations: 'Phase 5 (73.53 min) spans 14:29:31Z–15:43:03Z and includes a T3 session resume message at 15:23:58Z; exact active coding vs. idle session pause time between 14:48Z and 15:20Z cannot be isolated from repository artifacts.',
    html: wrapDoc(
      'ENGL219 Research Analysis · Development Productivity & Effort Allocation',
      'Sequential Wall-Clock Time Distribution by Project Phase (Total = 227.83 Minutes)',
      'Pre-freeze game development = 148.97 min (65.4%) · Post-freeze verification, docs & audit = 62.37 min (27.4%) · Live rework = 16.50 min (7.2%)',
      `<div class="panel">
        <div class="legend">
          <span class="legend-item"><span class="swatch" style="background:#0284C7"></span>Setup, Research &amp; Planning</span>
          <span class="legend-item"><span class="swatch" style="background:#1E3A8A"></span>Implementation &amp; Polish</span>
          <span class="legend-item"><span class="swatch" style="background:#D97706"></span>Rework &amp; Debugging</span>
          <span class="legend-item"><span class="swatch" style="background:#0F766E"></span>Testing, Docs &amp; Independent Audit</span>
        </div>
        ${[
          { label: 'P1: Setup & Record Bootstrap', min: 5.10, pct: '2.2%', col: '#0284C7' },
          { label: 'P2: Research, Tech Matrix & Assets', min: 15.95, pct: '7.0%', col: '#0284C7' },
          { label: 'P3a: Core Game + Parallel Audio/Fish', min: 21.40, pct: '9.4%', col: '#1E3A8A' },
          { label: 'P3b: Autonomous IP Redesign Pivot', min: 12.70, pct: '5.6%', col: '#D97706' },
          { label: 'P4: Unit Tests & E2E Strengthening', min: 11.82, pct: '5.2%', col: '#0F766E' },
          { label: 'P5: Code Review, AC-02 & Bug Fixes', min: 73.53, pct: '32.3%', col: '#D97706' },
          { label: 'P6a: Visual Tuning & Warm-Up (Freeze)', min: 8.47, pct: '3.7%', col: '#1E3A8A' },
          { label: 'P6b: Post-Freeze Soak, Perf & Video', min: 13.65, pct: '6.0%', col: '#0F766E' },
          { label: 'P7a: Research Reports & Record Audit', min: 21.97, pct: '9.6%', col: '#0F766E' },
          { label: 'P7b: Final Independent Audit (AC-FINAL)', min: 26.75, pct: '11.7%', col: '#0F766E' },
          { label: 'P8: Post-Audit Rework (Live Snapshot)', min: 16.50, pct: '7.2%', col: '#D97706' },
        ].map(r => `
          <div class="hbar-row" style="grid-template-columns: 270px 1fr 120px;">
            <div class="hbar-label">${r.label}</div>
            <div class="hbar-track">
              <div class="hbar-fill" style="width:${(r.min/80)*100}%;background:${r.col}"></div>
            </div>
            <div class="hbar-val">${r.min.toFixed(2)}m (${r.pct})</div>
          </div>
        `).join('')}
        <div class="callout">
          <strong>Productivity Insight:</strong> Verification, debugging, auditing, and research documentation accounted for more wall-clock time than initial feature coding (<strong>21.40m</strong> in P3a + <strong>8.47m</strong> in P6a), driven by the 23-section academic logging mandate and multi-gate audit protocol.
        </div>
      </div>`,
      'PROJECT_TIMELINE.csv; DEVELOPMENT_LOG.md (04_development_time_by_phase.csv)',
      'Non-overlapping sequential milestones from 13:22:33Z'
    ),
  },

  // FIG 04: Bug Categories and Discovery Methods
  {
    file: 'fig04_bug_categories_and_discovery.png',
    title: 'Figure 4: Recorded Bugs by Technical Category and Discovery Method (N = 35)',
    caption: 'Figure 4. Classification of all 35 unique bugs in BUG_REPORT.csv by technical category (Panel A) and discovery method (Panel B). Independent agents other than the code author discovered 26 of 35 bugs (74.3%), all after the author’s initial smoke and gameplay checks had passed.',
    source: 'research/BUG_REPORT.csv; GRAPH_DATA/05_bug_count_by_category.csv; GRAPH_DATA/09_bug_discovery_methods.csv',
    interpretation: 'Physics/collision geometry (7 bugs, 20.0%), logical/numerical edge cases (5 bugs, 14.3%), and state-reset leaks (4 bugs, 11.4%) were the most frequent AI error classes. Notably, zero hallucinated Three.js APIs entered execution because the Lead inspected installed r187 source upfront. Different reviewer modalities caught distinct defect types: static code review caught state/lifetime bugs (18), unit testing caught boundary math (4), and live browser auditing caught UX/camera blackouts (4).',
    limitations: 'Counts cover the 35 product/process entries in BUG_REPORT.csv; 9 additional Lead record-keeping mistakes (M-L01..09) and 2 suspected preventive code-review items (CR-017, CR-018) are analyzed separately.',
    html: wrapDoc(
      'ENGL219 Research Analysis · AI Error Taxonomy & Detection',
      'Unique Recorded Bugs by Technical Category and Discovery Method (N = 35)',
      '74.3% (26/35) of recorded defects were detected by an independent AI agent rather than the implementing model',
      `<div class="panel-grid-2">
        <div class="panel">
          <div class="panel-title">A. Bugs by Technical Error Category</div>
          <div class="panel-sub">Primary subsystem / root-cause classification (N = 35)</div>
          ${[
            { label: 'Physics & Camera Collision', c: 7, p: '20.0%' },
            { label: 'Logical / Numerical Edge Case', c: 5, p: '14.3%' },
            { label: 'State Management & Reset Leak', c: 4, p: '11.4%' },
            { label: 'UI / Input & Accessibility', c: 3, p: '8.6%' },
            { label: 'Rendering, Shader & NaN Geometry', c: 3, p: '8.6%' },
            { label: 'Audio Lifecycle & Codec Fallback', c: 3, p: '8.6%' },
            { label: 'Visual / Procedural Modeling', c: 2, p: '5.7%' },
            { label: 'Runtime / Async Crash', c: 2, p: '5.7%' },
            { label: 'Tooling, Perf, Frame-Rate & Hygiene', c: 5, p: '14.3%' },
            { label: 'Multi-Agent HMR Interference', c: 1, p: '2.9%' },
          ].map(r => `
            <div class="hbar-row" style="grid-template-columns: 205px 1fr 78px; margin-bottom:7px;">
              <div class="hbar-label" style="font-size:11.5px;">${r.label}</div>
              <div class="hbar-track" style="height:18px;">
                <div class="hbar-fill" style="width:${(r.c/8)*100}%;background:#1E3A8A"></div>
              </div>
              <div class="hbar-val" style="font-size:11.5px;">${r.c} (${r.p})</div>
            </div>
          `).join('')}
        </div>
        <div class="panel">
          <div class="panel-title">B. Bugs by Discovery Method &amp; Role</div>
          <div class="panel-sub">Teal = Independent Agent (26) · Slate = Code Author (9)</div>
          ${[
            { label: 'Cross-Model Static Review (Gemini Carbon)', c: 18, p: '51.4%', col: '#0F766E' },
            { label: 'Independent Browser Audit (Codex Sol)', c: 4, p: '11.4%', col: '#0F766E' },
            { label: 'Independent Unit Tests (Claude Sonnet)', c: 4, p: '11.4%', col: '#0F766E' },
            { label: 'Author E2E / Smoke Execution (Opus)', c: 4, p: '11.4%', col: '#64748B' },
            { label: 'Author Pre-Run Code Review (Opus)', c: 3, p: '8.6%', col: '#64748B' },
            { label: 'Author Visual Viewer Check (Opus)', c: 2, p: '5.7%', col: '#64748B' },
          ].map(r => `
            <div class="hbar-row" style="grid-template-columns: 215px 1fr 82px; margin-bottom:10px;">
              <div class="hbar-label" style="font-size:11.5px;">${r.label}</div>
              <div class="hbar-track" style="height:21px;">
                <div class="hbar-fill" style="width:${(r.c/20)*100}%;background:${r.col}"></div>
              </div>
              <div class="hbar-val" style="font-size:11.5px;">${r.c} (${r.p})</div>
            </div>
          `).join('')}
          <div class="callout" style="margin-top:14px;">
            <strong>Complementary Blind-Spot Coverage:</strong> Unit tests caught exact geometric degeneracies (<code>BUG-101..103</code>), live browser auditing caught screen blackout &amp; Tab trapping (<code>BUG-106..109</code>), and static code reading caught multi-run state/audio leaks (<code>BUG-110..127</code>).
          </div>
        </div>
      </div>`,
      'BUG_REPORT.csv (05_bug_count_by_category.csv; 09_bug_discovery_methods.csv)',
      'Denominator = 35 unique recorded bugs'
    ),
  },

  // FIG 05: Bug Severity Discrepancy
  {
    file: 'fig05_bug_severity_discrepancy.png',
    title: 'Figure 5: Bug Severity Distribution — Lead Registry vs. Original Finder Ratings (N = 35)',
    caption: 'Figure 5. Comparison between bug severities recorded by the Lead orchestrator in BUG_REPORT.csv (blue) and the original severities assigned by the discovering agents in primary evidence files such as CR01_code_review.md (amber/red). Cross-referencing reveals that 14 of 18 Gemini CR-01b findings were downgraded by 1–2 severity tiers during Lead transcription.',
    source: 'research/BUG_REPORT.csv vs. research/evidence/agent-outputs/CR01_code_review.md (06_bug_count_by_severity.csv)',
    interpretation: 'Although EXPERIMENT_METRICS.csv claims severities represent "Severity assigned by the finder," primary-source verification shows High-severity bugs were undercounted by half in the Lead registry (3 vs. 7; e.g., CR-001 unreachable pointer lock, CR-002 run-state leak, CR-003 broken NPC strike modulo, and CR-004 missing terrain height on prop colliders were rated High by Gemini but logged as Medium or Low by the Lead).',
    limitations: 'Severity labels in both sources remain AI-generated engineering judgments without a shared formal severity rubric across all delegates.',
    html: wrapDoc(
      'ENGL219 Research Analysis · Cross-Source Data Verification Finding',
      'Bug Severity Discrepancy: Lead Registry vs. Original Finder Assessments (N = 35)',
      'Primary-record audit uncovered 14 severity downgrades when the Lead transcribed CR-01b findings into BUG_REPORT.csv',
      `<div class="panel">
        <div class="legend">
          <span class="legend-item"><span class="swatch" style="background:#2563EB"></span>Lead Recorded in BUG_REPORT.csv</span>
          <span class="legend-item"><span class="swatch" style="background:#D97706"></span>Original Finder Rating (Primary Artifact)</span>
        </div>
        ${[
          { label: 'Critical (Boot Crash BUG-004)', lead: 1, finder: 1, diff: '0 (Match)' },
          { label: 'High / Major (Core Feature Broken)', lead: 3, finder: 7, diff: '+4 in Finder (+133%)' },
          { label: 'Medium (Material Functional / UX)', lead: 8, finder: 11, diff: '+3 in Finder (+38%)' },
          { label: 'Low / Minor (Localized Edge Case)', lead: 18, finder: 15, diff: '-3 in Finder' },
          { label: 'Nit / Cosmetic (Hygiene & Polish)', lead: 5, finder: 1, diff: '-4 in Finder' },
        ].map(r => `
          <div style="display:grid;grid-template-columns:235px 1fr 150px;gap:12px;align-items:center;margin-bottom:14px;">
            <div class="hbar-label" style="font-weight:600;">${r.label}</div>
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                <div style="width:${(r.lead/20)*100}%;min-width:4px;height:16px;background:#2563EB;border-radius:3px;"></div>
                <span style="font-size:12px;font-weight:600;color:#1E3A8A;">${r.lead} (${((r.lead/35)*100).toFixed(1)}%)</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <div style="width:${(r.finder/20)*100}%;min-width:4px;height:16px;background:#D97706;border-radius:3px;"></div>
                <span style="font-size:12px;font-weight:600;color:#92400E;">${r.finder} (${((r.finder/35)*100).toFixed(1)}%)</span>
              </div>
            </div>
            <div style="font-size:12px;font-weight:600;color:${r.finder > r.lead ? '#B91C1C' : '#475569'};">${r.diff}</div>
          </div>
        `).join('')}
        <div class="callout callout-warn">
          <strong>Methodological Lesson (Self-Reporting Bias):</strong> Relying solely on the Lead orchestrator's summary CSV would suggest High+Critical bugs comprised only <strong>11.4% (4/35)</strong> of defects. Auditing the underlying reviewer report (<code>CR01_code_review.md</code>) doubles High+Critical defects to <strong>22.9% (8/35)</strong>, including <code>CR-004</code> (downgraded two full tiers from High to Low).
        </div>
      </div>`,
      'BUG_REPORT.csv vs. CR01_code_review.md & AI_MISTAKES.csv (06_bug_count_by_severity.csv)',
      'Both distributions preserved per research integrity protocol'
    ),
  },

  // FIG 06: Bug Resolution & Debugging Effectiveness
  {
    file: 'fig06_bug_resolution_audit.png',
    title: 'Figure 6: Bug Resolution Dispositions — Lead Self-Report vs. Independent Audit (N = 35)',
    caption: 'Figure 6. Final disposition of the 35 recorded bugs comparing Lead self-reporting (94.3% fixed, 0% open) against Independent Auditor AC-FINAL verification (91.4% closed without open residual, 2.9% partly fixed with open residual BUG-106, 2.9% mitigated process issue BUG-006, and 2.9% non-reproducible unconfirmed BUG-005).',
    source: 'research/BUG_REPORT.csv; research/audit/BUG_VERIFICATION.csv; GRAPH_DATA/07_resolved_vs_unresolved_bugs.csv',
    interpretation: 'AI debugging was highly effective on well-specified mathematical, state-reset, UI layout, and WebAudio node-cleanup bugs (32/35 verified closed on the first targeted code attempt). However, geometric camera-wall interaction (BUG-106) proved partially elusive: fixing the settled blackout still left a 1-frame wall clip on sharp 180° orbit and hid the player avatar.',
    limitations: 'Two fixed bugs (BUG-126 Ogg fallback on real Safari, BUG-127 GLSL 0/0 guard) were preventive fixes for suspected issues without observed pre-fix runtime failures.',
    html: wrapDoc(
      'ENGL219 Research Analysis · AI Self-Correction & Debugging Effectiveness',
      'Bug Resolution Outcomes: Lead Claim vs. Independent Auditor Verification (N = 35)',
      'First-attempt code fix success: 32/33 (97.0%) verified by Auditor · Individual fix duration mean: 1.55 min (n = 11 timed bugs)',
      `<div class="panel">
        <div class="legend">
          <span class="legend-item"><span class="swatch" style="background:#0F766E"></span>Lead Self-Reported Status</span>
          <span class="legend-item"><span class="swatch" style="background:#1E3A8A"></span>Independent Auditor (AC-FINAL)</span>
        </div>
        ${[
          { label: 'Fixed (Verified Closed, No Open Residual)', l: 33, a: 32, note: '32 confirmed/preventive closures' },
          { label: 'Partly Fixed (Material Residual Still Open)', l: 0, a: 1, note: 'BUG-106 lighthouse camera contact' },
          { label: 'Mitigated (Worktree & Prod Build Isolation)', l: 1, a: 1, note: 'BUG-006 Vite HMR reload' },
          { label: 'Not Reproducible (Root Cause Unconfirmed)', l: 1, a: 1, note: 'BUG-005 pre-pivot NaN geometry' },
        ].map(r => `
          <div style="display:grid;grid-template-columns:265px 1fr 195px;gap:12px;align-items:center;margin-bottom:16px;">
            <div class="hbar-label" style="font-weight:600;">${r.label}</div>
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                <div style="width:${(r.l/35)*100}%;min-width:${r.l?6:2}px;height:16px;background:#0F766E;border-radius:3px;"></div>
                <span style="font-size:12px;font-weight:600;color:#0F766E;">Lead: ${r.l}/35 (${((r.l/35)*100).toFixed(1)}%)</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <div style="width:${(r.a/35)*100}%;min-width:${r.a?6:2}px;height:16px;background:#1E3A8A;border-radius:3px;"></div>
                <span style="font-size:12px;font-weight:600;color:#1E3A8A;">Auditor: ${r.a}/35 (${((r.a/35)*100).toFixed(1)}%)</span>
              </div>
            </div>
            <div style="font-size:11.5px;color:#475569;">${r.note}</div>
          </div>
        `).join('')}
        <div class="callout">
          <strong>False-Positive Regression Test Caught Visually (M-L06):</strong> When fixing <code>BUG-106</code>, the Lead's first regression check (<code>R6 v1</code>, RGB sum &lt; 60) passed on broken code because the lighthouse blackout was dark purple <code>rgb(42,24,48)</code> (sum = 114). Even <code>R6 v2</code> (color spread) missed the hidden-avatar top-down steps view later caught by the Auditor at AC-FINAL.
        </div>
      </div>`,
      'BUG_REPORT.csv; BUG_FIX_ATTEMPTS.csv; audit/BUG_VERIFICATION.csv (07_resolved_vs_unresolved_bugs.csv)',
      'Zero confirmed fix-induced regressions (0/33)'
    ),
  },

  // FIG 07: Agent Task Completion & Bug Attribution
  {
    file: 'fig07_agent_tasks_and_contributions.png',
    title: 'Figure 7: Multi-Agent Task Adjudications and Bug Attribution Across Models',
    caption: 'Figure 7. Evaluation of all participating agents across 13 registered tasks (Panel A, categorized by Independent Auditor verdicts) and bug lifecycle roles across 35 recorded defects (Panel B: Introduced, Discovered, Resolved).',
    source: 'research/AGENT_TASKS.csv; research/audit/AGENT_REVIEWS.csv; GRAPH_DATA/10_agent_task_completion.csv; GRAPH_DATA/11_agent_errors.csv',
    interpretation: 'Nine of 10 delegated tasks (90.0%) delivered usable outputs; the sole failure (T-010 DeepSeek V4 Pro) stemmed from account balance rather than model capability. However, rigorous auditing classified 5 completed tasks as Partially Successful due to minor scope oversteps (T-008 package.json edit), unverified URL claims (T-005), or shared-workspace HMR friction (T-007).',
    limitations: 'Opportunity to introduce or discover bugs varied strictly by role: the Lead wrote ~70% of source code (31 bugs introduced), whereas Gemini Carbon, Codex Sol, and Sonnet operated in dedicated testing/review roles.',
    html: wrapDoc(
      'ENGL219 Research Analysis · Multi-Agent Division of Labor',
      'Multi-Agent Task Verdicts (N = 13 Tasks) and Bug Lifecycle Attribution (N = 35 Bugs)',
      '13 delegate_task calls -> 10 delegated tasks started -> 9 delivered outputs (90.0%) across 3 active providers',
      `<div class="panel-grid-2">
        <div class="panel">
          <div class="panel-title">A. Registered Tasks by Auditor Verdict</div>
          <div class="panel-sub">T-001..T-013 (T-013 completed files, hit usage limit)</div>
          <div class="legend">
            <span class="legend-item"><span class="swatch" style="background:#059669"></span>Verified</span>
            <span class="legend-item"><span class="swatch" style="background:#D97706"></span>Partial</span>
            <span class="legend-item"><span class="swatch" style="background:#0284C7"></span>Delivered (Audit Gate)</span>
            <span class="legend-item"><span class="swatch" style="background:#DC2626"></span>Blocked</span>
          </div>
          ${[
            { role: 'Lead Setup (Opus 5.5)', v: 1, p: 2, g: 0, b: 0, txt: '3 (1 Ver, 2 Part)' },
            { role: 'Auditor (Codex Sol)', v: 2, p: 0, g: 1, b: 0, txt: '3 (2 Ver, 1 Gate)' },
            { role: 'Audio Eng. (Codex Astra)', v: 2, p: 0, g: 0, b: 0, txt: '2 (2 Verified)' },
            { role: 'Researcher (Gemini Neon)', v: 0, p: 1, g: 0, b: 0, txt: '1 (Partial)' },
            { role: 'Modeller (Gemini Neon)', v: 0, p: 1, g: 0, b: 0, txt: '1 (Partial)' },
            { role: 'Tester (Sonnet 5.5)', v: 0, p: 1, g: 0, b: 0, txt: '1 (Partial)' },
            { role: 'Reviewer (Gemini Carbon)', v: 1, p: 0, g: 0, b: 0, txt: '1 (Verified)' },
            { role: 'Reviewer (DeepSeek Pro)', v: 0, p: 0, g: 0, b: 1, txt: '1 (Blocked)' },
          ].map(r => `
            <div class="hbar-row" style="grid-template-columns: 175px 1fr 105px; margin-bottom:9px;">
              <div class="hbar-label" style="font-size:11.5px;">${r.role}</div>
              <div class="hbar-track" style="height:20px;">
                <div class="hbar-fill" style="width:${(r.v/3)*100}%;background:#059669"></div>
                <div class="hbar-fill" style="width:${(r.p/3)*100}%;background:#D97706"></div>
                <div class="hbar-fill" style="width:${(r.g/3)*100}%;background:#0284C7"></div>
                <div class="hbar-fill" style="width:${(r.b/3)*100}%;background:#DC2626"></div>
              </div>
              <div class="hbar-val" style="font-size:11px;">${r.txt}</div>
            </div>
          `).join('')}
        </div>
        <div class="panel">
          <div class="panel-title">B. Bug Lifecycle Attribution by Agent</div>
          <div class="panel-sub">Introduced (Red) · Discovered (Teal) · Resolved (Navy)</div>
          ${[
            { role: 'Claude Opus 5.5 (Lead)', i: 31, d: 9, r: 29 },
            { role: 'Gemini 4 Carbon (Review)', i: 0, d: 18, r: 0 },
            { role: 'Codex gpt-6.2-sol (Audit)', i: 0, d: 4, r: 0 },
            { role: 'Claude Sonnet 5.5 (Test)', i: 0, d: 4, r: 1 },
            { role: 'Codex gpt-6.2-astra (Audio)', i: 3, d: 0, r: 3 },
            { role: 'Shared Process (HMR)', i: 1, d: 0, r: 0 },
          ].map(x => `
            <div style="margin-bottom:10px;">
              <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:600;margin-bottom:3px;">
                <span>${x.role}</span>
                <span style="color:#475569;">In: ${x.i} · Found: ${x.d} · Fixed: ${x.r}</span>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px;">
                <div style="height:10px;background:#FEE2E2;border-radius:2px;overflow:hidden;"><div style="width:${(x.i/32)*100}%;height:100%;background:#DC2626;"></div></div>
                <div style="height:10px;background:#CCFBF1;border-radius:2px;overflow:hidden;"><div style="width:${(x.d/32)*100}%;height:100%;background:#0F766E;"></div></div>
                <div style="height:10px;background:#DBEAFE;border-radius:2px;overflow:hidden;"><div style="width:${(x.r/32)*100}%;height:100%;background:#1E3A8A;"></div></div>
              </div>
            </div>
          `).join('')}
          <div class="callout" style="margin-top:8px;">
            <strong>No Control Group Caveat:</strong> While specialization caught 26 bugs, this single-arm design cannot establish whether multi-agent orchestration outperforms a solo model given equal review passes.
          </div>
        </div>
      </div>`,
      'AGENT_TASKS.csv; audit/AGENT_REVIEWS.csv; BUG_REPORT.csv',
      'Lead also owned 2 Partially Successful unregistered implementation/fix streams'
    ),
  },

  // FIG 08: Requirement Completion
  {
    file: 'fig08_requirement_compliance_progression.png',
    title: 'Figure 8: Canonical Requirement Compliance — AC-02 vs. AC-FINAL (N = 64)',
    caption: 'Figure 8. Independent Auditor adjudication of the 64 canonical deduplicated requirements across categories at AC-FINAL (bcba0c8), alongside overall progression from first-playable AC-02 (36/64 = 56.3% verified) to AC-FINAL (46/64 = 71.9% verified, 13 partial = 20.3%, 5 IP policy deviations = 7.8%).',
    source: 'research/audit/REQUIREMENT_VERIFICATION.csv; GRAPH_DATA/17_requirement_completion.csv',
    interpretation: '100% of canonical UI (9/9), Combat (6/6), Audio (5/5), and Concept (1/1) requirements achieved full independent verification, and NPC compliance reached 90% (9/10). Compliance shortfalls stem from two distinct mechanisms: deliberate autonomous copyright substitution (5 World/Player rows) and strict final-gate partial verifications (camera contact, continuous physics assertions, Node floor docs, and standalone font licenses).',
    limitations: 'Canonical denominator (64) merges overlapping R-W06 into R-X02 and R-C07 into R-A03/R-A04 (across all 66 raw ledger rows: 48 verified, 13 partial, 5 deviated).',
    html: wrapDoc(
      'ENGL219 Research Analysis · Requirement Traceability & IP Deviation Impact',
      'Independent Requirement Compliance by Category at AC-FINAL (64 Canonical Checks)',
      'Overall Canonical Progression: 36/64 (56.3%) Verified at cp-03 (AC-02) -> 46/64 (71.9%) Verified at Final Candidate (AC-FINAL)',
      `<div class="panel">
        <div class="legend">
          <span class="legend-item"><span class="swatch" style="background:#059669"></span>Verified (46 / 71.9%)</span>
          <span class="legend-item"><span class="swatch" style="background:#F59E0B"></span>Partial (13 / 20.3%)</span>
          <span class="legend-item"><span class="swatch" style="background:#DC2626"></span>Deviated — IP Policy (5 / 7.8%)</span>
        </div>
        ${[
          { cat: 'Overall AC-02 (cp-03 Baseline)', v: 36, p: 15, d: 5, ny: 8, tot: 64, txt: '36/64 (56.3%) + 8 pending' },
          { cat: 'Overall AC-FINAL (bcba0c8)', v: 46, p: 13, d: 5, ny: 0, tot: 64, txt: '46/64 (71.9%) Verified' },
          { cat: 'UI & Menus', v: 9, p: 0, d: 0, ny: 0, tot: 9, txt: '9/9 (100%)' },
          { cat: 'NPC Citizens & Police', v: 9, p: 1, d: 0, ny: 0, tot: 10, txt: '9/10 (90%)' },
          { cat: 'Combat & Effects', v: 6, p: 0, d: 0, ny: 0, tot: 6, txt: '6/6 (100%)' },
          { cat: 'Audio & Ambience', v: 5, p: 0, d: 0, ny: 0, tot: 5, txt: '5/5 (100%)' },
          { cat: 'Player & Camera', v: 7, p: 3, d: 1, ny: 0, tot: 11, txt: '7/11 (64%; 1 IP, 3 Part)' },
          { cat: 'World & Landmarks', v: 4, p: 2, d: 4, ny: 0, tot: 10, txt: '4/10 (40%; 4 IP, 2 Part)' },
          { cat: 'Delivery & Packaging', v: 3, p: 4, d: 0, ny: 0, tot: 7, txt: '3/7 (43%; 4 Part)' },
          { cat: 'QA, Docs, Concept & Ethics', v: 3, p: 3, d: 0, ny: 0, tot: 6, txt: '3/6 (50%; 3 Part)' },
        ].map((r, idx) => `
          <div class="hbar-row" style="grid-template-columns: 225px 1fr 165px; margin-bottom:${idx===1?'14px':'8px'}; ${idx<2?'padding-bottom:6px;border-bottom:1px dashed #CBD5E1;':''}">
            <div class="hbar-label" style="${idx<2?'font-weight:700;color:#0F172A;':''}">${r.cat}</div>
            <div class="hbar-track" style="height:20px;">
              <div class="hbar-fill" style="width:${(r.v/r.tot)*100}%;background:#059669"></div>
              <div class="hbar-fill" style="width:${(r.p/r.tot)*100}%;background:#F59E0B"></div>
              <div class="hbar-fill" style="width:${(r.d/r.tot)*100}%;background:#DC2626"></div>
              <div class="hbar-fill" style="width:${(r.ny/r.tot)*100}%;background:#94A3B8"></div>
            </div>
            <div class="hbar-val" style="font-size:11.5px;">${r.txt}</div>
          </div>
        `).join('')}
        <div class="callout">
          <strong>IP Policy Trade-Off:</strong> Excluding the 5 intentional copyright substitutions (<code>R-P01</code> Patrick Star, <code>R-W02..05</code> Bikini Bottom &amp; 3 houses), verified functional compliance across non-copyrighted obligations is <strong>46/59 (78.0%)</strong>, with the remaining 13 items implemented and partially verified.
        </div>
      </div>`,
      'research/audit/REQUIREMENT_VERIFICATION.csv (17_requirement_completion.csv)',
      'Grey segment in AC-02 = 8 final-gate checks not yet due at cp-03'
    ),
  },

  // FIG 09: Initial vs Final Quality Rubric
  {
    file: 'fig09_quality_rubric_comparison.png',
    title: 'Figure 9: Initial (AC-02) vs. Final (AC-FINAL) AI Auditor Quality Scores (1–10 Rubric)',
    caption: 'Figure 9. Paired quality evaluation of the first playable build (cp-03, fac8a38) and final candidate (bcba0c8) on the frozen 16-category rubric (1–10 scale) by the Independent Research Auditor (Codex gpt-6.2-sol). Mean paired score across 14 comparable categories rose from 6.64 to 7.79 (+1.14). Audio Quality and Final Performance were marked unavailable rather than scored without complete anchor evidence.',
    source: 'research/audit/QUALITY_COMPARISON.csv; GRAPH_DATA/22_initial_vs_final_quality.csv',
    interpretation: 'Ten of 14 paired categories improved and zero regressed. User Interface (+3, 6 -> 9) and Maintainability (+3, 5 -> 8) showed the largest gains following keyboard-navigation fixes, panel resizing, README/architecture docs, and expanded regression suites. Character Modeling (8), Combat Mechanics (8), and Code Quality (7) remained stable.',
    limitations: 'All ratings are subjective AI-generated assessments by Codex gpt-6.2-sol, NOT human player evaluations. Audio listening quality could not be assessed headlessly, and Final Performance was withheld because repeated 3x60s benchmark traces per scene were not deposited.',
    html: wrapDoc(
      'ENGL219 Research Analysis · AI-Generated Quality Rubric Progression',
      'Initial (cp-03) vs. Final (bcba0c8) Quality Scores on Frozen 1–10 Auditor Rubric',
      'AI-generated assessments (Codex gpt-6.2-sol) · 14 paired categories mean: 6.64 -> 7.79 (+1.14) · Missing anchors left unscored',
      `<div class="panel">
        <div class="legend">
          <span class="legend-item"><span class="swatch" style="background:#94A3B8"></span>Initial Playable (AC-02, fac8a38)</span>
          <span class="legend-item"><span class="swatch" style="background:#1E3A8A"></span>Final Candidate (AC-FINAL, bcba0c8)</span>
          <span class="legend-item"><span class="swatch" style="background:#059669"></span>Positive Delta</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px 26px;">
          ${[
            { c: 'User interface', i: 6, f: 9 },
            { c: 'Maintainability', i: 5, f: 8 },
            { c: 'Requirement compliance', i: 5, f: 7 },
            { c: 'Environment design', i: 7, f: 8 },
            { c: 'Gameplay quality', i: 7, f: 8 },
            { c: 'NPC behavior', i: 7, f: 8 },
            { c: 'Stability', i: 7, f: 8 },
            { c: 'Visual quality', i: 6, f: 7 },
            { c: 'Character movement', i: 6, f: 7 },
            { c: 'Animation quality', i: 6, f: 7 },
            { c: 'Physics reliability', i: 6, f: 7 },
            { c: 'Character modeling', i: 8, f: 8 },
            { c: 'Combat mechanics', i: 8, f: 8 },
            { c: 'Code quality', i: 7, f: 7 },
            { c: 'Performance (Provisional AC-02)', i: 7, f: null },
            { c: 'Audio quality (By-ear)', i: null, f: null },
          ].map(r => `
            <div style="display:grid;grid-template-columns:170px 1fr 68px;gap:8px;align-items:center;padding:3px 0;">
              <div style="font-size:11.5px;font-weight:600;text-align:right;color:#1E293B;">${r.c}</div>
              <div style="background:#E2E8F0;height:20px;border-radius:3px;position:relative;padding:2px;">
                ${r.i !== null ? `<div style="height:7px;width:${r.i*10}%;background:#94A3B8;border-radius:2px;margin-bottom:2px;"></div>` : `<div style="font-size:10px;color:#64748B;padding-left:6px;line-height:16px;">Unavailable (no ear audio)</div>`}
                ${r.f !== null ? `<div style="height:7px;width:${r.f*10}%;background:#1E3A8A;border-radius:2px;"></div>` : (r.i !== null ? `<div style="font-size:9.5px;color:#64748B;padding-left:4px;line-height:8px;">Final unscored (protocol gap)</div>` : '')}
              </div>
              <div style="font-size:11.5px;font-weight:700;color:${r.f!==null && r.i!==null && r.f>r.i ? '#059669' : '#475569'};">
                ${r.i!==null && r.f!==null ? `${r.i} &rarr; ${r.f} (${r.f>r.i?'+'+(r.f-r.i):'0'})` : (r.i!==null ? `${r.i} &rarr; N/A` : 'N/A')}
              </div>
            </div>
          `).join('')}
        </div>
        <div class="callout" style="margin-top:12px;">
          <strong>Evaluation Boundary:</strong> Scores reflect deterministic &amp; live browser inspection by an AI auditor against predefined anchors, not human enjoyment, aesthetics, or acoustic listening validation.
        </div>
      </div>`,
      'research/audit/QUALITY_COMPARISON.csv (22_initial_vs_final_quality.csv)',
      'Scale: 1–10 integer anchors frozen at AC-01 before first build'
    ),
  },

  // FIG 10: Performance Scaling & Soak Heap Time-Series
  {
    file: 'fig10_performance_crowd_and_soak.png',
    title: 'Figure 10: Crowd Frame-Time Scaling (16–97 NPCs) and 300-Second Soak Heap Profile',
    caption: 'Figure 10. Production build performance on AMD Ryzen 7 5700U iGPU (Chrome 158, 1280x720 High). Panel A shows p50 and p95 frame times across NPC counts, illustrating steady 60 Hz pacing (16.7–17.0 ms) in normal play (16–44 NPCs) and the Auditor’s 89-NPC burst (1,276 draw calls) hitting p95 = 33.40 ms against the strict <33.4 ms threshold. Panel B plots JS heap memory across the 300 s soak runs.',
    source: 'P02_perf_final_dist.json; P03_uncapped_dist.json; soak_final/soak.json; AC-FINAL/soak/soak.json (16 & 23 CSVs)',
    interpretation: 'Normal 16-NPC gameplay runs at 94.2 FPS uncapped (9.4 ms p50) and holds a rock-steady 60.0 FPS under vsync. However, because each fish citizen comprises 9 meshes + 8 outlines (~10+ draw calls incl. shadows), high-density combat crowds (56–89 live NPCs) push draw calls to 666–1,276 and drop uncapped FPS to 56.4 (or trigger a 2-vsync 33.4 ms frame step). Forced-GC restart probes (+0.09 to +0.99 MB over cycles 2–10) confirm soak heap growth reflects live NPC objects rather than a memory leak.',
    limitations: 'Single mid-range laptop iGPU; vsync-on runs quantize frame intervals to multiples of 16.67 ms and must not be conflated with uncapped P03 runs.',
    html: (() => {
      const leadPts = [
        [5,36.6],[25,51.4],[45,36.9],[65,46.9],[85,53.2],[105,59.2],[125,55.8],[145,51.4],
        [165,68.2],[185,72.7],[205,61.0],[225,67.2],[245,66.1],[265,96.7],[285,74.8],[305,79.4]
      ];
      const audPts = [
        [4,37.2],[24,47.3],[44,43.1],[64,45.4],[84,49.2],[104,52.8],[124,53.3],[144,54.4],
        [164,65.7],[184,75.9],[204,88.9],[224,69.4],[244,75.3],[265,67.3],[285,68.7],[305,72.4]
      ];
      const mapX = t => 42 + (t / 310) * 410;
      const mapY = mb => 200 - ((mb - 20) / 85) * 175;
      const poly = pts => pts.map(([t,m]) => `${mapX(t).toFixed(1)},${mapY(m).toFixed(1)}`).join(' ');

      return wrapDoc(
        'ENGL219 Research Analysis · Runtime Performance & Stress Scaling',
        'Frame-Time Scaling by Crowd Density (16–97 NPCs) and 300s Soak Heap Memory',
        'AMD Ryzen 7 5700U Radeon iGPU · 1280x720 High Preset · Uncapped 16-NPC = 94.2 FPS vs. 56-NPC = 56.4 FPS',
        `<div class="panel-grid-2">
          <div class="panel">
            <div class="panel-title">A. Frame Time p50 &amp; p95 vs. NPC Count</div>
            <div class="panel-sub">Dashed lines: 16.7ms (60Hz) &amp; 33.4ms strict soak gate</div>
            ${[
              { lbl: '16 NPCs (P03 Uncapped)', p50: 9.4, p95: 17.2, calls: '265 calls · 94.2 fps' },
              { lbl: '16 NPCs (P02 Vsync)', p50: 16.7, p95: 17.0, calls: '248 calls · 60.0 fps' },
              { lbl: '44 NPCs (Lead Soak W1)', p50: 16.7, p95: 17.0, calls: '527 calls · 56.2 fps' },
              { lbl: '56 NPCs (P03 Uncapped)', p50: 16.8, p95: 34.7, calls: '666 calls · 56.4 fps' },
              { lbl: '77 NPCs (Lead Soak W2)', p50: 16.7, p95: 16.9, calls: '788 calls · 59.9 fps' },
              { lbl: '89 NPCs (Auditor W3*)', p50: 16.7, p95: 33.4, calls: '1,276 calls · 51.1 fps' },
              { lbl: '97 NPCs (Lead Soak W3)', p50: 16.7, p95: 16.9, calls: '664 calls · 59.6 fps' },
            ].map(r => `
              <div style="margin-bottom:9px;">
                <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:2px;">
                  <strong style="color:${r.p95>=33.4?'#B91C1C':'#1E293B'}">${r.lbl}</strong>
                  <span style="color:#475569;">p50: ${r.p50}ms · p95: <strong>${r.p95}ms</strong> (${r.calls})</span>
                </div>
                <div style="position:relative;height:14px;background:#E2E8F0;border-radius:3px;">
                  <div style="position:absolute;left:${(16.7/40)*100}%;top:0;bottom:0;border-left:1px dashed #0F766E;"></div>
                  <div style="position:absolute;left:${(33.4/40)*100}%;top:0;bottom:0;border-left:1px dashed #DC2626;"></div>
                  <div style="position:absolute;left:0;top:2px;height:10px;width:${(r.p95/40)*100}%;background:${r.p95>=33.4?'#FCA5A5':'#93C5FD'};border-radius:2px;"></div>
                  <div style="position:absolute;left:0;top:2px;height:10px;width:${(r.p50/40)*100}%;background:#1E3A8A;border-radius:2px;"></div>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="panel">
            <div class="panel-title">B. JS Heap Memory Across 300s Soak Runs (MB)</div>
            <div class="panel-sub">Navy = Lead Soak (up to 97 NPCs) · Teal = Auditor Soak (up to 93 NPCs)</div>
            <svg width="465" height="225" viewBox="0 0 465 225">
              ${[30, 50, 70, 90].map(v => `
                <line x1="42" y1="${mapY(v)}" x2="455" y2="${mapY(v)}" stroke="#E2E8F0" stroke-width="1"/>
                <text x="36" y="${mapY(v)+4}" text-anchor="end" font-size="10" fill="#64748B">${v}MB</text>
              `).join('')}
              ${[60, 150, 240].map(t => `
                <line x1="${mapX(t)}" y1="20" x2="${mapX(t)}" y2="200" stroke="#F59E0B" stroke-dasharray="3,3" stroke-width="1"/>
                <text x="${mapX(t)}" y="15" text-anchor="middle" font-size="9.5" fill="#B45309">+20 NPCs (${t}s)</text>
              `).join('')}
              <line x1="42" y1="200" x2="455" y2="200" stroke="#94A3B8" stroke-width="1"/>
              ${[0, 60, 120, 180, 240, 300].map(t => `
                <text x="${mapX(t)}" y="215" text-anchor="middle" font-size="10" fill="#64748B">${t}s</text>
              `).join('')}
              <polyline fill="none" stroke="#1E3A8A" stroke-width="2.5" points="${poly(leadPts)}"/>
              <polyline fill="none" stroke="#0F766E" stroke-width="2.5" points="${poly(audPts)}"/>
            </svg>
            <div style="font-size:11px;color:#475569;margin-top:2px;">
              <strong>Forced-GC Restart Leak Probe (10 cycles):</strong> GPU geometries (137) &amp; textures (19) stayed 100% constant; post-GC heap drift was <strong>+0.09 MiB</strong> (Auditor) to <strong>+0.99 MB</strong> (Lead prod).
            </div>
          </div>
        </div>`,
        'P02, P03, soak_final/soak.json, AC-FINAL/soak.json (16 & 23 CSVs)',
        '*Auditor 89-NPC burst had 65 live visible fish (1,276 calls) vs. more culled/dead bodies at 97 NPCs'
      );
    })(),
  },
];

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 2 });
  const page = await context.newPage();

  for (const ch of CHARTS) {
    await page.setContent(ch.html, { waitUntil: 'load' });
    const bodyBox = await page.locator('body').boundingBox();
    await page.setViewportSize({ width: 1100, height: Math.ceil(bodyBox.height) });
    await page.screenshot({ path: path.join(CHARTS_DIR, ch.file), fullPage: true });
    console.log('Rendered', ch.file);
  }

  await browser.close();

  // Write CHART_CATALOG.md with required metadata for every chart
  let catalogMd = `# Research Visualizations Catalog & Figure Metadata\n\n`;
  catalogMd += `**Snapshot Timestamp:** \`2026-12-05T17:10:23Z\` (\`2026-12-05T20:10:23+03:00\`)  \n`;
  catalogMd += `**Resolution:** 2200 px wide PNG (2x print-grade DPI)\n\n`;
  catalogMd += `> **Note on Omitted Cost Chart:** An *Estimated Cost by AI Model* chart was intentionally omitted per Sections 5, 15, and 18 because per-token API tariff sheets and subscription invoices are absent from the experimental evidence, Gemini and \`T-013\` token logs are unavailable, and verified direct incremental expenditure was **$0.00 USD** across all models.\n\n---\n\n`;

  for (const ch of CHARTS) {
    catalogMd += `## ${ch.title}\n\n`;
    catalogMd += `- **File:** \`research_analysis/CHARTS/${ch.file}\`\n`;
    catalogMd += `- **Suggested Academic Caption:** ${ch.caption}\n`;
    catalogMd += `- **Data Source:** \`${ch.source}\`\n`;
    catalogMd += `- **Interpretation:** ${ch.interpretation}\n`;
    catalogMd += `- **Relevant Limitations:** ${ch.limitations}\n\n`;
  }
  fs.writeFileSync(path.join(CHARTS_DIR, 'CHART_CATALOG.md'), catalogMd, 'utf8');

  // Build self-contained local HTML dashboard (research_analysis/RESEARCH_DASHBOARD.html)
  const dashboardHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Devil Patrick — Autonomous AI Game Development Research Dashboard (ENGL219)</title>
<style>
  :root {
    --bg: #F8FAFC;
    --card: #FFFFFF;
    --ink: #0F172A;
    --muted: #475569;
    --border: #E2E8F0;
    --navy: #1E3A8A;
    --teal: #0F766E;
    --amber: #B45309;
    --red: #B91C1C;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
    background: var(--bg);
    color: var(--ink);
    line-height: 1.55;
  }
  header {
    background: linear-gradient(135deg, #0F172A 0%, #1E3A8A 100%);
    color: #FFFFFF;
    padding: 32px 24px;
    border-bottom: 4px solid #F59E0B;
  }
  .container { max-width: 1220px; margin: 0 auto; padding: 0 20px; }
  .badge-row { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; }
  .badge {
    display: inline-block;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.03em;
  }
  .badge-live { background: #FEF3C7; color: #92400E; }
  .badge-info { background: rgba(255,255,255,0.16); color: #F8FAFC; }
  header h1 { font-size: 28px; margin-bottom: 6px; }
  header p { color: #CBD5E1; font-size: 15px; max-width: 920px; }
  nav {
    background: #FFFFFF;
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    z-index: 20;
  }
  nav .container {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    padding-top: 10px;
    padding-bottom: 10px;
    font-size: 13px;
    font-weight: 600;
  }
  nav a { color: var(--navy); text-decoration: none; }
  nav a:hover { text-decoration: underline; }
  main { padding: 28px 0 56px 0; }
  section { margin-bottom: 36px; scroll-margin-top: 56px; }
  h2 {
    font-size: 20px;
    color: var(--navy);
    border-bottom: 2px solid var(--border);
    padding-bottom: 6px;
    margin-bottom: 16px;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 14px;
  }
  .kpi {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 16px;
  }
  .kpi-label { font-size: 12px; font-weight: 700; text-transform: uppercase; color: var(--muted); }
  .kpi-val { font-size: 26px; font-weight: 800; color: var(--ink); margin: 4px 0; }
  .kpi-sub { font-size: 12.5px; color: var(--muted); }
  .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 20px;
    margin-bottom: 18px;
  }
  .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(480px, 1fr)); gap: 18px; }
  table { width: 100%; border-collapse: collapse; font-size: 13.5px; margin-top: 8px; }
  th, td { border: 1px solid var(--border); padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background: #F1F5F9; font-weight: 700; color: #1E293B; }
  figure { margin: 0; }
  figure img { width: 100%; height: auto; border: 1px solid var(--border); border-radius: 6px; display: block; }
  figcaption { font-size: 12.5px; color: var(--muted); margin-top: 8px; }
  .alert {
    padding: 12px 16px;
    border-radius: 6px;
    font-size: 13.5px;
    margin-bottom: 16px;
    border-left: 4px solid var(--amber);
    background: #FFFBEB;
    color: #78350F;
  }
  footer {
    background: #0F172A;
    color: #94A3B8;
    padding: 24px 0;
    font-size: 12.5px;
    text-align: center;
  }
</style>
</head>
<body>
<header>
  <div class="container">
    <div class="badge-row">
      <span class="badge badge-live">STATUS: ONGOING SNAPSHOT (Post-AC-FINAL Remediation Active)</span>
      <span class="badge badge-info">Snapshot UTC: 2026-12-05T17:10:23Z (20:10:23+03:00)</span>
      <span class="badge badge-info">Audited Candidate: bcba0c8 · HEAD: 879b019</span>
    </div>
    <h1>The Impact of Generative AI on Indie Game Development</h1>
    <p>Independent Empirical Research Analysis of the <strong>Devil Patrick</strong> Multi-Agent Autonomous 3D Game Experiment (Undergraduate Course ENGL219)</p>
  </div>
</header>
<nav>
  <div class="container">
    <a href="#overview">Overview</a>
    <a href="#time">Time &amp; Productivity</a>
    <a href="#tokens">Tokens &amp; Cost</a>
    <a href="#agents">Multi-Agent Performance</a>
    <a href="#bugs">Bugs &amp; Debugging</a>
    <a href="#testing">Testing Reliability</a>
    <a href="#quality">Quality &amp; Requirements</a>
    <a href="#performance">Game Performance</a>
    <a href="#autonomy">Autonomy &amp; IP</a>
    <a href="#limitations">Research Limitations</a>
  </div>
</nav>
<main class="container">
  <div class="alert">
    <strong>Snapshot Provenance Notice:</strong> At <code>2026-12-05T16:52:04Z</code>, the Independent Research Auditor (Codex <code>gpt-6.2-sol</code>, task <code>T-013</code>) issued a verdict of <strong>Accept with conditions</strong> on candidate <code>bcba0c8</code> (committed at <code>879b019</code>, <code>16:53:53Z</code>). Inspection of the working tree at <code>17:10:23Z</code> shows uncommitted edits across 6 files (<code>+345/-28</code> lines, latest mtime <code>17:10:02Z</code>), indicating the Lead orchestrator is actively remediating open audit conditions. Run <code>python research_analysis/scripts/build_datasets_and_excel.py</code> and <code>node research_analysis/scripts/generate_charts_and_dashboard.mjs</code> to refresh after final termination.
  </div>

  <section id="overview">
    <h2>1. Development Overview &amp; Verified Headline Metrics</h2>
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">Time to First Playable</div><div class="kpi-val">55.2 min</div><div class="kpi-sub">148.97 min to game-code freeze (ce6a8da); 227.83 min at snapshot</div></div>
      <div class="kpi"><div class="kpi-label">Requirement Compliance</div><div class="kpi-val">71.9%</div><div class="kpi-sub">46/64 canonical verified (13 partial, 5 IP policy deviations)</div></div>
      <div class="kpi"><div class="kpi-label">Recorded Tokens</div><div class="kpi-val">95.42M</div><div class="kpi-sub">98.29% cached input reads; 710,365 newly generated output tokens</div></div>
      <div class="kpi"><div class="kpi-label">Direct Incremental Cost</div><div class="kpi-val">$0.00</div><div class="kpi-sub">Ran on existing subscriptions; API-equivalent cost unavailable</div></div>
      <div class="kpi"><div class="kpi-label">Cross-Agent Bug Finds</div><div class="kpi-val">74.3%</div><div class="kpi-sub">26 of 35 recorded bugs found by non-author agents</div></div>
      <div class="kpi"><div class="kpi-label">Auditor Bug Closure</div><div class="kpi-val">91.4%</div><div class="kpi-sub">32/35 closed (Lead claimed 94.3%; BUG-106 residual open)</div></div>
      <div class="kpi"><div class="kpi-label">AI Quality Rubric (Paired)</div><div class="kpi-val">6.64 &rarr; 7.79</div><div class="kpi-sub">+1.14 mean gain across 14 paired 1–10 AI rubric categories</div></div>
      <div class="kpi"><div class="kpi-label">Human Interventions</div><div class="kpi-val">1 Prompt</div><div class="kpi-sub">0 approvals, 0 code/design edits, 2 unverified minor events</div></div>
    </div>
  </section>

  <section id="time">
    <h2>2. Time &amp; Productivity Analysis</h2>
    <div class="card"><figure><img src="CHARTS/fig02_development_timeline_gantt.png" alt="Timeline Gantt"><figcaption>${CHARTS[1].caption}</figcaption></figure></div>
    <div class="card"><figure><img src="CHARTS/fig03_development_time_by_phase.png" alt="Phase Time"><figcaption>${CHARTS[2].caption}</figcaption></figure></div>
  </section>

  <section id="tokens">
    <h2>3. Token Consumption &amp; Cost Analysis</h2>
    <div class="card"><figure><img src="CHARTS/fig01_token_usage_by_model.png" alt="Token Usage"><figcaption>${CHARTS[0].caption}</figcaption></figure></div>
    <div class="card">
      <h3>Cost &amp; Quota Summary (Why API-Equivalent Dollar Charts Are Omitted)</h3>
      <table>
        <thead><tr><th>Cost / Quota Metric</th><th>Verified Value</th><th>Provenance &amp; Research Integrity Explanation</th></tr></thead>
        <tbody>
          <tr><td>Direct Incremental Outlay</td><td><strong>$0.00 USD</strong></td><td>All external audio/fonts used CC0, CC-BY 4.0, OFL, or Apache-2.0 licenses ($0). No API top-ups or paid credits were purchased.</td></tr>
          <tr><td>Estimated API-Equivalent Cost</td><td><em>Unavailable</em></td><td>Per-token price sheets for <code>claude-opus-5-5</code>, <code>gpt-6.2-sol</code>, <code>gemini-4-neon/carbon</code> are not in project records, and Gemini + <code>T-013</code> tokens are unexported.</td></tr>
          <tr><td>Subscription Fees Paid</td><td><em>Unavailable</em></td><td>Claude and Codex ran under pre-existing flat-rate subscriptions whose monthly fees were not recorded.</td></tr>
          <tr><td>Provider Billing / Quota Blocks</td><td><strong>2 Events</strong></td><td><code>T-010</code> (DeepSeek V4 Pro) failed pre-turn on <em>Insufficient Balance</em>; <code>T-013</code> (Codex <code>gpt-6.2-sol</code>) hit a <em>ChatGPT usage limit</em> at <code>16:52:04Z</code> after writing all 17 audit files.</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section id="agents">
    <h2>4. Multi-Agent Collaboration &amp; Agent Performance</h2>
    <div class="card"><figure><img src="CHARTS/fig07_agent_tasks_and_contributions.png" alt="Agent Tasks"><figcaption>${CHARTS[6].caption}</figcaption></figure></div>
  </section>

  <section id="bugs">
    <h2>5. Bugs, Severity Discrepancies &amp; Debugging Effectiveness</h2>
    <div class="card"><figure><img src="CHARTS/fig04_bug_categories_and_discovery.png" alt="Bug Categories"><figcaption>${CHARTS[3].caption}</figcaption></figure></div>
    <div class="grid-2">
      <div class="card"><figure><img src="CHARTS/fig05_bug_severity_discrepancy.png" alt="Bug Severity Discrepancy"><figcaption>${CHARTS[4].caption}</figcaption></figure></div>
      <div class="card"><figure><img src="CHARTS/fig06_bug_resolution_audit.png" alt="Bug Resolution"><figcaption>${CHARTS[5].caption}</figcaption></figure></div>
    </div>
  </section>

  <section id="testing">
    <h2>6. Testing &amp; Reliability Analysis</h2>
    <div class="card">
      <table>
        <thead><tr><th>Test Suite</th><th>Unique Cases</th><th>Initial Result</th><th>Final Lead</th><th>Final Auditor (AC-FINAL)</th><th>Key Reliability Finding</th></tr></thead>
        <tbody>
          <tr><td>Unit Suite (<code>node:test</code>)</td><td>74</td><td>71/74 (runner failed first: BUG-104)</td><td>74/74</td><td>74/74 (Pass)</td><td>Exposed 3 real math/geometry bugs (<code>BUG-101..103</code>); 1 test bug (<code>U-211</code>) fixed.</td></tr>
          <tr><td>Gameplay E2E (<code>gameplay.mjs</code>)</td><td>17</td><td>17/17 (4 checks non-discriminating)</td><td>17/17</td><td>17/17 (Pass*)</td><td>Sonnet + Lead fixed 5 weak checks; Auditor noted <code>C4</code> still aggregates particle stages.</td></tr>
          <tr><td>Defect Regressions (<code>regressions.mjs</code>)</td><td>12</td><td>1/9 on pre-fix <code>8f60109</code></td><td>12/12</td><td>12/12 (Pass*)</td><td><code>R6 v1</code> passed on purple blackout (<code>M-L06</code>); <code>R5/R6</code> still miss exact-wall avatar loss.</td></tr>
          <tr><td>UI &amp; Keyboard Navigation</td><td>9</td><td>2/6 initial; Tab broken at AC-02</td><td>9/9</td><td>9/9 (Pass)</td><td>Verified at both 1280&times;720 and 1920&times;1080 with real browser key events.</td></tr>
          <tr><td>Audio Check &amp; Visibility</td><td>27 cues + 5 lifecycle</td><td>27/27 cues</td><td>Pass</td><td>Pass</td><td>30 node disconnects + 2 simulated Ogg fallbacks verified; no human ear listening.</td></tr>
          <tr><td>10-Cycle Forced-GC Leak Probe</td><td>10 cycles</td><td>Not run at cp-03</td><td>+0.33 / +0.99 MB</td><td>+0.09 MiB (Pass)</td><td>137 GPU geometries &amp; 19 textures invariant across cycles 1–10.</td></tr>
          <tr><td>300s Real-Time Bot Soak</td><td>300 s + 3 crowd bursts</td><td>Segmented windows at AC-02</td><td>58.8 fps (Pass)</td><td>58.6 fps (<strong>Fail*</strong>)</td><td>0 errors in both; Auditor 3rd burst (89 NPCs) hit p95 = <code>33.40 ms</code> vs strict <code>&lt;33.4 ms</code>.</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section id="quality">
    <h2>7. Game Quality &amp; Requirement Compliance</h2>
    <div class="card"><figure><img src="CHARTS/fig08_requirement_compliance_progression.png" alt="Requirements"><figcaption>${CHARTS[7].caption}</figcaption></figure></div>
    <div class="card"><figure><img src="CHARTS/fig09_quality_rubric_comparison.png" alt="Quality Rubric"><figcaption>${CHARTS[8].caption}</figcaption></figure></div>
  </section>

  <section id="performance">
    <h2>8. Rendering Performance &amp; Stress Scaling</h2>
    <div class="card"><figure><img src="CHARTS/fig10_performance_crowd_and_soak.png" alt="Performance"><figcaption>${CHARTS[9].caption}</figcaption></figure></div>
  </section>

  <section id="autonomy">
    <h2>9. Autonomy, Skills Acquisition &amp; Intellectual Property Pivot</h2>
    <div class="grid-2">
      <div class="card">
        <h3>Autonomous IP Substitution (RC-001..003)</h3>
        <p>Although the human prompt explicitly requested <em>Patrick Star</em> and <em>Bikini Bottom</em> landmarks, the Lead agent autonomously replaced them in Phase 3 (<code>14:05–14:14Z</code>) with an original masked sea-star wrestler and <strong>Coral Row</strong> (urchin dome, buoy lighthouse, conch house) due to model copyright policy constraints. Because this constraint was applied in Phase 3 rather than Phase 1 (<code>M-L03</code>), ~17–25 minutes of prototype art were discarded and 5 of 64 canonical requirements remained literal non-passes.</p>
      </div>
      <div class="card">
        <h3>Skills &amp; External Assets Effectiveness</h3>
        <p>The team researched 37 candidate assets and 9 skill packs: 8 <code>CloudAI-X/threejs-skills</code> markdown files were quarantined, security-screened, and installed, yet recorded <strong>0 runtime invocations</strong>. Conversely, project-local Playwright, T3 <code>delegate_task</code>, and <code>git worktree</code> delivered high operational value, and 9 Kenney CC0 SFX + 2 Kevin MacLeod CC-BY tracks were legitimately integrated alongside 100% procedural 3D models.</p>
      </div>
    </div>
  </section>

  <section id="limitations">
    <h2>10. Key Threats to Validity &amp; Research Limitations</h2>
    <div class="card">
      <table>
        <thead><tr><th>Threat / Limitation</th><th>Analytical Consequence</th></tr></thead>
        <tbody>
          <tr><td><strong>Single-Case Design (N = 1, No Control)</strong></td><td>Cannot establish causal superiority or speed/cost advantage over a single AI agent or human indie developer.</td></tr>
          <tr><td><strong>Zero Human Playtesting or Ear Listening</strong></td><td>All quality ratings come from an AI model (<code>gpt-6.2-sol</code>); subjective fun, feel, and acoustic mix balance are unverified.</td></tr>
          <tr><td><strong>Incomplete Token &amp; Cost Telemetry</strong></td><td>Gemini SQLite logs, <code>T-013</code> tokens, compaction tokens, and API/subscription dollar prices are unavailable.</td></tr>
          <tr><td><strong>Lead Self-Report &amp; Timestamp Biases</strong></td><td>Lead made 5 rounds of predicted/recalled timestamp errors (<code>M-L01,05,07,08,09</code>), 10+ draft report errors, and 14 severity downgrades.</td></tr>
          <tr><td><strong>Ongoing Post-Audit Edits</strong></td><td>Six files have uncommitted edits as of <code>17:10:02Z</code>; final post-remediation state awaits completion.</td></tr>
        </tbody>
      </table>
    </div>
  </section>
</main>
<footer>
  <div class="container">
    ENGL219 Undergraduate Research Project · Independent Data Analysis Snapshot (2026-12-05T17:10:23Z) · Generated strictly read-only in <code>research_analysis/</code>
  </div>
</footer>
</body>
</html>`;
  fs.writeFileSync(path.join(OUT, 'RESEARCH_DASHBOARD.html'), dashboardHtml, 'utf8');
  console.log('Generated CHART_CATALOG.md and RESEARCH_DASHBOARD.html');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
