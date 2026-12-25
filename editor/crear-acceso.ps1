# Crea en el escritorio el acceso directo de SMA 3D Editor para esta copia del proyecto.
param([string]$Destino = [Environment]::GetFolderPath('Desktop'))
$raiz = Split-Path $PSScriptRoot -Parent
$ruta = Join-Path $Destino 'SMA 3D Editor.lnk'
$acceso = (New-Object -ComObject WScript.Shell).CreateShortcut($ruta)
$acceso.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$acceso.Arguments = '"' + (Join-Path $PSScriptRoot 'abrir.vbs') + '"'
$acceso.WorkingDirectory = $raiz
$acceso.IconLocation = (Join-Path $PSScriptRoot 'editor.ico') + ',0'
$acceso.Description = 'SMA 3D Editor, de Tiniebla Studio'
$acceso.Save()
Write-Output "Listo: $ruta"
