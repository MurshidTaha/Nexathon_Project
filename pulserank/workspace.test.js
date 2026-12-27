const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('./feeds.js');
const W = require('./workspace.js');
const E = require('./recommender.js');

const now = Date.parse('2026-12-27T12:00:00Z');
const story = (id, title = 'Rust database performance') => F.normalizeStory({
  id, title, type: 'story', by: 'author', score: 80, descendants: 10,
  url: `https://example.test/story/${id}`, time: now / 1000 - 3600
}, id);
const dev = id => F.normalizeDev({
  id, title: 'Python machine learning guide', description: 'Practical examples',
  published_at: new Date(now - 3600000).toISOString(), url: `https://dev.to/test/${id}`,
  tag_list: ['python', 'machine learning'], user: { name: 'Author' }, public_reactions_count: 22
});
const fresh = () => W.sanitize({ articles: [story(1), story(2, 'Climate physics research'), dev(3)] });

test('normalizes real source shapes and rejects unsafe or deleted data', () => {
  assert.equal(story(1).category, 'Programming');
  assert.equal(story(1).source, 'Hacker News');
  assert.equal(dev(3).category, 'AI');
  assert.equal(F.normalizeStory({ id: 1, type: 'story', title: 'deleted', deleted: true }), null);
  assert.equal(F.safeUrl('javascript:alert(1)'), null);
  assert.equal(F.safeUrl('https://name:pass@example.test/'), null);
});
test('canonical URLs remove tracking and deduplicate different sources', () => {
  assert.equal(F.canonicalUrl('https://example.test/?utm_source=x&b=2&a=1#frag'), 'https://example.test/?a=1&b=2');
  const first = story(1);
  const second = { ...dev(3), url: first.url + '?utm_source=example' };
  assert.equal(F.mergeArticles([first, second]).length, 1);
});
test('save, read, unread and restore change the reading queue', () => {
  let state = fresh();
  state = W.interact(state, 'hn-1', 'save', now);
  assert.equal(W.view(state, 'saved', { now }).length, 1);
  assert.equal(W.view(state, 'inbox', { now }).length, 2);
  state = W.interact(state, 'hn-1', 'read', now);
  assert.equal(W.view(state, 'saved', { now }).length, 0);
  assert.equal(W.view(state, 'read', { now }).length, 1);
  state = W.interact(state, 'hn-1', 'unread', now);
  assert.equal(W.view(state, 'saved', { now }).length, 1);
  state = W.interact(state, 'hn-1', 'skip', now);
  assert.equal(W.view(state, 'hidden', { now }).length, 1);
  state = W.interact(state, 'hn-1', 'restore', now);
  assert.equal(W.view(state, 'saved', { now }).length, 1);
});
test('personal links are saved, deduplicated and validated', () => {
  let state = W.addLink(fresh(), { title: 'Useful guide', url: 'https://example.test/guide', tags: ['rust'] }, now);
  assert.equal(W.view(state, 'saved', { now }).length, 1);
  state = W.addLink(state, { title: 'Duplicate', url: 'https://example.test/guide?utm_source=x' }, now);
  assert.equal(W.view(state, 'saved', { now }).length, 1);
  assert.throws(() => W.addLink(state, { title: 'Bad', url: 'javascript:alert(1)' }, now));
});
test('refresh retains saved and cached articles across source failure', () => {
  let state = W.interact(fresh(), 'hn-1', 'save', now);
  state = W.refresh(state, [{ source: 'Hacker News', articles: [story(4)], error: null }, { source: 'DEV Community', articles: [], error: 'offline' }], now);
  assert(state.articles.some(article => article.id === 'hn-1'));
  assert(state.articles.some(article => article.id === 'dev-3'));
  assert(!state.articles.some(article => article.id === 'hn-2'));
  assert.equal(W.view(state, 'saved', { now }).length, 1);
  assert.equal(state.lastFetch['Hacker News'], new Date(now).toISOString());
});
test('search, filter, and sort operate over eligible real stories', () => {
  const state = fresh();
  assert.equal(W.view(state, 'inbox', { query: 'database', now })[0].article.id, 'hn-1');
  assert.equal(W.view(state, 'inbox', { source: 'DEV Community', now }).length, 1);
  assert.equal(W.view(state, 'inbox', { order: 'popular', now })[0].article.points, 80);
});
test('backup roundtrip preserves preferences, saved links and completed items', () => {
  let state = fresh();
  state.ranking.profile = E.createDefaultProfile({ interests: ['rust'] });
  state = W.interact(state, 'hn-1', 'save', now);
  state = W.interact(state, 'hn-2', 'read', now);
  const restored = W.importBackup(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(restored.ranking.profile.interests, ['rust']);
  assert.equal(W.view(restored, 'read', { now }).length, 1);
  assert.equal(W.view(restored, 'saved', { now }).length, 1);
  assert.throws(() => W.importBackup({ version: 1 }));
});
test('personalization uses the current date and selected interests', () => {
  const state = fresh();
  state.ranking.profile = E.createDefaultProfile({ interests: ['rust'], diversityStrength: 0 });
  const articles = W.view(state, 'inbox', { now });
  assert.equal(articles[0].article.id, 'hn-1');
  assert(articles[0].explanations.length > 0);
});
test('mocked API requests load live shapes and tolerate a failed source', async () => {
  const mock = async url => {
    if (url.includes('topstories')) return { ok: true, json: async () => [1, 2] };
    if (url.includes('/item/1')) return { ok: true, json: async () => ({ id: 1, type: 'story', title: 'Live story', by: 'author', score: 8, time: now / 1000 }) };
    if (url.includes('/item/2')) return { ok: false, status: 500 };
    return { ok: false, status: 503 };
  };
  const results = await F.loadFeeds(mock);
  assert.equal(results[0].articles.length, 1);
  assert.equal(results[0].error, null);
  assert.match(results[1].error, /503/);
});
test('malformed local storage is safe and imported unsafe URLs are discarded', () => {
  assert.equal(W.load({ getItem: () => '{' }).articles.length, 0);
  const result = W.importBackup({ version: 2, articles: [{ ...story(1), url: 'javascript:alert(1)' }, story(2)] });
  assert.equal(result.articles.length, 1);
});
