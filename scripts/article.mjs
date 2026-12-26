import { clean } from './parse.mjs';

// Hinweise zu Cookies, Werbung und Abos gehören nicht zum Artikel.
const BOILERPLATE = /^Sie entscheiden darüber, wie Sie|Browser-AddOns|Adblocker|Cookies|Newsletter|KI-News ohne Hype|jetzt abonnieren|Abonniere|kuratiert von Menschen/i;

// Fließtext eines Artikels: Absätze und Zwischentitel ohne Navigation, Werbung und Bildtexte.
export function articleText(html, max = 6000) {
  const start = Math.max(html.search(/<div[^>]+class="article-body/), html.search(/<div[^>]+id="ss-storyWrapper/), html.search(/<div[^>]+class="[^"]*entry-content/));
  const body = (start >= 0 ? html.slice(start) : html.match(/<article[\s\S]*<\/article>/)?.[0] ?? html)
    .replace(/<(script|style|figure|figcaption|aside|nav|footer|form)\b[\s\S]*?<\/\1>/gi, ' ');
  return [...body.matchAll(/<(p|h2|h3|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => clean(m[2])).filter(t => t.length > 40 && !BOILERPLATE.test(t)).join('\n').slice(0, max);
}
