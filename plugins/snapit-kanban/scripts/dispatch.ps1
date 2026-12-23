# SnapIt kanban -> SnapIt dispatcher bridge.
# Called by the DSH plugin host (via node) for two actions:
#   -Action list     : lists the harnesses SnapIt knows about (enabled ones).
#   -Action dispatch : creates a SnapIt job and launches it with the chosen
#                      harness: "dsh" (DeepSeek Harness headless) or any Hermes
#                      profile listed by Get-SnapitHarnesses.
# Results are written as UTF-8 JSON (no BOM) to -ResultFile.
param(
    [ValidateSet('list', 'dispatch')]
    [string]$Action = 'dispatch',
    [string]$RequestFile = '',
    [string]$Harness = '',
    [string]$ResultFile = '',
    [string]$SnapitHome = ''
)

$ErrorActionPreference = 'Stop'

function Write-DispatchResult {
    param($Payload)
    if (-not $ResultFile) { return }
    $json = $Payload | ConvertTo-Json -Depth 8 -Compress
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($ResultFile, $json, $utf8)
}

try {
    . (Join-Path $PSScriptRoot '..\..\..\lib\snapit-hermes.ps1')

    if ($SnapitHome -and $SnapitHome.Trim()) {
        $script:KanbanSnapitHome = $SnapitHome.Trim()
        function Get-SnapitHome {
            foreach ($d in @($script:KanbanSnapitHome,
                             (Join-Path $script:KanbanSnapitHome 'captures'),
                             (Join-Path $script:KanbanSnapitHome 'jobs'),
                             (Join-Path $script:KanbanSnapitHome 'drafts'),
                             (Join-Path $script:KanbanSnapitHome 'logs'))) {
                if (-not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null }
            }
            return $script:KanbanSnapitHome
        }
    }

    $config = Get-SnapitConfig

    if ($Action -eq 'list') {
        $items = @()
        foreach ($h in @(Get-SnapitHarnesses -Config $config)) {
            $items += [ordered]@{
                id      = [string]$h.Id
                name    = [string]$h.Name
                profile = [string]$h.Profile
            }
        }
        Write-DispatchResult ([ordered]@{ ok = $true; harnesses = @($items) })
        exit 0
    }

    $request = ''
    if ($RequestFile -and (Test-Path -LiteralPath $RequestFile)) {
        $request = [System.IO.File]::ReadAllText($RequestFile, [System.Text.Encoding]::UTF8)
    }
    if (-not $request -or -not $request.Trim()) { throw 'empty-request' }
    $request = $request.Trim()

    $wanted = 'dsh'
    if ($Harness -and $Harness.Trim()) { $wanted = $Harness.Trim() }

    $homeDir = Get-SnapitHome
    $jobsDir = Join-Path $homeDir 'jobs'
    $beforeSet = @{}
    if (Test-Path -LiteralPath $jobsDir) {
        foreach ($d in @(Get-ChildItem -LiteralPath $jobsDir -Directory -ErrorAction SilentlyContinue)) {
            $beforeSet[$d.Name] = $true
        }
    }

    $newJob = ''
    if ($wanted.ToLowerInvariant() -eq 'dsh') {
        $created = Start-DshTextExecutor -ImprovedPrompt $request -Config $config
        if ($created) { $newJob = [string]$created }
    } else {
        $candidates = @(Get-SnapitHarnesses -Config $config)
        $match = $candidates | Where-Object { ([string]$_.Id) -eq $wanted -or ([string]$_.Profile) -eq $wanted -or ([string]$_.Name) -eq $wanted } | Select-Object -First 1
        if (-not $match) { throw ("invalid-harness: " + $wanted) }
        $created = Start-HermesTextExecutor -ProfileName ([string]$match.Profile) -ImprovedPrompt $request -Config $config
        if ($created) { $newJob = 'pending' }
    }

    if (-not $newJob) { throw 'dispatch-failed' }

    if ($newJob -eq 'pending') {
        $newJob = ''
        $after = @(Get-ChildItem -LiteralPath $jobsDir -Directory -ErrorAction SilentlyContinue | Sort-Object Name)
        foreach ($d in $after) {
            if (-not $beforeSet.ContainsKey($d.Name)) { $newJob = $d.FullName }
        }
        if (-not $newJob) { throw 'dispatch-failed' }
    }

    $jobName = Split-Path -Leaf $newJob
    $state = 'queued'
    try {
        $statusPath = Join-Path $newJob 'status.json'
        if (Test-Path -LiteralPath $statusPath) {
            $st = Get-Content -LiteralPath $statusPath -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($st -and $st.state) { $state = [string]$st.state }
        }
    } catch { }

    Write-DispatchResult ([ordered]@{
        ok      = $true
        job     = $jobName
        harness = $wanted
        state   = $state
    })
    exit 0
} catch {
    $msg = [string]$_.Exception.Message
    $code = 'dispatch-failed'
    if ($msg -like 'invalid-harness*') { $code = 'invalid-harness' }
    elseif ($msg -eq 'empty-request') { $code = 'empty-request' }
    try { Write-DispatchResult ([ordered]@{ ok = $false; error = $code; detail = $msg }) } catch { }
    exit 1
}
