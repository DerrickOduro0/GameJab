# GameJab

The eFootball Mobile community: player accounts, a discussion feed, knockout cups, live brackets, streams and an all-time player table. Built with Next.js and Postgres, and installable on phones.

## Run it on your PC

Needs Node 22.6 or newer.

```
npm install
npm run dev
```

On your own computer, an admin account is made for you the first time a page loads. The login is printed in the terminal and saved in `.data/organiser-login.txt`, which Git ignores. Delete that file and restart to get a new password. To choose your own, set `LOCAL_ORGANISER_USERNAME` and `LOCAL_ORGANISER_PASSWORD` in `.env.local`. An empty local database also starts with sample data (`LOCAL_SAMPLE=off` stops that). None of this ever runs on the live site. With no `DATABASE_URL`, data is saved in the `.data` folder by a built-in Postgres engine, so there is nothing else to install. Run only one dev server at a time. After updating the code, restart it so the tables update.

## Put it online

1. Create a Postgres database (Neon, Supabase, Railway or your own server).
2. On your host, set `DATABASE_URL`, `SETUP_CODE`, `SITE_URL` and `SITE_TIME_ZONE`. See `.env.example`.
3. Deploy. Vercel runs `vercel-build`, which updates the tables and then builds. On any other host, run `npm run db:migrate`, `npm run build`, then `npm start`.
4. Open `/organiser` on the live site straight away and create your account with the setup code. Then remove `SETUP_CODE`.

On serverless hosts such as Vercel, use your database's pooled connection string. The site must be on HTTPS for sign-in and for installing on phones. If you host it yourself, put it behind a proxy that sets `X-Real-IP` to the visitor's address, because the attempt limits rely on it.

## Streams

Anyone signed in can press **Go live** on Watch and add a YouTube live link, which plays on the site, or a TikTok live link, which opens TikTok. A stream shows until its owner ends it, or for four hours. Staff can take one down. For an official broadcast, add a YouTube link to the cup or match in the dashboard and mark the match as live.

**YouTube chat.** Set `YOUTUBE_API_KEY` (a Google Cloud API key limited to the YouTube Data API v3) and a stream's chat shows beside it on every device. Google's free limit covers about three hours of steady streaming a day, and checks slow down as it runs out. Without a key, computers can open YouTube's own chat box and phones get a link.

## Run a competition

New competition, choose a style, open sign-ups, confirm players, make the draw. Players report results and the table or bracket moves on. The styles are knockout, league, groups, groups then knockout, and Champions League style. Tick **Save this style** to use a set-up again. When every table match is played, press **Start the knockout**. Changing an earlier knockout result clears the later matches it affects.

**Match days.** Each round lasts the number of days you choose and ends at midnight in `SITE_TIME_ZONE`. If a match isn't played, a player who said they were ready wins 3–0. If both were ready, a league match is a 0–0 draw and a knockout match gets one extra day. If neither was, a league match is lost by both, and a knockout match is yours to decide.

## The flag

One player holds the flag until someone beats them. Start it from **The flag** in the dashboard by choosing the first holder. After that it runs itself: players join a line, matches start one at a time, a win or a draw keeps the flag, and a holder who never says they're ready loses it to a challenger who does. Someone who loses waits 3 days before challenging the same player again, and a holder plays at most 2 flag matches a day (`lib/flag.ts`). Handing the flag to someone else is also how you fix a wrong result.

## Match reminders and phone alerts

Alerts need HTTPS on the live site and nothing else: the keys are made on first use and kept in the database. On iPhone they only work once the site is added to the Home Screen.

Players are reminded about 15 minutes before kick-off. On Vercel with Supabase, each deploy sets up a five-minute check inside the database by itself, and `/api/health` says when it last ran. Any visit to the site checks too. On another host, set `CRON_SECRET`, then have a scheduler such as cron-job.org call `https://your-site/api/reminders` every five minutes with the header `Authorization: Bearer <your CRON_SECRET>`.

## Scores

Both players report the score on the match page. If they agree, it's saved and the bracket moves on. If they don't, or someone didn't show, the cup page in the dashboard marks the match “Needs you”.

## Look after the community

- **Reports** (in the dashboard) lists what players have flagged. **People** is where you suspend accounts, choose moderators and make password reset links.
- In **People**, open someone and choose a role. A moderator handles reports and suspends players. A co-organiser does that and runs cups and highlights too. Neither can see phone numbers, delete a cup, undo a draw, or change roles and settings, and a co-organiser can't decide a match they're playing in.
- **Settings** has a blocked word list. Fill it in before you open to the public.
- Forgot the organiser password? Stop the site, run `npm run organiser:reset`, and open the link it prints.

## Where things are

- `lib/cup.ts`, `lib/league.ts`, `lib/days.ts`: knockout, table and deadline rules (tested by `npm test`)
- `lib/db/schema.ts`: database tables. After changing it, run `npm run db:generate`, then `npm run db:migrate`
- `lib/queries.ts`, `lib/community.ts`: everything the public pages read. They never read phone numbers
- `lib/safety.ts`: what posts and comments may contain
- `app/actions`: everything that changes data
- `lib/look.ts`, `components/Avatar.tsx`, `Crest.tsx`, `Scene.tsx`: avatars, crests and backgrounds. Add new choices to the end of each list, because saved looks store positions
- `components`, `app/globals.css`: the look
- `public/sw.js`, `app/manifest.ts`: the installable app

## Privacy

WhatsApp numbers are optional and shown only to the player and the organiser. Players can delete their own account. Deleting a cup deletes its entries and numbers. Read `app/privacy/page.tsx` and `app/rules/page.tsx` before launch and change anything that isn't true for you.
