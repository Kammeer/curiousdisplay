#requires -Version 7.0
param([switch]$AsHtml, [switch]$Interactive)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'project-tasks.ps1')

$documents = @(
    @{ Path = 'codex/README.md'; Id = 'status'; Label = 'Projektstatus' }
    @{ Path = 'README.md'; Id = 'readme'; Label = 'Projekt-README' }
    @{ Path = 'codex/LEARNINGS.md'; Id = 'checks'; Label = 'Tests und Erkenntnisse' }
    @{ Path = 'CHANGELOG.md'; Id = 'changelog'; Label = 'Changelog' }
    @{ Path = 'codex/PUBLISHING.md'; Id = 'publishing'; Label = 'Veröffentlichung' }
    @{ Path = 'AGENTS.md'; Id = 'agents'; Label = 'Agent-Anweisungen' }
)

$documentIds = @{}
foreach ($document in $documents) {
    $documentIds[$document.Path] = $document.Id
}

$sections = foreach ($document in $documents) {
    $file = Join-Path $root $document.Path
    $markdown = [Text.Encoding]::UTF8.GetString([IO.File]::ReadAllBytes($file))
    $taskEditor = ''
    if ($Interactive -and $document.Id -eq 'status') {
        $revision = Get-ProjectTaskRevision $markdown
        $options = foreach ($section in $taskSections.Keys) {
            '<option value="{0}">{1}</option>' -f $section, $taskSections[$section].Label
        }
        $markdownWithoutTasks = $markdown
        $taskLists = foreach ($section in $taskSections.Keys) {
            $match = Get-ProjectTaskSection $markdown $section
            $tasks = $taskPattern.Matches($match.Groups['body'].Value)
            if ($match.Success) {
                $sectionInDocument = Get-ProjectTaskSection $markdownWithoutTasks $section
                $markdownWithoutTasks = $markdownWithoutTasks.Remove($sectionInDocument.Index, $sectionInDocument.Length)
            }
            $items = for ($index = 0; $index -lt $tasks.Count; $index++) {
                $task = $tasks[$index]
                $taskText = [Net.WebUtility]::HtmlEncode([Net.WebUtility]::HtmlDecode($task.Groups['text'].Value))
                $done = $task.Groups['state'].Value -ne ' '
                $action = if ($done) { 'Wieder öffnen' } else { 'Erledigen' }
                $state = if ($done) { 'done' } else { 'open' }
                @"
<li class="task $state">
    <span>$taskText</span>
    <form method="post" action="/todos">
        <input type="hidden" name="section" value="$section">
        <input type="hidden" name="revision" value="$revision">
        <input type="hidden" name="index" value="$index">
        <button type="submit" name="action" value="toggle" aria-label="${action}: $taskText">$action</button>
    </form>
</li>
"@
            }
            $content = if ($items) { '<ul class="tasks">' + ($items -join "`n") + '</ul>' } else { '<p>Keine Aufgaben.</p>' }
            '<section id="status-{0}"><h2>{1}</h2>{2}</section>' -f $section, $taskSections[$section].Label, $content
        }
        $markdown = $markdownWithoutTasks
        $taskEditor = @"
<article id="aufgaben">
    <h2>To-do hinzufügen</h2>
    <form class="add-task" method="post" action="/todos">
        <label>Aufgabe <input name="text" required maxlength="300"></label>
        <label>Bereich <select name="section">$($options -join '')</select></label>
        <input type="hidden" name="revision" value="$revision">
        <button type="submit" name="action" value="add">Hinzufügen</button>
    </form>
    $($taskLists -join "`n")
</article>
"@
    }
    $html = (ConvertFrom-Markdown -InputObject $markdown.TrimStart([char]0xFEFF)).Html
    $html = [regex]::Replace($html, '<h([1-6]) id="([^"]+)"', {
        param($match)
        '<h{0} id="{1}-{2}"' -f $match.Groups[1].Value, $document.Id, $match.Groups[2].Value
    })
    $html = [regex]::Replace($html, 'href="([^"]+)"', {
        param($match)
        $href = [System.Net.WebUtility]::HtmlDecode($match.Groups[1].Value)
        if ($href -match '^(?:https?://|mailto:)') {
            return $match.Value
        }
        if ($href -match '^(?:[a-z][a-z\d+.-]*:|[/\\])') {
            return 'href="#"'
        }

        $path, $fragment = $href -split '#', 2
        $relativePath = $document.Path
        if ($path) {
            $target = [IO.Path]::GetFullPath([Uri]::UnescapeDataString($path), (Split-Path -Parent $file))
            $relativePath = [IO.Path]::GetRelativePath($root, $target).Replace('\', '/')
        }
        if ($documentIds.ContainsKey($relativePath)) {
            $href = '#' + $documentIds[$relativePath]
            if ($fragment) { $href += '-' + $fragment }
        } else {
            $href = ($relativePath.Split('/') | ForEach-Object { [Uri]::EscapeDataString($_) }) -join '/'
            if ($fragment) { $href += '#' + $fragment }
        }
        'href="{0}"' -f [System.Net.WebUtility]::HtmlEncode($href)
    })

    $source = '<a class="source" href="{0}">{0}</a>' -f $document.Path
    if ($document.Id -eq 'status') {
        '{3}<article id="{0}" lang="en">{1}{2}</article>' -f $document.Id, $source, $html, $taskEditor
    } else {
        '<details><summary>{1}</summary><article id="{0}" lang="en">{2}{3}</article></details>' -f
            $document.Id, $document.Label, $source, $html
    }
}
$documentLinks = foreach ($document in $documents | Select-Object -Skip 1) {
    '<a href="#{0}">{1}</a>' -f $document.Id, $document.Label
}

$formPolicy = if ($Interactive) { "'self'" } else { "'none'" }
$editorLink = if ($Interactive) { '<a href="#aufgaben">To-do hinzufügen</a>' } else { '' }
$page = @"
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action $formPolicy">
<title>CuriousDisplay · Projektübersicht</title>
<style>
    :root {
        color-scheme: dark;
        color: #f0eeea;
        background: #151518;
        font: 16px/1.6 system-ui, sans-serif;
    }
    body { max-width: 76rem; margin: auto; padding: 2rem clamp(1rem, 3vw, 3rem); }
    header { padding-bottom: 1.25rem; border-bottom: 1px solid #47454a; }
    header p { margin: 0; color: #eab75d; font-weight: 650; }
    header h1 { margin: 0; font-size: clamp(2rem, 6vw, 3.5rem); line-height: 1.2; }
    .layout { display: grid; grid-template-columns: 13rem minmax(0, 1fr); gap: 2rem; margin-top: 1.5rem; }
    nav { align-self: start; position: sticky; top: 1rem; }
    nav a { display: block; padding: .35rem 0; }
    nav p { margin: 1.5rem 0 .25rem; color: #cfccd1; font-weight: 650; }
    a { color: #ffd28b; text-underline-offset: .2em; }
    :focus-visible { outline: 2px solid #ffd28b; outline-offset: 3px; }
    main { min-width: 0; }
    article, details { background: #202024; border: 1px solid #47454a; border-radius: .75rem; }
    article { padding: clamp(1rem, 3vw, 2rem); overflow-wrap: anywhere; }
    article h1 { font-size: 1.6rem; margin: .25rem 0; }
    article h2 { margin: 1.7rem 0 .7rem; font-size: 1.25rem; }
    article h3 { margin-bottom: .5rem; }
    :target { scroll-margin-top: 1rem; }
    article :target { text-decoration: underline; text-decoration-color: #eab75d; text-underline-offset: .25em; }
    article li + li { margin-top: .5rem; }
    .contains-task-list { padding-left: 1.45rem; }
    .task-list-item { list-style: none; position: relative; }
    .task-list-item input { position: absolute; left: -1.5rem; top: .25rem; accent-color: #eab75d; }
    .source { font: .85rem ui-monospace, monospace; }
    #aufgaben { margin-bottom: 1rem; }
    #aufgaben > h2 { margin-top: 0; }
    .add-task, .task { display: flex; flex-wrap: wrap; align-items: end; gap: .75rem; }
    .add-task label { display: flex; flex-direction: column; font-size: .9rem; }
    .add-task label:first-child { flex: 1 1 15rem; min-width: 0; }
    .add-task input, select, button {
        padding: .5rem .7rem; border: 1px solid #6b666e; border-radius: .4rem;
        background: #151518; color: inherit; font: inherit;
    }
    button { cursor: pointer; color: #ffd28b; }
    .tasks { list-style: none; padding: 0; }
    .task { align-items: center; justify-content: space-between; padding: .6rem 0; border-top: 1px solid #47454a; }
    .task span { flex: 1 1 16rem; }
    .task.done span { color: #cfccd1; text-decoration: line-through; }
    pre { padding: .8rem 1rem; overflow-x: auto; border-radius: .4rem; background: #151518; }
    code { color: #f7d8a8; font-family: ui-monospace, monospace; }
    details { margin-top: .7rem; }
    details article { border: 0; border-top: 1px solid #47454a; border-radius: 0; }
    summary { padding: .85rem 1rem; cursor: pointer; font-weight: 650; }
    @media (max-width: 700px) {
        .layout { grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
        nav { position: static; }
    }
</style>
</head>
<body>
<header>
    <p>CuriousDisplay</p>
    <h1>Projektübersicht</h1>
</header>
<div class="layout">
    <nav aria-label="Projektübersicht">
        $editorLink
        <a href="#status-next-milestones">Nächste Schritte</a>
        <a href="#status-backlog">Backlog</a>
        <a href="#status-implemented">Umgesetzt</a>
        <a href="#status-windows-tray-and-in-game-overlay-checks">PoE-Tests</a>
        <p>Dokumentation</p>
        $($documentLinks -join "`n        ")
    </nav>
    <main>
        $($sections -join "`n        ")
    </main>
</div>
</body>
</html>
"@

if ($AsHtml) { return $page }

$output = Join-Path $root 'project-status.html'
Set-Content -LiteralPath $output -Value $page -Encoding utf8
Write-Output $output
