param(
  [Parameter(Mandatory = $true)][string]$ProjectRoot,
  [string]$TargetDir = 'E:\01-application\91-briarwick',
  [Parameter(Mandatory = $true)][string]$SourceExe
)

$ErrorActionPreference = 'Stop'
$project = (Resolve-Path -LiteralPath $ProjectRoot.TrimEnd('\', '/')).Path
$target = [System.IO.Path]::GetFullPath($TargetDir)

New-Item -ItemType Directory -Force -Path $target | Out-Null

$running = Get-CimInstance Win32_Process -Filter "Name = 'Briarwick.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($target, [System.StringComparison]::OrdinalIgnoreCase) }
foreach ($process in $running) {
  Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
}
if ($running) {
  Start-Sleep -Milliseconds 500
}

function Sync-NewestFile([string]$name) {
  $projectFile = Join-Path $project $name
  $targetFile = Join-Path $target $name
  if (-not (Test-Path -LiteralPath $projectFile)) {
    if (Test-Path -LiteralPath $targetFile) {
      Copy-Item -LiteralPath $targetFile -Destination $projectFile -Force
    }
    return
  }
  if (-not (Test-Path -LiteralPath $targetFile)) {
    Copy-Item -LiteralPath $projectFile -Destination $targetFile -Force
    return
  }
  $projectTime = (Get-Item -LiteralPath $projectFile).LastWriteTimeUtc
  $targetTime = (Get-Item -LiteralPath $targetFile).LastWriteTimeUtc
  if ($targetTime -gt $projectTime.AddSeconds(2)) {
    Copy-Item -LiteralPath $targetFile -Destination $projectFile -Force
  } else {
    Copy-Item -LiteralPath $projectFile -Destination $targetFile -Force
  }
}

function Merge-Logs([string]$from, [string]$to) {
  if (-not (Test-Path -LiteralPath $from)) {
    return
  }
  New-Item -ItemType Directory -Force -Path $to | Out-Null
  & robocopy.exe $from $to /E /XO /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) {
    throw "Log sync failed: $from -> $to (robocopy exit $LASTEXITCODE)"
  }
}

Sync-NewestFile 'config.yaml'
Sync-NewestFile 'update.yaml'

$keep = @('config.yaml', 'config.example.yaml', 'update.yaml', 'logs')
Get-ChildItem -LiteralPath $target -Force |
  Where-Object { $keep -notcontains $_.Name } |
  ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force }

$source = (Resolve-Path -LiteralPath $SourceExe).Path
$destinationExe = Join-Path $target 'Briarwick.exe'
Copy-Item -LiteralPath $source -Destination $destinationExe -Force

$example = Join-Path $project 'config.example.yaml'
if (Test-Path -LiteralPath $example) {
  Copy-Item -LiteralPath $example -Destination (Join-Path $target 'config.example.yaml') -Force
}

$resources = Join-Path $project 'resources'
if (Test-Path -LiteralPath $resources) {
  Copy-Item -LiteralPath $resources -Destination (Join-Path $target 'resources') -Recurse -Force
}

$projectLogs = Join-Path $project 'logs'
$targetLogs = Join-Path $target 'logs'
Merge-Logs $targetLogs $projectLogs
Merge-Logs $projectLogs $targetLogs

Sync-NewestFile 'config.yaml'
Sync-NewestFile 'update.yaml'

$shell = New-Object -ComObject WScript.Shell
function Save-Shortcut([string]$path) {
  $folder = Split-Path -Path $path -Parent
  if (-not (Test-Path -LiteralPath $folder)) {
    New-Item -ItemType Directory -Force -Path $folder | Out-Null
  }
  $shortcut = $shell.CreateShortcut($path)
  $shortcut.TargetPath = $destinationExe
  $shortcut.WorkingDirectory = $target
  $shortcut.IconLocation = "$destinationExe,0"
  $shortcut.Description = 'Briarwick'
  $shortcut.Save()
}

$desktop = [Environment]::GetFolderPath('Desktop')
Save-Shortcut (Join-Path $desktop 'Briarwick.lnk')

$programs = [Environment]::GetFolderPath('Programs')
Save-Shortcut (Join-Path $programs 'Briarwick.lnk')

$shortcutRoots = @(
  (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu'),
  (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu'),
  $env:PUBLIC,
  $desktop
)
foreach ($root in $shortcutRoots) {
  if (-not $root -or -not (Test-Path -LiteralPath $root)) {
    continue
  }
  Get-ChildItem -LiteralPath $root -Recurse -Filter '*Briarwick*.lnk' -Force -ErrorAction SilentlyContinue |
    ForEach-Object { Save-Shortcut $_.FullName }
}

Write-Output "Installed $destinationExe"
Write-Output "Synced config.yaml, update.yaml, resources and logs"
Write-Output "Updated Desktop and Start Menu shortcuts"
