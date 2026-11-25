# Prueba una clave SMTP de Brevo mandando un correo de prueba, sin enseñar la clave en pantalla.
# Uso (en PowerShell, desde G:\Jauria):  .\scripts\probar-smtp.ps1
# Pide la clave (no se ve al pegarla) y el correo al que mandar la prueba. No guarda nada.

$usuario = "c51545001@smtp-brevo.com"
$remitente = "no-responder@jauria.club"

$segura = Read-Host "Pega la clave SMTP de Brevo (no se vera) y pulsa Intro" -AsSecureString
$destino = Read-Host "Correo al que mandar la prueba"
$clave = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($segura))
$clave = $clave.Trim()
Write-Host ("La clave tiene {0} caracteres y empieza por '{1}'." -f $clave.Length, $clave.Substring(0, [Math]::Min(9, $clave.Length)))

$cliente = New-Object System.Net.Mail.SmtpClient("smtp-relay.brevo.com", 587)
$cliente.EnableSsl = $true
$cliente.Credentials = New-Object System.Net.NetworkCredential($usuario, $clave)
try {
  $cliente.Send($remitente, $destino, "Prueba de correo de Jauria", "Si te llega este correo, la clave SMTP de Brevo funciona.")
  Write-Host "BIEN: Brevo ha aceptado la clave y el correo ha salido." -ForegroundColor Green
} catch {
  Write-Host ("FALLA: " + $_.Exception.InnerException.Message + " " + $_.Exception.Message) -ForegroundColor Red
} finally {
  $clave = $null
}
