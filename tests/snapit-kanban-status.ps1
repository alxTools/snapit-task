# End-to-end contract for SnapIt job status tracking (jobs/<stamp>/status.json).
# Generates both runners with a stub hermes.cmd, executes them, and checks the
# state transitions the DSH kanban plugin relies on.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$gluePath = Join-Path $root 'lib\snapit-hermes.ps1'
. $gluePath

$testRoot = Join-Path $env:TEMP ('snapit-status-test-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $testRoot | Out-Null
$script:jobIndex = 0

function New-SnapitJob {
    param([string]$ImagePath)
    $script:jobIndex++
    $path = Join-Path $testRoot ('job' + $script:jobIndex)
    New-Item -ItemType Directory -Path $path | Out-Null
    return $path
}

function Get-HermesExe {
    return (Join-Path $testRoot 'hermes-stub.cmd')
}

function Start-Process {
    param($FilePath, $ArgumentList, $WorkingDirectory)
    return [pscustomobject]@{ Id = 0 }
}

function Get-HermesProfiles {
    return @([pscustomobject]@{ Name = 'spotifycanvas'; Emoji = ''; Description = 'test profile'; IsDefault = $false; Home = $testRoot })
}

function Write-SnapitLog {
    param([string]$Message)
}

function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) { throw $Message }
}

function Read-JsonFile {
    param([string]$Path)
    return (Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json)
}

$hermesStub = @'
@echo off
echo hermes --resume test-session-123
if exist "%SNAPIT_JOB%\fail.flag" exit /b 3
exit /b 0
'@
Set-Content -LiteralPath (Join-Path $testRoot 'hermes-stub.cmd') -Value $hermesStub -Encoding ASCII

try {
    $cfg = @{
        terminalHost        = 'none'
        executorAutoApprove = $true
        executorAutoResume  = $true
        executorWindow      = $true
        executorWorkdir     = 'home'
    }

    Assert-True (Start-HermesExecutor -ProfileName 'spotifycanvas' -ImagePath (Join-Path $root 'README.md') -ImprovedPrompt 'status probe' -Config $cfg) 'image executor generation failed'
    Assert-True (Start-HermesTextExecutor -ProfileName 'spotifycanvas' -ImprovedPrompt 'status probe' -Config $cfg) 'voice executor generation failed'

    $jobs = @(
        @{ dir = 'job1'; runner = 'run-agent.ps1'; label = 'capture' },
        @{ dir = 'job2'; runner = 'run-voice-agent.ps1'; label = 'voice' }
    )

    foreach ($j in $jobs) {
        $jobDir = Join-Path $testRoot $j.dir
        $statusPath = Join-Path $jobDir 'status.json'
        Assert-True (Test-Path -LiteralPath $statusPath) ("$($j.label): queued status.json was not written")
        $queued = Read-JsonFile $statusPath
        Assert-True ($queued.state -eq 'queued') ("$($j.label): expected queued, got " + $queued.state)
        Assert-True ($queued.profile -eq 'spotifycanvas') ("$($j.label): profile missing in queued status")

        $runner = Join-Path $jobDir $j.runner
        $tokens = $null
        $parseErrors = $null
        [void][System.Management.Automation.Language.Parser]::ParseFile($runner, [ref]$tokens, [ref]$parseErrors)
        Assert-True ($parseErrors.Count -eq 0) ("$($j.label): runner parse errors: " + (($parseErrors | ForEach-Object Message) -join '; '))
        $body = Get-Content -LiteralPath $runner -Raw -Encoding UTF8
        Assert-True ($body -match "Set-JobStatus 'running'") ("$($j.label): runner lacks running transition")
        Assert-True ($body -match "Set-JobStatus 'done'") ("$($j.label): runner lacks done transition")
        Assert-True ($body -match "Set-JobStatus 'error'") ("$($j.label): runner lacks error transition")
        Assert-True ($body -match 'status\.json') ("$($j.label): runner does not point to status.json")
    }

    # Image runner: a clean hermes exit marks the job done and keeps the session id.
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $testRoot 'job1\run-agent.ps1') | Out-Null
    $done = Read-JsonFile (Join-Path $testRoot 'job1\status.json')
    Assert-True ($done.state -eq 'done') ('capture: expected done, got ' + $done.state)
    Assert-True ($done.exitCode -eq 0) ('capture: expected exitCode 0, got ' + $done.exitCode)
    Assert-True ($done.sessionId -eq 'test-session-123') ('capture: session id was not recorded: ' + $done.sessionId)
    Assert-True ($done.pid -gt 0) 'capture: runner pid was not recorded'
    Assert-True ($done.startedAt -and $done.finishedAt -and $done.updatedAt) 'capture: timestamps missing'

    # Voice runner: hermes exiting non-zero marks the job as error with that code.
    New-Item -ItemType File -Path (Join-Path $testRoot 'job2\fail.flag') | Out-Null
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $testRoot 'job2\run-voice-agent.ps1') | Out-Null
    $failed = Read-JsonFile (Join-Path $testRoot 'job2\status.json')
    Assert-True ($failed.state -eq 'error') ('voice: expected error, got ' + $failed.state)
    Assert-True ($failed.exitCode -eq 3) ('voice: expected exitCode 3, got ' + $failed.exitCode)
    Assert-True ($failed.profile -eq 'spotifycanvas') 'voice: profile missing after run'
    Assert-True ([bool]$failed.finishedAt) 'voice: finishedAt missing after failure'

    Write-Output 'PASS: runner status tracking (queued -> running -> done / error) verified for capture and voice'
} finally {
    Remove-Item -LiteralPath $testRoot -Recurse -Force -ErrorAction SilentlyContinue
}
