param([switch]$StaticOnly)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$tests = @((Join-Path $root 'tools\tests\test_chocolate_demo_seed.cjs'))
if (-not $StaticOnly) {
    $tests += Join-Path $root 'tools\tests\test_chocolate_demo_postgres.mjs'
}
& node --test @tests
exit $LASTEXITCODE
