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

git push -u origin main
if ($LASTEXITCODE -ne 0) {
  Write-Error "Push failed. Make sure https://github.com/AMOvx/wedad-classes exists."
  exit $LASTEXITCODE
}

Write-Host "Published! Live hub: https://amovx.github.io/wedad-classes/" -ForegroundColor Green
