# Installs (or updates) the Windows scheduled task that runs the daily routine.
# Usage: powershell -ExecutionPolicy Bypass -File tache\installer.ps1 [-Heure 17:30]
param([string]$Heure = "17:30")

$TaskName = "Cuisine Astucieuse - routine quotidienne"
$SiteDir = Split-Path -Parent $PSScriptRoot
$Node = (Get-Command node -ErrorAction Stop).Source

$action = New-ScheduledTaskAction -Execute $Node -Argument "daily.js" -WorkingDirectory $SiteDir
$trigger = New-ScheduledTaskTrigger -Daily -At $Heure
# StartWhenAvailable: if the PC was off at the scheduled time, run as soon as it is back on.
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Hours 1) -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 15) -MultipleInstances IgnoreNew
# Interactive: runs in the user's session (needed for the Windows voice and the Edge browser), no password stored.
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
  -Description "Met a jour le site, fabrique la video du jour, la publie et envoie le rapport." -Force | Out-Null

$info = Get-ScheduledTask -TaskName $TaskName | Get-ScheduledTaskInfo
Write-Output "OK: task '$TaskName' installed, every day at $Heure."
Write-Output "Next run: $($info.NextRunTime)"
