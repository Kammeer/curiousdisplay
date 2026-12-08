#requires -Version 7.0
param([ValidateRange(1024, 65535)][int]$Port = 43170, [switch]$Open)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'project-tasks.ps1')
$buildScript = Join-Path $PSScriptRoot 'build-project-status.ps1'
$markdownPath = Join-Path $root 'codex/README.md'
$origin = "http://127.0.0.1:$Port"
$sources = @(
    '/README.md', '/AGENTS.md', '/CHANGELOG.md', '/LICENSE',
    '/codex/README.md', '/codex/LEARNINGS.md', '/codex/PUBLISHING.md',
    '/src/styles.css', '/.github/workflows/ci.yml', '/data/curio-mods.en.json'
)

function Send-Text($Response, [int]$Status, [string]$Text, [string]$Type = 'text/plain') {
    $Response.StatusCode = $Status
    $Response.ContentType = "$Type; charset=utf-8"
    $bytes = [Text.Encoding]::UTF8.GetBytes($Text)
    $Response.ContentLength64 = $bytes.Length
    $Response.OutputStream.Write($bytes, 0, $bytes.Length)
}

function Save-Task($Request, $Response) {
    if ($Request.Headers['Origin'] -cne $origin) {
        Send-Text $Response 403 'Aufgaben können über die lokale Projektübersicht bearbeitet werden.'
        return
    }
    if ($Request.ContentType -notmatch '^application/x-www-form-urlencoded(?:;|$)' -or
        $Request.ContentLength64 -lt 1 -or $Request.ContentLength64 -gt 8192) {
        Send-Text $Response 400 'Die Formulardaten sind ungültig.'
        return
    }
    $reader = [IO.StreamReader]::new($Request.InputStream, [Text.Encoding]::UTF8)
    try { $fields = [Web.HttpUtility]::ParseQueryString($reader.ReadToEnd()) } finally { $reader.Dispose() }
    $section = $fields['section']
    if (!$section -or !$taskSections.Contains($section)) {
        Send-Text $Response 400 'Ungültiger Aufgabenbereich.'
        return
    }
    $markdown = [Text.Encoding]::UTF8.GetString([IO.File]::ReadAllBytes($markdownPath))
    if ($fields['revision'] -cne (Get-ProjectTaskRevision $markdown)) {
        Send-Text $Response 409 'Die Projektnotizen wurden geändert. Lade die Übersicht neu und wiederhole die Änderung.'
        return
    }
    $action = $fields['action']
    $value = if ($action -eq 'add') { $fields['text'] } else { $fields['index'] }
    try {
        $updated = Update-ProjectTasks $markdown $section $action $value
    } catch [ArgumentException] {
        Send-Text $Response 400 $_.Exception.Message
        return
    }

    $temporary = "$markdownPath.$([Guid]::NewGuid().ToString('N')).tmp"
    try {
        [IO.File]::WriteAllText($temporary, $updated)
        $current = [Text.Encoding]::UTF8.GetString([IO.File]::ReadAllBytes($markdownPath))
        if ($current -cne $markdown) {
            Send-Text $Response 409 'Die Projektnotizen wurden geändert. Lade die Übersicht neu und wiederhole die Änderung.'
            return
        }
        [IO.File]::Move($temporary, $markdownPath, $true)
    } finally {
        [IO.File]::Delete($temporary)
    }
    $Response.StatusCode = 303
    $Response.Headers['Location'] = "/#status-$section"
}

$listener = [Net.HttpListener]::new()
$listener.Prefixes.Add("$origin/")
try {
    $listener.Start()
    Write-Host "CuriousDisplay-Projektübersicht: $origin/"
    if ($Open) { Start-Process "$origin/" }
    while ($listener.IsListening) {
        # A timed wait lets PowerShell react to Ctrl+C while idle.
        $pending = $listener.GetContextAsync()
        while (!$pending.IsCompleted) { [void]$pending.Wait(250) }
        $context = $pending.GetAwaiter().GetResult()
        $request = $context.Request
        $response = $context.Response
        try {
            $response.Headers['Cache-Control'] = 'no-store'
            $response.Headers['X-Content-Type-Options'] = 'nosniff'
            $response.Headers['X-Frame-Options'] = 'DENY'
            $path = $request.Url.AbsolutePath
            if ($request.HttpMethod -eq 'GET' -and $path -eq '/') {
                Send-Text $response 200 (& $buildScript -AsHtml -Interactive) 'text/html'
            } elseif ($request.HttpMethod -eq 'GET' -and $path -cin $sources) {
                Send-Text $response 200 ([IO.File]::ReadAllText((Join-Path $root $path.TrimStart('/'))))
            } elseif ($request.HttpMethod -eq 'POST' -and $path -eq '/todos') {
                Save-Task $request $response
            } else {
                Send-Text $response 404 'Diese Seite wurde nicht gefunden.'
            }
        } catch {
            Write-Warning $_.Exception.Message
            Send-Text $response 500 'Die Anfrage konnte nicht abgeschlossen werden.'
        } finally {
            $response.Close()
        }
    }
} finally {
    $listener.Close()
}
