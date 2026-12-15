# Focus Tab — Momentum Dash replica

![Focus Tab in use: clock, greeting, daily focus, to-do list, daily photo and quote](docs/screenshot-in-use.jpg)

*In use above. On first run it asks for your name: [first-run screenshot](docs/screenshot-first-run.jpg).*

## Purpose
A Chrome extension that replaces the new tab page with a calm dashboard: clock and greeting, a daily focus, a to-do list, a daily background photo and a daily quote.

## Data collection
- **Photos:** loaded from [picsum.photos](https://picsum.photos) using a seed based on today's date, so everyone gets one photo per day. A gradient is shown when offline.
- **Quotes:** bundled in `quotes.js`, so they work offline. No API is called.
- **User input:** name, focus and to-dos typed by the user.

## Data persistence
Saved with `chrome.storage`, inside the user's browser only:
- `sync`: settings (name, 24-hour clock, visible widgets), so they follow the user's Chrome profile.
- `local`: today's focus, the to-dos and the photo seed. The focus resets each day.

No server, account or database. The only permission requested is `storage`.

## User interaction
Open a new tab. Enter your name on first run (double-click it to change it). Type a focus and press Enter. Open **Todo** (bottom right) to add, tick off or delete tasks. Use **↻** for another photo and **⚙** to change settings. Hover over the quote to see its author.

## Setup
Requires Google Chrome (or another Chromium browser). There is nothing to install or build.
1. `git clone https://github.com/somiabi-2026/Applied-AI-projects.git` (or download the ZIP from GitHub and unzip it).
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `momentum-dash-replica/` folder (it contains `manifest.json`).
4. Open a new tab.

Quick preview without installing: open `newtab.html` in a browser. It falls back to `localStorage`.

## Learning
I learned how to create a Chrome extension, and that I can replicate the basics of a product that already exists just by vibe coding: describing what I wanted to an AI assistant and improving the result step by step.

**Challenge:** the first result wasn't what I wanted. **Approach:** I learned to describe my changes more precisely instead of asking for everything at once, and then updated the extension and added more features that way.

I also learned that an extension can store data in the browser itself, so my name, focus and to-dos are still there when I open a new tab, without needing a database.

## Limitations and assistance
- No weather, search bar or online quote source, unlike the original Momentum.
- Not published on the Chrome Web Store. It is loaded unpacked.
- Built with help from Claude (Anthropic) through Claude Code. Photos come from picsum.photos (Unsplash images).
- The Learning section is based on my own points and was written with Claude's help.
