// Post-build : génère un index.html par page (titre, description, canonical, Open Graph,
// contenu texte de repli) + 404.html + sitemap.xml. Exécuté après `vite build`.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const seo = JSON.parse(readFileSync(join(root, 'src', 'seo.json'), 'utf8'));
const template = readFileSync(join(dist, 'index.html'), 'utf8');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const LANGS = ['FR', 'EN'];
// Même règle d'adresses que src/LanguageContext.tsx : l'anglais est sous /en/.
const href = (path, lang) => (lang === 'EN' ? '/en' : '') + path;
const urlOf = (path, lang) => seo.siteUrl + href(path === '/' ? '/' : path + '/', lang);
const alternates = (path) => [['fr', 'FR'], ['en', 'EN'], ['x-default', 'EN']].map(([hreflang, lang]) => [hreflang, urlOf(path, lang)]);

function setTag(html, regex, replacement) {
  if (!regex.test(html)) throw new Error(`Balise introuvable : ${regex}`);
  return html.replace(regex, replacement);
}

function render(path, lang) {
  const d = seo.routes[path][lang];
  const url = urlOf(path, lang);
  let html = setTag(template, /<html lang="[^"]*"/, `<html lang="${lang.toLowerCase()}"`);
  html = setTag(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(d.title)}</title>`);
  html = setTag(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${esc(d.description)}" />`);
  html = setTag(html, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />` + alternates(path).map(([hreflang, alt]) => `\n    <link rel="alternate" hreflang="${hreflang}" href="${alt}" />`).join(''));
  html = setTag(html, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`);
  html = setTag(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(d.title)}" />`);
  html = setTag(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(d.description)}" />`);
  html = setTag(html, /<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${esc(d.title)}" />`);
  html = setTag(html, /<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${esc(d.description)}" />`);
  const nav = Object.keys(seo.routes)
    .map((p) => `<a href="${href(p, lang)}">${esc(seo.routes[p][lang].h1.split(' — ')[0])}</a>`)
    .join(' ');
  const faqHtml = (d.faq || []).map((f) => `<h2>${esc(f.q)}</h2><p>${esc(f.a)}</p>`).join('');
  const fallback = `<main style="padding:24px;font-family:monospace"><h1>${esc(d.h1)}</h1><p>${esc(d.text)}</p>${faqHtml}<nav>${nav}</nav></main>`;
  if (d.faq) {
    const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: d.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
    html = html.replace('</head>', `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n  </head>`);
  }
  return setTag(html, /<!--prerender-->/, fallback);
}

for (const lang of LANGS) {
  for (const path of Object.keys(seo.routes)) {
    const out = join(dist, href(path, lang), 'index.html');
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, render(path, lang));
  }
}

// 404 : même application, mais non indexable (GitHub Pages renvoie ce fichier avec un statut 404).
let notFound = template.replace(/<!--prerender-->/, '');
notFound = notFound.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, follow" />');
notFound = notFound.replace(/<link rel="canonical"[^>]*>\s*/, '');
writeFileSync(join(dist, '404.html'), notFound);

const today = new Date().toISOString().slice(0, 10);
const urls = LANGS.flatMap((lang) =>
  Object.keys(seo.routes).map((p) => {
    const priority = p === '/' ? '1.0' : p === '/projects' || p === '/robot-de-surveillance' ? '0.9' : '0.7';
    const links = alternates(p).map(([hreflang, alt]) => `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${alt}" />\n`).join('');
    return `  <url>\n    <loc>${urlOf(p, lang)}</loc>\n${links}    <lastmod>${today}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
  }),
).join('\n');
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
);
console.log(`Prérendu : ${Object.keys(seo.routes).length} pages × ${LANGS.length} langues + 404.html + sitemap.xml`);
