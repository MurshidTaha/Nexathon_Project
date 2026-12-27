(() => {
  'use strict';
  const Feeds = window.PulseRankFeeds;
  const Engine = window.PulseRankEngine;
  const Workspace = window.PulseRankWorkspace;
  const $ = id => document.getElementById(id);
  const sections = {
    inbox: ['Discover', 'Relevant reads from the technology community, organized around your interests.'],
    saved: ['Reading queue', 'The articles you’ve saved for later. Mark them completed as you finish reading.'],
    read: ['Completed', 'Your reading history, with links back to the original articles.'],
    hidden: ['Hidden', 'Articles you’ve dismissed. Restore them whenever you want.']
  };
  const initialSection = location.hash.slice(1);
  let section = Object.hasOwn(sections, initialSection) ? initialSection : 'inbox';
  let workspace = Workspace.load(localStorage);
  let sourceResults = {};
  let limit = 20, refreshing = false, toastTimer;
  function make(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3600);
  }
  function persist() {
    try { localStorage.setItem(Workspace.KEY, JSON.stringify(workspace)); }
    catch { toast('Could not save to this browser. Export your workspace to keep a backup.'); }
  }
  function dateLabel(value) {
    const hours = Math.floor(Math.max(0, Date.now() - Date.parse(value)) / 3600000);
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    if (hours < 24 * 7) return `${Math.floor(hours / 24)}d ago`;
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(value));
  }
  function navigate(next) {
    if (!Object.hasOwn(sections, next)) return;
    section = next;
    limit = 20;
    $('source').value = 'All sources';
    $('search').value = '';
    if (location.hash !== '#' + next) history.replaceState(null, '', '#' + next);
    window.scrollTo({ top: 0, behavior: 'instant' });
    render();
  }
  function actionButton(label, action, article, pressed = null, extraClass = '') {
    const button = make('button', 'action ' + extraClass, label);
    button.type = 'button';
    button.dataset.articleId = article.id;
    button.dataset.action = action;
    if (pressed !== null) button.setAttribute('aria-pressed', String(pressed));
    button.addEventListener('click', () => {
      workspace = Workspace.interact(workspace, article.id, action);
      persist();
      render();
      const message = action === 'save' ? (workspace.ranking.signals.savedIds.includes(article.id) ? 'Added to reading queue' : 'Removed from reading queue')
        : action === 'like' ? (workspace.ranking.signals.postReactions[article.id] === 'like' ? 'Preference updated' : 'Preference removed')
        : action === 'skip' ? 'Story hidden' : action === 'restore' ? 'Story restored' : action === 'read' ? 'Marked completed' : action === 'unread' ? 'Returned to reading list' : 'Updated';
      toast(message);
    });
    return button;
  }
  function addLink(parent, url, label, className = '') {
    const link = make('a', className, label);
    link.href = Feeds.safeUrl(url) || '#';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    parent.append(link);
    return link;
  }
  function articleCard(item) {
    const article = item.article;
    const card = make('article', 'article');
    card.dataset.source = article.source;
    card.dataset.articleId = article.id;
    const stripe = make('div', 'article-stripe');
    stripe.setAttribute('aria-hidden', 'true');
    const body = make('div', 'article-body');
    const meta = make('div', 'article-meta');
    meta.append(make('span', 'article-source', article.source), make('span', '', article.category), make('span', '', '· ' + dateLabel(article.timestamp)));
    if (article.source !== 'Personal') meta.append(make('span', '', `· ${article.points} points`));
    if (section === 'inbox' && $('sort').value === 'recommended') {
      const score = make('span', 'score', `Match ${item.scorePercent}/100`);
      score.title = 'Heuristic relevance score';
      meta.append(score);
    }
    const title = make('h2');
    const titleLink = addLink(title, article.url, article.title);
    titleLink.addEventListener('click', () => {
      if (!workspace.ranking.signals.viewedIds.includes(article.id)) {
        workspace = Workspace.interact(workspace, article.id, 'view');
        persist();
      }
    });
    body.append(meta, title);
    if (article.description) body.append(make('p', 'article-desc', article.description));
    const tags = make('div', 'article-tags');
    article.tags.slice(0, 5).forEach(tag => tags.append(make('span', 'tag', tag)));
    if (article.discussion && article.discussion !== article.url) {
      const discussion = addLink(tags, article.discussion, `${article.comments} comments ↗`, 'tag');
      discussion.title = 'Open discussion';
    }
    body.append(tags);
    const footer = make('div', 'article-footer'), buttons = make('div', 'buttons');
    const saved = workspace.ranking.signals.savedIds.includes(article.id);
    const liked = workspace.ranking.signals.postReactions[article.id] === 'like';
    if (section === 'hidden') buttons.append(actionButton('Restore', 'restore', article, null, 'save'));
    else if (section === 'read') {
      buttons.append(actionButton('Mark unread', 'unread', article), actionButton(saved ? 'Saved ✓' : 'Save', 'save', article, saved, 'save'));
    } else {
      buttons.append(actionButton(saved ? 'Saved ✓' : '＋ Save', 'save', article, saved, 'save'),
        actionButton(liked ? 'Liked ✓' : '○ More like this', 'like', article, liked),
        actionButton('✓ Mark read', 'read', article),
        actionButton('Hide', 'skip', article));
    }
    const why = make('details', 'why');
    why.append(make('summary', '', 'Why this story?'));
    const reasons = make('ul');
    item.explanations.forEach(reason => reasons.append(make('li', '', reason.text)));
    why.append(reasons);
    footer.append(buttons, why);
    body.append(footer);
    card.append(stripe, body);
    return card;
  }
  function emptyState(filtered) {
    const empty = make('div', 'empty');
    const titles = { inbox: 'You’re all caught up', saved: 'Your reading queue is empty', read: 'No completed articles yet', hidden: 'No hidden articles' };
    empty.append(make('strong', '', filtered ? 'No matching articles' : titles[section]));
    empty.append(make('p', '', filtered ? 'Try another search or source filter.' : section === 'inbox' ? 'Refresh the live sources or add a useful link.' : section === 'saved' ? 'Save a story from Discover or add your own link.' : section === 'read' ? 'Mark a story as read when you finish it.' : 'Hidden stories will appear here so you can restore them.'));
    const button = make('button', 'secondary', filtered ? 'Clear filters' : section === 'inbox' ? 'Refresh feeds' : 'Browse stories');
    button.addEventListener('click', () => {
      if (filtered) { $('search').value = ''; $('source').value = 'All sources'; render(); }
      else if (section === 'inbox') refresh();
      else navigate('inbox');
    });
    empty.append(button);
    return empty;
  }
  function render() {
    const [title, description] = sections[section];
    $('breadcrumb').textContent = title;
    $('section-title').textContent = title;
    $('section-description').textContent = description;
    document.querySelectorAll('[data-section]').forEach(button => {
      const active = button.dataset.section === section;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    const opts = { source: $('source').value, query: $('search').value, order: $('sort').value };
    const items = Workspace.view(workspace, section, opts);
    const counts = Workspace.counts(workspace);
    Object.keys(sections).forEach(name => { document.querySelector(`[data-count="${name}"]`).textContent = counts[name]; });
    $('result-count').textContent = `${items.length} ${items.length === 1 ? 'story' : 'stories'}`;
    const articleList = $('articles');
    articleList.replaceChildren();
    if (!items.length && !refreshing) articleList.append(emptyState(Boolean(opts.query) || opts.source !== 'All sources'));
    items.slice(0, limit).forEach(item => articleList.append(articleCard(item)));
    $('more').hidden = items.length <= limit;
    $('queue-count').textContent = counts.saved;
    $('read-count').textContent = counts.read;
    const total = counts.saved + counts.read;
    const percent = total ? Math.round(counts.read / total * 100) : 0;
    $('progress-fill').style.width = percent + '%';
    $('progress-label').textContent = total ? `${percent}% completed across your queue and history` : 'Start saving articles to build your queue.';
    $('interest-list').replaceChildren(...workspace.ranking.profile.interests.map(topic => make('span', 'tag', topic)));
    $('interest-note').textContent = workspace.ranking.profile.interests.length ? 'Your feedback adapts the rankings over time.' : 'Add topics you want to see more often.';
    for (const [name, id] of [['Hacker News','hn-state'],['DEV Community','dev-state']]) {
      const last = workspace.lastFetch[name], result = sourceResults[name];
      $('' + id).textContent = result?.error ? (last ? 'Unavailable · cached ' + dateLabel(last) : 'Temporarily unavailable')
        : refreshing ? 'Refreshing…' : last ? 'Updated ' + dateLabel(last) : 'Waiting to refresh';
    }
  }
  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    $('refresh').disabled = true;
    $('refresh').textContent = 'Refreshing…';
    $('status').className = 'status';
    $('status').textContent = 'Loading the latest stories from public feeds…';
    render();
    try {
      const results = await Feeds.loadFeeds();
      sourceResults = Object.fromEntries(results.map(result => [result.source, result]));
      workspace = Workspace.refresh(workspace, results);
      persist();
      const failures = results.filter(result => result.error);
      const received = results.reduce((sum, result) => sum + result.articles.length, 0);
      $('status').className = failures.length ? 'status warning' : 'status';
      $('status').textContent = failures.length ? `${failures.map(result => result.source).join(' and ')} temporarily unavailable. Your stored articles are still accessible.` : `Feed refreshed · ${received} live stories retrieved.`;
      if (!failures.length) toast('Feeds refreshed');
    } catch {
      $('status').className = 'status warning';
      $('status').textContent = 'Unable to refresh the feeds. Please try again later.';
    } finally {
      refreshing = false;
      $('refresh').disabled = false;
      $('refresh').textContent = '↻ Refresh feeds';
      render();
    }
  }
  function openPreferences() {
    const form = $('preferences-form');
    const profile = workspace.ranking.profile;
    form.elements.interests.value = profile.interests.join(', ');
    form.elements.category.replaceChildren(...[...Object.keys(Feeds.TOPICS), 'Technology'].map(category => {
      const option = make('option', '', category);
      option.value = category;
      option.selected = profile.preferredCategories.includes(category);
      return option;
    }));
    form.elements.mode.value = profile.preferenceMode;
    form.elements.diversity.value = Math.round(profile.diversityStrength * 100);
    $('diversity-label').textContent = form.elements.diversity.value + '%';
    $('preferences-dialog').showModal();
  }
  $('preferences-form').elements.diversity.addEventListener('input', event => { $('diversity-label').textContent = event.target.value + '%'; });
  $('preferences-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const interests = form.elements.interests.value.split(',').map(topic => topic.trim().toLowerCase()).filter(Boolean).slice(0, 20);
    const mode = form.elements.mode.value;
    workspace.ranking.profile = Engine.createDefaultProfile({ ...workspace.ranking.profile, interests,
      preferredCategories: [...form.elements.category.selectedOptions].map(option => option.value),
      preferenceMode: mode, weights: Engine.MODE_WEIGHT_PRESETS[mode], diversityStrength: Number(form.elements.diversity.value) / 100 });
    persist(); $('preferences-dialog').close(); render(); toast('Reading preferences saved');
  });
  $('add-link').addEventListener('click', () => { $('link-form').reset(); $('link-form').querySelector('.form-error').textContent = ''; $('link-dialog').showModal(); });
  $('link-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      workspace = Workspace.addLink(workspace, { title: data.get('title'), url: data.get('url'), description: data.get('description'), tags: String(data.get('tags')).split(',').map(tag => tag.trim()).filter(Boolean) });
      persist(); $('link-dialog').close(); navigate('saved'); toast('Link saved to reading queue');
    } catch (error) { form.querySelector('.form-error').textContent = error.message; }
  });
  $('backup').addEventListener('click', () => { $('backup-form').reset(); $('backup-form').querySelector('.form-error').textContent = ''; $('backup-dialog').showModal(); });
  $('export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = make('a');
    link.href = url; link.download = `pulserank-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Workspace backup downloaded');
  });
  $('backup-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget, file = $('backup-input').files[0];
    try {
      if (!file || !$('confirm-restore').checked) throw new Error('Select a JSON backup and confirm restoration.');
      if (file.size > 5 * 1024 * 1024) throw new Error('Backup exceeds the 5 MB size limit.');
      workspace = Workspace.importBackup(JSON.parse(await file.text()));
      persist(); $('backup-dialog').close(); navigate('inbox'); toast('Backup restored');
    } catch (error) { form.querySelector('.form-error').textContent = error.message; }
  });
  document.querySelectorAll('dialog .close, dialog .cancel').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  document.querySelectorAll('[data-section]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.section)));
  for (const id of ['preferences', 'edit-interests', 'ranking-settings']) $(id).addEventListener('click', openPreferences);
  $('open-queue').addEventListener('click', () => navigate('saved'));
  $('refresh').addEventListener('click', refresh);
  $('search').addEventListener('input', () => { limit = 20; render(); });
  for (const id of ['source', 'sort']) $(id).addEventListener('change', () => { limit = 20; render(); });
  $('more').addEventListener('click', () => { limit += 20; render(); });
  window.addEventListener('hashchange', () => { const name = location.hash.slice(1); if (Object.hasOwn(sections, name)) navigate(name); });
  $('today').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
  render();
  const latest = Math.max(0, ...Object.values(workspace.lastFetch).map(Date.parse));
  if (Date.now() - latest > 60 * 60 * 1000) refresh();
})();
