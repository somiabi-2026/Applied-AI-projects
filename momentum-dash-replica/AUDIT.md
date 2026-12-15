# Audit — Momentum Dash replica (Focus Tab)

> **Note (15 Dec 2026):** the finished projects were published as a fresh copy without the earlier commit history. Everything below about commits and Git history refers to the earlier repositories, where the audits were done.

Audit run with Claude Code (Anthropic), using the course's audit prompt, from the project's root folder. The audit was read-only: no files were changed and no project code was run. All fixes were made afterwards, and the audit was then run again.

## What was checked
- Secrets, credentials and personal data, across all files and the **full Git history** (including commit author details).
- Tracked files: whether local config, caches, dependency folders, generated files or packed builds were committed.
- `.gitignore` rules.
- Dependencies, setup instructions and configuration examples.
- README sections: purpose, data collection, persistence, user interaction, setup, learning, limitations.

## Audit 1 — findings (19 Nov 2026)
| # | Finding | Type | Action needed? |
|---|---|---|---|
| 1 | Personal email address stored in the author details of every commit | Confirmed | **Yes:** it would become public with the repo |
| 2 | `.gitignore` only covered `.DS_Store` and `*.zip`. It had no rules for Windows files, editor folders, `.env` files or the `.pem` key Chrome creates when packing an extension | Confirmed | **Yes:** prevents future accidents |
| 3 | No secrets, API keys or tokens anywhere in the history | Confirmed clean | No |
| 4 | Only source files, icons and a screenshot are tracked | Confirmed clean | No |
| 5 | No LICENSE file | Recommendation | Optional |
| 6 | The screenshot contains a third-party photo (picsum.photos / Unsplash licence) | Possible concern | No: the licence allows reuse |

## Fixes made
- **#1:** rewrote the history so all commits use the GitHub noreply address. Turned on GitHub's *Keep my email addresses private* and *Block command line pushes that expose my email* settings, and set local Git to use the noreply address.
- **#2:** expanded `.gitignore` to cover OS files, editor folders, `.env*`, `node_modules/`, logs and caches, plus `*.zip`, `*.crx` and `*.pem` for packed builds.

## Audit 2 — re-check
- **New finding (confirmed):** after the history rewrite, GitHub still served the old commits (including the email) to anyone with their exact commit ID. **Fix:** moved the project, with its cleaned history, into this combined repository and deleted the old repository.
- **Re-check after the fix:** 0 matches for the personal email in commit details, files or any Git object. No secrets. No tracked file is covered by `.gitignore`. All README sections are present.

## Remaining limitations
- No LICENSE has been added yet.
- The extension was not run as part of the audit (the audit prompt forbids it). It was only opened as a page in a headless browser to take the README screenshot.
- Screenshots were converted from PNG (1.2 MB) to JPG (about 150 KB each) after the audit, and an in-use screenshot was added.
- Finding no issues does not prove the project is safe.
