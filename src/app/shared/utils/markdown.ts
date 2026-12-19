/**
 * Rendu Markdown minimal et sûr pour les pages de contenu (`ContentPage.body`).
 *
 * Aucune dépendance : le texte source est d'abord échappé en entier (tout HTML
 * saisi dans le back-office ressort donc en texte), puis seules les balises
 * ci-dessous sont produites. Les liens n'acceptent que `http(s)`, `mailto`,
 * `tel`, les chemins internes et les ancres. Le résultat passe en plus par
 * l'assainisseur d'Angular (`[innerHTML]`) dans `MarkdownComponent`.
 *
 * Pris en charge : titres `#` à `####`, paragraphes, listes `-`/`*`/`1.`,
 * citations `>`, filet `---`, **gras**, *italique*, `code`, [liens](url),
 * retour à la ligne (deux espaces ou `\` en fin de ligne).
 */

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

const SAFE_URL = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;

function inline(escaped: string): string {
  // Le code est mis de côté pour ne pas y interpréter le gras ou les liens.
  const codes: string[] = [];
  let out = escaped.replace(/`([^`]+)`/g, (_m, code: string) => {
    codes.push(`<code>${code}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label: string, url: string) => {
    const href = url.replace(/&amp;/g, '&');
    if (!SAFE_URL.test(href)) {
      return match;
    }
    const external = /^https?:\/\//i.test(href);
    return `<a href="${escapeHtml(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  out = out
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/(^|[\s(])_([^_\s][^_]*)_(?=$|[\s).,;:!?])/g, '$1<em>$2</em>');
  return out.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => codes[Number(i)]);
}

/** Titres décalés d'un cran : le `<h1>` appartient à la page. */
const HEADING_TAGS = ['h2', 'h2', 'h3', 'h4'];

export function renderMarkdown(source: string | null | undefined): string {
  if (!source || !source.trim()) {
    return '';
  }
  const lines = escapeHtml(source.replace(/\r\n?/g, '\n')).split('\n');
  const html: string[] = [];
  let paragraph: string[] = [];
  let list: { tag: 'ul' | 'ol'; items: string[] } | null = null;
  let quote: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      html.push(`<p>${paragraph.join(' ')}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      html.push(`<${list.tag}>${list.items.map((item) => `<li>${item}</li>`).join('')}</${list.tag}>`);
      list = null;
    }
  };
  const flushQuote = () => {
    if (quote.length) {
      html.push(`<blockquote><p>${quote.join(' ')}</p></blockquote>`);
      quote = [];
    }
  };
  const flushAll = () => {
    flushParagraph();
    flushList();
    flushQuote();
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushAll();
      continue;
    }
    const heading = /^(#{1,4})\s+(.+?)\s*#*$/.exec(line);
    if (heading) {
      flushAll();
      const tag = HEADING_TAGS[heading[1].length - 1];
      html.push(`<${tag}>${inline(heading[2])}</${tag}>`);
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flushAll();
      html.push('<hr>');
      continue;
    }
    const bullet = /^\s*[-*+]\s+(.+)$/.exec(line);
    const ordered = /^\s*\d+[.)]\s+(.+)$/.exec(line);
    if (bullet || ordered) {
      flushParagraph();
      flushQuote();
      const tag = bullet ? 'ul' : 'ol';
      if (!list || list.tag !== tag) {
        flushList();
        list = { tag, items: [] };
      }
      list.items.push(inline((bullet ?? ordered)![1]));
      continue;
    }
    // `>` est déjà échappé en `&gt;` à ce stade.
    const quoted = /^\s*&gt;\s?(.*)$/.exec(line);
    if (quoted) {
      flushParagraph();
      flushList();
      quote.push(inline(quoted[1]));
      continue;
    }
    if (list && /^\s{2,}\S/.test(raw)) {
      // Ligne de continuation d'un élément de liste.
      list.items[list.items.length - 1] += ` ${inline(line.trim())}`;
      continue;
    }
    flushList();
    flushQuote();
    const hardBreak = /( {2,}|\\)$/.test(raw);
    paragraph.push(inline(line.replace(/\\$/, '').trim()) + (hardBreak ? '<br>' : ''));
  }
  flushAll();
  return html.join('\n');
}
