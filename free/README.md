# Your own copy of Lexicommons, with no payment card

This folder runs the app on Cloudflare's free plan. The app's R2 file storage (which needs a card) is replaced by
the D1 database and static files. This is not a setup the original project supports. The app's own `src/` is unchanged.

## Set up (works from an iPad)

At dash.cloudflare.com:

1. **Storage & databases → D1 SQL database → Create database.** Name it `lexicommons`. Copy its Database ID.
2. **Storage & databases → Workers KV → Create instance.** Name it `lexicommons`. Copy its ID.
3. Put both IDs in `free/wrangler.jsonc` (`PASTE_D1_DATABASE_ID`, `PASTE_KV_NAMESPACE_ID`) and commit.
4. **Workers & Pages → Create application → Import a repository → Get started.** Pick `Sobhead/lexicommons`.
   - Project name: `lexicommons`
   - Build command: `node free/build.mjs`
   - Deploy command: `npx wrangler deploy -c free/wrangler.jsonc`
   - **Save and Deploy**
5. Open https://lexicommons.makssobo321.workers.dev. The first visit shows "Setting up your copy" and refreshes by
   itself until it is done.

## On the Samsung phone

Open the address in Chrome, create your account, then menu (⋮) → **Add to Home screen**.

## Good to know

- Anyone who has the address can make an account. After yours is made, set `SIGNUPS` to `"paused"` in
  `free/wrangler.jsonc`.
- Speaking uses the phone browser's speech recognition; the downloadable on-device model is not included.
- Email, sign-in with Google, GitHub or Apple, cloud storage sync and the AI key feature are off.
- The free plan has tight limits (10 ms of processing per request), so some heavier features may fail.
- Every push to the repository builds and deploys again.
