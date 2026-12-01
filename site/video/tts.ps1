# Lit une liste JSON [{ "text": "...", "file": "..." }] et produit un fichier WAV par phrase
# avec la voix française installée dans Windows.
param([string]$JobFile, [string]$Voice = "Microsoft Hortense Desktop", [int]$Rate = 1)
Add-Type -AssemblyName System.Speech
$jobs = Get-Content -Raw -Encoding UTF8 $JobFile | ConvertFrom-Json
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
try { $synth.SelectVoice($Voice) } catch { Write-Warning "Voice '$Voice' not found, using default voice." }
$synth.Rate = $Rate
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
foreach ($job in $jobs) {
  $synth.SetOutputToWaveFile($job.file, $format)
  $synth.Speak($job.text)
}
$synth.SetOutputToNull()
$synth.Dispose()
