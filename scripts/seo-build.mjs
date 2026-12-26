// Référencement : à lancer après « ng build » (le Dockerfile le fait).
//   SITE_URL=https://www.exemple.cm node scripts/seo-build.mjs
//
// Produit dans dist/kifaa/browser :
//  - une page HTML par page publique (faq/index.html, pricing/index.html…) avec son titre, sa description,
//    son adresse canonique, ses balises de partage et un texte lisible sans JavaScript (tiré des textes
//    français de l'application) ; l'application Angular le remplace dès son démarrage ;
//  - app-shell.html : la page de repli de l'application (espaces connectés, pages inconnues), non indexée ;
//  - sitemap.xml et robots.txt.
// Sans SITE_URL (adresse publique du site), les adresses absolues (canonique, sitemap, image de partage)
// sont omises : le site fonctionne, mais le référencement est incomplet.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEO_PAGES, SITE_NAME } from '../src/app/core/seo-pages.ts';
import { FR } from '../src/app/i18n/fr.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist', 'kifaa', 'browser');
const shellFile = join(out, 'index.html');
if (!existsSync(shellFile)) { console.error('[seo] dist/kifaa/browser/index.html introuvable : lancer « ng build » avant.'); process.exit(1); }

const rawSite = (process.env.SITE_URL ?? '').trim().replace(/\/+$/, '');
if (rawSite && !/^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(rawSite)) {
  console.error(`[seo] SITE_URL invalide : « ${rawSite} » (attendu : https://domaine.tld, sans chemin).`); process.exit(1);
}
const site = rawSite;
if (!site) { console.warn('[seo] ATTENTION : SITE_URL non défini — pas d’adresse canonique, pas de sitemap.xml.'); }

// Page de repli de l'application, lue une fois avant toute réécriture d'index.html.
const shell = readFileSync(shellFile, 'utf8');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Les textes à variable ({hours}, {p}…) dépendent de la configuration du serveur : retirées du texte statique.
const clean = s => (typeof s === 'string' && !/\{\w+\}/.test(s) ? s : null);
const para = s => (clean(s) ? `<p>${esc(s).replace(/\n/g, '<br>')}</p>` : '');
const list = items => { const li = items.map(clean).filter(Boolean).map(s => `<li>${esc(s)}</li>`).join(''); return li ? `<ul>${li}</ul>` : ''; };
const dl = pairs => pairs.filter(([q, a]) => clean(q) && clean(a))
  .map(([q, a]) => `<h3>${esc(q)}</h3>${para(a)}`).join('');

const faqPairs = Object.keys(FR.faq).filter(k => /^q\d+$/.test(k))
  .sort((a, b) => +a.slice(1) - +b.slice(1)).map(k => [FR.faq[k], FR.faq['a' + k.slice(1)]]);

/** Texte statique de chaque page, repris des textes affichés par l'application (aucune affirmation nouvelle). */
const BODY = {
  '': () => `<h1>${esc(FR.home.title)}</h1>${para(FR.home.subtitle)}
    <h2>${esc(FR.home.f1Title)}</h2>${para(FR.home.f1Text)}
    <h2>${esc(FR.home.f2Title)}</h2>${para(FR.home.f2Text)}
    <h2>${esc(FR.home.f3Title)}</h2>${para(FR.home.f3Text)}
    ${para(FR.home.notMarketplace)}${para(FR.common.notABank)}`,
  'how-it-works': () => `<h1>${esc(FR.how.title)}</h1>${para(FR.site.how?.intro)}
    <ol>${['s1', 's2', 's3', 's4', 's5', 's6', 's7'].map(k => FR.how[k].replace(/ de \{hours\} h/, ''))
      .map(clean).filter(Boolean).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <h2>${esc(FR.how.deliverySupplier)}</h2>${para(FR.how.deliverySupplierText)}
    <h2>${esc(FR.how.deliveryHand)}</h2>${para(FR.how.deliveryHandText)}`,
  security: () => `<h1>${esc(FR.securityPage.title)}</h1>
    ${['verified', 'payment', 'ledger', 'pin', 'devices', 'dispute'].map(k =>
      `<h2>${esc(FR.securityPage[k + 'Title'])}</h2>${para(FR.securityPage[k + 'Text'])}`).join('')}
    ${para(FR.securityPage.warning)}`,
  faq: () => `<h1>${esc(FR.faq.title)}</h1>${para(FR.site.faqIntro)}${dl(faqPairs)}`,
  features: () => `<h1>${esc(FR.site.features.titleA + ' ' + FR.site.features.titleB)}</h1>${para(FR.site.features.intro)}
    ${['escrow', 'wallet', 'tracking', 'proofs', 'chat', 'dispute', 'pin', 'business'].map(k =>
      `<h2>${esc(FR.site.features[k + 'Title'])}</h2>${para(FR.site.features[k + 'Text'])}`).join('')}`,
  about: () => `<h1>${esc(FR.site.about.titleA + ' ' + FR.site.about.titleB)}</h1>${para(FR.site.about.intro)}
    <h2>${esc(FR.site.about.missionTitle)}</h2>${para(FR.site.about.missionText1)}${para(FR.site.about.missionText2)}${para(FR.common.notABank)}`,
  pricing: () => `<h1>${esc(FR.pricing.title)}</h1>${para(FR.pricing.intro)}`,
  contact: () => `<h1>${esc(FR.contact.title)}</h1>${para(FR.site.contactPage.intro)}${para(FR.contact.users)}`,
  register: () => `<h1>${esc(FR.site.createAccount)}</h1>${para(FR.home.subtitle)}`,
  login: () => `<h1>Connexion</h1>`,
  terms: () => `<h1>Conditions générales d’utilisation</h1>`,
  legal: () => `<h1>Mentions légales</h1>`,
  privacy: () => `<h1>Confidentialité et cookies</h1>${para(FR.privacy.intro)}`
};

const nav = `<nav aria-label="Plan du site"><ul>${SEO_PAGES.filter(p => p.index)
  .map(p => `<li><a href="/${p.path}">${esc(p.title.fr.replace(/ \| KIFAA$/, '').replace(/^KIFAA — /, 'Accueil — '))}</a></li>`).join('')}</ul></nav>`;

const orgLd = site ? JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': site + '/#organization', name: SITE_NAME, url: site + '/',
      logo: site + '/icons/icon-512.png', description: FR.common.slogan, areaServed: { '@type': 'Country', name: 'Cameroun' } },
    { '@type': 'WebSite', '@id': site + '/#website', name: SITE_NAME, url: site + '/', inLanguage: 'fr',
      publisher: { '@id': site + '/#organization' } }
  ]
}).replace(/</g, '\\u003c') : null;

function setMeta(html, attr, key, value) {
  const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*">`);
  const tag = `<meta ${attr}="${key}" content="${esc(value)}">`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `  ${tag}\n</head>`);
}

function render(page) {
  const title = page.title.fr, desc = page.description.fr;
  let html = shell.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  html = setMeta(html, 'name', 'description', desc);
  html = setMeta(html, 'name', 'robots', page.index ? 'index, follow' : 'noindex, nofollow');
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', desc);
  const extra = [];
  if (site) {
    const href = site + '/' + page.path;
    extra.push(`<link rel="canonical" href="${esc(href)}">`,
      `<meta property="og:url" content="${esc(href)}">`,
      `<meta property="og:image" content="${esc(site)}/icons/icon-512.png?v=2">`);
    if (page.path === '') { extra.push(`<script type="application/ld+json">${orgLd}</script>`); }
  }
  extra.push(`<meta name="twitter:title" content="${esc(title)}">`, `<meta name="twitter:description" content="${esc(desc)}">`);
  html = html.replace(/<!-- seo:site[^>]*-->/, extra.join('\n  '));
  const body = (BODY[page.path] ?? (() => `<h1>${esc(title)}</h1>`))();
  const content = `<div class="seo-static" style="max-width:860px;margin:0 auto;padding:2rem 1.2rem;font-family:system-ui,sans-serif;line-height:1.55">`
    + `<p><a href="/"><strong>KIFAA</strong></a> — ${esc(FR.common.slogan)}</p>${body}${nav}</div>`;
  return html.replace(/<kf-root>\s*<\/kf-root>/, `<kf-root>${content}</kf-root>`);
}

// 1) Page de repli (espaces connectés, liens à usage unique, adresses inconnues) : jamais indexée.
let fallback = setMeta(shell, 'name', 'robots', 'noindex, nofollow').replace(/<!-- seo:site[^>]*-->/, '');
writeFileSync(join(out, 'app-shell.html'), fallback);

// 2) Pages publiques.
for (const page of SEO_PAGES) {
  const file = page.path ? join(out, page.path, 'index.html') : shellFile;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, render(page));
}

// 3) robots.txt et sitemap.xml.
const robots = ['User-agent: *', 'Disallow: /app', 'Disallow: /admin', 'Disallow: /api/',
  'Disallow: /unsubscribe', 'Disallow: /confirm-email', 'Disallow: /change-password', 'Disallow: /account-deleted', 'Allow: /'];
if (site) { robots.push('', `Sitemap: ${site}/sitemap.xml`); }
writeFileSync(join(out, 'robots.txt'), robots.join('\n') + '\n');

if (site) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = SEO_PAGES.filter(p => p.index).map(p =>
    `  <url><loc>${esc(site + '/' + p.path)}</loc><lastmod>${today}</lastmod><priority>${(p.priority ?? 0.5).toFixed(1)}</priority></url>`);
  writeFileSync(join(out, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
}
console.log(`[seo] ${SEO_PAGES.length} pages publiques, robots.txt${site ? ', sitemap.xml (' + site + ')' : ''} générés.`);
