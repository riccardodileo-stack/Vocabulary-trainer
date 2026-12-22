# Runs the backup every Sunday at 18:00 on this computer (Windows Task Scheduler, no
# administrator needed). If the computer is off at that time it runs at the next start.
# Once: right click > Run with PowerShell, or
#   powershell -ExecutionPolicy Bypass -File attiva-backup-settimanale.ps1
# To stop it:  Unregister-ScheduledTask -TaskName 'Echo - backup settimanale'

$ErrorActionPreference = 'Stop'
$node = (Get-Command node.exe).Source
$script = Join-Path $PSScriptRoot 'backup.mjs'

$action = New-ScheduledTaskAction -Execute $node -Argument ('"' + $script + '"') -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At 18:00
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskName 'Echo - backup settimanale' -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null

Write-Host 'Fatto: backup ogni domenica alle 18 (o alla prima accensione dopo).'
Write-Host 'Provo subito un backup...'
Start-ScheduledTask -TaskName 'Echo - backup settimanale'
Start-Sleep -Seconds 25
Get-Content (Join-Path $PSScriptRoot 'registro.txt') -Encoding UTF8 -Tail 3
