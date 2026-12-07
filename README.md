# Paabazaa - Online Learning Platform

A full-stack Coursera-style online learning platform with a **Next.js 16** frontend and **Laravel 12** backend.

## Architecture

```
paabazaa/
├── frontend/          # Next.js 16 + React 19 + TypeScript + TailwindCSS 4
├── backend/           # Laravel 12 + PHP 8.2+ + SQLite/MySQL/PostgreSQL
└── .github/
    └── workflows/     # CI/CD pipelines
```

## Tech Stack

### Frontend
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: TailwindCSS 4
- **Package Manager**: pnpm
- **Linting**: ESLint 9 + Prettier
- **Testing**: TypeScript type checking

### Backend
- **Framework**: Laravel 12
- **Language**: PHP 8.2+
- **Database**: SQLite (dev) / MySQL or PostgreSQL (prod)
- **API**: RESTful with Laravel Sanctum auth
- **Testing**: Pest/PHPUnit
- **Queue**: Database/Redis
- **Cache**: Redis/File

## Getting Started

### Prerequisites
- Node.js 20+
- pnpm 12+
- PHP 8.2+
- Composer 2+

### Development Setup

#### Frontend
```bash
cd frontend
pnpm install
pnpm dev
```

#### Backend
```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
npm install && npm run build
php artisan serve
```

## Deployment

### GitHub Actions CI/CD

The repository includes automated workflows:

| Workflow | Trigger | Description |
|----------|---------|-------------|
| `ci.yml` | Push/PR to main | Runs backend tests + frontend lint/typecheck/build |
| `backend-tests.yml` | Reusable | Laravel test suite across PHP 8.2-8.4 |
| `frontend/ci.yml` | Push/PR to main | Next.js lint, type-check, build |
| `deploy.yml` | Push to main / manual | Deploys to production |

### Environment Variables

#### Backend (.env)
```env
APP_NAME="Paabazaa"
APP_ENV=production
APP_KEY=base64:...
APP_DEBUG=false
APP_URL=https://api.paabazaa.com

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=paabazaa
DB_USERNAME=paabazaa
DB_PASSWORD=secure_password

CACHE_DRIVER=redis
QUEUE_CONNECTION=redis
SESSION_DRIVER=redis

SANCTUM_STATEFUL_DOMAINS=paabazaa.com
```

#### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=https://api.paabazaa.com
NEXT_PUBLIC_APP_URL=https://paabazaa.com
```

### Production Deployment

#### Backend (VPS/Server)
```bash
# On server
git clone https://github.com/paabazaa/paabazaa.git
cd paabazaa/backend
composer install --no-dev --optimize-autoloader
cp .env.example .env
# Edit .env with production values
php artisan key:generate
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
npm ci && npm run build
```

#### Frontend (Vercel - Recommended)
1. Connect GitHub repo to Vercel
2. Set root directory to `frontend/`
3. Add environment variables
4. Deploy

### GitHub Secrets Required

For deployment workflow, add these secrets in GitHub repo settings:
- `VERCEL_TOKEN` - Vercel access token
- `VERCEL_ORG_ID` - Vercel organization ID
- `VERCEL_PROJECT_ID` - Vercel project ID

## API Documentation

API routes are prefixed with `/api/v1/`:

| Module | Endpoints |
|--------|-----------|
| Auth | `/auth/login`, `/auth/register`, `/auth/logout`, `/auth/me` |
| Courses | `/courses`, `/courses/{slug}`, `/courses/{slug}/enroll` |
| Lessons | `/lessons/{id}`, `/lessons/{id}/progress` |
| Assessments | `/assessments/{id}`, `/assessments/{id}/submit` |
| Certificates | `/certificates/{number}/verify` |
| Payments | `/payments`, `/payments/{id}/webhook` |
| Forums | `/forums`, `/forums/{id}/posts` |

## License

MIT License - see LICENSE file for details.
