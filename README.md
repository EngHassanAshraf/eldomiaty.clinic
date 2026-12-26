# Eldomiaty Clinic

Eldomiaty Clinic is a bilingual (Arabic/English), RTL-first web application for a private OB/GYN and IVF clinic. It combines a public marketing site with a member portal where authenticated users can view medical content, request access to paid materials, and submit payment verification requests.

> **Sensitive data.** This application handles confidential medical information. Do not commit real patient data, credentials, or secrets to the repository. The repository contains no real patient data; all test data is fictional and clearly tagged. Follow the clinic's data-handling and retention policies at all times.

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [Who Uses It](#who-uses-it)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Database Setup](#database-setup)
- [Development Workflow](#development-workflow)
- [Available Scripts](#available-scripts)
- [Project Structure](#project-structure)
- [Access Control and Data Handling](#access-control-and-data-handling)
- [Deployment](#deployment)
- [Documentation](#documentation)
- [Additional Notes](#additional-notes)

## Project Overview

The project serves three groups:

1. **Public visitors** who want to learn about the clinic, its services, branches, doctors, and contact information.
2. **Registered members** who can access medical content, request access to paid materials, and submit payment requests for subscription activation.
3. **Administrators** (the `ADMIN` role) who manage users, payment requests, payment methods, medical files, content, and operational settings.

## Features

### Public-facing site
- Marketing pages with hero, services, statistics, about, branches, testimonials, and contact sections.
- Bilingual Arabic/English UI with Arabic as the default locale and full RTL support.
- Interactive branch map with directions links.
- Articles and informational content rendered from structured content.
- SEO metadata, including sitemaps, robots rules, and structured data.
- WhatsApp and contact call-to-action components.

### Member portal
- Registration, login, email verification, and password reset.
- Authenticated access to medical files and paid content.
- Paid-content gating so premium materials are only available after activation.
- Payment request flow with an optional note (for example a transfer reference), screenshot upload, and admin review.
- Maintenance mode that redirects non-admin visitors to a dedicated page.

### Admin dashboard
- User management.
- Payment request review and decision flow.
- Payment method configuration.
- Medical file upload, editing, replacement (full file and preview), and deletion.
- Per-file access-log filtering so staff can see who viewed a specific file.
- Retention policies, automated retention sweeps, and manual deletion.
- Audit logging for important actions, with restricted metadata to avoid exposing sensitive details.
- Content and settings management.

### Operational
- Scheduled background jobs for notifications and retention processing.
- Audit and access-log review for compliance and troubleshooting.

## Who Uses It

- **Prospective patients** browse the public site and contact the clinic.
- **Registered patients** sign in to view approved medical content and manage payment requests.
- **Clinic staff and administrators** manage records, review requests, configure payment methods, and oversee file access and retention.

## Getting Started

### Prerequisites
- A supported Node.js runtime and npm.
- A relational database.
- Object storage for medical PDFs and payment screenshots.
- An email delivery service for verification and reset messages.
- A strong, unique secret for signing authentication tokens.

### Installation
1. Clone the repository:
   ```bash
   git clone <repo-url>
   cd eldomiaty-clinic
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create your local environment file from the example:
   ```bash
   cp .env.example .env.local
   ```

4. Fill in the required values. The exact key names and expectations are documented in [.env.example](.env.example); never commit the resulting file.

5. Generate any local build artifacts required by the project (see the scripts in [package.json](package.json)).

6. Start the development server:
   ```bash
   npm run dev
   ```

The app should be available at http://localhost:3000.

### Typical onboarding flow
1. Create `.env.local` from the example file and fill in the required values.
2. Install dependencies.
3. Point the application at your database and storage.
4. Start the development server.
5. Register a user, verify it if required, log in, and test file access and payment request submission.
6. If you need admin access, create or promote a user in the database or through your local setup.

## Environment Configuration

The project expects several environment variables. A template with the exact key names is available in [.env.example](.env.example). Do not commit real values.

| Purpose | Required | Notes |
|---|---|---|
| Database connection for the application | Yes | Used for normal runtime queries |
| Database connection for migrations | Yes | Separate from the runtime connection where required |
| Object storage endpoint and credentials | Yes | Used for uploads and signed URLs |
| Authentication signing secret | Yes | Must be long, random, and unique per environment |
| Email delivery credentials | Recommended | Needed for verification and reset messages |
| Public application URL | Optional | Used for links and generated content |
| Storage bucket names | Optional | Defaults may apply; override if needed |
| Token lifetimes | Optional | Adjust carefully; shorter values increase sign-in frequency |
| Rate-limit and job secrets | Optional in development, required in production | Keep server-side and out of the browser |

### Notes
- Keep all secrets server-side and out of client bundles.
- Rotate any secret that may have been exposed; rotation can invalidate existing sessions.
- Use different values for development, staging, and production.
- Never commit `.env` files or local credentials files.

## Database Setup

The repository includes a database schema and migration history.

### Recommended setup flow
1. Prepare a relational database.
2. Set the database connection values in your environment.
3. Apply the pending migrations (see [docs/MIGRATION_NOTES.md](docs/MIGRATION_NOTES.md) and the scripts in [package.json](package.json)).
4. If you are working locally and want to create migrations from schema changes, use the project's local migration workflow.
5. Seed the database if needed:
   ```bash
   npm run db:seed
   ```

### Data model overview
The schema includes:
- users, sessions, and verification/reset state
- medical files and preview files
- payment requests and payment method settings
- access logs and audit logs
- system settings
- notifications/outbox entries and retention policies

## Development Workflow

### Local development
- Run the app with `npm run dev`.
- Test public pages, authentication flows, file access, payment requests, and admin routes.
- Implement server-side API work under `src/app/api`.

### Conventions
- Keep business logic in `src/lib` and UI in `src/components` and `src/app`.
- Add tests for behavior changes; cover important rules and edge cases, including property-based cases where useful.
- Keep audit metadata restricted; log events and non-sensitive identifiers only.
- Follow the guidance in [docs/coding-standards.md](docs/coding-standards.md) and [docs/project-conventions.md](docs/project-conventions.md).

## Available Scripts

From [package.json](package.json):

```bash
npm run dev        # start the app in development mode
npm run build      # production build (also generates local artifacts)
npm run start      # run the production build locally
npm run lint       # run linting
npm test           # run the test suite
npm run db:seed    # seed the database
```

Maintenance and verification helpers live in [scripts/](scripts/) and are intended for local or CI use, not as part of the normal dev server.

## Project Structure

- `src/app/` — pages and route handlers.
- `src/components/` — reusable UI for the marketing site and shared interface.
- `src/contexts/` — authentication and other provider state.
- `src/lib/` — business logic, API clients, auth helpers, storage integrations, auditing, and localization.
- `scripts/` — maintenance, verification, and end-to-end test helpers.
- `public/` — static assets.
- Database schema and migrations live alongside the application configuration.

For the exact tree, use `git ls-files` or your editor's file explorer; the structure above is organizational, not exhaustive.

## Access Control and Data Handling

### Access model
- Public pages are open to unauthenticated visitors.
- Medical files and payment routes require a valid session.
- The dashboard and admin-only actions require the `ADMIN` role.
- Admin access to files is intentionally separated from patient access so staff activity is not recorded as patient access.

### Data handling
- Medical content and payment screenshots are treated as confidential.
- Files are served through short-lived, access-controlled URLs rather than permanent public links.
- Access and audit logs record who accessed what, and when, within the defined policy.
- Audit metadata is restricted to an allowlist so sensitive details are not written into logs.
- Retention policies define how long data is kept; automated sweeps and manual deletion honor them.
- Do not add real patient data, screenshots, or exports to the repository or to chat/issue trackers.

### Configuration safety
- The application refuses to start with a missing or placeholder signing secret.
- Rate-limit, email, and job secrets must be long, random, and server-only.
- Middleware and route handlers rely on runtime configuration; keep it consistent between environments.

## Deployment

The project is prepared for deployment as a server-rendered web application, and a host configuration file is included in the repository root.

### Deployment checklist
- Configure production environment variables in your hosting provider.
- Ensure the database and object storage point to production resources and that required buckets exist and are accessible with server-side credentials.
- Verify the application builds and starts successfully:
  ```bash
  npm run build
  ```
- Confirm scheduled jobs are configured if you rely on them.
- Verify cookie behavior and domain settings if the application relies on cookie-based sessions.

### Notes
- Authentication is enforced server-side; do not rely on client-side hiding for protection.
- Keep production secrets separate from development and never expose service credentials to the browser.

## Documentation

More detailed context lives in [docs/](docs/):
- [docs/architecture.md](docs/architecture.md) — architectural overview.
- [docs/ERD.md](docs/ERD.md) — data model.
- [docs/project-status.md](docs/project-status.md) — current status and known work.
- [docs/MIGRATION_NOTES.md](docs/MIGRATION_NOTES.md) — migration guidance.
- [docs/release-checklist.md](docs/release-checklist.md) — release checks.
- [docs/PROJECT_ANALYSIS.md](docs/PROJECT_ANALYSIS.md) — project analysis.

## Additional Notes

- Some older documentation refers to a removed backend service; the current application is self-contained and uses server-side API routes.
- Keep documentation in sync with behavior; if a feature changes, update this README and the relevant doc in the same change.

*Last reviewed: 2026-12-25*