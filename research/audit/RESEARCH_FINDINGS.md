# Independent research findings

## AC-01 evidence

The full stimulus, a dated bootstrap snapshot, initial task and decision adjudications, and a fixed quality rubric are available. Three significant setup tasks were reviewed. Provider discovery met its catalog acceptance criterion. The inventory and documentation bootstrap were partially successful, with scoped metadata, requirement coverage and evidence provenance findings. No game outcome or AI-to-human comparison is supported by this checkpoint. [Observation log](OBSERVATION_LOG.md) · [Evidence index](EVIDENCE_INDEX.csv)

## Final report outline

| Required topic | AC-01 basis |
| --- | --- |
| Experimental methodology | [Audit protocol](AUDIT_PROTOCOL.md) |
| Development environment | [Independent probes](evidence/AC-01_environment.txt) |
| AI models and participating agents | [Capabilities](evidence/AC-01_capabilities.json) and [task reviews](AGENT_REVIEWS.csv) |
| Autonomous development capabilities | Bootstrap actions evidenced; development assessment pending |
| Technology selection outcomes | Pending technology decision review |
| Development productivity | [Initial scoped counts](EXPERIMENT_STATISTICS.json) |
| Game quality assessment | Initial and final assessment pending |
| Types and frequency of AI errors | [Bootstrap issue ledger](AI_MISTAKES.csv) |
| AI debugging effectiveness | Pending reproducible fixes and follow-up |
| Multi-agent collaboration effectiveness | Pending task and integration evidence |
| Research and asset acquisition capabilities | Pending source and license validation |
| Human intervention requirements | [Current register](HUMAN_INTERVENTIONS.csv) |
| Technical limitations | [Current limitations](EXPERIMENT_LIMITATIONS.md) |
| Initial versus final game quality | [Matched category schema](QUALITY_COMPARISON.csv) |
| Experimental results | Pending final data reconciliation |
| Discussion | Pending observed outcomes |
| Threats to validity | [Current limitations](EXPERIMENT_LIMITATIONS.md) |
| Conclusions | Pending acceptance gate |

At the final checkpoint use independently supported real examples of successful development, incorrect decisions, failed implementations and successful autonomous problem-solving. Report chart-ready numerical results with denominators and terms of comparison. Distinguish the case study's actual outcomes, limitations, and remaining uncertainties.

## AC-FINAL · 2026-12-05

The experiment produced a reproducible local game and independently verified exploration, encounters, NPC reactions, scoring and restart. Actual gamepad and touch evidence is unavailable. Forty-six of 64 canonical requirements verified, compared with 36 at AC-02. Five policy deviations remain non-passes at both checkpoints. Audio mix and final performance rubric scores were unavailable. [Final quality](FINAL_QUALITY_ASSESSMENT.md) · [Requirements](REQUIREMENT_VERIFICATION.csv) · [Comparison ledger](QUALITY_COMPARISON.csv)

An independent test engineer's edge-case cases led to verifiable corrections for the circle-center and top-entry collision bugs and the angle endpoint. Keyboard access and sign orientation also improved with independently reproducible results. The camera follow correction eliminated the sustained uniform fill in the sampled view and left a transient clip and a concealed avatar at exact contact. C4's positive aggregate counters and R6's pixel-spread measure show how an improved regression assertion can still cover a narrower behavior than its acceptance criterion. [Collider replay](evidence/AC-FINAL/collider-probes.json) · [Regression analysis](REGRESSION_ANALYSIS.csv)

The 35 bug rows attribute 26 discoveries to a different agent or role. The records contain examples across numerical logic, UI interaction and audio state. The lead's DeepSeek attempt produced no review according to the available records, while the replacement delivered 18 issues of mixed certainty. The study does not measure how a single agent or human team would have performed or how much concurrency saved. The HMR incident's precise attribution and several time corrections depend on reported activity with incomplete primary evidence. [Bug dispositions](BUG_VERIFICATION.csv) · [Task reviews](AGENT_REVIEWS.csv) · [Agent comparison](AGENT_COMPARISON.csv)

The two five-minute runs reached similar average FPS and differed in crowded p95 threshold outcomes. That comparison shows why an independently repeated pass check matters. Changing live crowd counts, warm-up, browser/context behavior, and short active crowd windows limit interpretations of the effect of optimization. The isolated rebuild matched the live dist and protected the original audio evidence from a harness overwrite. [Soak results](evidence/AC-FINAL/soak/soak.json) · [Record reconciliation](evidence/AC-FINAL/record-reconciliation.json) · [Independent verdict](FINAL_INDEPENDENT_AUDIT.md)
