// Writes src/lib/lastmod.json: the real date each public page file last changed in git.
// Runs before every build (see "prebuild" in package.json). Falls back to today if git history is unavailable.
import { execSync } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';

const routes = {
  '/': ['src/app/page.tsx', 'src/components/HomeContent.tsx'],
  '/courses': ['src/app/courses/page.tsx'], '/categories': ['src/app/categories/page.tsx'],
  '/learning-paths': ['src/app/learning-paths/page.tsx'], '/instructors': ['src/app/instructors/page.tsx'],
  '/search': ['src/app/search/page.tsx'], '/register': ['src/app/register/page.tsx'],
  '/contact': ['src/app/contact/page.tsx'], '/help': ['src/app/help/page.tsx'], '/community': ['src/app/community/page.tsx'],
  '/enterprise': ['src/app/enterprise/page.tsx'], '/pricing': ['src/app/pricing/page.tsx'],
  '/accessibility': ['src/app/accessibility/page.tsx'], '/privacy': ['src/app/privacy/page.tsx'],
  '/terms': ['src/app/terms/page.tsx'], '/cookies': ['src/app/cookies/page.tsx'], '/refunds': ['src/app/refunds/page.tsx'],
};
const today = new Date().toISOString();
const out = {};
for (const [route, files] of Object.entries(routes)) {
  let best = '';
  for (const f of files) {
    if (!existsSync(f)) continue;
    try {
      const d = execSync(`git log -1 --format=%cI -- ${f}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (d > best) best = d;
    } catch {}
  }
  out[route] = best || today;
}
writeFileSync('src/lib/lastmod.json', JSON.stringify(out, null, 2) + '\n');
console.log(`lastmod.json written for ${Object.keys(out).length} pages`);
