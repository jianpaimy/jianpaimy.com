# Janpai Trading Co., Limited — Corporate Website

Static marketing site for **Janpai Trading Co., Limited** (Hong Kong).
Plain HTML5 + CSS3 + vanilla JavaScript — no framework, no build step, no third-party runtime dependency.

**Live site:** <https://jianpaimy.github.io/jianpaimy.com/>
**Production domain:** <https://jianpaimy.com/>

---

## Business scope

1. International trade of general goods
2. Merchandise procurement and distribution
3. Brand promotion
4. Business consultation and supporting supply chain services

The mobile management application (Google Play / Apple App Store) is a first-class
business line that integrates all four of the above.

## Company details

| | |
|---|---|
| Company | Janpai Trading Co., Limited |
| Office | RM 5076, 5/F, YAU LEE CENTRE, NO. 45 HOI YUEN RD, KWUN TONG, HONG KONG |
| Website | jianpaimy.com |
| Business support | support@jianpaimy.com |
| Key accounts | xuyangpei@jianpaimy.com |

## Repository layout

```
index.html          Home
services.html       Business scope + mobile management app
culture.html        Mission, vision, values, milestones
news.html           Filterable news archive
contact.html        Contact cards, enquiry form, office map
privacy.html        Privacy policy (18 sections)
terms.html          Terms of service (18 sections)
404.html            Not-found page (served by GitHub Pages and Apache)

css/style.css       The single stylesheet — design tokens, components, animations, responsive
js/main.js          The single script — header/footer injection, SEO, JSON-LD, sprite loader,
                    reveal observer, mobile nav, news filter, form validation
images/sprite.svg   The single sprite — 25 icons + 14 mascots, all currentColor-driven
images/*.png        Placeholder imagery (replace with real photography, same filenames)
robots.txt          Allow all + sitemap pointer
sitemap.xml         Seven URLs
.htaccess           HTTPS force, index.html→/ 301, custom 404, gzip, cache headers
app-ads.txt         Empty placeholder for ad-network seller IDs
tools/              Development helpers (not part of the deployed site)
```

## Sharing rules (enforced across every page)

- CSS lives **only** in `css/style.css` — pages may not contain `<style>` or `style=""`.
- JavaScript lives **only** in `js/main.js` — pages may not contain inline scripts.
- Header and footer are injected by `js/main.js`; pages only carry
  `<header id="site-header"></header>` and `<footer id="site-footer"></footer>`.
- Icons are referenced as `<svg class="ico"><use href="#id"></use></svg>`;
  mascots as `<span data-mascot="cat"></span>`. The sprite is fetched once and injected.
- Animations use the utility classes only (`.reveal`, `.stagger`, `.fade-up`, …) —
  no inline `@keyframes`.

## Local development

```powershell
node tools\serve.mjs 8080      # http://127.0.0.1:8080/
```

The site fetches `images/sprite.svg` at runtime, so it **must** be served over HTTP —
opening `index.html` with `file://` breaks the icon sprite.

## Quality gates

```powershell
node tools\audit.mjs           # static conformance: ids, images, links, legacy values, scope copy
node tools\browser-check.mjs   # real Chrome via CDP: mobile layout, menu, filters, form validation
node tools\make-placeholders.mjs  # regenerate images/*.png placeholders
```

`audit.mjs` and `browser-check.mjs` both exit non-zero on failure, so they can be wired
into CI before every deploy.

## Deployment

**GitHub Pages** — already live at <https://jianpaimy.github.io/jianpaimy.com/>.
Published from the `main` branch, root path. Pushes to `main` trigger a rebuild.

**Custom domain `jianpaimy.com`** — point DNS (currently on Alibaba Cloud DNS) at GitHub Pages:

| Host | Type | Value |
|---|---|---|
| `@` | A | `185.199.108.153` |
| `@` | A | `185.199.109.153` |
| `@` | A | `185.199.110.153` |
| `@` | A | `185.199.111.153` |
| `www` | CNAME | `jianpaimy.github.io` |

Then add a `CNAME` file containing `jianpaimy.com` to the repository root and let
GitHub Pages issue the certificate.

**Apache** — `.htaccess` is included for a traditional host: it forces HTTPS, redirects
`/index.html` → `/`, serves `404.html`, and enables gzip plus long-lived caching for
`css/`, `js/` and `images/`. GitHub Pages ignores `.htaccess`; that file is for Apache only.

## SEO

Each page ships minimal static meta (title, description, canonical, Open Graph, Twitter).
`js/main.js` re-applies the same values from a single configuration object and injects
`Organization` JSON-LD. Canonical URLs always use `https://jianpaimy.com/…` and never
contain `index.html`.
