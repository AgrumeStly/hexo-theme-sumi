'use strict';
const { stripHTML, unescapeHTML } = require('hexo-util');

hexo.extend.helper.register('post_preview', function (post) {
  // Guard before reading any description, excerpt or rendered content.
  if (post.encrypt || post.password) return /^en/i.test(hexo.config.language) ? 'Enter the password to read this post.' : /^zh[-_](HK|TW)/i.test(hexo.config.language) ? '這篇手記已加密，請輸入密碼閱讀全文。' : '文章已加密，请输入密码阅读全文。';
  for (const field of ['description', 'excerpt', 'content']) {
    const source = String(post[field] || '');
    const prose = source
      .replace(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*\[\[(?:(?!<\/p>)[\s\S])*<\/p>/gi, ' ')
      .replace(/<li\b[^>]*>(?:(?!<\/li>)[\s\S])*class=["']math\b(?:(?!<\/li>)[\s\S])*<\/li>/gi, ' ')
      .replace(/\[\[[^\]]+\]\]/g, ' ')
      .replace(/<(script|style|pre|figure|table|code)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      // Whole prose paragraphs containing formulas are omitted to avoid previews
      // with missing operands and sentence fragments after TeX removal.
      .replace(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*?<span\b[^>]*class=["'][^"']*\bmath\b[^"']*["'](?:(?!<\/p>)[\s\S])*?<\/p>/gi, ' ')
      .replace(/<span\b[^>]*class=["'][^"']*\bmath\b[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, ' ')
      .replace(/<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/gi, ' ')
      .replace(/<\/p>|<br\s*\/?>/gi, ' ');
    const text = unescapeHTML(stripHTML(prose)).replace(/\s+/g, ' ').trim().replace(/^(?:Link\b\s*)?→?\s*/i, '');
    if (!text || /^\d{4}-\d\d-\d\d$/.test(text) || /^[·，。、；\s]+$/.test(text)) continue;
    const chars = Array.from(text);
    return chars.length > 120 ? chars.slice(0, 120).join('') + '…' : text;
  }
  return '';
});
