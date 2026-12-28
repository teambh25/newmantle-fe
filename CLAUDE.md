# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is **뉴맨틀** (NewMantle), a Korean word-guessing game built with Next.js. It's an improved version of "꼬맨틀" where players guess daily words based on semantic similarity scores. The app is deployed at https://newmantle.kr.

## Development Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint

# Run tests (Vitest)
npm test
npx vitest run -t "힌트"    # run tests whose name matches

# Screen before/after diff + text contrast check (see scripts/visual/README.md)
npm run visual                    # HEAD → working tree; report at .visual/index.html
npm run visual -- --base main     # main → working tree
```

## Docs and Code Comments

- Docs hold rules and guidelines, not descriptions of how the code works
- Code explains itself: where something is not obvious, add a short comment that says why, in the code
- Do not reference docs or doc sections from code comments, and do not describe code in docs. A link between the two means every change has to be made in two places, and one side goes stale

## Testing

Test rules (what to test, mocking, TDD workflow, harness rules):

@src/test/README.md

## Architecture

### Tech Stack
- **Framework**: Next.js 14.2.4 with App Router
- **Styling**: Tailwind CSS with custom Pretendard font
- **UI Components**: Radix UI primitives with shadcn/ui styling
- **Analytics**: Amplitude for user tracking
- **Language**: TypeScript with strict mode

### Project Structure
```
src/
├── app/                    # Next.js App Router pages
│   ├── layout.tsx         # Root layout with metadata and fonts
│   └── page.tsx           # Home page with game interface
├── components/
│   ├── ui/                # Reusable UI components (shadcn/ui)
│   ├── AmplitudeInitializer.tsx  # Analytics setup
│   ├── GameDescription.tsx       # Game rules and FAQ
│   ├── classic/, excel/      # Theme-specific game UI (NewMantleForm, HintButton, GiveUpButton)
│   └── Footer.tsx               # App footer
├── utils/
│   ├── api.ts             # API client for backend communication
│   ├── amplitude.ts       # Analytics tracking utilities
│   └── date.ts            # Date formatting utilities
├── hooks/                 # Custom React hooks
├── test/                  # Test harness (see src/test/README.md); *.test.ts(x) live next to the code
└── static/                # Static assets
```

### Key Features
- **Daily Word Game**: Players guess Korean words with similarity scoring
- **API Integration**: Communicates with backend for word validation and hints
- **Analytics**: Tracks user interactions via Amplitude
- **Responsive Design**: Mobile-first with Tailwind CSS
- **SEO Optimized**: Korean OpenGraph metadata and structured data

### API Integration
- Base URL configured via `NEXT_PUBLIC_API_BASE_URL` environment variable
- Spec: `docs/api/game-v2.md` (game API), `docs/api/stats.md` (stats API). v1 `/quizzes/...` endpoints are deprecated; use v2 only
- These specs are copies of the server repo's docs. Do not edit them here: change them in `newmantle-game`, then run `./docs/api/sync.sh`
- Auth required: `Authorization: Bearer <Supabase JWT>` or `X-Guest-Id: <uuid>` (exactly one)
- `{date}` is a KST `YYYY-MM-DD` string; only today and yesterday (KST) are accessible, others return 422
- Game endpoints:
  - `GET /v2/quizzes/{date}/guess/{word}` - Submit a guess. `rank` is 1~999 when ranked, `-1` when out of rank, `null` when correct
  - `GET /v2/quizzes/{date}/hint/{rank}` - Word at the given rank (`0 <= rank <= 999`); `rank=0` returns the answer's initial consonants
  - `GET /v2/quizzes/{date}/give-up` - Returns the answer
- Hint / give-up game rules: `docs/rules/hint-giveup.md`
- Game requests have a 3-second timeout with AbortController

### State Management
- Uses React built-in state (useState, useEffect)
- Game state persisted in localStorage via custom hooks
- No external state management library

### Styling Conventions
- Tailwind CSS with custom design system
- Pretendard font family for Korean text
- Blue color scheme (#2563eb) for primary branding
- Responsive breakpoints: sm (640px+), md (768px+)

### Environment Variables
- `NEXT_PUBLIC_API_BASE_URL` - Backend API endpoint
- `.env` holds production values. `.env.development` (tracked) is read only by `npm run dev`, overrides `.env`, and is never read by `next build`

### Development Mode (`npm run dev`)
Spec: `docs/specs/dev-mode/`. The game server and Supabase are production even in development, so keep dev records identifiable.
- **Fixed guest id**: `NEXT_PUBLIC_DEV_GUEST_ID` in `.env.development`. `ensureGuestId()` replaces any stored guest id with it, so every dev guest request sends this `X-Guest-Id`. The temporary guest (login-outage "play without record") uses it too. Ignored in production builds. To change it, use a new `crypto.randomUUID()` value (lowercase, hyphenated)
- **Amplitude off**: `.env.development` sets `NEXT_PUBLIC_AMPLITUDE_API_KEY` empty, so the SDK is not initialized (`docs/rules/amplitude.md` 7)
- **Sentry off**: sends only when `NODE_ENV === "production"` (`docs/rules/sentry.md` 5)
- To see real Amplitude/Sentry delivery, run a local production build: `npm run build && npm start`
- **Login**: use the dedicated test Google account, never a personal one. Logging in links the guest's last 7 days of records to that account
- **Removing dev records** (before server-side analysis): delete lines whose `user_id` is the fixed guest id or the test account's Supabase user id from `logs/raw-events/*.jsonl` on the game server (only rotated files; today's file is still being written, rotation is 15:00 UTC) and from any collected copies. Guest stats live only in Redis and expire after 7 days

### Korean Localization
- All UI text in Korean
- Special handling for Unicode strings in API responses
- Korean date formatting (YYYY-MM-DD)
- OpenGraph metadata in Korean (ko_KR locale)