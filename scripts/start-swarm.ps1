param(
    [string]$StackName = "tacho",
    [string]$AdvertiseAddr = "",
    [int]$WaitSeconds = 600
)
$ErrorActionPreference = "Stop"
Push-Location (Join-Path $PSScriptRoot "..")
try {
    $installDirs = @(
        (Join-Path $HOME "AppData\Local\Programs\DockerDesktop"),
        (Join-Path $env:ProgramFiles "Docker\Docker")
    )
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        foreach ($dir in $installDirs) {
            $bin = Join-Path $dir "resources\bin"
            if (Test-Path (Join-Path $bin "docker.exe")) {
                $env:Path = "$bin;$env:Path"
                break
            }
        }
    }
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw "Docker Desktop is required. Install it first."
    }

    function Check-Docker($step) {
        if ($LASTEXITCODE -ne 0) { throw "$step failed (exit $LASTEXITCODE)." }
    }
    function Test-Docker {
        try {
            docker info --format "{{.ServerVersion}}" 2>$null | Out-Null
            return ($LASTEXITCODE -eq 0)
        } catch { return $false }
    }

    if (-not (Test-Docker)) {
        $desktop = $installDirs | ForEach-Object { Join-Path $_ "Docker Desktop.exe" } |
            Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
        if ($desktop -and -not (Get-Process -Name "Docker Desktop" -ErrorAction SilentlyContinue)) {
            Write-Host "Starting Docker Desktop..."
            Start-Process -FilePath $desktop -WindowStyle Hidden
        }
        Write-Host "Waiting for Docker..."
        $deadline = (Get-Date).AddSeconds(180)
        while (-not (Test-Docker)) {
            if ((Get-Date) -ge $deadline) {
                throw "Docker is not ready. Check Docker Desktop and run the command again."
            }
            Start-Sleep -Seconds 5
        }
    }
    docker version --format "{{.Server.Version}}"
    Check-Docker "Docker Desktop"
    # The single-node stack reserves about 2.5 GiB before rolling updates.
    $nodeCount = docker info --format "{{.Swarm.Nodes}}"
    Check-Docker "Swarm node count"
    $memTotal = docker info --format "{{.MemTotal}}"
    Check-Docker "Docker memory"
    if ([int]$nodeCount -le 1 -and [long]$memTotal -lt 3GB) {
        $availableGB = [math]::Round([long]$memTotal / 1GB, 1)
        throw "Docker has only $availableGB GiB RAM. The full single-node stack requires at least 3 GiB; allocate 6 GiB if possible, then run start.cmd again. No stack or volumes were modified."
    }

    if (-not (Test-Path -LiteralPath ".env")) {
        $lines = Get-Content -LiteralPath ".env.example" | ForEach-Object {
            if ($_ -match "^([A-Z_]+)=$") { "$($Matches[1])=$([guid]::NewGuid().ToString('N'))" } else { $_ }
        }
        [IO.File]::WriteAllLines((Join-Path (Get-Location) ".env"), [string[]]$lines, [Text.UTF8Encoding]::new($false))
        Write-Host "Local .env created (not tracked by Git)."
    }
    Get-Content -LiteralPath ".env" | ForEach-Object {
        if ($_ -match "^([A-Z_]+)=(.*)$") { [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], "Process") }
    }

    docker stack config --compose-file docker-stack.yml | Out-Null
    Check-Docker "Stack validation"
    Write-Host "Building backend and frontend images..."
    docker compose --env-file .env -f docker-stack.yml -f compose.local.yml build
    Check-Docker "Image build"

    $swarm = docker info --format "{{.Swarm.LocalNodeState}}"
    Check-Docker "Swarm status"
    if ($swarm -eq "inactive") {
        if ($AdvertiseAddr) { docker swarm init --advertise-addr $AdvertiseAddr | Out-Null } else { docker swarm init | Out-Null }
        Check-Docker "Swarm init"
    }
    $existing = @(docker stack ls --format "{{.Name}}") -contains $StackName
    docker stack deploy --resolve-image never --detach=true -c docker-stack.yml $StackName
    Check-Docker "Stack deploy"
    if ($existing) {
        foreach ($service in @("users-service", "recipes-service", "reviews-service", "meal-plans-service", "gateway")) {
            docker service update --force --detach=true "$($StackName)_$service" | Out-Null
            Check-Docker "Refresh $service"
        }
    }

    Write-Host "Waiting for the frontend and all four APIs..."
    $checks = @("/", "/api/users/health", "/api/recipes/health", "/api/reviews/health", "/api/meal-plans/health")
    $deadline = (Get-Date).AddSeconds($WaitSeconds)
    do {
        $pending = @()
        foreach ($path in $checks) {
            try {
                $response = Invoke-WebRequest -Uri ("http://localhost:8080" + $path) -UseBasicParsing -TimeoutSec 4
                if ($response.StatusCode -ne 200) { $pending += $path }
            } catch { $pending += $path }
        }
        if ($pending.Count -eq 0) { break }
        if ((Get-Date) -ge $deadline) {
            docker stack services $StackName
            throw "Startup timed out. Still waiting for: $($pending -join ', '). Check docker stack ps $StackName. The stack and data were preserved."
        }
        Start-Sleep -Seconds 5
    } while ($true)

    docker stack services $StackName
    Check-Docker "Service status"
    Write-Host ""
    Write-Host "Ta no Tacho is ready: http://localhost:8080" -ForegroundColor Green
} finally { Pop-Location }