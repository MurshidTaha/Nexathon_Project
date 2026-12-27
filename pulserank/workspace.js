(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./feeds.js'), require('./recommender.js'));
  else root.PulseRankWorkspace = factory(root.PulseRankFeeds, root.PulseRankEngine);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (Feeds, Engine) {
  'use strict';
  const KEY = 'pulserank-reading-workspace-v2';
  const limit = 2000;
  const strings = values => Array.isArray(values) ? [...new Set(values.filter(value => typeof value === 'string'))].slice(0, limit) : [];
  const plainText = (value, max = 300) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const bounded = value => Math.max(0, Math.min(100, Number(value) || 0));
  function sanitizeArticle(raw) {
    if (!raw || typeof raw !== 'object' || !Feeds.SOURCES.includes(raw.source)) return null;
    const id = plainText(raw.id, 2048);
    const title = plainText(raw.title);
    const url = Feeds.safeUrl(raw.url);
    if (!id || !title || !url || ['__proto__', 'constructor', 'prototype'].includes(id)) return null;
    const time = Date.parse(raw.timestamp);
    return { id, title, url, source: raw.source, description: plainText(raw.description),
      category: plainText(raw.category, 50) || 'Technology', tags: strings(raw.tags).map(tag => plainText(tag, 40).toLowerCase()).filter(Boolean).slice(0, 10),
      creator: plainText(raw.creator, 80), timestamp: Number.isFinite(time) ? new Date(time).toISOString() : new Date(0).toISOString(),
      discussion: Feeds.safeUrl(raw.discussion), contentType: 'Article',
      points: Math.max(0, Number(raw.points) || 0), comments: Math.max(0, Number(raw.comments) || 0),
      trendingScore: bounded(raw.trendingScore), engagementScore: bounded(raw.engagementScore) };
  }
  function sanitize(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const articles = Feeds.mergeArticles((Array.isArray(source.articles) ? source.articles : []).slice(0, limit).map(sanitizeArticle).filter(Boolean));
    const allowedIds = new Set(articles.map(article => article.id));
    const ranking = Engine.sanitizeState(source.ranking);
    ranking.profile.interests = strings(ranking.profile.interests).map(topic => plainText(topic, 50)).filter(Boolean).slice(0, 20);
    for (const key of ['savedIds', 'skippedIds', 'viewedIds']) {
      ranking.signals[key] = strings(ranking.signals[key]).filter(id => allowedIds.has(id));
    }
    const lastFetch = {};
    for (const name of Feeds.SOURCES.slice(0, 2)) {
      const time = Date.parse(source.lastFetch?.[name]);
      if (Number.isFinite(time)) lastFetch[name] = new Date(time).toISOString();
    }
    return { version: 2, articles, ranking, readIds: strings(source.readIds).filter(id => allowedIds.has(id)), lastFetch };
  }
  function load(storage) {
    try { return sanitize(JSON.parse(storage.getItem(KEY) || 'null')); }
    catch { return sanitize(null); }
  }
  function protectedIds(workspace) {
    return new Set([...workspace.ranking.signals.savedIds, ...workspace.ranking.signals.skippedIds, ...workspace.readIds]);
  }
  function refresh(workspace, results, now = Date.now()) {
    const keptIds = protectedIds(workspace);
    const successful = new Set(results.filter(result => !result.error).map(result => result.source));
    const kept = workspace.articles.filter(article => article.source === 'Personal' || keptIds.has(article.id) || !successful.has(article.source));
    const updated = results.filter(result => !result.error).flatMap(result => result.articles);
    const byId = new Map(updated.map(article => [article.id, article]));
    const retained = kept.map(article => byId.get(article.id) || article);
    const lastFetch = { ...workspace.lastFetch };
    successful.forEach(name => { lastFetch[name] = new Date(now).toISOString(); });
    return sanitize({ ...workspace, articles: Feeds.mergeArticles([...retained, ...updated]).slice(0, limit), lastFetch });
  }
  function eligibleArticles(workspace, section = 'inbox', { source = 'All sources', query = '' } = {}) {
    const { savedIds, skippedIds, postReactions } = workspace.ranking.signals;
    const read = new Set(workspace.readIds);
    const saved = new Set(savedIds);
    const hidden = new Set([...skippedIds, ...Object.keys(postReactions).filter(id => postReactions[id] === 'dislike')]);
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return workspace.articles.filter(article => {
      const id = article.id;
      const matchesSection = section === 'saved' ? saved.has(id) && !read.has(id) && !hidden.has(id)
        : section === 'read' ? read.has(id)
        : section === 'hidden' ? hidden.has(id)
        : !saved.has(id) && !read.has(id) && !hidden.has(id);
      const content = [article.title, article.description, article.creator, article.category, ...article.tags].join(' ').toLowerCase();
      return matchesSection && (source === 'All sources' || article.source === source) && terms.every(term => content.includes(term));
    });
  }

  function counts(workspace) {
    return Object.fromEntries(['inbox', 'saved', 'read', 'hidden'].map(section => [section, eligibleArticles(workspace, section).length]));
  }

  function view(workspace, section = 'inbox', { source = 'All sources', query = '', order = 'recommended', now = Date.now() } = {}) {
    const eligible = eligibleArticles(workspace, section, { source, query });
    const byId = new Map(eligible.map(article => [article.id, article]));
    let items = Engine.recommend(eligible, workspace.ranking, { nowMs: now, skipDiversity: order !== 'recommended' }).items.map(item => ({ ...item, article: byId.get(item.post.id) }));
    if (order === 'newest') items.sort((a, b) => Date.parse(b.article.timestamp) - Date.parse(a.article.timestamp));
    if (order === 'popular') items.sort((a, b) => b.article.points - a.article.points);
    return items;
  }
  function interact(workspace, articleId, action, now = Date.now()) {
    const next = sanitize(workspace);
    if (!next.articles.some(article => article.id === articleId)) return next;
    if (action === 'read' || action === 'unread') {
      next.readIds = action === 'read' ? [...new Set([...next.readIds, articleId])] : next.readIds.filter(id => id !== articleId);
      if (action === 'read') {
        const result = Engine.applyInteraction(next.ranking, next.articles, articleId, 'view', { skipDiff: true, nowMs: now });
        if (result.ok) next.ranking = result.state;
      }
      return next;
    }
    if (action === 'restore') {
      next.ranking.signals.skippedIds = next.ranking.signals.skippedIds.filter(id => id !== articleId);
      if (next.ranking.signals.postReactions[articleId] === 'dislike') {
        const result = Engine.applyInteraction(next.ranking, next.articles, articleId, 'dislike', { toggle: true, skipDiff: true, nowMs: now });
        if (result.ok) next.ranking = result.state;
      }
      return next;
    }
    const result = Engine.applyInteraction(next.ranking, next.articles, articleId, action, { toggle: true, skipDiff: true, nowMs: now });
    if (result.ok) next.ranking = result.state;
    return next;
  }
  function addLink(workspace, fields, now = Date.now()) {
    const article = Feeds.personalArticle(fields, now);
    const existing = workspace.articles.find(item => Feeds.canonicalUrl(item.url) === Feeds.canonicalUrl(article.url));
    if (existing) {
      let next = interact(workspace, existing.id, 'restore', now);
      next = interact(next, existing.id, 'unread', now);
      return next.ranking.signals.savedIds.includes(existing.id) ? next : interact(next, existing.id, 'save', now);
    }
    if (workspace.articles.length >= limit) throw new Error('Workspace is full. Export a backup before adding more links.');
    const next = sanitize({ ...workspace, articles: [article, ...workspace.articles] });
    return interact(next, article.id, 'save', now);
  }
  function importBackup(value) {
    if (!value || value.version !== 2 || !Array.isArray(value.articles)) throw new Error('Choose a valid PulseRank JSON backup.');
    return sanitize(value);
  }
  return { KEY, sanitize, load, refresh, view, counts, interact, addLink, importBackup };
}));
