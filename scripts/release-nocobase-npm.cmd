@echo off
setlocal EnableExtensions EnableDelayedExpansion

rem ============================================================================
rem NocoBase private npm release helper for Windows cmd.exe
rem
rem Usage:
rem   scripts\release-nocobase-npm.cmd prepare 2.0.62-rc.1
rem   scripts\release-nocobase-npm.cmd publish 2.0.62-rc.1 rc
rem   scripts\release-nocobase-npm.cmd release 2.0.62-rc.1 rc
rem
rem WARNING: Plaintext Nexus credentials are intentionally stored in this file.
rem Do not commit or distribute this script outside the trusted release machine.
rem No branch-name validation, Git tag, or Git push is performed.
rem ============================================================================

cd /d "%~dp0\.."
if errorlevel 1 (
  echo [ERROR] Cannot switch to the repository root.
  exit /b 1
)

if not defined NOCOBASE_NPM_REGISTRY set "NOCOBASE_NPM_REGISTRY=https://nexus.uihcloud.cn/repository/npm-rt-hosted"
if not defined NOCOBASE_PUBLISH_CONCURRENCY set "NOCOBASE_PUBLISH_CONCURRENCY=4"
set "NOCOBASE_NPM_USERNAME=npm-dev"
set "NOCOBASE_NPM_PASSWORD=Npm@12345"
set "NOCOBASE_NPM_AUTH_KEY=//nexus.uihcloud.cn/repository/npm-rt-hosted/:_auth"

rem npm and Yarn 1 both honor npm_config_registry in the current process.
set "npm_config_registry=%NOCOBASE_NPM_REGISTRY%"

set "MODE=%~1"
set "RELEASE_VERSION=%~2"
set "DIST_TAG=%~3"

if not defined MODE goto :usage
if not defined RELEASE_VERSION goto :usage

call :check_tools
if errorlevel 1 exit /b 1

call :configure_npm_auth
if errorlevel 1 exit /b 1

if /I "%MODE%"=="prepare" (
  call :prepare "%RELEASE_VERSION%"
  exit /b !errorlevel!
)

if /I "%MODE%"=="publish" (
  if not defined DIST_TAG goto :usage
  call :publish "%RELEASE_VERSION%" "%DIST_TAG%"
  exit /b !errorlevel!
)

if /I "%MODE%"=="release" (
  if not defined DIST_TAG goto :usage
  call :prepare "%RELEASE_VERSION%"
  if errorlevel 1 exit /b 1
  set "NOCOBASE_SKIP_PUBLISH_BUILD=1"
  call :publish "%RELEASE_VERSION%" "%DIST_TAG%"
  exit /b !errorlevel!
)

echo [ERROR] Unknown mode: %MODE%
goto :usage

:prepare
set "TARGET_VERSION=%~1"

call :check_clean_worktree
if errorlevel 1 exit /b 1

call :validate_increment "%TARGET_VERSION%"
if errorlevel 1 exit /b 1

echo [INFO] Restoring the reviewed dependency tree...
call yarn install --frozen-lockfile --ignore-engines
if errorlevel 1 exit /b 1

call :check_clean_worktree
if errorlevel 1 exit /b 1

echo.
echo [INFO] Preparing NocoBase packages
echo [INFO] Version : %TARGET_VERSION%
echo.

call yarn lerna version "%TARGET_VERSION%" --force-publish=* --exact --no-git-tag-version --yes
if errorlevel 1 goto :prepare_failed

call :audit_peer_dependencies "%TARGET_VERSION%"
if errorlevel 1 goto :prepare_failed

call yarn install --ignore-engines
if errorlevel 1 goto :prepare_failed

if /I "%NOCOBASE_RUN_TESTS%"=="1" (
  call yarn test
  if errorlevel 1 goto :prepare_failed
)

call yarn build
if errorlevel 1 goto :prepare_failed

git diff --check
if errorlevel 1 goto :prepare_failed

rem lerna publish from-package refuses an uncommitted worktree. The worktree was
rem clean before preparation, so this commit contains only generated release
rem version and lockfile changes.
git add -u -- . ":(exclude)scripts/release-nocobase-npm.cmd"
if errorlevel 1 goto :prepare_failed

git diff --cached --check
if errorlevel 1 goto :prepare_failed

git diff --cached --quiet
if not errorlevel 1 (
  echo [ERROR] Version preparation produced no tracked changes.
  exit /b 1
)

git commit -m "chore(release): publish NocoBase packages %TARGET_VERSION%"
if errorlevel 1 goto :prepare_failed

call :check_clean_worktree
if errorlevel 1 goto :prepare_failed

echo.
echo [OK] Package versions and build artifacts are ready.
echo [INFO] A release version commit was created without creating a Git tag.
echo [INFO] Publish command:
echo        scripts\release-nocobase-npm.cmd publish %TARGET_VERSION% rc
echo.
exit /b 0

:prepare_failed
echo.
echo [ERROR] Release preparation failed.
echo [INFO] Generated changes were left in place for inspection.
echo [INFO] The script did not reset or delete any files.
exit /b 1

:publish
set "TARGET_VERSION=%~1"
set "TARGET_DIST_TAG=%~2"

call :validate_semver "%TARGET_VERSION%"
if errorlevel 1 exit /b 1

if not defined TARGET_DIST_TAG (
  echo [ERROR] npm dist-tag is required.
  exit /b 1
)

if /I "%TARGET_DIST_TAG%"=="latest" if /I not "%NOCOBASE_ALLOW_LATEST%"=="1" (
  echo [ERROR] Publishing to the latest dist-tag is disabled by default.
  echo [INFO] Use rc, next, or internal for a prerelease.
  echo [INFO] To intentionally publish latest, set NOCOBASE_ALLOW_LATEST=1.
  exit /b 1
)

call :verify_repo_version "%TARGET_VERSION%"
if errorlevel 1 exit /b 1

call :check_clean_worktree
if errorlevel 1 exit /b 1

if /I not "%NOCOBASE_SKIP_PUBLISH_BUILD%"=="1" (
  echo [INFO] Restoring dependencies and rebuilding publishable artifacts...
  call yarn install --frozen-lockfile --ignore-engines
  if errorlevel 1 exit /b 1

  call yarn build
  if errorlevel 1 exit /b 1
)

echo.
echo [INFO] Checking Nexus npm authentication...
call npm whoami --registry "%NOCOBASE_NPM_REGISTRY%"
if errorlevel 1 (
  echo [ERROR] Embedded Nexus credentials were rejected.
  exit /b 1
)

echo.
echo [WARNING] npm publishing is an external and irreversible operation.
echo [INFO] Registry : %NOCOBASE_NPM_REGISTRY%
echo [INFO] Version  : %TARGET_VERSION%
echo [INFO] Dist-tag : %TARGET_DIST_TAG%
echo.

if /I not "%NOCOBASE_CONFIRM_PUBLISH%"=="YES" (
  set "PUBLISH_CONFIRM="
  set /p "PUBLISH_CONFIRM=Type PUBLISH to continue: "
  if /I not "!PUBLISH_CONFIRM!"=="PUBLISH" (
    echo [INFO] Publishing cancelled.
    exit /b 2
  )
)

call yarn lerna publish from-package --yes --registry "%NOCOBASE_NPM_REGISTRY%" --dist-tag "%TARGET_DIST_TAG%" --legacy-auth "%NOCOBASE_NPM_AUTH%" --no-verify-access --concurrency %NOCOBASE_PUBLISH_CONCURRENCY%
if errorlevel 1 (
  echo.
  echo [ERROR] npm publishing failed or was only partially completed.
  echo [INFO] Fix the Nexus or network issue, then rerun the same publish command.
  echo [INFO] Lerna from-package will skip versions that are already published.
  exit /b 1
)

echo.
echo [INFO] Verifying critical packages in Nexus...
for %%P in (create-nocobase-app @nocobase/cli @nocobase/app @nocobase/server @nocobase/preset-nocobase) do (
  call npm view "%%P@%TARGET_VERSION%" version --registry "%NOCOBASE_NPM_REGISTRY%"
  if errorlevel 1 (
    echo [ERROR] Cannot verify %%P@%TARGET_VERSION% in Nexus.
    exit /b 1
  )
)

echo.
echo [OK] NocoBase npm packages published successfully.
echo.
exit /b 0

:check_tools
for %%T in (git node npm yarn) do (
  where %%T >nul 2>&1
  if errorlevel 1 (
    echo [ERROR] Required command was not found: %%T
    exit /b 1
  )
)

if not exist "package.json" (
  echo [ERROR] package.json was not found in the repository root.
  exit /b 1
)

if not exist "lerna.json" (
  echo [ERROR] lerna.json was not found in the repository root.
  exit /b 1
)

node -e "const p=require('./package.json'); if(p.name!=='nocobase'){console.error('[ERROR] This is not the NocoBase monorepo root.'); process.exit(1)}"
if errorlevel 1 exit /b 1
exit /b 0

:configure_npm_auth
set "NOCOBASE_NPM_AUTH="
for /f "delims=" %%A in ('node -p "Buffer.from(process.env.NOCOBASE_NPM_USERNAME+':'+process.env.NOCOBASE_NPM_PASSWORD,'utf8').toString('base64')"') do set "NOCOBASE_NPM_AUTH=%%A"
if not defined NOCOBASE_NPM_AUTH (
  echo [ERROR] Failed to encode the embedded Nexus credentials.
  exit /b 1
)

call npm config set registry "%NOCOBASE_NPM_REGISTRY%" --location=user
if errorlevel 1 (
  echo [ERROR] Failed to configure the Nexus npm registry.
  exit /b 1
)

call npm config set "%NOCOBASE_NPM_AUTH_KEY%" "%NOCOBASE_NPM_AUTH%" --location=user
if errorlevel 1 (
  echo [ERROR] Failed to write Nexus authentication to the user npm config.
  exit /b 1
)
exit /b 0

:check_clean_worktree
set "WORKTREE_DIRTY="
for /f "delims=" %%L in ('git status --porcelain --untracked-files=normal -- . ":(exclude)scripts/release-nocobase-npm.cmd"') do set "WORKTREE_DIRTY=1"
if defined WORKTREE_DIRTY (
  echo [ERROR] Git worktree is not clean:
  git status --short
  exit /b 1
)
exit /b 0

:validate_semver
node -e "const semver=require('semver'); const value=process.argv[1]; if(!semver.valid(value)){console.error('[ERROR] Invalid semantic version: '+value); process.exit(1)}" "%~1"
exit /b %errorlevel%

:validate_increment
node -e "const semver=require('semver'); const next=process.argv[1]; const current=require('./lerna.json').version; if(!semver.valid(next)){console.error('[ERROR] Invalid semantic version: '+next); process.exit(1)} if(!semver.gt(next,current)){console.error('[ERROR] Release version must be greater than current version '+current+': '+next); process.exit(1)} console.log('[INFO] Version: '+current+' -> '+next)" "%~1"
exit /b %errorlevel%

:verify_repo_version
node -e "const fg=require('fast-glob'); const fs=require('fs'); const expected=process.argv[1]; const packages=fg.sync(['packages/*/*/package.json','packages/*/*/*/package.json']).map(file=>({file,pkg:JSON.parse(fs.readFileSync(file,'utf8'))})).filter(item=>!item.pkg.private); const bad=packages.filter(item=>item.pkg.version!==expected); if(bad.length){for(const item of bad) console.error('[ERROR] '+item.pkg.name+' has version '+item.pkg.version+', expected '+expected); process.exit(1)} const lernaVersion=require('./lerna.json').version; if(lernaVersion!==expected){console.error('[ERROR] lerna.json has version '+lernaVersion+', expected '+expected); process.exit(1)} console.log('[INFO] '+packages.length+' publishable packages match '+expected)" "%~1"
exit /b %errorlevel%

:audit_peer_dependencies
node -e "const fg=require('fast-glob'); const fs=require('fs'); const semver=require('semver'); const version=process.argv[1]; let count=0; const packages=new Set(); for(const file of fg.sync(['packages/*/*/package.json','packages/*/*/*/package.json'])){const pkg=JSON.parse(fs.readFileSync(file,'utf8')); for(const [name,range] of Object.entries(pkg.peerDependencies||{})){if(name.startsWith('@nocobase/')&&semver.validRange(range)&&!semver.satisfies(version,range)){count++; packages.add(file)}}} if(count) console.warn('[WARN] '+count+' NocoBase peerDependency declarations in '+packages.size+' packages do not match '+version+'. Prerelease versions are excluded by ranges such as 2.x; review the expected Yarn peer warnings.'); else console.log('[INFO] NocoBase peerDependency ranges accept '+version)" "%~1"
exit /b %errorlevel%

:usage
echo.
echo NocoBase private npm release helper
echo.
echo Usage:
echo   %~nx0 prepare VERSION
echo   %~nx0 publish VERSION DIST_TAG
echo   %~nx0 release VERSION DIST_TAG
echo.
echo Examples:
echo   %~nx0 prepare 2.0.62-rc.1
echo   %~nx0 publish 2.0.62-rc.1 rc
echo   %~nx0 release 2.0.62-rc.1 rc
echo.
echo Optional environment variables:
echo   NOCOBASE_NPM_REGISTRY
echo   NOCOBASE_PUBLISH_CONCURRENCY
echo   NOCOBASE_RUN_TESTS=1
echo   NOCOBASE_SKIP_PUBLISH_BUILD=1
echo   NOCOBASE_ALLOW_LATEST=1
echo   NOCOBASE_CONFIRM_PUBLISH=YES
echo.
exit /b 2
