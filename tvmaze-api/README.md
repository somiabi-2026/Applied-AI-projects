# Movie Finder — TVmaze API

![Movie Finder screenshot](docs/screenshot.jpg)

## Purpose
A web page for browsing and searching TV shows using the free [TVmaze API](https://www.tvmaze.com/api). You can filter, sort and open a detail view with the cast.

## Data collection
`app.js` calls the TVmaze REST API directly from the browser with `fetch`. No API key is needed.

| Endpoint | Used for |
|---|---|
| `GET /shows?page=0` and `?page=1` | About 500 shows shown on start |
| `GET /search/shows?q=<query>` | Search results |
| `GET /shows/<id>?embed[]=cast&embed[]=seasons` | Details popup |

## Data persistence
Not applicable. Results are kept in memory only while the page is open. Nothing is saved because the data is public and always up to date on TVmaze, and the app has no user data to remember.

## User interaction
Open the page and browse the popular shows, or type in the search box (results update as you type). Narrow the list with filters for genre, minimum rating, status, premiere year and language, and sort by match, rating, date or title. Click a card to see its stats, summary and cast.

## Setup
Requires a modern browser and an internet connection. There is nothing to install or build.
1. `git clone https://github.com/somiabi-2026/Applied-AI-projects.git` (or download the ZIP from GitHub and unzip it).
2. Double-click `index.html` inside the `tvmaze-api/` folder to open it in your browser.

## Learning
I learned what an API is and how to connect one to a web page: the page sends a request to a web address, such as `/search/shows?q=breaking bad`, and gets structured data (JSON) back that it can display.

I also learned how API keys fit in. Many APIs need a key so they know who is calling, but TVmaze is open and works without one.

**Challenge:** the first version was only a search box, so the page was empty until you typed something. **Approach:** I had it redesigned to show about 500 popular shows right away, and added filters, sorting and a details popup with the cast.

## Limitations and assistance
- Search is limited to TVmaze's top matches. There is no pagination and no offline mode.
- Built with help from Claude (Anthropic) through Claude Code. Show data and images © TVmaze (CC BY-SA). The Inter font comes from Google Fonts.
- The Learning section is based on my own points and was written with Claude's help.
