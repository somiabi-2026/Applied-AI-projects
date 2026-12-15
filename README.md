# Applied AI projects

Individual submission for *Applied programming and AI* (3rd semester). Each project is in its own folder and has its own README covering purpose, data collection, persistence, user interaction, setup, learning and limitations.

| # | Project | Folder | What it is |
|---|---|---|---|
| 1 | Momentum Dash replica | [`momentum-dash-replica/`](momentum-dash-replica/) | A Chrome new tab extension ("Focus Tab") with a clock, daily focus, to-dos, a daily photo and a daily quote |
| 2 | Books to Scrape | [`books-to-scrape/`](books-to-scrape/) | A PowerShell scraper that saves all 1,000 books to a CSV and a Supabase database, plus "Book Finder", a web page to search and filter them |
| 3 | TVmaze API | [`tvmaze-api/`](tvmaze-api/) | "Movie Finder", a web page to search, filter and explore TV shows through the TVmaze API |

## Run the projects
```
git clone https://github.com/somiabi-2026/Applied-AI-projects.git
```
The web projects need no install, build step or API key. You only need a modern browser (Chrome for the extension) and an internet connection.
- **Momentum Dash replica:** load the `momentum-dash-replica/` folder in `chrome://extensions` → Developer mode → **Load unpacked**.
- **TVmaze API:** open `tvmaze-api/index.html`.
- **Books to Scrape:** open `books-to-scrape/index.html` to search the books. To re-scrape and load your own database, see its README (PowerShell, free Supabase project).

See each project's README for details.

## Repository notes
- This repository is a fresh copy of the finished projects. They were built step by step between September and December 2026 in earlier repositories, and that commit history is not included here.
- Each project folder has an `AUDIT.md` recording the pre-publication audit: what was checked, the issues found, the fixes made and the re-check.
