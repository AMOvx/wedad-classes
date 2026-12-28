param(
  [string]$Message = "Update classroom lessons"
)

Set-Location $PSScriptRoot

$status = git status --porcelain
if ($status) {
  git add -A
  git commit -m $Message
  if ($LASTEXITCODE -ne 0) {
    Write-Error "Commit failed."
    exit $LASTEXITCODE
  }
}

git push -u origin main
if ($LASTEXITCODE -ne 0) {
  Write-Error "GitHub push failed."
  exit $LASTEXITCODE
}

$env:NODE_OPTIONS = '--dns-result-order=ipv4first'
npx.cmd -y firebase-tools deploy --only hosting --project wedad-classroom-studio --non-interactive

Write-Host ""
Write-Host "Published to BOTH live links (shared real-time database):" -ForegroundColor Green
Write-Host "  GitHub Pages:     https://amovx.github.io/wedad-classes/" -ForegroundColor Cyan
Write-Host "  Firebase Hosting: https://wedad-classroom-studio.web.app/" -ForegroundColor Cyan
