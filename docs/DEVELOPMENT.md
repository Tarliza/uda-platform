# UDA development notes

## Status
This branch is an **application foundation**, not a functioning production service. The six public routes are informational and deliberately do not simulate live accounts, courses, clients or partnerships. The existing approved project requirements remain in the master planning record.

## Local setup
1. Install a current supported Node.js LTS release and npm.
2. Run `npm ci` using the committed `package-lock.json`.
3. Copy `.env.example` to `.env.local`. The UDA Supabase project URL is present; obtain the project's **publishable** key from the Supabase dashboard and provide it only in the local environment or Vercel environment settings. Never use a service-role/secret key in a `NEXT_PUBLIC_` variable.
4. Run `npm run dev` and inspect `http://localhost:3000`.
5. Run `npm run typecheck`, `npm run lint`, and `npm run build` before merging.

## Backend
- Dedicated Supabase project: `uda-platform` (`hgemgzzywqzbydqhpjct`), region `eu-west-1`.
- As of 12 November 2026: healthy, no UDA application tables yet, and no application-specific RLS policies yet.
- The platform security advisor flagged execute access on the automatic-RLS helper. Access from `PUBLIC`, `anon` and `authenticated` was revoked, and the security advisor was rechecked with no remaining warnings.
- Data API exposure is opt-in per user-selected project settings. Explicit grants and table-specific RLS policies will still be required.
- No student, school or client data should be inserted until the relevant access controls are implemented and tested.

## Remaining setup
- Implement database schema/migrations and test RLS authorization for member, minor, mentor, institution, club and client contexts.
- Configure authenticated sessions and Next.js server-side authorization checks.
- Connect a dedicated Vercel project and configure environment variables in Vercel without committing credentials.
- Add shadcn/ui components as feature interfaces are designed; they are not installed yet.
- Add PWA icons and offline handling before claiming the app works offline.
- Review accessibility, mobile layout, privacy and safeguarding before any public release.

## Architecture
One Next.js App Router codebase with separate public routes for Home, About UDA, UDA Learn, UDA Connect, UDA Works and Get Involved. Shared backend capabilities will be implemented with clear role and data boundaries.
