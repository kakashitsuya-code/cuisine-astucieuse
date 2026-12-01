# Removes the Windows scheduled task (the daily routine stops; nothing else is deleted).
$TaskName = "Cuisine Astucieuse - routine quotidienne"
if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  Write-Output "OK: task removed. The daily routine will no longer run."
} else {
  Write-Output "No task to remove."
}
