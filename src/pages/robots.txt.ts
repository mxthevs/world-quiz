// robots.txt pointing crawlers to the sitemap. Crawlers only read it at the
// root of a host, so under a project base path (user.github.io/repo/) submit
// the sitemap in the search engines' webmaster tools instead.
import type { APIRoute } from 'astro';
import { withBase } from '@/i18n/routes';

export const GET: APIRoute = ({ site }) => {
  const body = [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${new URL(withBase('/sitemap.xml'), site).href}`,
    '',
  ];
  return new Response(body.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
