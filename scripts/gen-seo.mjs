import { writeFileSync } from "node:fs";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://cutroom.example"
).replace(/\/$/, "");

// public/robots.txt
const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
writeFileSync("public/robots.txt", robotsTxt);

// public/sitemap.xml
const pages = [
  { loc: "/", changefreq: "weekly", priority: "1.0" },
  { loc: "/editor", changefreq: "weekly", priority: "0.8" },
  { loc: "/projects", changefreq: "weekly", priority: "0.5" },
  { loc: "/privacy", changefreq: "monthly", priority: "0.3" },
];

const urlEntries = pages
  .map(
    (p) => `  <url>
    <loc>${SITE_URL}${p.loc}</loc>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`
  )
  .join("\n");

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>
`;
writeFileSync("public/sitemap.xml", sitemapXml);

console.log(`Generated robots.txt and sitemap.xml for ${SITE_URL}`);
