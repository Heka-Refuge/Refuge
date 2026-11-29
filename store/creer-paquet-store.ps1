# =====================================================================
#   Refuge — fabriquer le paquet pour le Microsoft Store (Refuge.msix)
# =====================================================================
# Utilisation (dans PowerShell, depuis Documents\Refuge) :
#   .\store\creer-paquet-store.ps1           -> fabrique store\sortie\Refuge-<version>.msix à envoyer au Store
#   .\store\creer-paquet-store.ps1 -Tester   -> installe Refuge « comme s'il venait du Store » sur ce PC, pour essayer
#                                               (il faut d'abord activer le « Mode développeur » dans les paramètres Windows)
param([switch]$Tester)

$ErrorActionPreference = "Stop"
$store  = $PSScriptRoot
$racine = Split-Path -Parent $store
$sortie = Join-Path $store "sortie"
$paquet = Join-Path $sortie "paquet"

function Dire($texte) { Write-Host "  $texte" -ForegroundColor DarkYellow }

# 1. L'identité donnée par Partner Center
$identite = Get-Content (Join-Path $store "identite.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$aRemplir = ($identite.Nom -eq "A_REMPLIR") -or ($identite.Editeur -eq "A_REMPLIR") -or ($identite.NomAffiche -eq "A_REMPLIR")
if ($aRemplir -and -not $Tester) {
  throw "Remplis d'abord store\identite.json avec les trois valeurs de Partner Center (voir le guide)."
}
if ($aRemplir) {
  # Pour un simple essai sur ce PC, une identité provisoire suffit.
  $identite = [pscustomobject]@{ Nom = "Refuge.Essai"; Editeur = "CN=Refuge Essai"; NomAffiche = "Refuge (essai)" }
}

# 2. La version, lue dans la configuration de l'app (1.0.0 -> 1.0.0.0, le Store veut quatre nombres finissant par 0)
$conf = Get-Content (Join-Path $racine "src-tauri\tauri.conf.json") -Raw -Encoding UTF8 | ConvertFrom-Json
$version = "$($conf.version).0"
Dire "Refuge $version"

# 3. Compiler Refuge en version finale (sans installeur : le Store s'en charge)
Dire "Compilation de Refuge (quelques minutes la première fois)…"
Push-Location $racine
try { npm run tauri build -- --no-bundle; if ($LASTEXITCODE -ne 0) { throw "La compilation a échoué." } }
finally { Pop-Location }
$exe = Join-Path $racine "src-tauri\target\release\refuge.exe"
if (-not (Test-Path $exe)) { throw "refuge.exe introuvable après la compilation." }

# 4. Préparer le contenu du paquet
if (Test-Path $sortie) { Remove-Item $sortie -Recurse -Force }
New-Item -ItemType Directory -Path $paquet | Out-Null
Copy-Item $exe $paquet
Copy-Item (Join-Path $store "Assets") (Join-Path $paquet "Assets") -Recurse
$manifeste = Get-Content (Join-Path $store "AppxManifest.xml") -Raw -Encoding UTF8
$manifeste = $manifeste.Replace("__NOM__", $identite.Nom).Replace("__EDITEUR__", $identite.Editeur).Replace("__NOM_AFFICHE__", $identite.NomAffiche).Replace("__VERSION__", $version)
[System.IO.File]::WriteAllText((Join-Path $paquet "AppxManifest.xml"), $manifeste, (New-Object System.Text.UTF8Encoding $false))

# 5. Trouver les outils de Windows (installés avec le « Windows SDK »)
$kits = Join-Path ${env:ProgramFiles(x86)} "Windows Kits\10\bin"
$makeappx = Get-ChildItem $kits -Recurse -Filter makeappx.exe -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match "\\x64\\" } | Sort-Object FullName | Select-Object -Last 1
$makepri  = Get-ChildItem $kits -Recurse -Filter makepri.exe  -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match "\\x64\\" } | Sort-Object FullName | Select-Object -Last 1
if (-not $makeappx -or -not $makepri) {
  throw "Les outils du Windows SDK sont introuvables. Installe-les une fois avec : winget install Microsoft.WindowsSDK.10.0.26100 (puis relance ce script)."
}

# 6. Les icônes en plusieurs tailles (barre des tâches nette)
Dire "Préparation des icônes…"
$config = Join-Path $sortie "priconfig.xml"
& $makepri.FullName createconfig /cf $config /dq fr-FR /pv 10.0.0 /o | Out-Null
& $makepri.FullName new /pr $paquet /cf $config /of (Join-Path $paquet "resources.pri") /o | Out-Null
if ($LASTEXITCODE -ne 0) { throw "makepri a échoué." }

# 7. Essai sur ce PC, ou fabrication du paquet pour le Store
if ($Tester) {
  Dire "Installation d'essai (Mode développeur requis)…"
  Get-AppxPackage -Name $identite.Nom | Remove-AppxPackage -ErrorAction SilentlyContinue
  Add-AppxPackage -Register (Join-Path $paquet "AppxManifest.xml")
  Dire "C'est installé : cherche « Refuge » dans le menu Démarrer."
  Dire "Pour l'enlever ensuite : Paramètres > Applications, comme une app du Store."
} else {
  $fichier = Join-Path $sortie "Refuge-$version.msix"
  & $makeappx.FullName pack /d $paquet /p $fichier /o | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "makeappx a échoué." }
  Dire "Paquet prêt : $fichier"
  Dire "C'est ce fichier qu'on envoie dans Partner Center (rubrique Paquets)."
}
