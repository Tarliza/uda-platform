# UDA development notes

## Status
This branch is an **application foundation**, not a functioning production service. The six public routes are informational and deliberately do not simulate live accounts, courses, clients or partnerships. The existing approved project requirements remain in the master planning record.

## Local setup
1. Install a current supported Node.js LTS release and npm.
2. Run `npm install` to generate `package-lock.json` locally (commit the lockfile after validating the build).
3. Copy `.env.example` to `.env.local` and provide only authorized Supabase public URL and publishable/anon key when a project is available. Never commit secrets.
4. Run `npm run dev` and inspect `http://localhost:3000`.
5. Run `npm run typecheck`, `npm run lint`, and `npm run build` before merging.

## Remaining setup
- Configure Supabase project, database migrations, RLS policies, authentication, and safeguarding-first access controls before enabling member features.
- Configure Vercel and protected environment variables.
- Add secure session handling and server authorization, not just UI-level checks.
- Add shadcn/ui components as feature interfaces are designed; none are installed yet.
- Add PWA icons and offline handling before claiming the app works offline.
- Set up automated CI and lock dependency versions after the initial successful install.
- Review accessibility, mobile layout, data privacy, minors' protections and security before any public release.

## Architecture
One Next.js App Router codebase with separate public routes for Home, About UDA, UDA Learn, UDA Connect, UDA Works and Get Involved. Shared backend capabilities will be implemented with clear role and data boundaries. No private student or client data is collected in this foundation.
