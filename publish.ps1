param(
  [string]$Message = "Update classroom lessons"
)

Set-Location $PSScriptRoot

$status = git status --porcelain
if (-not $status) {
  Write-Host "Nothing new to publish." -ForegroundColor Yellow
  exit 0
}

git add -A
git commit -m $Message
if ($LASTEXITCODE -ne 0) {
  Write-Error "Commit failed."
  exit $LASTEXITCODE
}

git push
if ($LASTEXITCODE -ne 0) {
  Write-Error "Push failed. Make sure the GitHub remote is linked."
  exit $LASTEXITCODE
}

Write-Host "Published to GitHub Pages. Live updates appear in about 30 seconds." -ForegroundColor Green
