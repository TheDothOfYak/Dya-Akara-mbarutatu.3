# Dya'Akara VR: set up and run on Windows.
#   powershell -ExecutionPolicy Bypass -File setup.ps1                     set up (or update) and play
#   powershell -ExecutionPolicy Bypass -File setup.ps1 -Edit               open in the Godot editor
#   powershell -ExecutionPolicy Bypass -File setup.ps1 -GameArgs "--start_resources=40"
param([switch]$Edit, [string]$GameArgs = "")
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"   # makes downloads much faster in Windows PowerShell
$Repo = "https://github.com/TheDothOfYak/Dya-Akara-mbarutatu.3"
$Branch = "claude/new-session-xn6udb"
$GV = "4.3-stable"
$Root = if ($env:DYA_HOME) { $env:DYA_HOME } else { Join-Path $HOME "DyaAkaraVR" }
New-Item -ItemType Directory -Force -Path (Join-Path $Root "godot") | Out-Null
Set-Location $Root
function Say($t) { Write-Host "`n== $t" -ForegroundColor Cyan }

$Bin = Join-Path $Root "godot\Godot_v${GV}_win64.exe"
if (-not (Test-Path $Bin)) {
  Say "Downloading Godot $GV"
  $zip = Join-Path $Root "godot\godot.zip"
  Invoke-WebRequest "https://github.com/godotengine/godot/releases/download/$GV/Godot_v${GV}_win64.exe.zip" -OutFile $zip
  Expand-Archive $zip -DestinationPath (Join-Path $Root "godot") -Force
  Remove-Item $zip
}

Say "Getting the game (branch $Branch)"
$game = Join-Path $Root "game"
if (Get-Command git -ErrorAction SilentlyContinue) {
  if (Test-Path (Join-Path $game ".git")) {
    git -C $game fetch --depth 1 origin $Branch
    git -C $game checkout -q -B $Branch FETCH_HEAD
  } else {
    if (Test-Path $game) { Remove-Item -Recurse -Force $game }
    git clone --depth 1 --branch $Branch "$Repo.git" $game
  }
} else {
  if (Test-Path $game) { Remove-Item -Recurse -Force $game }
  $gz = Join-Path $Root "game.zip"
  Invoke-WebRequest "$Repo/archive/refs/heads/$Branch.zip" -OutFile $gz
  Expand-Archive $gz -DestinationPath $Root -Force
  Remove-Item $gz
  Get-ChildItem $Root -Directory -Filter "Dya-Akara-mbarutatu.3-*" | Select-Object -First 1 | Rename-Item -NewName "game"
}

Set-Location (Join-Path $game "vr")
if (-not (Test-Path ".godot")) {
  Say "Preparing the project (first time only, about a minute)"
  & $Bin --headless --path . --import 2>&1 | Out-Null
}

if ($Edit) {
  Say "Opening the Godot editor"
  & $Bin --path . -e
} else {
  Say "Starting the match. Click the window, then see vr\setup\README.md for the controls."
  $extra = if ($GameArgs) { @("--") + ($GameArgs -split " ") } else { @() }
  & $Bin --path . @extra
}
