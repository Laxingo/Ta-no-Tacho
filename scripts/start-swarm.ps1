param([string]$StackName = "tacho", [string]$AdvertiseAddr = "")
$ErrorActionPreference = "Stop"
Push-Location (Join-Path $PSScriptRoot "..")
try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        $bin = Join-Path $env:LOCALAPPDATA "Programs/DockerDesktop/resources/bin"
        if (Test-Path (Join-Path $bin "docker.exe")) { $env:Path = "$bin;$env:Path" }
    }
    function Check-Docker($step) { if ($LASTEXITCODE -ne 0) { throw "$step failed (exit $LASTEXITCODE)." } }
    docker version --format "{{.Server.Version}}"
    Check-Docker "Docker Desktop"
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
            docker service update --force --detach=true "${StackName}_$service" | Out-Null
            Check-Docker "Refresh $service"
        }
    }
    docker stack services $StackName
    Write-Host "Open http://localhost:8080 when all service replicas are ready."
} finally { Pop-Location }
