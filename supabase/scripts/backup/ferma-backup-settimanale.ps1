# Stops the weekly backup on this computer: removes the job made by attiva-backup-settimanale.ps1.
# The copies already saved stay in the folder "copie".
# Right click > Run with PowerShell, or
#   powershell -ExecutionPolicy Bypass -File ferma-backup-settimanale.ps1
# To start it again: attiva-backup-settimanale.ps1

$ErrorActionPreference = 'Stop'
$name = 'Echo - backup settimanale'

if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
  Stop-ScheduledTask -TaskName $name
  Unregister-ScheduledTask -TaskName $name -Confirm:$false
  Write-Host 'Fatto: il backup settimanale su questo computer si ferma qui.'
  Write-Host 'Le copie salvate restano in "copie". Per riattivarlo: attiva-backup-settimanale.ps1'
} else {
  Write-Host 'Il backup settimanale non era attivo su questo computer.'
}
Read-Host 'Premi Invio per chiudere'
