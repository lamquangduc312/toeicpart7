# Đồng bộ dự án toeicpart7 với GitHub (lamquangduc312/toeicpart7) -> Vercel & Lovable tự cập nhật.
# Cách dùng:
#   npm.cmd run sync
#   npm.cmd run sync -- "Cập nhật chuyên đề mới"
param([string]$Message = "")

$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  $env:Path = "C:\Program Files\Git\cmd;" + $env:Path
}

# Không bao giờ để lộ .env.local lên GitHub
if (git ls-files --cached -- .env.local) {
  Write-Host 'LỖI: .env.local đang bị theo dõi bởi git – dừng lại để không lộ cấu hình.' -ForegroundColor Red
  exit 1
}

Write-Host '1/3 Lấy thay đổi mới nhất từ GitHub...' -ForegroundColor Cyan
git add -A
if (git status --porcelain) {
  if (-not $Message) { $Message = "Cập nhật $(Get-Date -Format 'dd/MM/yyyy HH:mm')" }
  git commit -m $Message | Out-Null
  Write-Host "    Đã commit: $Message"
}
git pull --rebase origin main
if ($LASTEXITCODE -ne 0) {
  Write-Host 'Không lấy được thay đổi từ GitHub (xung đột hoặc mất mạng) – CHƯA đẩy lên.' -ForegroundColor Red
  exit 1
}

Write-Host '2/3 Kiểm tra dữ liệu chuyên đề và build...' -ForegroundColor Cyan
npm.cmd run check --silent
if ($LASTEXITCODE -ne 0) {
  Write-Host 'Dữ liệu chuyên đề có LỖI – CHƯA đẩy lên GitHub.' -ForegroundColor Red
  exit 1
}
npm.cmd run build --silent
if ($LASTEXITCODE -ne 0) {
  Write-Host 'Build lỗi – CHƯA đẩy lên GitHub.' -ForegroundColor Red
  exit 1
}

Write-Host '3/3 Đẩy lên GitHub...' -ForegroundColor Cyan
git push origin main
if ($LASTEXITCODE -ne 0) {
  Write-Host 'Đẩy lên GitHub THẤT BẠI (chưa đăng nhập GitHub hoặc mất mạng).' -ForegroundColor Red
  exit 1
}
Write-Host 'Xong! Vercel và Lovable sẽ tự triển khai bản mới sau khoảng 1 phút.' -ForegroundColor Green
