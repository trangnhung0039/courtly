#!/usr/bin/env bash
set -euo pipefail

echo "Starting PostgreSQL & Redis..."
docker compose up -d

echo "Waiting for PostgreSQL..."
until docker compose exec -T postgres pg_isready -U postgres > /dev/null 2>&1; do
  sleep 1
done
echo "PostgreSQL ready"

echo "Waiting for Redis..."
until docker compose exec -T redis redis-cli ping > /dev/null 2>&1; do
  sleep 1
done
echo "Redis ready"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example"
fi

echo "Generating Prisma Client..."
pnpm --filter @courtly/api db:generate

echo "Pushing schema to database..."
pnpm --filter @courtly/api db:push

echo "Starting all apps..."
pnpm dev:apps
