# GameJab

A community eFootball Mobile knockout site, built with Next.js.

## Run it

```
npm install
npm run dev
```

- Site: http://localhost:3000
- Organiser panel: http://localhost:3000/organiser

## Where things are

- `lib/cup.ts`: players, round dates and the knockout rules
- `lib/video.ts`: reads YouTube and TikTok links
- `components/CupProvider.tsx`: loads and saves the data
- `app/globals.css`: all the styling

## Before you launch

Scores, videos and entries are saved in one browser only, so visitors do not see
the organiser's changes, and entries do not reach the organiser. A shared
database (for example Supabase) goes in `components/CupProvider.tsx`.

`/organiser` has no login. Add one at the same time as the database, and let only
the organiser read entries, because they hold phone numbers.
# GameJab
