<#
.SYNOPSIS
  Bootstrap a new client website from the agency-starter GitHub template.
.EXAMPLE
  .\scripts\new-client.ps1 -ClientSlug "boulangerie-dupont" -SiteName "Boulangerie Dupont"
#>

param(
  [Parameter(Mandatory = $true)]
  [string]$ClientSlug,

  [Parameter(Mandatory = $false)]
  [string]$SiteName = $ClientSlug,

  [Parameter(Mandatory = $false)]
  [string]$TemplateRepo = "orgoloth27/agency-starter",

  [Parameter(Mandatory = $false)]
  [string]$ParentDir = (Split-Path -Parent (Get-Location))
)

$ErrorActionPreference = "Stop"

# Ensure GitHub Desktop's bundled git and GitHub CLI are on PATH on Windows
$env:PATH = "$env:LOCALAPPDATA\GitHubDesktop\app-3.6.6\resources\app\git\cmd;C:\Program Files\GitHub CLI;" + $env:PATH

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  Write-Error "GitHub CLI (gh) introuvable. Installe-le ou vérifie ton PATH."
}

$targetDir = Join-Path $ParentDir $ClientSlug
if (Test-Path $targetDir) {
  Write-Error "Le dossier $targetDir existe déjà."
}

Write-Host "`n[1/4] Création du dépôt privé '$ClientSlug' depuis '$TemplateRepo'..." -ForegroundColor Cyan
Set-Location $ParentDir
gh repo create $ClientSlug --template $TemplateRepo --private --clone
Set-Location $targetDir

Write-Host "`n[2/4] Configuration de .env.local (laisse vide pour remplir plus tard)..." -ForegroundColor Cyan
$supabaseUrl = Read-Host "NEXT_PUBLIC_SUPABASE_URL"
$supabaseAnon = Read-Host "NEXT_PUBLIC_SUPABASE_ANON_KEY"
$supabaseService = Read-Host "SUPABASE_SERVICE_ROLE_KEY"
$resendKey = Read-Host "RESEND_API_KEY"
$adminEmail = Read-Host "ADMIN_CONTACT_EMAIL (destinataire du formulaire /contact)"

$envContent = @"
NEXT_PUBLIC_SUPABASE_URL=$supabaseUrl
NEXT_PUBLIC_SUPABASE_ANON_KEY=$supabaseAnon
SUPABASE_SERVICE_ROLE_KEY=$supabaseService
RESEND_API_KEY=$resendKey
ADMIN_CONTACT_EMAIL=$adminEmail
"@
Set-Content -Path (Join-Path $targetDir ".env.local") -Value $envContent -Encoding UTF8

Write-Host "`n[3/4] Installation des dépendances npm..." -ForegroundColor Cyan
npm install

Write-Host "`n[4/4] Vérification automatique (typecheck, lint, security, build)..." -ForegroundColor Cyan
npm run check:all

Write-Host "`nProjet '$SiteName' prêt dans : $targetDir" -ForegroundColor Green
Write-Host "Prochaines étapes :"
Write-Host "  1. Appliquer les migrations SQL dans le projet Supabase du client."
Write-Host "  2. Connecter le dépôt GitHub sur Vercel et renseigner les 5 variables d'environnement."
Write-Host "  3. Promouvoir le compte admin du client : UPDATE public.profiles SET role = 'admin' WHERE email = '...';"
