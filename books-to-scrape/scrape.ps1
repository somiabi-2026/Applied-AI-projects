<#
  Books to Scrape - scraper
  Collects every book from https://books.toscrape.com/ (50 catalogue pages, 1000 books)
  and saves them to data/books.csv using the columns defined in schema.sql.

  Run:  powershell -ExecutionPolicy Bypass -File .\scrape.ps1
  Works in Windows PowerShell 5.1 and PowerShell 7+. No modules or installs needed.
#>
param(
  [string]$OutFile = (Join-Path (Join-Path $PSScriptRoot "data") "books.csv"),
  [int]$Parallel = 10          # how many book pages to download at the same time
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Net.Http

$Base   = "https://books.toscrape.com/"
$Client = New-Object System.Net.Http.HttpClient
$Client.DefaultRequestHeaders.UserAgent.ParseAdd("BooksToScrape-StudentProject/1.0")
$Utf8   = New-Object System.Text.UTF8Encoding($false)
$Ratings = @{ One = 1; Two = 2; Three = 3; Four = 4; Five = 5 }

# Download several URLs at once and return their HTML (decoded as UTF-8).
function Get-Pages([string[]]$Urls) {
  $tasks = @($Urls | ForEach-Object { $Client.GetByteArrayAsync($_) })
  [System.Threading.Tasks.Task]::WaitAll([System.Threading.Tasks.Task[]]$tasks)
  return ,[string[]]@($tasks | ForEach-Object { $Utf8.GetString($_.Result) })   # "," keeps it an array
}

# First regex group of a match, HTML-decoded and trimmed ("" if there is no match).
function Get-Match([string]$Html, [string]$Pattern) {
  $m = [regex]::Match($Html, $Pattern, "Singleline")
  if (-not $m.Success) { return "" }
  return [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value).Trim()
}

function Get-Price([string]$Text) { return ([regex]::Match($Text, "[\d.]+")).Value }   # "GBP 51.77" -> "51.77"

# Step 1: walk the catalogue pages and collect the link to every book.
$bookUrls = New-Object System.Collections.Generic.List[string]
$pageUrl  = $Base + "catalogue/page-1.html"
while ($pageUrl) {
  $html = (Get-Pages @($pageUrl))[0]
  foreach ($m in [regex]::Matches($html, '<h3><a href="([^"]+)"')) {
    $bookUrls.Add($Base + "catalogue/" + $m.Groups[1].Value)
  }
  $next = Get-Match $html '<li class="next"><a href="([^"]+)"'
  $pageUrl = if ($next) { $Base + "catalogue/" + $next } else { $null }
}
Write-Host "Found $($bookUrls.Count) books on the catalogue pages"
if ($bookUrls.Count -eq 0) { throw "No books found - has the site layout changed?" }

# Step 2: open every book page and pull out the fields.
$scrapedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
$books = New-Object System.Collections.Generic.List[object]
for ($i = 0; $i -lt $bookUrls.Count; $i += $Parallel) {
  $batch = $bookUrls.GetRange($i, [Math]::Min($Parallel, $bookUrls.Count - $i))
  $pages = Get-Pages $batch.ToArray()
  for ($j = 0; $j -lt $batch.Count; $j++) {
    $h = $pages[$j]
    $availability = Get-Match $h '<th>Availability</th>\s*<td>(.*?)</td>'
    $stock = Get-Match $availability '\((\d+) available\)'
    $image = Get-Match $h '<div class="item active">\s*<img src="(?:\.\./)+([^"]+)"'
    $books.Add([pscustomobject]@{
      upc            = Get-Match $h '<th>UPC</th>\s*<td>(.*?)</td>'
      title          = Get-Match $h '<h1>(.*?)</h1>'
      category       = Get-Match $h 'category/books/[^"]+">([^<]+)</a>'
      price_excl_tax = Get-Price (Get-Match $h '<th>Price \(excl\. tax\)</th>\s*<td>(.*?)</td>')
      price_incl_tax = Get-Price (Get-Match $h '<th>Price \(incl\. tax\)</th>\s*<td>(.*?)</td>')
      tax            = Get-Price (Get-Match $h '<th>Tax</th>\s*<td>(.*?)</td>')
      in_stock       = ($availability -like "In stock*").ToString().ToLower()
      stock_count    = if ($stock) { [int]$stock } else { 0 }
      rating         = $Ratings[(Get-Match $h 'class="star-rating (\w+)"')]
      num_reviews    = [int](Get-Match $h '<th>Number of reviews</th>\s*<td>(\d+)</td>')
      description    = ((Get-Match $h 'id="product_description".*?<p>(.*?)</p>') -replace '\s*\.\.\.more$', '')   # site adds "...more"
      image_url      = if ($image) { $Base + $image } else { "" }
      product_url    = $batch[$j]
      scraped_at     = $scrapedAt
    })
  }
  Write-Progress -Activity "Scraping book pages" -Status "$($books.Count) / $($bookUrls.Count)" `
    -PercentComplete ($books.Count * 100 / $bookUrls.Count)
}
Write-Progress -Activity "Scraping book pages" -Completed

# Step 3: save as CSV (comma separated, UTF-8 without BOM, header = column names).
New-Item -ItemType Directory -Force -Path (Split-Path $OutFile) | Out-Null
$csv = $books | ConvertTo-Csv -NoTypeInformation
[System.IO.File]::WriteAllLines($OutFile, [string[]]$csv, $Utf8)
$Client.Dispose()
Write-Host "Saved $($books.Count) books to $OutFile"
