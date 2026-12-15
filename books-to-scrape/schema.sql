-- Books to Scrape - database schema (PostgreSQL / Supabase)
-- One row per book. The columns match the header of data/books.csv.
-- Run this once in Supabase: Dashboard -> SQL Editor -> paste -> Run.

create table if not exists public.books (
  upc             text primary key,                 -- unique product code from the site, e.g. a897fe39b1053632
  title           text not null,
  category        text not null,                    -- e.g. Poetry, Travel, Mystery (50 categories)
  price_excl_tax  numeric(8,2) not null,            -- in GBP
  price_incl_tax  numeric(8,2) not null,            -- in GBP
  tax             numeric(8,2) not null,            -- in GBP
  in_stock        boolean not null,
  stock_count     integer not null check (stock_count >= 0),
  rating          smallint not null check (rating between 1 and 5),   -- star rating
  num_reviews     integer not null default 0,
  description     text,                             -- empty for a few books
  image_url       text,                             -- cover image on books.toscrape.com
  product_url     text not null,                    -- the book's page on books.toscrape.com
  scraped_at      timestamptz not null              -- when the scraper read the page (UTC)
);

create index if not exists books_category_idx on public.books (category);
create index if not exists books_rating_idx   on public.books (rating);

-- Table privileges for Supabase's API roles. Newer Supabase projects no longer grant these
-- automatically, so without them every API call fails with "permission denied for table books".
grant select, insert, update, delete on public.books to service_role;   -- used by load.ps1
grant select on public.books to anon, authenticated;                    -- read-only, for the interface

-- Row Level Security: anyone with the public (anon / publishable) key may READ books,
-- e.g. a future web interface. Writing is only possible with the secret / service_role key,
-- which load.ps1 uses and which bypasses RLS.
alter table public.books enable row level security;

drop policy if exists "Books are readable by everyone" on public.books;
create policy "Books are readable by everyone"
  on public.books for select
  to anon, authenticated
  using (true);
