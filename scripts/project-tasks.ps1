$taskSections = [ordered]@{
    'next-milestones' = @{ Heading = 'Next milestones'; Label = 'Nächste Schritte' }
    'backlog' = @{ Heading = 'Backlog'; Label = 'Backlog' }
}
$taskPattern = [regex]'(?m)^- \[(?<state>[ xX])\] (?<text>[^\r\n]+)'

function Get-ProjectTaskSection([string]$Markdown, [string]$Section) {
    $heading = [regex]::Escape($taskSections[$Section].Heading)
    [regex]::Match($Markdown, "(?ms)^## $heading\r?\n(?<body>.*?)(?=^#{1,2} |\z)")
}

function Get-ProjectTaskRevision([string]$Markdown) {
    [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($Markdown)))
}

function Update-ProjectTasks([string]$Markdown, [string]$Section, [string]$Action, [string]$Value) {
    $match = Get-ProjectTaskSection $Markdown $Section
    if (!$match.Success) { throw [ArgumentException]::new('Der Aufgabenbereich fehlt in codex/README.md.') }
    $body = $match.Groups['body']
    if ($Action -eq 'add') {
        $text = $Value.Trim()
        if (!$text -or $text.Length -gt 300 -or $text -match '\p{Cc}') {
            throw [ArgumentException]::new('Gib eine Zeile mit 1 bis 300 Zeichen ein.')
        }
        $text = $text.Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;')
        $newline = if ($Markdown.Contains("`r`n")) { "`r`n" } else { "`n" }
        $content = $body.Value.TrimEnd("`r", "`n")
        $updated = if ($content) { $content + $newline } else { $newline }
        $updated += "- [ ] $text" + $newline + $newline
        return $Markdown.Remove($body.Index, $body.Length).Insert($body.Index, $updated)
    }

    $position = 0
    $tasks = $taskPattern.Matches($body.Value)
    if ($Action -ne 'toggle' -or ![int]::TryParse($Value, [ref]$position) -or
        $position -lt 0 -or $position -ge $tasks.Count) {
        throw [ArgumentException]::new('Die Aufgabe konnte nicht gefunden werden.')
    }
    $state = $tasks[$position].Groups['state']
    $newState = if ($state.Value -eq ' ') { 'x' } else { ' ' }
    $Markdown.Remove($body.Index + $state.Index, 1).Insert($body.Index + $state.Index, $newState)
}
