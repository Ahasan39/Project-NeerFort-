# NeerFort — Shield your Build.

> **Status:** Phase 1 & Phase 2 Complete — On Hold (`v1.0` Static Production Release)
>
> **Production:** [https://neerfort.com](https://neerfort.com) · **GitHub Pages Mirror:** [https://ahasan39.github.io/Project-NeerFort-/](https://ahasan39.github.io/Project-NeerFort-/)

Corporate web presence for **NeerFort**, a Bangladesh-based civil engineering, structural & seismic retrofitting, geotechnical stabilization, and turnkey construction firm.

---

## Project Overview

`v1.0` is a fast, responsive, zero-framework static production website engineered for institutional credibility, strict security headers, and clean lead capture.

### Key Features (`v1.0`)
- **Photography-First Hero Slider:** Accessible, keyboard- and `prefers-reduced-motion`-aware full-bleed showcase with responsive WebP imagery.
- **Integrated Services Catalogue:** Six core engineering disciplines with expandable technical scope drawers and direct inquiry preselection.
- **Tiered Project Portfolio Showcase:** Filterable flagship projects (verified site photography + disclosed illustrative concept visuals) with interactive case-sheet modals.
- **Team & Leadership Carousel:** Continuous looping carousel with swipe/drag, keyboard navigation, and accessible focus handling.
- **Interactive Bangladesh Locations Map:** Clickable/keyboard-navigable regional project footprint across Dhaka, Gazipur, Chattogram/Mirsarai, Narayanganj, Savar, Manikganj, and Bandarban.
- **Consultation Lead Form:** 4-field inquiry form integrated with Google Sheets via Google Apps Script (`Code.gs`), featuring client/server validation, honeypot spam filtering, idempotent retries, and a local formatted brief fallback.
- **Direct Contact Dispatch:** Floating WhatsApp inquiry widget, direct `https://wa.me/` chat links, `tel:` call links, and `mailto:` email links across header, contact desk, and footer.

---

## Current Tech Stack (`v1.0` — Static)

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Semantic HTML5 (`index.html`), modern CSS3 (`assets/css/styles.css`), modular Vanilla JavaScript (`assets/js/main.js`) |
| **Lead Capture Backend** | Google Apps Script Web App (`integrations/google-apps-script/Code.gs`) → Google Sheets webhook & sheet formatting utility (`Formatting.gs`) |
| **Hosting & Delivery** | Hostinger Shared Hosting (Apache/LiteSpeed via `.htaccess` + CDN), GitHub Pages mirror |
| **Security & Compliance** | Strict `Content-Security-Policy` (SHA-256 hash-allowlisted inline scripts, no `'unsafe-inline'`), HSTS, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, canonical HTTPS apex redirect (`www` → `neerfort.com`), and Zero-PII analytics hygiene |

---

## Analytics & Conversion Tracking Setup (Verified & Active)

All custom conversion and contact events are centralized in `assets/js/main.js` via safe guard helpers (`trackGAEvent` and `trackMetaEvent`) so ad-blockers or blocked scripts never interrupt site functionality.

### Google Analytics 4 (GA4)
- **Measurement ID:** `G-RRMVLYQGQ8`
- **Data Stream:** `NeerFort Website` (`https://neerfort.com`)
- **Enhanced Measurement Hygiene:**
  - `Outbound clicks` **disabled** (prevents duplicate clicks and avoids capturing `?text=` WhatsApp query parameters).
  - `Form interactions` **disabled** (prevents noisy unvalidated `form_submit` triggers alongside confirmed lead tracking).
  - `Redact data` (`Email active`) **enabled**.
- **Active Events:**
  - `page_view` — Base `gtag.js` tag inside `<head>`.
  - `generate_lead` — Fired **only post-confirmation** after Google Apps Script returns `ok: true` with a valid lead reference (`{ form_name: 'consultation_form', method: 'google_apps_script', project_type, status: 'confirmed' }`).
  - `whatsapp_click` — Fired on direct WhatsApp links and valid floating WhatsApp widget submits (`{ method, link_type: 'whatsapp', location }`).
  - `contact` — Fired on `tel:` and `mailto:` clicks (`{ method: 'phone' | 'email', link_type: 'tel' | 'mailto', location }`).

### Meta Pixel
- **Pixel / Dataset ID:** `1244920648201404` (`NeerFort Website`)
- **Active Standard Events:**
  - `PageView` — Base Meta Pixel tag inside `<head>` + HTML5-valid `<noscript>` fallback at the start of `<body>` (styled via `.is-hidden` to preserve strict `style-src`).
  - `Contact` — Fired on WhatsApp link clicks, valid floating WhatsApp widget submits, phone call (`tel:`) clicks, and email (`mailto:`) clicks (`{ content_name, content_category }`).
  - `Lead` — Fired **only post-confirmation** on verified consultation form submission (`{ content_name: 'consultation_form', content_category: project_type }`).
- **Security & Traffic Permissions:**
  - Traffic allow list restricted strictly to `neerfort.com`.
  - **Strict Zero-PII Policy:** No names, phone numbers, email addresses, lead reference IDs, form message text, raw `href` values, or WhatsApp message payloads are ever sent to GA4 or Meta Pixel endpoints.

### Strict CSP Alignment (`.htaccess`)
- External script origins are explicitly allowlisted (`https://www.googletagmanager.com`, `https://connect.facebook.net`), along with GA4 and Meta collection endpoints in `connect-src` and `img-src`.
- Inline `<script>` init blocks in `index.html` (and the Google Fonts `onload` handler) are permitted strictly by their exact SHA-256 hashes without `'unsafe-inline'`.
- **Maintenance Note:** If any inline script block in `index.html` is edited (including whitespace), recompute its SHA-256 hash and update `Content-Security-Policy` in `.htaccess`.

---

## Future Roadmap (`v2.0` — Dynamic Full-Stack Migration)

When development resumes for `v2.0`, the static `v1.0` site is planned to migrate into a full-stack web application:

- **Planned Architecture:** **Laravel** + **React** + **Inertia.js** + **Tailwind CSS** + **MySQL**
- **Planned Capabilities:**
  - **Dynamic CMS & Admin Dashboard:** Manage construction projects, portfolio galleries, engineering services, team profiles, client logos, and optimized media uploads directly from an admin panel.
  - **MySQL Lead & Consultation Management:** Database-backed inquiry tracking, status workflows, search/filtering, and internal notes (replacing or supplementing the `v1.0` Google Sheets integration).
  - **Security & Access Control:** Server-side request validation, authentication, and role-based access control (RBAC) for engineering and administrative staff.
  - **Server-Side Tracking (Optional):** Meta Conversions API (CAPI) with event deduplication alongside existing browser Meta Pixel (`1244920648201404`) and GA4 (`G-RRMVLYQGQ8`) instrumentation.

---

## Project Structure

```text
Project-NeerFort-/
├── index.html                        # Production landing page (SEO, JSON-LD, GA4 & Meta Pixel base tags)
├── .htaccess                         # Hostinger Apache/LiteSpeed rules (HTTPS redirect, strict CSP, caching, compression)
├── robots.txt                        # Search engine crawl rules
├── sitemap.xml                       # XML sitemap for https://neerfort.com/
├── README.md                         # Project documentation, analytics setup, and v2.0 roadmap
├── assets/
│   ├── css/
│   │   └── styles.css                # Complete design system & responsive layout styles
│   ├── js/
│   │   └── main.js                   # Modular client interactions, form workflow & zero-PII event tracking
│   ├── images/                       # Responsive WebP/JPG hero, project, concept & team photography
│   ├── clients/                      # Organization / industry exposure WebP logos
│   └── logo/                         # Brand lockups, SVG favicon & Apple touch icon
└── integrations/
    └── google-apps-script/           # Version-controlled backend scripts (blocked from public web access by .htaccess)
        ├── Code.gs                   # Lead capture Web App endpoint (validation, rate-limit, deduplication)
        ├── Formatting.gs             # Google Sheets lead tracker & dashboard formatting utility
        ├── appsscript.json           # Apps Script project manifest
        └── README.md                 # Apps Script deployment notes
```

---

## Local Development & Deployment

### Running Locally
Because `v1.0` is a static site with no build step, serve the repository root using any local HTTP server:

```bash
# Option 1: Python 3
python -m http.server 8000

# Option 2: Node.js (npx)
npx serve .
```

Then open `http://localhost:8000` in your browser.

> **Note:** `.htaccess` security headers (including `Content-Security-Policy`) are enforced on Apache/LiteSpeed servers (Hostinger production) and are ignored by local static servers and GitHub Pages.

### Deployment Checklist (Hostinger Production)
1. Push verified changes to the `main` branch on GitHub (`origin/main`).
2. Deploy the latest `main` commit from Hostinger hPanel (or allow auto-deploy webhook to complete).
3. If `assets/css/styles.css` or `assets/js/main.js` was modified, ensure the `?v=` query parameter in `index.html` is bumped (currently `styles.css?v=20261130c` and `main.js?v=20261130d`).
4. Purge the Hostinger **CDN / LiteSpeed cache** from hPanel so updated HTML, assets, and `.htaccess` headers serve immediately.
5. Verify `https://neerfort.com` in DevTools (**0 CSP/console errors**) and confirm live events in **GA4 Realtime** and **Meta Events Manager**.
