#requires -Version 5.1
[CmdletBinding(DefaultParameterSetName = 'Image')]
param(
    [Parameter(Mandatory, ParameterSetName = 'Image')][string]$ImagePath,
    [Parameter(Mandatory, ParameterSetName = 'Stdin')][switch]$FromStdin,
    [Parameter(ParameterSetName = 'Image')]
    [Parameter(ParameterSetName = 'Stdin')][string]$Language,
    [Parameter(ParameterSetName = 'Image')]
    [Parameter(ParameterSetName = 'Stdin')][switch]$Layout,
    [Parameter(Mandatory, ParameterSetName = 'Languages')][switch]$ListLanguages
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$engineType = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
if ($ListLanguages) {
    $engineType::AvailableRecognizerLanguages | ForEach-Object LanguageTag
    return
}

$engine = if ($Language) {
    $engineType::TryCreateFromLanguage([Windows.Globalization.Language, Windows.Foundation, ContentType = WindowsRuntime]::new($Language))
} else {
    $engineType::TryCreateFromUserProfileLanguages()
}
if (!$engine) {
    throw 'No matching OCR language is installed. Run this script with -ListLanguages to see available choices.'
}

# Windows PowerShell projects WinRT async operations through the .NET Framework AsTask adapter.
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and
    $_.GetParameters().Length -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1

function Wait-WinRt($Operation, [type]$ResultType) {
    $task = $asTask.MakeGenericMethod($ResultType).Invoke($null, @($Operation))
    $task.GetAwaiter().GetResult()
}

$fileType = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$streamType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$decoderType = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
$bitmapType = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
$resultType = [Windows.Media.Ocr.OcrResult, Windows.Foundation, ContentType = WindowsRuntime]
$memory = $null
$stream = $null
try {
    if ($FromStdin) {
        $memory = [IO.MemoryStream]::new()
        [Console]::OpenStandardInput().CopyTo($memory)
        $memory.Position = 0
        $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($memory)
    } else {
        $image = Get-Item -LiteralPath $ImagePath
        if ($image.PSIsContainer) { throw 'Choose an image file.' }
        $file = Wait-WinRt ($fileType::GetFileFromPathAsync($image.FullName)) $fileType
        $stream = Wait-WinRt ($file.OpenReadAsync()) $streamType
    }
    $decoder = Wait-WinRt ($decoderType::CreateAsync($stream)) $decoderType
    $scale = [Math]::Min(1.0, $engineType::MaxImageDimension / [Math]::Max($decoder.PixelWidth, $decoder.PixelHeight))
    $transform = [Windows.Graphics.Imaging.BitmapTransform, Windows.Graphics.Imaging, ContentType = WindowsRuntime]::new()
    $transform.ScaledWidth = [Math]::Max(1, [Math]::Floor($decoder.PixelWidth * $scale))
    $transform.ScaledHeight = [Math]::Max(1, [Math]::Floor($decoder.PixelHeight * $scale))
    $bitmap = Wait-WinRt ($decoder.GetSoftwareBitmapAsync('Bgra8', 'Ignore', $transform, 'IgnoreExifOrientation', 'DoNotColorManage')) $bitmapType
    try {
        $result = Wait-WinRt ($engine.RecognizeAsync($bitmap)) $resultType
        if ($Layout) {
            $words = foreach ($line in $result.Lines) {
                foreach ($word in $line.Words) {
                    $rect = $word.BoundingRect
                    @{ text = $word.Text; x = $rect.X; y = $rect.Y; width = $rect.Width; height = $rect.Height }
                }
            }
            @{ width = $bitmap.PixelWidth; height = $bitmap.PixelHeight; words = @($words | Where-Object { $_ }) } |
                ConvertTo-Json -Compress -Depth 4
            return
        }
        $lines = @($result.Lines | ForEach-Object Text | Where-Object { $_ -and $_.Trim() })
        if ($lines.Count -eq 0) {
            Write-Output 'No text recognized.'
        } else {
            $lines
        }
    } finally {
        $bitmap.Dispose()
    }
} finally {
    if ($stream) { $stream.Dispose() }
    if ($memory) { $memory.Dispose() }
}
