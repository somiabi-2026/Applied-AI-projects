# Audit — Books to Scrape

> **Note (15 Dec 2026):** the finished projects were published as a fresh copy without the earlier commit history. Everything below about commits and Git history refers to the earlier repositories, where the audits were done.

Audit run with Claude Code (Anthropic), using the course's audit prompt, from the project's root folder. Audit 1 was read-only: no files were changed and no project code was run. Fixes were made afterwards, and the audit was then run again.

## What was checked
- Secrets, credentials and personal data in all files and the **full Git history**: Supabase secret keys, legacy JWT keys, passwords, tokens and the author's email.
- Whether `.env` (which holds the Supabase secret key) was ever committed, and whether `.gitignore` excludes it.
- Tracked files: local config, caches and generated files.
- Dependencies, setup instructions and the configuration example (`.env.example`).
- README sections: purpose, data collection, persistence, user interaction, setup, learning, limitations.
- **Live database security:** whether the public key in `config.js` can read but not change the `books` table. Tested with insert, update and delete requests aimed at a non-existent row, so no real data was touched.
- How database values are placed on the web page.

## Audit 1 — findings (30 Nov 2026)
| # | Finding | Type | Action needed? |
|---|---|---|---|
| 1 | No secret key in any file or commit. The only `sb_secret_` match was the placeholder in `.env.example` | Confirmed clean | No |
| 2 | `.env` is git-ignored and was never committed. `.env.example` holds placeholders only | Confirmed clean | No |
| 3 | The **publishable** key is committed in `config.js` | Possible concern | No: it is meant to be public. The live test confirmed it can only read: insert, update and delete all return `permission denied`, and the table still has 1,000 rows |
| 4 | `app.js` used `product_url` and `image_url` from the database directly as link/image addresses. A `javascript:` value would run code when clicked | Possible concern | **Yes:** cheap to prevent, even though only the secret key can write |
| 5 | `scrape.ps1` and `load.ps1` built paths with a Windows backslash (`data\books.csv`), which may break on Mac/Linux | Possible concern (not verified, since PowerShell 7 is not installed here) | **Yes:** the teacher may use a Mac |
| 6 | `data/books.csv` (1.7 MB) is a generated file but is tracked | Accepted | No: intentional. It lets the data be loaded without scraping again, and is documented in the README |
| 7 | Text from the database is inserted with `textContent`, never as HTML | Confirmed clean | No |
| 8 | The author's commit email is the GitHub noreply address, and no personal data was found | Confirmed clean | No |
| 9 | Free Supabase projects pause after about a week without activity, and Book Finder then shows an error | Limitation | Documented in the README |
| 10 | No LICENSE file (same as the other projects) | Recommendation | Optional |

## Fixes made
- **#4:** added `safeUrl()` in `app.js`. Only `https://` addresses are used for links and cover images; anything else becomes `#`.
- **#5:** paths are now built with nested `Join-Path` (`data` + `books.csv`), which works on every operating system.

## Audit 2 — re-check
- Both scripts parse without errors. The loader was re-run end-to-end: all 1,000 books were uploaded and updated, not duplicated.
- Book Finder still loads all 1,000 books, with no errors, when opened directly as a file.
- No real secret keys and no personal email in files or history. `.env` is still ignored. No tracked file is covered by `.gitignore`. All 7 README sections are present.

## Remaining limitations
- Not tested on Mac/Linux with PowerShell 7.
- The scraper depends on the site's HTML layout and stops with an error if a single page fails to download.
- No LICENSE has been added yet.
- Finding no issues does not prove the project is safe.
