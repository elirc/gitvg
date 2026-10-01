param(
    [int]$BatchSize = 0,
    [switch]$GenerateOnly,
    [switch]$RetrySkipped,
    [string]$Owner = "elirc"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$OrganizedRoot = [IO.Path]::GetFullPath("C:\Users\Owner\Desktop\_Organized Desktop").TrimEnd("\")
$StateRoot = [IO.Path]::GetFullPath("$env:LOCALAPPDATA\Codex\organized-desktop-publisher").TrimEnd("\")
$StageRoot = [IO.Path]::GetFullPath("$env:TEMP\organized-desktop-publisher").TrimEnd("\")
$ManifestPath = Join-Path $StateRoot "manifest.json"
$StatePath = Join-Path $StateRoot "state.json"
$ReportsRoot = Join-Path $StateRoot "gitleaks-reports"
$GitleaksPath = "C:\Users\Owner\AppData\Local\Microsoft\WinGet\Packages\Gitleaks.Gitleaks_Microsoft.Winget.Source_8wekyb3d8bbwe\gitleaks.exe"

if (-not [IO.Directory]::Exists($OrganizedRoot)) {
    throw "Organized Desktop was not found at $OrganizedRoot"
}
if (-not [IO.File]::Exists($GitleaksPath)) {
    throw "Gitleaks was not found at $GitleaksPath"
}

[void][IO.Directory]::CreateDirectory($StateRoot)
[void][IO.Directory]::CreateDirectory($StageRoot)
[void][IO.Directory]::CreateDirectory($ReportsRoot)

$CategoryPrefixes = @{
    "01 Net Workspaces"           = "dotnet"
    "02 Build Projects"           = "build"
    "03 Master Projects"          = "study"
    "04 JavaScript Training"      = "js-training"
    "05 Numbered Experiments"     = "experiment"
    "06 AI And Learning"          = "ai-learning"
    "07 Anti Projects"            = "anti"
    "08 App And Product Projects" = "app"
    "09 Grav And VG Projects"     = "grav-vg"
    "10 New Folders"              = "sandbox"
    "11 Loose Files"              = "loose"
    "12 Other Projects"           = "other"
}

$DescriptiveNameOverrides = @{
    "mastercal"      = "cal-com"
    "masternovu"     = "novu"
    "masterrnative"  = "react-native-expo-app"
    "mastershadcn"   = "shadcn-ui"
    "mastertea"      = "teable"
    "mastertypebot"  = "typebot"
}

$GeneratedDirectoryNames = @(
    ".git", "node_modules", "node_modules_stale", "bower_components", "jspm_packages",
    ".pnpm-store", ".next", ".nuxt", ".svelte-kit", ".angular", ".turbo",
    ".parcel-cache", ".vite", ".cache", "coverage", ".nyc_output", "TestResults",
    ".vs", "obj", "artifacts", "dist", "build", "out", "target", "__pycache__",
    ".pytest_cache", ".mypy_cache", ".ruff_cache", ".tox", ".nox", ".venv", "venv",
    ".gradle", ".terraform", ".serverless", ".aws-sam", ".expo", "Pods"
)

$ExcludedFilePatterns = @(
    ".env", ".env.*", "*.pem", "*.key", "*.pfx", "*.p12", "*.jks", "*.keystore",
    "id_rsa", "id_ed25519", "secrets.json", "*.db", "*.sqlite", "*.sqlite3",
    "*.log", "*.tmp", "*.bak", ".DS_Store", "Thumbs.db", "desktop.ini",
    "nul", "nul.*", "con", "con.*", "prn", "prn.*", "aux", "aux.*", "clock$", "clock$.*",
    "com1", "com2", "com3", "com4", "com5", "com6", "com7", "com8", "com9",
    "com1.*", "com2.*", "com3.*", "com4.*", "com5.*", "com6.*", "com7.*", "com8.*", "com9.*",
    "lpt1", "lpt2", "lpt3", "lpt4", "lpt5", "lpt6", "lpt7", "lpt8", "lpt9",
    "lpt1.*", "lpt2.*", "lpt3.*", "lpt4.*", "lpt5.*", "lpt6.*", "lpt7.*", "lpt8.*", "lpt9.*"
)

$PublishedGitignore = @"
# Generated dependencies and build output excluded from the Organized Desktop import
node_modules/
node_modules_stale/
.pnpm-store/
.next/
.nuxt/
.svelte-kit/
.angular/
.turbo/
.parcel-cache/
.vite/
.cache/
coverage/
.nyc_output/
TestResults/
.vs/
obj/
artifacts/
dist/
build/
out/
target/
__pycache__/
.pytest_cache/
.mypy_cache/
.ruff_cache/
.tox/
.nox/
.venv/
venv/
.gradle/
.terraform/
.serverless/
.aws-sam/
.expo/
Pods/

# Local secrets and runtime data excluded from publication
.env
.env.*
!.env.example
!.env.sample
*.pem
*.key
*.pfx
*.p12
*.jks
*.keystore
id_rsa
id_ed25519
secrets.json
*.db
*.sqlite
*.sqlite3
*.log
*.tmp
*.bak
.DS_Store
Thumbs.db
desktop.ini
"@

function ConvertTo-Slug {
    param([Parameter(Mandatory = $true)][string]$Value)

    $slug = $Value.ToLowerInvariant()
    $slug = $slug -replace "^@", ""
    $slug = $slug -replace "[\\/]", "-"
    $slug = $slug -replace "[^a-z0-9._-]+", "-"
    $slug = $slug -replace "[-_.]{2,}", "-"
    $slug = $slug.Trim("-", "_", ".")
    if ([string]::IsNullOrWhiteSpace($slug)) { return "project" }
    return $slug
}

function Get-PackageName {
    param([Parameter(Mandatory = $true)][string]$ProjectPath)

    $packageJson = Join-Path $ProjectPath "package.json"
    if ([IO.File]::Exists($packageJson)) {
        try {
            $package = [IO.File]::ReadAllText($packageJson) | ConvertFrom-Json
            if ($package.name) { return [string]$package.name }
        }
        catch {}
    }

    $pyproject = Join-Path $ProjectPath "pyproject.toml"
    if ([IO.File]::Exists($pyproject)) {
        foreach ($line in [IO.File]::ReadLines($pyproject)) {
            if ($line -match '^\s*name\s*=\s*["'']([^"'']+)["'']') { return $Matches[1] }
        }
    }

    try {
        $solution = [IO.Directory]::EnumerateFiles($ProjectPath, "*.sln*") | Select-Object -First 1
        if ($solution) { return [IO.Path]::GetFileNameWithoutExtension($solution) }
        $project = [IO.Directory]::EnumerateFiles($ProjectPath, "*.csproj") | Select-Object -First 1
        if ($project) { return [IO.Path]::GetFileNameWithoutExtension($project) }
    }
    catch {}

    return $null
}

function Get-DescriptiveName {
    param(
        [Parameter(Mandatory = $true)][string]$ProjectPath,
        [Parameter(Mandatory = $true)][string]$FolderName
    )

    $isGeneric = $FolderName -match '^(master.*|[a-z]{0,2}\d+(?:\.\d+)?|new folder(?:\s*\(\d+\))?)$'
    if (-not $isGeneric) { return $FolderName }

    $packageName = Get-PackageName -ProjectPath $ProjectPath
    if (-not [string]::IsNullOrWhiteSpace($packageName)) { return $packageName }

    try {
        $children = @([IO.Directory]::EnumerateDirectories($ProjectPath) | Where-Object {
            $leaf = [IO.Path]::GetFileName($_)
            $leaf -notin $GeneratedDirectoryNames -and -not $leaf.StartsWith(".")
        })
        if ($children.Count -eq 1) {
            $childName = [IO.Path]::GetFileName($children[0])
            $childPackageName = Get-PackageName -ProjectPath $children[0]
            if (-not [string]::IsNullOrWhiteSpace($childPackageName)) { return $childPackageName }
            return $childName
        }
    }
    catch {}

    $readme = Join-Path $ProjectPath "README.md"
    if ([IO.File]::Exists($readme)) {
        try {
            foreach ($line in [IO.File]::ReadLines($readme) | Select-Object -First 40) {
                if ($line -match '^#\s+(.+)$') {
                    $heading = ($Matches[1] -replace '[`*_\[\]()]', '').Trim()
                    if ($heading.Length -ge 3 -and $heading.Length -le 70) { return $heading }
                }
            }
        }
        catch {}
    }

    return $FolderName
}

function New-Manifest {
    $items = [Collections.Generic.List[object]]::new()
    $usedNames = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)

    foreach ($categoryPath in ([IO.Directory]::EnumerateDirectories($OrganizedRoot) | Sort-Object)) {
        $categoryName = [IO.Path]::GetFileName($categoryPath)
        if (-not $CategoryPrefixes.ContainsKey($categoryName)) { continue }

        if ($categoryName -eq "11 Loose Files") {
            $projectPaths = @($categoryPath)
        }
        else {
            $projectPaths = @([IO.Directory]::EnumerateDirectories($categoryPath) | Sort-Object)
        }

        foreach ($projectPathRaw in $projectPaths) {
            $projectPath = [IO.Path]::GetFullPath($projectPathRaw).TrimEnd("\")
            $folderName = if ($categoryName -eq "11 Loose Files") { "loose-files" } else { [IO.Path]::GetFileName($projectPath) }
            $descriptiveName = if ($DescriptiveNameOverrides.ContainsKey($folderName)) {
                $DescriptiveNameOverrides[$folderName]
            }
            else {
                Get-DescriptiveName -ProjectPath $projectPath -FolderName $folderName
            }
            $repoLabel = $descriptiveName
            switch ($CategoryPrefixes[$categoryName]) {
                "dotnet" { $repoLabel = $repoLabel -replace '^\.?net', '' }
                "build"  { $repoLabel = $repoLabel -replace '^build', '' }
                "anti"   { $repoLabel = $repoLabel -replace '^anti', '' }
            }
            if ([string]::IsNullOrWhiteSpace($repoLabel)) { $repoLabel = $descriptiveName }
            $baseName = ConvertTo-Slug "organized-$($CategoryPrefixes[$categoryName])-$repoLabel"
            if ($baseName.Length -gt 92) { $baseName = $baseName.Substring(0, 92).TrimEnd("-", "_", ".") }

            $repoName = $baseName
            $suffix = 2
            while (-not $usedNames.Add($repoName)) {
                $folderSlug = ConvertTo-Slug $folderName
                $candidateName = "$baseName-$folderSlug"
                if ($candidateName.Length -gt 96) { $candidateName = $candidateName.Substring(0, 96).TrimEnd("-", "_", ".") }
                $repoName = if ($suffix -eq 2) { $candidateName } else { "$candidateName-$suffix" }
                $suffix++
            }

            $isStudyArchive = $categoryName -eq "03 Master Projects"
            $description = if ($isStudyArchive) {
                "Private study/archive copy from Organized Desktop; original licenses and attribution retained."
            }
            else {
                "Private project import from Organized Desktop: $categoryName / $folderName"
            }

            $items.Add([pscustomobject]@{
                Category       = $categoryName
                FolderName     = $folderName
                DescriptiveName = $descriptiveName
                SourcePath     = $projectPath
                RepoName       = $repoName
                Description    = $description
            })
        }
    }

    $json = $items | ConvertTo-Json -Depth 5
    [IO.File]::WriteAllText($ManifestPath, $json, [Text.UTF8Encoding]::new($false))
    return @($items)
}

function Load-State {
    $map = [Collections.Generic.Dictionary[string, object]]::new([StringComparer]::OrdinalIgnoreCase)
    if ([IO.File]::Exists($StatePath)) {
        $loaded = [IO.File]::ReadAllText($StatePath) | ConvertFrom-Json
        foreach ($entry in $loaded) {
            if ($entry.PSObject.Properties["SourcePath"]) {
                $map[[string]$entry.SourcePath] = $entry
            }
        }
    }
    return $map
}

function Save-State {
    param([Parameter(Mandatory = $true)]$State)
    $entries = [Collections.Generic.List[object]]::new()
    foreach ($entry in $State.Values) { $entries.Add($entry) }
    $json = $entries.ToArray() | Sort-Object RepoName | ConvertTo-Json -Depth 8
    $temporaryPath = "$StatePath.tmp"
    [IO.File]::WriteAllText($temporaryPath, $json, [Text.UTF8Encoding]::new($false))
    if ([IO.File]::Exists($StatePath)) {
        [IO.File]::Delete($StatePath)
    }
    [IO.File]::Move($temporaryPath, $StatePath)
}

function Remove-VerifiedStage {
    param([Parameter(Mandatory = $true)][string]$StagePath)
    $resolved = [IO.Path]::GetFullPath($StagePath).TrimEnd("\")
    if (-not $resolved.StartsWith($StageRoot + "\", [StringComparison]::OrdinalIgnoreCase)) {
        throw "Refusing to remove staging path outside the staging root: $resolved"
    }
    if ([IO.Directory]::Exists($resolved)) {
        try {
            Remove-Item -LiteralPath $resolved -Recurse -Force -ErrorAction Stop
        }
        catch {
            $emptyPath = Join-Path $StageRoot ".cleanup-empty"
            if ([IO.Directory]::Exists($emptyPath)) {
                Remove-Item -LiteralPath $emptyPath -Recurse -Force -ErrorAction Stop
            }
            [void][IO.Directory]::CreateDirectory($emptyPath)
            try {
                & robocopy.exe $emptyPath $resolved /MIR /R:0 /W:0 /XJ /NFL /NDL /NJH /NJS /NP | Out-Null
                if ($LASTEXITCODE -gt 7) { throw "robocopy cleanup failed with exit code $LASTEXITCODE" }
                Remove-Item -LiteralPath $resolved -Recurse -Force -ErrorAction Stop
            }
            finally {
                if ([IO.Directory]::Exists($emptyPath)) {
                    Remove-Item -LiteralPath $emptyPath -Recurse -Force -ErrorAction SilentlyContinue
                }
            }
        }
    }
}

function Copy-FilteredProject {
    param(
        [Parameter(Mandatory = $true)][string]$SourcePath,
        [Parameter(Mandatory = $true)][string]$StagePath
    )

    [void][IO.Directory]::CreateDirectory($StagePath)
    $arguments = @($SourcePath, $StagePath, "/E", "/COPY:DAT", "/DCOPY:DAT", "/R:1", "/W:1", "/XJ", "/NFL", "/NDL", "/NJH", "/NJS", "/NP", "/XD")
    $arguments += $GeneratedDirectoryNames
    $arguments += "/XF"
    $arguments += $ExcludedFilePatterns

    & robocopy.exe @arguments | Out-Null
    $robocopyExitCode = $LASTEXITCODE
    if ($robocopyExitCode -ge 8) { throw "Robocopy failed with exit code $robocopyExitCode" }

    $gitignorePath = Join-Path $StagePath ".gitignore"
    $prefix = if ([IO.File]::Exists($gitignorePath)) { "`r`n" } else { "" }
    [IO.File]::AppendAllText($gitignorePath, $prefix + $PublishedGitignore, [Text.UTF8Encoding]::new($false))
}

function Remove-OversizedFiles {
    param([Parameter(Mandatory = $true)][string]$StagePath)
    $removed = [Collections.Generic.List[string]]::new()
    $stack = [Collections.Generic.Stack[string]]::new()
    $stack.Push($StagePath)
    while ($stack.Count) {
        $current = $stack.Pop()
        try {
            foreach ($file in [IO.Directory]::EnumerateFiles($current)) {
                $info = [IO.FileInfo]$file
                if ($info.Length -ge 95MB) {
                    $resolved = [IO.Path]::GetFullPath($info.FullName)
                    if (-not $resolved.StartsWith($StagePath + "\", [StringComparison]::OrdinalIgnoreCase)) {
                        throw "Oversized-file path escaped staging root: $resolved"
                    }
                    $removed.Add($resolved.Substring($StagePath.Length + 1))
                    Remove-Item -LiteralPath $resolved -Force -ErrorAction Stop
                }
            }
        }
        catch [IO.DirectoryNotFoundException] {}
        catch [IO.PathTooLongException] {}
        try {
            foreach ($dir in [IO.Directory]::EnumerateDirectories($current)) { $stack.Push($dir) }
        }
        catch [IO.DirectoryNotFoundException] {}
        catch [IO.PathTooLongException] {}
    }
    return @($removed)
}

function Invoke-SecretFilter {
    param(
        [Parameter(Mandatory = $true)][string]$StagePath,
        [Parameter(Mandatory = $true)][string]$RepoName
    )

    $removed = [Collections.Generic.List[string]]::new()
    for ($pass = 1; $pass -le 1; $pass++) {
        $reportPath = Join-Path $ReportsRoot "$RepoName-pass-$pass.json"
        if ([IO.File]::Exists($reportPath)) { Remove-Item -LiteralPath $reportPath -Force }
        $previousErrorActionPreference = $ErrorActionPreference
        try {
            $ErrorActionPreference = "Continue"
            $scanStopwatch = [Diagnostics.Stopwatch]::StartNew()
            $scanTimeoutSeconds = if ($RetrySkipped) { 1800 } else { 360 }
            $output = & $GitleaksPath dir --no-banner --no-color --redact=100 --report-format json --report-path $reportPath --exit-code 2 --timeout $scanTimeoutSeconds $StagePath 2>&1 | Out-String
            $scanStopwatch.Stop()
            $exitCode = $LASTEXITCODE
        }
        finally {
            $ErrorActionPreference = $previousErrorActionPreference
        }
        if ($exitCode -eq 0) { return @($removed) }
        if ($exitCode -ne 2) {
            if (-not $RetrySkipped -and ($scanStopwatch.Elapsed.TotalSeconds -ge 350 -or $output -match '(?i)(context deadline|timed? out|timeout)')) {
                throw "[SKIP-TIMEOUT] Secret scanning exceeded six minutes."
            }
            throw "Gitleaks failed with exit code $exitCode. $output"
        }
        if (-not [IO.File]::Exists($reportPath)) { throw "Gitleaks reported findings without producing a report" }

        $findings = [IO.File]::ReadAllText($reportPath) | ConvertFrom-Json
        $findingFiles = @($findings.File | ForEach-Object { [string]$_ } | Where-Object { $_ } | Sort-Object -Unique)
        if ($findingFiles.Count -eq 0) { throw "Gitleaks returned findings without file paths" }

        foreach ($findingFile in $findingFiles) {
            $candidate = if ([IO.Path]::IsPathRooted($findingFile)) {
                [IO.Path]::GetFullPath($findingFile)
            }
            else {
                [IO.Path]::GetFullPath((Join-Path $StagePath $findingFile))
            }
            if (-not $candidate.StartsWith($StagePath + "\", [StringComparison]::OrdinalIgnoreCase)) {
                throw "Gitleaks finding escaped staging root: $candidate"
            }
            if ([IO.File]::Exists($candidate)) {
                $relative = $candidate.Substring($StagePath.Length + 1)
                if (-not $removed.Contains($relative)) { $removed.Add($relative) }
                Remove-Item -LiteralPath $candidate -Force -ErrorAction Stop
            }
        }
        return @($removed)
    }

    throw "Gitleaks filtering did not complete"
}

function Write-FilterNotice {
    param(
        [Parameter(Mandatory = $true)][string]$StagePath,
        [string[]]$SecretFiltered,
        [string[]]$OversizedFiltered
    )

    if ($SecretFiltered.Count -eq 0 -and $OversizedFiltered.Count -eq 0) { return }
    $lines = [Collections.Generic.List[string]]::new()
    $lines.Add("# Publication filtering notice")
    $lines.Add("")
    $lines.Add("This private study/project import omits local credentials, secret-like fixtures, generated dependencies, build output, databases, and files incompatible with GitHub's size limits.")
    if ($SecretFiltered.Count -gt 0) {
        $lines.Add("")
        $lines.Add("## Files omitted after secret scanning")
        $lines.Add("")
        foreach ($path in ($SecretFiltered | Sort-Object -Unique)) { $lines.Add("- ``$path``") }
    }
    if ($OversizedFiltered.Count -gt 0) {
        $lines.Add("")
        $lines.Add("## Files omitted because they were at least 95 MiB")
        $lines.Add("")
        foreach ($path in ($OversizedFiltered | Sort-Object -Unique)) { $lines.Add("- ``$path``") }
    }
    [IO.File]::WriteAllLines((Join-Path $StagePath "SECURITY_FILTERED_FILES.md"), $lines, [Text.UTF8Encoding]::new($false))
}

function Invoke-NativeCapture {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [Parameter(Mandatory = $true)][string[]]$Arguments
    )

    $previousErrorActionPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = "Continue"
        $output = & $FilePath @Arguments 2>&1 | Out-String
        $exitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }
    return [pscustomobject]@{ ExitCode = $exitCode; Output = $output }
}

function Publish-Project {
    param(
        [Parameter(Mandatory = $true)]$Item,
        [Parameter(Mandatory = $true)]$StateEntry
    )

    $projectStopwatch = [Diagnostics.Stopwatch]::StartNew()
    $stagePath = [IO.Path]::GetFullPath((Join-Path $StageRoot $Item.RepoName)).TrimEnd("\")
    if ([IO.Directory]::Exists($stagePath)) { Remove-VerifiedStage -StagePath $stagePath }

    try {
        Write-Host "[$($Item.RepoName)] creating filtered snapshot"
        Copy-FilteredProject -SourcePath $Item.SourcePath -StagePath $stagePath
        if (-not $RetrySkipped -and $projectStopwatch.Elapsed.TotalMinutes -ge 8) { throw "[SKIP-TIMEOUT] Filtered copying exceeded eight minutes." }
        $oversizedFiltered = @(Remove-OversizedFiles -StagePath $stagePath)
        $secretFiltered = @(Invoke-SecretFilter -StagePath $stagePath -RepoName $Item.RepoName)
        if (-not $RetrySkipped -and $projectStopwatch.Elapsed.TotalMinutes -ge 8) { throw "[SKIP-TIMEOUT] Local preprocessing exceeded eight minutes." }
        Write-FilterNotice -StagePath $stagePath -SecretFiltered $secretFiltered -OversizedFiltered $oversizedFiltered

        $native = Invoke-NativeCapture -FilePath "git" -Arguments @("-C", $stagePath, "init", "-b", "main")
        if ($native.ExitCode -ne 0) { throw "git init failed. $($native.Output)" }
        foreach ($config in @(
            @("user.name", "Eli Rubin-Calvert"),
            @("user.email", "elirc@users.noreply.github.com"),
            @("core.longpaths", "true")
        )) {
            $native = Invoke-NativeCapture -FilePath "git" -Arguments @("-C", $stagePath, "config", $config[0], $config[1])
            if ($native.ExitCode -ne 0) { throw "git config failed. $($native.Output)" }
        }
        $native = Invoke-NativeCapture -FilePath "git" -Arguments @("-C", $stagePath, "add", "-A")
        if ($native.ExitCode -ne 0) { throw "git add failed. $($native.Output)" }
        $native = Invoke-NativeCapture -FilePath "git" -Arguments @("-C", $stagePath, "commit", "-m", "Import $($Item.DescriptiveName) from Organized Desktop")
        if ($native.ExitCode -ne 0) { throw "git commit failed. $($native.Output)" }
        $native = Invoke-NativeCapture -FilePath "git" -Arguments @("-C", $stagePath, "rev-parse", "HEAD")
        if ($native.ExitCode -ne 0) { throw "git rev-parse failed. $($native.Output)" }
        $commit = $native.Output.Trim()
        if (-not $RetrySkipped -and $projectStopwatch.Elapsed.TotalMinutes -ge 8) { throw "[SKIP-TIMEOUT] Local preprocessing and Git packing exceeded eight minutes." }

        $repoFullName = "$Owner/$($Item.RepoName)"
        $native = Invoke-NativeCapture -FilePath "gh" -Arguments @("repo", "view", $repoFullName, "--json", "name")
        $repoExists = $native.ExitCode -eq 0

        if (-not $repoExists) {
            Write-Host "[$($Item.RepoName)] creating private GitHub repository"
            $native = Invoke-NativeCapture -FilePath "gh" -Arguments @("repo", "create", $repoFullName, "--private", "--description", $Item.Description)
            if ($native.ExitCode -ne 0) { throw "GitHub repository creation failed. $($native.Output)" }
            $StateEntry.RepoCreated = $true
            $StateEntry.Status = "Created"
            Save-State -State $script:State
        }
        elseif (-not $StateEntry.RepoCreated) {
            throw "Repository $repoFullName already exists but was not created by this publisher"
        }

        $native = Invoke-NativeCapture -FilePath "git" -Arguments @("-C", $stagePath, "remote", "add", "origin", "https://github.com/$repoFullName.git")
        if ($native.ExitCode -ne 0) { throw "git remote add failed. $($native.Output)" }
        Write-Host "[$($Item.RepoName)] pushing initial commit"
        $native = Invoke-NativeCapture -FilePath "git" -Arguments @("-C", $stagePath, "push", "--force", "-u", "origin", "main")
        if ($native.ExitCode -ne 0) { throw "git push failed. $($native.Output)" }

        $native = Invoke-NativeCapture -FilePath "gh" -Arguments @("api", "repos/$repoFullName/commits/main", "--jq", ".sha")
        if ($native.ExitCode -ne 0) { throw "Remote commit lookup failed. $($native.Output)" }
        $remoteCommit = $native.Output.Trim()
        if ($remoteCommit -ne $commit) { throw "Remote commit verification failed" }

        $StateEntry.Status = "Completed"
        $StateEntry.Commit = $commit
        $StateEntry.Url = "https://github.com/$repoFullName"
        $StateEntry.SecretFilteredFiles = @($secretFiltered)
        $StateEntry.OversizedFilteredFiles = @($oversizedFiltered)
        $StateEntry.CompletedAt = [DateTime]::UtcNow.ToString("o")
        $StateEntry.Error = $null
        Save-State -State $script:State
        Write-Host "[$($Item.RepoName)] verified $commit"
    }
    finally {
        if ([IO.Directory]::Exists($stagePath)) { Remove-VerifiedStage -StagePath $stagePath }
    }
}

$manifest = @(New-Manifest)
if ($manifest.Count -ne 223) {
    throw "Expected 223 publish targets but generated $($manifest.Count)"
}

$duplicateNames = @($manifest | Group-Object RepoName | Where-Object Count -gt 1)
if ($duplicateNames.Count -gt 0) { throw "Manifest contains duplicate repository names" }

Write-Host "Manifest: $($manifest.Count) private repositories"
Write-Host "Manifest file: $ManifestPath"
$manifest | Group-Object Category | Sort-Object Name | Select-Object Count, Name | Format-Table -AutoSize

if ($GenerateOnly -or $BatchSize -le 0) {
    $manifest | Select-Object -First 40 Category, FolderName, DescriptiveName, RepoName | Format-Table -AutoSize
    exit 0
}

$script:State = Load-State
foreach ($item in $manifest) {
    if (-not $script:State.ContainsKey($item.SourcePath)) {
        $script:State[$item.SourcePath] = [pscustomobject]@{
            SourcePath              = $item.SourcePath
            RepoName                = $item.RepoName
            Status                  = "Pending"
            RepoCreated             = $false
            Attempts                = 0
            Commit                 = $null
            Url                    = $null
            SecretFilteredFiles    = @()
            OversizedFilteredFiles = @()
            CompletedAt             = $null
            Error                   = $null
        }
    }
}
foreach ($entry in $script:State.Values) {
    if ($entry.Status -eq "Processing") {
        $entry.Status = "Skipped"
        $entry.Attempts = 3
        $entry.Error = "[SKIP-TIMEOUT] Interrupted after exceeding the project runtime limit."
        $staleStagePath = Join-Path $StageRoot $entry.RepoName
        if ([IO.Directory]::Exists($staleStagePath)) { Remove-VerifiedStage -StagePath $staleStagePath }
    }
}
if ($RetrySkipped) {
    foreach ($entry in $script:State.Values) {
        if ($entry.Status -eq "Skipped") {
            $entry.Status = "Pending"
            $entry.Attempts = 0
            $entry.Error = $null
        }
    }
}
Save-State -State $script:State

$pending = @($manifest | Where-Object {
    $entry = $script:State[$_.SourcePath]
    $entry.Status -notin @("Completed", "Skipped") -and [int]$entry.Attempts -lt 3
} | Select-Object -First $BatchSize)

if ($pending.Count -eq 0) {
    $completed = @($script:State.Values | Where-Object Status -eq "Completed").Count
    Write-Host "No pending targets. Completed: $completed / $($manifest.Count)"
    exit 0
}

foreach ($item in $pending) {
    $entry = $script:State[$item.SourcePath]
    $entry.Attempts = [int]$entry.Attempts + 1
    $entry.Status = "Processing"
    $entry.Error = $null
    Save-State -State $script:State
    try {
        Publish-Project -Item $item -StateEntry $entry
    }
    catch {
        $message = $_.Exception.Message
        if ($message.StartsWith("[SKIP-TIMEOUT]")) {
            $entry.Status = "Skipped"
            $entry.Attempts = 3
            $entry.Error = $message
            Save-State -State $script:State
            Write-Warning "[$($item.RepoName)] $message"
            continue
        }
        $entry.Status = "Failed"
        $entry.Error = $message
        Save-State -State $script:State
        Write-Error "[$($item.RepoName)] $message"
        break
    }
}

$completedCount = @($script:State.Values | Where-Object Status -eq "Completed").Count
$failedCount = @($script:State.Values | Where-Object Status -eq "Failed").Count
$skippedCount = @($script:State.Values | Where-Object Status -eq "Skipped").Count
Write-Host "Batch result: completed=$completedCount skipped=$skippedCount failed=$failedCount total=$($manifest.Count)"
