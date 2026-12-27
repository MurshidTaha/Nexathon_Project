(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PulseRankFeeds = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const SOURCES = ['Hacker News', 'DEV Community', 'Personal'];
  const TOPICS = {
    AI: ['ai', 'llm', 'machine learning', 'openai', 'agents', 'neural', 'chatgpt', 'transformer'],
    Programming: ['javascript', 'typescript', 'python', 'rust', 'golang', 'react', 'coding', 'developer', 'sql', 'database', 'programming', 'webdev', 'frontend', 'backend'],
    Security: ['security', 'cybersecurity', 'privacy', 'vulnerability', 'malware', 'encryption', 'auth'],
    'Infrastructure': ['cloud', 'docker', 'kubernetes', 'devops', 'linux', 'server', 'network', 'distributed', 'observability'],
    Science: ['science', 'physics', 'space', 'research', 'biology', 'climate', 'astronomy', 'mathematics'],
    Business: ['startup', 'startups', 'business', 'economy', 'finance', 'founder', 'market', 'funding', 'product'],
    Design: ['design', 'ux', 'ui', 'css', 'accessibility', 'typography', 'figma'],
    Career: ['career', 'interview', 'job', 'jobs', 'hiring', 'learning', 'education', 'work']
  };
  const STOPWORDS = new Set(['about','after','before','from','into','that','this','their','there','these','those','what','when','where','which','while','with','your','have','been','will','would','could','should','using','through','than','more','most','best','new','how','why','the','and','for','are','you','can','our','not','all']);
  const text = (value, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  function safeUrl(value) {
    try {
      const url = new URL(value);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
      url.hash = '';
      return url.href;
    } catch { return null; }
  }
  function canonicalUrl(value) {
    const valid = safeUrl(value);
    if (!valid) return null;
    const url = new URL(valid);
    for (const key of [...url.searchParams.keys()]) {
      if (key.toLowerCase().startsWith('utm_') || ['fbclid', 'gclid', 'mc_cid', 'mc_eid'].includes(key.toLowerCase())) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url.href;
  }
  function plain(value) {
    return text(value, 8000).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  }
  function classify(title, description, tags = []) {
    const input = [title, description, ...tags].join(' ').toLowerCase();
    const words = input.match(/[a-z0-9+#-]+/g) || [];
    let category = 'Technology';
    let highest = 0;
    for (const [name, keywords] of Object.entries(TOPICS)) {
      const score = keywords.filter(keyword => keyword.includes(' ') ? input.includes(keyword) : words.includes(keyword)).length;
      if (score > highest) { highest = score; category = name; }
    }
    const inferred = (title.toLowerCase().match(/[a-z0-9+#-]+/g) || []).filter(word => word.length > 2 && !STOPWORDS.has(word));
    return { category, tags: [...new Set([...tags.map(tag => text(tag, 40).toLowerCase()), ...inferred])].filter(Boolean).slice(0, 10) };
  }
  function pointsScore(points, scale = 100) {
    return Math.min(100, Math.round(100 * Math.log1p(Math.max(0, Number(points) || 0)) / Math.log1p(scale)));
  }
  function normalizeStory(raw, rank = 0) {
    if (!raw || raw.type !== 'story' || raw.dead || raw.deleted || !raw.title || !Number.isInteger(raw.id)) return null;
    const url = safeUrl(raw.url || `https://news.ycombinator.com/item?id=${raw.id}`);
    if (!url) return null;
    const title = text(raw.title);
    const description = plain(raw.text);
    return { id: `hn-${raw.id}`, title, description, ...classify(title, description),
      creator: text(raw.by, 80) || 'Hacker News', timestamp: new Date((Number(raw.time) || 0) * 1000).toISOString(),
      url, discussion: `https://news.ycombinator.com/item?id=${raw.id}`, source: 'Hacker News',
      contentType: 'Article', points: Math.max(0, Number(raw.score) || 0), comments: Math.max(0, Number(raw.descendants) || 0),
      engagementScore: pointsScore(raw.score, 300), trendingScore: Math.max(0, 100 - rank * 2) };
  }
  function normalizeDev(raw, rank = 0) {
    if (!raw || !Number.isInteger(raw.id) || !raw.title) return null;
    const url = safeUrl(raw.url || raw.canonical_url);
    if (!url) return null;
    const title = text(raw.title), description = plain(raw.description);
    const tags = Array.isArray(raw.tag_list) ? raw.tag_list.filter(tag => typeof tag === 'string') : [];
    const points = Math.max(0, Number(raw.public_reactions_count) || 0);
    const timestamp = Date.parse(raw.published_at);
    if (!Number.isFinite(timestamp)) return null;
    return { id: `dev-${raw.id}`, title, description, ...classify(title, description, tags),
      creator: text(raw.user?.name || raw.user?.username, 80) || 'DEV Community', timestamp: new Date(timestamp).toISOString(),
      url, discussion: url, source: 'DEV Community', contentType: 'Article', points,
      comments: Math.max(0, Number(raw.comments_count) || 0), engagementScore: pointsScore(points, 100),
      trendingScore: Math.max(0, 100 - rank * 3) };
  }
  function personalArticle({ title, url, tags = [], description = '' }, now = Date.now()) {
    const link = safeUrl(url);
    const label = text(title);
    if (!link || !label) throw new Error('Enter a title and a valid HTTP or HTTPS URL.');
    return { id: 'personal-' + encodeURIComponent(canonicalUrl(link)), title: label, description: text(description),
      ...classify(label, description, tags), creator: new URL(link).hostname, timestamp: new Date(now).toISOString(),
      url: link, source: 'Personal', contentType: 'Article', points: 0, comments: 0, engagementScore: 0, trendingScore: 0 };
  }
  function mergeArticles(articles) {
    const byId = new Map(), byUrl = new Set();
    for (const article of articles) {
      if (!article?.id || !article.title || !SOURCES.includes(article.source)) continue;
      const url = canonicalUrl(article.url);
      if (!url || byId.has(article.id) || byUrl.has(url)) continue;
      byUrl.add(url); byId.set(article.id, article);
    }
    return [...byId.values()];
  }
  async function requestJson(url, fetcher, timeout = 12000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetcher(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } finally { clearTimeout(timer); }
  }
  async function hackerNews(fetcher = fetch, limit = 32) {
    const base = 'https://hacker-news.firebaseio.com/v0/';
    const ids = await requestJson(base + 'topstories.json', fetcher);
    if (!Array.isArray(ids)) throw new Error('Invalid Hacker News response.');
    const unique = [...new Set(ids)].filter(Number.isInteger).slice(0, limit);
    const results = [];
    for (let offset = 0; offset < unique.length; offset += 8) {
      const batch = await Promise.allSettled(unique.slice(offset, offset + 8).map(id => requestJson(base + `item/${id}.json`, fetcher)));
      batch.forEach((result, index) => { if (result.status === 'fulfilled') results.push(normalizeStory(result.value, offset + index)); });
    }
    const articles = results.filter(Boolean);
    if (!articles.length) throw new Error('Hacker News returned no available stories.');
    return articles;
  }
  async function devCommunity(fetcher = fetch, limit = 30) {
    const articles = await requestJson(`https://dev.to/api/articles?top=7&per_page=${limit}`, fetcher);
    if (!Array.isArray(articles)) throw new Error('Invalid DEV response.');
    const normalized = articles.map(normalizeDev).filter(Boolean);
    if (!normalized.length) throw new Error('DEV returned no available articles.');
    return normalized;
  }
  async function loadFeeds(fetcher = fetch) {
    const results = await Promise.allSettled([hackerNews(fetcher), devCommunity(fetcher)]);
    return ['Hacker News', 'DEV Community'].map((source, index) => results[index].status === 'fulfilled'
      ? { source, articles: results[index].value, error: null }
      : { source, articles: [], error: String(results[index].reason?.message || 'Unavailable') });
  }
  return { SOURCES, TOPICS, safeUrl, canonicalUrl, classify, normalizeStory, normalizeDev, personalArticle, mergeArticles, hackerNews, devCommunity, loadFeeds };
}));
