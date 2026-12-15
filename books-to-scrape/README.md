# Books to Scrape — scraper, Supabase database and Book Finder

![Book Finder screenshot](docs/screenshot.jpg)

## Purpose
Collects every book (1,000) from the practice site [books.toscrape.com](https://books.toscrape.com/), saves them as a CSV file, loads them into a Supabase (PostgreSQL) database, and shows them in **Book Finder**: a web page for searching, filtering and sorting the books.

## Data collection
`scrape.ps1` (PowerShell) downloads the site's HTML directly:
1. It walks the 50 catalogue pages (follows the **next** link) and collects each book's link.
2. It opens each book page (10 at a time) and pulls out the fields with regular expressions: title, category, prices, tax, stock, star rating, reviews, description, cover image and UPC.

The site is built for scraping practice, so there is no API, login or rate limit. A full run takes about 30 seconds.

## Data persistence
| Where | What | Why |
|---|---|---|
| `data/books.csv` | 1,000 rows, one per book | A portable copy that is the input for the database. It is committed so the data can be loaded without scraping again. |
| Supabase table `books` (`schema.sql`) | The same rows. `upc` is the primary key | A real database that Book Finder queries. Filtering, sorting and paging run in the database. |

**Schema (`books`):** `upc` (PK) · `title` · `category` · `price_excl_tax` / `price_incl_tax` / `tax` (GBP, numeric) · `in_stock` (bool) · `stock_count` · `rating` (1–5) · `num_reviews` · `description` · `image_url` · `product_url` · `scraped_at` (UTC). Row Level Security is on: anyone may **read**, and only the secret key may **write**.

## User interaction
Open Book Finder, then:
- **Search** titles as you type.
- **Filter** by category, minimum star rating and price range.
- **Sort** by title, price, rating or stock.
- Click **Previous / Next** to page through results (24 per page).
- Click a book to see its cover, prices, stock, reviews and description, with a link to the original page.

## Setup
**Just view the books:** open `index.html` in a browser (internet needed). It reads from the author's Supabase project with the public read-only key in `config.js`, so nothing needs to be installed or configured.

**Rebuild everything in your own Supabase** (Windows PowerShell 5.1 is built in; on Mac/Linux use [PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/installing-powershell) and `pwsh` instead of `powershell -ExecutionPolicy Bypass`). Run these from the `books-to-scrape/` folder:
1. **Scrape** (optional, since the CSV is included): `powershell -ExecutionPolicy Bypass -File .\scrape.ps1`
2. **Create the table:** in a free [Supabase](https://supabase.com) project, open **SQL Editor**, paste `schema.sql` and click **Run**.
3. **Configure:** copy `.env.example` to `.env` and fill in your Project URL and **secret** key. `.env` is git-ignored.
4. **Load:** `powershell -ExecutionPolicy Bypass -File .\load.ps1`. It is safe to re-run: books are updated, not duplicated.
5. **Point Book Finder at your project:** put your URL and **publishable** key in `config.js`.

## Learning
I learned how data travels from a website to a database and back to a web page. I didn't want to use Python, so I asked the AI assistant for another way, and we used PowerShell, which is already built into Windows.

I first wondered why I needed a CSV file instead of scraping straight into Supabase. Direct scraping would work too, but with the CSV I can check the data first, and load it again without scraping the whole website again.

**Challenge:** connecting to Supabase. I had to work out which of its keys to use: the secret key can change data and must stay private on my laptop, while the publishable key can only read and is safe to use in the web page. My settings file was also saved as a text file by mistake, with a typo in the web address, and Supabase refused the upload until I gave the table the right permissions. **Approach:** I went through the error messages one by one with the AI assistant and fixed each cause before trying again.

## Limitations and assistance
- Book Finder shows data from the author's Supabase project. Free Supabase projects pause after about a week without activity, and then the page shows an error until the project is resumed. Use the rebuild steps above to run your own copy.
- Built with help from Claude (Anthropic) through Claude Code. Data and cover images © books.toscrape.com (a demo site made for scraping practice).
- The Learning section is based on my own points and was written with Claude's help.
