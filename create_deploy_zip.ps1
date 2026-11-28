$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$staging = "deploy_staging"
if (Test-Path $staging) { Remove-Item -Recurse -Force $staging }
if (Test-Path "gf-ims-deploy.zip") { Remove-Item -Force "gf-ims-deploy.zip" }

New-Item -ItemType Directory -Path $staging | Out-Null
New-Item -ItemType Directory -Path "$staging/client" | Out-Null
New-Item -ItemType Directory -Path "$staging/server/uploads" | Out-Null

Copy-Item "app.js" $staging
Copy-Item "package.json" $staging
Copy-Item "package-lock.json" $staging
Copy-Item ".env.example" $staging
Copy-Item "database_setup.sql" $staging
Copy-Item "README.md" $staging

Copy-Item -Recurse "client/dist" "$staging/client/dist"
Copy-Item "client/package.json" "$staging/client/package.json"

Copy-Item -Recurse "server/src" "$staging/server/src"
Copy-Item -Recurse "server/scripts" "$staging/server/scripts"
Copy-Item "server/package.json" "$staging/server/package.json"
Copy-Item "server/schema.sql" "$staging/server/schema.sql"

Copy-Item -Recurse "shared" "$staging/shared"

# Use native tar.exe for reliable, fast zip creation
tar.exe -a -c -f "gf-ims-deploy.zip" -C $staging .

Remove-Item -Recurse -Force $staging

Get-Item "gf-ims-deploy.zip" | Select-Object Name, Length, LastWriteTime
