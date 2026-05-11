# PowerShell version of scripts/dev.sh for Windows

Write-Host "Starting PostgreSQL & Redis..."
docker compose up -d

Write-Host "Waiting for PostgreSQL..."
do {
    Start-Sleep -Seconds 1
    $pgReady = docker compose exec -T postgres pg_isready -U postgres 2>&1 | Select-String "accepting connections"
} until ($pgReady)
Write-Host "PostgreSQL ready"

Write-Host "Waiting for Redis..."
do {
    Start-Sleep -Seconds 1
    $redisReady = docker compose exec -T redis redis-cli ping 2>&1 | Select-String "PONG"
} until ($redisReady)
Write-Host "Redis ready"

if (!(Test-Path .env)) {
    Copy-Item .env.example .env
    Write-Host "Created .env from .env.example"
}

Write-Host "Generating Prisma Client..."
pnpm --filter @courtly/api db:generate

Write-Host "Pushing schema to database..."
pnpm --filter @courtly/api db:push

Write-Host "Starting all apps..."
pnpm dev:apps
