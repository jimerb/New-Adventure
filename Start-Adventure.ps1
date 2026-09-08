param([ValidateSet('dev','build','preview','test')][string]$Mode = 'dev')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nodePath = if ($nodeCommand) { $nodeCommand.Source } else { Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' }
if (-not (Test-Path -LiteralPath $nodePath)) { throw 'Install Node.js 22.12+ and pnpm, then run pnpm install.' }
if (-not (Test-Path -LiteralPath 'node_modules/vite/bin/vite.js')) { throw 'Dependencies are missing. Run pnpm install --frozen-lockfile first.' }
switch ($Mode) {
  'dev' { & $nodePath 'node_modules/vite/bin/vite.js' '--host' '127.0.0.1' }
  'build' { & $nodePath 'node_modules/vite/bin/vite.js' 'build' }
  'preview' { & $nodePath 'node_modules/vite/bin/vite.js' 'preview' '--host' '127.0.0.1' '--port' '4174' '--strictPort' }
  'test' { & $nodePath '--test' 'tests/*.test.js' }
}
exit $LASTEXITCODE
