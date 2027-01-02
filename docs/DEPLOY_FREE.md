# Going live free — website hosting & domain (owner guide)

Cutroom is a static app (`output: "export"` in `next.config.*`): after
`npm run build` everything lives in `out/`, and user data never leaves
the device. That means **hosting can be lifetime free** — there is no
server to run.

## Lifetime-free hosting (recommended: Cloudflare Pages)

1. Create a free account at <https://dash.cloudflare.com>.
2. **Workers & Pages → Create → Pages → Connect to Git** and select
   the `venkatasai7032/cutroom` repository.
3. Build settings: **Build command `npm run build`**, **Build output
   directory `out`**. Framework preset can be left as "None"/Next.js
   static — the output dir above is what matters.
4. Deploy. You get a free `https://<your-name>.pages.dev` URL with
   free HTTPS, unlimited static requests, and auto-deploys on every
   push to the connected branch. No credit card, no monthly bill —
   this free tier is the lifetime-free path for a static app.

Alternative: **Netlify** (app.netlify.com → Add new site → Import an
existing project → same build command/output dir) gives a free
`*.netlify.app` URL and allows commercial use on free. Avoid Vercel's
free Hobby plan for this — it restricts commercial/ad-supported use.

## Domain: what is and is not free

- **Free subdomains are lifetime free** (`*.pages.dev`,
  `*.netlify.app`) — start with one of these.
- A **custom domain** (`.in`/`.com`) cannot be legitimately free
  forever: domains are rented yearly (~₹900–₹1,500/year). "Lifetime
  free domain" offers are expiring leftovers or card traps — skip.
- Later, when revenue exists: buy a domain anywhere (Cloudflare
  Registrar at cost, or Porkbun), then in Cloudflare Pages → your
  project → **Custom domains** add it and create the shown CNAME in
  DNS. HTTPS is automatic.

## app-ads.txt (for AdMob)

`public/app-ads.txt` is already in the repo as a commented template.
Replace its comment with your real line from AdMob (Apps → your app →
app-ads.txt), e.g.:

```
google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
```

Commit that change and the free deploy serves it at
`https://<your-domain>/app-ads.txt` automatically. Use that same URL
as the developer website in Play Console.

## Caveats (honest fine print)

- Free tiers can change limits someday; today Cloudflare Pages free
  allows unlimited static requests and 500 builds/month — far above
  this app's needs. Files must be under 25 MiB each (Cutroom's are).
- No server cost ever appears because there is no backend: accounts,
  cloud storage or server rendering would be the only thing that
  could add a bill, and Cutroom has none of those by design.
