<#
  Books to Scrape - load data/books.csv into the Supabase table "books".
  Uses the Supabase REST API (PostgREST) and "upsert": books that already exist (same UPC)
  are updated, new ones are inserted, so the script can be run again safely.

  Needs a .env file next to this script (copy .env.example and fill in your own values):
    SUPABASE_URL=https://<your-project-ref>.supabase.co
    SUPABASE_SECRET_KEY=<secret or service_role key>   (never commit this!)

  Run:  powershell -ExecutionPolicy Bypass -File .\load.ps1
#>
param(
  [string]$CsvFile = (Join-Path (Join-Path $PSScriptRoot "data") "books.csv"),
  [string]$EnvFile = (Join-Path $PSScriptRoot ".env"),
  [int]$BatchSize  = 200
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# Read KEY=VALUE lines from .env (lines starting with # are comments).
if (-not (Test-Path $EnvFile)) { throw "Missing .env file. Copy .env.example to .env and fill in your Supabase values." }
$config = @{}
Get-Content $EnvFile | Where-Object { $_ -match '^\s*([A-Z_]+)\s*=\s*(.*?)\s*$' } | ForEach-Object { $config[$Matches[1]] = $Matches[2] }
$url = $config["SUPABASE_URL"]; $key = $config["SUPABASE_SECRET_KEY"]
if (-not $url -or -not $key -or $url -like "*your-project*") { throw "Set SUPABASE_URL and SUPABASE_SECRET_KEY in .env first." }

$headers = @{
  "apikey" = $key
  "Prefer" = "resolution=merge-duplicates,return=minimal"
}
# Legacy service_role keys are JWTs ("eyJ...") and also go in the Authorization header.
# New secret keys ("sb_secret_...") must only be sent as "apikey".
if ($key -like "eyJ*") { $headers["Authorization"] = "Bearer $key" }
$endpoint = $url.TrimEnd("/") + "/rest/v1/books?on_conflict=upc"

# Convert the CSV text values to the right JSON types for the table.
$books = Import-Csv $CsvFile -Encoding UTF8 | ForEach-Object {
  [ordered]@{
    upc            = $_.upc
    title          = $_.title
    category       = $_.category
    price_excl_tax = $_.price_excl_tax          # "51.77" - Postgres converts it to numeric
    price_incl_tax = $_.price_incl_tax
    tax            = $_.tax
    in_stock       = ($_.in_stock -eq "true")
    stock_count    = [int]$_.stock_count
    rating         = [int]$_.rating
    num_reviews    = [int]$_.num_reviews
    description    = if ($_.description) { $_.description } else { $null }
    image_url      = $_.image_url
    product_url    = $_.product_url
    scraped_at     = $_.scraped_at
  }
}

$sent = 0
for ($i = 0; $i -lt $books.Count; $i += $BatchSize) {
  $batch = $books[$i..([Math]::Min($i + $BatchSize, $books.Count) - 1)]
  $json  = ConvertTo-Json -InputObject @($batch) -Depth 3 -Compress
  try {
    # Custom UserAgent: PowerShell's default starts with "Mozilla", which Supabase treats as a
    # browser and then refuses secret keys.
    Invoke-RestMethod -Method Post -Uri $endpoint -Headers $headers -UserAgent "books-to-scrape-loader/1.0" `
      -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($json)) | Out-Null
  } catch {
    $detail = $_.ErrorDetails.Message
    if (-not $detail -and $_.Exception.Response) {   # Windows PowerShell 5.1 hides the body; read it ourselves
      try { $detail = (New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())).ReadToEnd() } catch {}
    }
    throw "Supabase rejected batch starting at row $($i + 1): $($_.Exception.Message) $detail"
  }
  $sent += $batch.Count
  Write-Host "Uploaded $sent / $($books.Count) books"
}
Write-Host "Done. Check the table in Supabase: Table Editor -> books."
