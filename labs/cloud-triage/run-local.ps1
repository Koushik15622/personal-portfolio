param(
  [Parameter(Mandatory)] [string] $LlamaServer,
  [Parameter(Mandatory)] [string] $SmallWeights,
  [Parameter(Mandatory)] [string] $LargeWeights,
  [int] $SmallPort = 18651,
  [int] $LargePort = 18652,
  [ValidateRange(0, 100)] [int] $Pilot = 0,
  [switch] $Resume
)

$ErrorActionPreference = 'Stop'
$server = (Resolve-Path -LiteralPath $LlamaServer).Path
$cache = (New-Item -ItemType Directory -Force (Join-Path $PSScriptRoot '../../.lab-cache')).FullName
$servers = @()

function Start-Model($weights, $port, $name) {
  $modelPath = (Resolve-Path -LiteralPath $weights).Path
  $options = @{
    FilePath = $server
    ArgumentList = @('-m', ('"' + $modelPath + '"'), '--alias', $name, '--host', '127.0.0.1', '--port', $port,
      '-c', '8192', '-np', '4', '-t', '6', '-tb', '6', '--load-mode', 'none', '--no-webui')
    RedirectStandardOutput = Join-Path $cache "$name.out.log"
    RedirectStandardError = Join-Path $cache "$name.err.log"
    WindowStyle = 'Hidden'
    PassThru = $true
  }
  Start-Process @options
}

function Wait-Model($process, $port) {
  $deadline = [DateTime]::UtcNow.AddSeconds(90)
  while ([DateTime]::UtcNow -lt $deadline) {
    if ($process.HasExited) { throw "Model server on port $port exited. Inspect its log in .lab-cache." }
    try {
      $healthResponse = Invoke-RestMethod -Uri "http://127.0.0.1:$port/health" -TimeoutSec 2
      if ($healthResponse.status -eq 'ok') { return }
    } catch { }
    Start-Sleep -Milliseconds 400
  }
  throw "Model server on port $port did not become ready."
}

try {
  $servers += Start-Model $SmallWeights $SmallPort 'qwen2.5-0.5b-instruct'
  $servers += Start-Model $LargeWeights $LargePort 'qwen2.5-3b-instruct'
  Wait-Model $servers[0] $SmallPort
  Wait-Model $servers[1] $LargePort
  $env:TRIAGE_SMALL_URL = "http://127.0.0.1:$SmallPort/v1/chat/completions"
  $env:TRIAGE_SMALL_MODEL = 'qwen2.5-0.5b-instruct'
  $env:TRIAGE_SMALL_RATES = '[0,0]'
  $env:TRIAGE_LARGE_URL = "http://127.0.0.1:$LargePort/v1/chat/completions"
  $env:TRIAGE_LARGE_MODEL = 'qwen2.5-3b-instruct'
  $env:TRIAGE_LARGE_RATES = '[0,0]'
  $env:TRIAGE_PARALLEL = '4'
  $env:TRIAGE_LLAMA_GRAMMAR = '1'
  $env:TRIAGE_PILOT = [string]$Pilot
  $env:TRIAGE_JUDGE_URL = $env:TRIAGE_LARGE_URL
  $env:TRIAGE_JUDGE_MODEL = $env:TRIAGE_LARGE_MODEL
  $env:TRIAGE_JUDGE_RATES = '[0,0]'
  $recordArgs = @((Join-Path $PSScriptRoot 'record.cjs'))
  if ($Resume) { $recordArgs += '--resume' }
  node @recordArgs
  if ($LASTEXITCODE) { throw 'Benchmark recording failed.' }
} finally {
  foreach ($process in $servers) {
    if (-not $process.HasExited) { Stop-Process -Id $process.Id }
  }
}
