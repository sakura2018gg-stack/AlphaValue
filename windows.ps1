param([ValidateSet("Install","Start","Stop","Status","Remove")][string]$Action="Status")
$ErrorActionPreference="Stop"
$name="AlphaValue-Local-22"
Set-Location $PSScriptRoot
switch($Action){
 "Install" {
   $exe=(Get-Command node.exe).Source
   if([int](& $exe -p "process.versions.node.split('.')[0]") -lt 22){throw "Node.js 22+ required"}
   Get-Command curl.exe | Out-Null
   if(!(Test-Path public\index.html)){throw "Build public first"}
   $id=[System.Security.Principal.WindowsIdentity]::GetCurrent().Name
   $principal=New-ScheduledTaskPrincipal -UserId $id -LogonType Interactive -RunLevel Limited
   $task=New-ScheduledTaskAction -Execute $exe -WorkingDirectory $PSScriptRoot -Argument ('"'+(Join-Path $PSScriptRoot 'service.cjs')+'"')
   $trigger=New-ScheduledTaskTrigger -AtLogOn -User $id
   $settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 20 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
   Register-ScheduledTask -TaskName $name -Action $task -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
   Start-ScheduledTask $name
 }
 "Start" {Enable-ScheduledTask $name; Start-ScheduledTask $name}
 "Stop" {Disable-ScheduledTask $name; Stop-ScheduledTask $name}
 "Status" {Get-ScheduledTask $name; Get-ScheduledTaskInfo $name}
 "Remove" {Stop-ScheduledTask $name; Unregister-ScheduledTask $name}
}
