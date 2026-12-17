import { readFile } from 'node:fs/promises';
const key = process.env.DEVTO_API_KEY?.trim();
if (!key) throw Error('Add DEVTO_API_KEY to .env.local');
const canonical_url = 'https://cert-trust.vercel.app/blog';
const title = 'How I built a certificate verifier that lets students keep their grades private';
const headers = {
  'api-key': key,
  'User-Agent': 'CertTrust publisher',
};
async function api(endpoint, options = {}) {
  const res = await fetch('https://dev.to/api/' + endpoint, {
    headers: options.body ? { ...headers, 'Content-Type': 'application/json' } : headers,
    redirect: 'error',
    ...options,
  });
  if (!res.ok) throw Error('DEV request failed with status ' + res.status);
  return res.json();
}
for (let page = 1; ; page++) {
  const batch = await api('articles/me/all?per_page=30&page=' + page);
  const existing = batch.find((a) => a.canonical_url === canonical_url || a.title === title);
  if (existing) {
    console.log(existing.published ? 'Already published' : 'Existing draft', existing.url);
    process.exit(0);
  }
  if (batch.length < 30) break;
}
if (!process.argv.includes('--publish')) throw Error('Pass --publish to publish on DEV');
const article = {
  title,
  canonical_url,
  published: true,
  body_markdown: await readFile('docs/devto.md', 'utf8'),
  tags: ['nextjs', 'typescript', 'opensource', 'webdev'],
};
const result = await api('articles', { method: 'POST', body: JSON.stringify({ article }) });
console.log(result.url);
