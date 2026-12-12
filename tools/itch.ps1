$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
npm.cmd run build -- --base=./ --outDir=dist/itch
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Resolve-Path 'dist/itch').Path
New-Item -ItemType Directory -Path 'artifacts' -Force | Out-Null
$zip = Join-Path (Resolve-Path 'artifacts').Path 'devil-patrick.zip'
$names = @('index.html','licenses/Project-MIT.txt')
$names += git ls-files public/audio public/licenses | ForEach-Object { $_.Substring(7) }
$files = Get-ChildItem -LiteralPath $root -Recurse -File -Force
foreach ($file in $files) {
  $name = $file.FullName.Substring($root.Length+1).Replace('\','/')
  if ($name -notin $names -and $name -notmatch '^assets/(index-[\w-]+\.(js|css)|(fredoka|luckiest-guy)-[\w-]+\.woff2?)$') {
    throw "Unexpected build file $name"
  }
}
foreach ($name in $names) {
  if (!(Test-Path -LiteralPath (Join-Path $root $name))) { throw "Missing $name" }
}
if (Select-String -Path "$root/index.html" -Pattern '(src|href)="/') { throw 'Absolute asset URL' }
if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip }
$archive = [IO.Compression.ZipFile]::Open($zip, 'Create')
try {
  foreach ($file in $files) {
    $name = $file.FullName.Substring($root.Length+1).Replace('\','/')
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$file.FullName,$name) | Out-Null
  }
} finally { $archive.Dispose() }
Get-FileHash -LiteralPath $zip | Format-List
Write-Output "$($files.Count) files"
