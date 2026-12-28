param([Parameter(Mandatory=$true)][string]$Thumbprint)
$ErrorActionPreference='Stop'
if($Thumbprint -notmatch '^[A-Fa-f0-9]{40}$'){throw 'Expected certificate thumbprint required'}
$files=@('dist/IST-Clock-v1-Windows-Setup.exe','dist/win-unpacked/IST Clock.exe')
foreach($file in $files){
  if(!(Test-Path -LiteralPath $file)){throw "Missing file: $file"}
  $sig=Get-AuthenticodeSignature -LiteralPath $file
  if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Thumbprint -ne $Thumbprint -or !$sig.TimeStamperCertificate){throw "Invalid publisher signature or timestamp: $file"}
  Write-Host "$file : valid Authenticode, matching CA certificate and timestamp"
}
$setup=$files[0]
$hash=(Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  IST-Clock-v1-Windows-Setup.exe" | Set-Content -Encoding ascii 'dist/SHA256SUMS.txt'
(Get-AuthenticodeSignature -LiteralPath $setup).SignerCertificate.Subject | Set-Content 'dist/PUBLISHER.txt'
