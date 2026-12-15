/**
 * PulseRank – Application Controller & LocalStorage Persistence
 */
(function () {
  'use strict';

  const Data = window.PulseRankData;
  const Engine = window.PulseRankEngine;
  const Tests = window.PulseRankTests;

  const STORAGE_KEY = 'pulserank_state_v1';

  const WEIGHT_LABELS = {
    interestMatch: 'Interest Match',
    categoryPreference: 'Category Preference',
    tagSimilarity: 'Tag Similarity',
    interactionHistory: 'History & Format',
    freshness: 'Content Freshness',
    trending: 'Trending Signal',
    engagement: 'Engagement Signal'
  };

  let appState = null;
  let currentRecommendation = null;
  let storageAvailable = true;
  let activeView = 'feed';
  let activeCategoryFilter = 'All';
  let activeSubFilter = null; // { type: 'tag'|'creator', value: string }
  let searchQuery = '';
  let expandedBreakdowns = new Set();
  let currentModalPostId = null;

  // Onboarding draft state
  let obStep = 1;
  let obDraft = {
    name: 'Explorer',
    interests: [],
    preferredCategories: [],
    preferredContentTypes: [],
    preferenceMode: 'balanced'
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRelativeTime(isoString) {
    const nowMs = Data.REFERENCE_NOW_MS || Date.now();
    const ts = Date.parse(isoString);
    if (!Number.isFinite(ts)) return 'Recently';
    const diffHours = Math.max(0, Math.round((nowMs - ts) / 3600000));
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  }

  function getInitials(name) {
    const parts = String(name || 'PR').trim().split(/\s+/);
    return parts.slice(0, 2).map((p) => p[0] ? p[0].toUpperCase() : '').join('') || 'PR';
  }

  // ==================== SAFE STORAGE ====================
  function loadStateFromStorage() {
    try {
      if (typeof window.localStorage === 'undefined') {
        storageAvailable = false;
        return Engine.createInitialState();
      }
      const probeKey = '__pulserank_probe__';
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      storageAvailable = true;

      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return Engine.createInitialState();
      const parsed = JSON.parse(raw);
      return Engine.sanitizeState(parsed);
    } catch (_err) {
      // Handles SecurityError, QuotaExceededError, or corrupted JSON gracefully
      storageAvailable = false;
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch (_ignore) {
        // Ignore
      }
      return Engine.createInitialState();
    }
  }

  function saveStateToStorage() {
    const statusEl = document.getElementById('storage-status');
    try {
      if (typeof window.localStorage !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
        storageAvailable = true;
      } else {
        storageAvailable = false;
      }
    } catch (_err) {
      storageAvailable = false;
    }
    if (statusEl) {
      statusEl.textContent = storageAvailable ? 'LocalStorage Active' : 'In-Memory Mode';
      statusEl.classList.toggle('fallback', !storageAvailable);
    }
  }

  function recalculateRecommendations() {
    currentRecommendation = Engine.recommend(Data.SAMPLE_POSTS, appState, {
      nowMs: Data.REFERENCE_NOW_MS
    });
  }

  // ==================== NAVIGATION ====================
  function switchView(viewName) {
    activeView = viewName;
    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    if (viewName === 'analytics') renderAnalyticsView();
    if (viewName === 'profile') renderProfileView();
    if (viewName === 'feed') renderFeedView();
  }

  // ==================== RENDERING: DASHBOARD & FEED ====================
  function renderWelcomeHeader() {
    const profile = appState.profile;
    const stats = currentRecommendation.stats;
    const counts = appState.signals.counts;
    const totalInteractions = counts.like + counts.dislike + counts.save + counts.skip + counts.view;

    document.getElementById('welcome-heading').textContent = `Welcome, ${profile.name || 'Explorer'}`;
    document.getElementById('kpi-avg-match').textContent = `${stats.avgScorePercent}%`;
    document.getElementById('kpi-diversity').textContent = `${stats.diversityScorePercent}%`;
    document.getElementById('kpi-interactions').textContent = String(totalInteractions);
    document.getElementById('kpi-saved').textContent = String(appState.signals.savedIds.length);

    const summaryEl = document.getElementById('welcome-summary');
    if (currentRecommendation.isColdStart) {
      summaryEl.textContent =
        'Cold-start mode active: showing a fresh, high-diversity starter mix across all categories. Interact with posts or run Setup Wizard to personalize.';
    } else {
      summaryEl.textContent =
        `Ranking ${stats.totalPosts} posts across ${stats.topNUniqueCategories} top categories using ${profile.preferenceMode} mode.`;
    }

    const chipsEl = document.getElementById('welcome-interest-chips');
    const chips = [
      ...profile.preferredCategories.map((c) => `Category: ${c}`),
      ...profile.interests.slice(0, 8).map((i) => `#${i}`)
    ];
    if (chips.length === 0) {
      chipsEl.innerHTML = '<span class="welcome-chip">No explicit interests set yet</span>';
    } else {
      chipsEl.innerHTML = chips.map((c) => `<span class="welcome-chip">${escapeHtml(c)}</span>`).join('');
    }

    const modeSelect = document.getElementById('quick-mode-select');
    if (modeSelect) modeSelect.value = profile.preferenceMode || 'balanced';
  }

  function renderCategoryStrip() {
    const strip = document.getElementById('category-filter-strip');
    const savedCount = appState.signals.savedIds.length;
    const tabs = ['All', `Saved (${savedCount})`, ...Data.CATEGORIES];

    strip.innerHTML = tabs.map((tab) => {
      const value = tab.startsWith('Saved') ? 'Saved' : tab;
      const isActive = activeCategoryFilter === value;
      return `<button class="cat-pill ${isActive ? 'active' : ''}" data-cat="${escapeHtml(value)}" role="tab" aria-selected="${isActive}">${escapeHtml(tab)}</button>`;
    }).join('');
  }

  function getFilteredItems() {
    let items = currentRecommendation.items.slice();

    if (activeCategoryFilter === 'Saved') {
      const savedSet = new Set(appState.signals.savedIds);
      items = items.filter((item) => savedSet.has(item.post.id));
    } else if (activeCategoryFilter !== 'All') {
      items = items.filter((item) => item.post.category === activeCategoryFilter);
    }

    if (activeSubFilter) {
      if (activeSubFilter.type === 'tag') {
        items = items.filter((item) => item.post.tags.includes(activeSubFilter.value));
      } else if (activeSubFilter.type === 'creator') {
        items = items.filter((item) => item.post.creator === activeSubFilter.value);
      }
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      items = items.filter((item) => {
        const p = item.post;
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.creator.toLowerCase().includes(q) ||
          p.tags.some((t) => t.includes(q))
        );
      });
    }

    return items;
  }

  function renderBreakdownHtml(item) {
    const entries = [
      ['Interest', item.components.interestMatch],
      ['Category', item.components.categoryPreference],
      ['Tag Sim', item.components.tagSimilarity],
      ['History', item.components.interactionHistory],
      ['Freshness', item.components.freshness],
      ['Trending', item.components.trending],
      ['Engagement', item.components.engagement]
    ];
    return `
      <div class="breakdown-bars">
        ${entries.map(([label, val]) => {
          const pct = Math.round(val * 100);
          return `
            <div class="bd-item">
              <div class="bd-head"><span>${label}</span><span>${pct}%</span></div>
              <div class="bd-track"><div class="bd-fill" style="width:${pct}%"></div></div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderFeedList() {
    const subBar = document.getElementById('active-filter-bar');
    const subLabel = document.getElementById('active-filter-label');
    if (activeSubFilter) {
      subBar.classList.remove('hidden');
      subLabel.textContent =
        activeSubFilter.type === 'tag'
          ? `Filtering by topic: #${activeSubFilter.value}`
          : `Filtering by creator: ${activeSubFilter.value}`;
    } else {
      subBar.classList.add('hidden');
    }

    const listEl = document.getElementById('feed-list');
    const items = getFilteredItems();

    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="card empty-state">
          <h3>No matching posts found</h3>
          <p>Try clearing your search or category filters to view personalized recommendations.</p>
          <button class="btn btn-secondary btn-sm" id="btn-empty-reset-filters">Reset Feed Filters</button>
        </div>
      `;
      const resetBtn = document.getElementById('btn-empty-reset-filters');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          activeCategoryFilter = 'All';
          activeSubFilter = null;
          searchQuery = '';
          document.getElementById('feed-search').value = '';
          renderFeedView();
        });
      }
      return;
    }

    listEl.innerHTML = items.map((item) => {
      const p = item.post;
      const st = item.userStatus;
      const isExpanded = expandedBreakdowns.has(p.id);
      const cardClasses = [
        'post-card',
        st.reaction === 'dislike' ? 'is-disliked' : '',
        st.isSkipped ? 'is-skipped' : ''
      ].filter(Boolean).join(' ');

      const reasonSummary = item.explanations.map((r) => escapeHtml(r.text)).join(' • ');

      return `
        <article class="${cardClasses}" data-post-id="${escapeHtml(p.id)}">
          <div class="post-card-top">
            <div class="post-meta-badges">
              <span class="rank-num">#${item.rank}</span>
              <span class="badge">${escapeHtml(p.category)}</span>
              <span class="badge badge-muted">${escapeHtml(p.contentType)}</span>
              <span class="post-time">${formatRelativeTime(p.timestamp)}</span>
            </div>
            <button class="score-pill" data-action="toggle-breakdown" data-id="${escapeHtml(p.id)}" title="Inspect signal breakdown">
              ${item.scorePercent}% Match ${isExpanded ? '▴' : '▾'}
            </button>
          </div>

          <h3 class="post-title" data-action="view" data-id="${escapeHtml(p.id)}">${escapeHtml(p.title)}</h3>
          <p class="post-desc">${escapeHtml(p.description)}</p>

          <div class="post-tags">
            ${p.tags.map((tag) => `<button class="tag-chip" data-filter-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`).join('')}
          </div>

          <div class="post-creator-row">
            <div class="creator-info" data-filter-creator="${escapeHtml(p.creator)}">
              <div class="creator-avatar">${escapeHtml(getInitials(p.creator))}</div>
              <div>
                <div class="creator-name">${escapeHtml(p.creator)}</div>
                <div class="creator-handle">${escapeHtml(p.creatorHandle)}</div>
              </div>
            </div>
            <div class="post-popularity-meta">
              Trend ${p.trendingScore} · Eng ${p.engagementScore}
            </div>
          </div>

          <div class="explain-box">
            <div class="explain-label">Why Recommended</div>
            <div class="explain-reasons">${reasonSummary}</div>
            ${isExpanded ? `<div class="breakdown-drawer">${renderBreakdownHtml(item)}</div>` : ''}
          </div>

          <div class="post-actions">
            <div class="action-group">
              <button class="act-btn ${st.reaction === 'like' ? 'active-like' : ''}" data-action="like" data-id="${escapeHtml(p.id)}">
                ▲ Like
              </button>
              <button class="act-btn ${st.reaction === 'dislike' ? 'active-dislike' : ''}" data-action="dislike" data-id="${escapeHtml(p.id)}">
                ▼ Dislike
              </button>
              <button class="act-btn ${st.isSaved ? 'active-save' : ''}" data-action="save" data-id="${escapeHtml(p.id)}">
                ${st.isSaved ? '★ Saved' : '☆ Save'}
              </button>
              <button class="act-btn ${st.isSkipped ? 'active-skip' : ''}" data-action="skip" data-id="${escapeHtml(p.id)}">
                Skip
              </button>
            </div>
            <button class="btn btn-ghost btn-xs" data-action="view" data-id="${escapeHtml(p.id)}">
              ${st.isViewed ? 'Viewed · Read' : 'Read Post'}
            </button>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderTrendingSidebar() {
    const trending = Engine.computeTrending(Data.SAMPLE_POSTS, appState, {
      nowMs: Data.REFERENCE_NOW_MS
    });

    document.getElementById('trending-topics-list').innerHTML = trending.topics.map((t) => `
      <button class="trend-tag-btn" data-filter-tag="${escapeHtml(t.tag)}">
        <span>#${escapeHtml(t.tag)}</span>
        <span class="trend-score-num">${t.score}</span>
      </button>
    `).join('');

    document.getElementById('trending-categories-list').innerHTML = trending.categories.map((c, idx) => `
      <div class="ranked-row" data-filter-cat="${escapeHtml(c.category)}">
        <div>
          <strong>${idx + 1}. ${escapeHtml(c.category)}</strong>
          <div class="ranked-row-sub">${c.postCount} posts</div>
        </div>
        <span class="trend-score-num">${c.score}</span>
      </div>
    `).join('');

    document.getElementById('popular-creators-list').innerHTML = trending.creators.map((cr, idx) => `
      <div class="ranked-row" data-filter-creator="${escapeHtml(cr.name)}">
        <div>
          <strong>${idx + 1}. ${escapeHtml(cr.name)}</strong>
          <div class="ranked-row-sub">${escapeHtml(cr.topCategory)} · ${cr.postCount} posts</div>
        </div>
        <span class="trend-score-num">${cr.score}</span>
      </div>
    `).join('');

    const w = currentRecommendation.weights;
    document.getElementById('sidebar-weights-list').innerHTML = Object.keys(WEIGHT_LABELS).map((k) => `
      <div class="weight-mini-row">
        <span>${WEIGHT_LABELS[k]}</span>
        <strong>${Math.round((w[k] || 0) * 100)}%</strong>
      </div>
    `).join('');
  }

  function renderFeedView() {
    renderWelcomeHeader();
    renderCategoryStrip();
    renderFeedList();
    renderTrendingSidebar();
  }

  function showAdaptationBanner(result) {
    const banner = document.getElementById('adaptation-banner');
    const title = document.getElementById('adaptation-title');
    const sub = document.getElementById('adaptation-subtitle');
    const movers = document.getElementById('adaptation-movers');

    const diff = result.diff;
    title.textContent = `Adapted after ${result.action.toUpperCase()} on "${result.post.title}"`;
    sub.textContent = result.effectDescription;

    if (diff && (diff.movedUpCount > 0 || diff.movedDownCount > 0)) {
      const pills = [];
      if (diff.topMover) {
        pills.push(`<span class="mover-pill up">↑ "${escapeHtml(diff.topMover.title.slice(0, 38))}..." moved +${diff.topMover.delta} spots (#${diff.topMover.newRank})</span>`);
      }
      if (diff.topDemoted) {
        pills.push(`<span class="mover-pill down">↓ "${escapeHtml(diff.topDemoted.title.slice(0, 38))}..." moved ${diff.topDemoted.delta} spots</span>`);
      }
      pills.push(`<span class="mover-pill">${diff.movedUpCount} boosted · ${diff.movedDownCount} lowered</span>`);
      movers.innerHTML = pills.join('');
    } else {
      movers.innerHTML = '<span class="mover-pill">Scores recalculated across all posts</span>';
    }

    banner.classList.remove('hidden');
  }

  // ==================== RENDERING: ANALYTICS ====================
  function renderAnalyticsView() {
    const analytics = Engine.computeAnalytics(Data.SAMPLE_POSTS, appState, currentRecommendation);

    const kpis = [
      ['Total Interactions', analytics.totalInteractions],
      ['Likes', analytics.counts.like],
      ['Dislikes', analytics.counts.dislike],
      ['Saved Posts', analytics.savedCount],
      ['Skips', analytics.counts.skip],
      ['Views', analytics.counts.view],
      ['Feed Diversity', `${analytics.feedStats.diversityScorePercent}%`]
    ];

    document.getElementById('analytics-kpis').innerHTML = kpis.map(([label, val]) => `
      <div class="kpi-card">
        <div class="kpi-card-label">${escapeHtml(label)}</div>
        <div class="kpi-card-val">${escapeHtml(String(val))}</div>
      </div>
    `).join('');

    document.getElementById('analytics-category-bars').innerHTML = analytics.categoryPreferences.map((c) => `
      <div class="bar-row">
        <div class="bar-row-head">
          <span>${escapeHtml(c.category)} ${c.isExplicit ? '<span class="badge badge-muted">Selected</span>' : ''}</span>
          <span>${c.score}% ${c.learned !== 0 ? `(${c.learned > 0 ? '+' : ''}${c.learned})` : ''}</span>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${c.score}%"></div></div>
      </div>
    `).join('');

    document.getElementById('analytics-distribution-bars').innerHTML = analytics.recommendationDistribution.map((d) => `
      <div class="bar-row">
        <div class="bar-row-head">
          <span>${escapeHtml(d.category)}</span>
          <span>${d.count} posts (${d.percent}%)</span>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${d.percent}%"></div></div>
      </div>
    `).join('');

    const posHtml = analytics.topPositiveTopics.length > 0
      ? analytics.topPositiveTopics.map((t) => `<span class="topic-stat-pill pos">#${escapeHtml(t.tag)} (+${t.weight})</span>`).join('')
      : '<span class="empty-hint">Like or Save posts to build positive topic affinities.</span>';

    const negHtml = analytics.negativeTopics.length > 0
      ? analytics.negativeTopics.map((t) => `<span class="topic-stat-pill neg">#${escapeHtml(t.tag)} (${t.weight})</span>`).join('')
      : '<span class="empty-hint">No disliked or skipped topic penalties yet.</span>';

    document.getElementById('analytics-topics-cloud').innerHTML = `
      <div>
        <div class="topic-group-title">Boosted Topics</div>
        <div class="topic-pills-wrap">${posHtml}</div>
      </div>
      <div>
        <div class="topic-group-title">Demoted Topics</div>
        <div class="topic-pills-wrap">${negHtml}</div>
      </div>
    `;

    const logEl = document.getElementById('analytics-activity-log');
    if (analytics.recentLog.length === 0) {
      logEl.innerHTML = '<p class="empty-hint">No interactions recorded yet. Like, Save, Skip, Dislike, or Read posts in the feed.</p>';
    } else {
      logEl.innerHTML = analytics.recentLog.map((entry) => `
        <div class="log-item">
          <div class="log-item-head">
            <span class="log-action">${escapeHtml(entry.action)} · ${escapeHtml(entry.category)}</span>
            <span class="post-time">${escapeHtml(entry.postTitle.slice(0, 42))}</span>
          </div>
          <div class="ranked-row-sub">${escapeHtml(entry.effect)}</div>
        </div>
      `).join('');
    }
  }

  // ==================== RENDERING: PROFILE & PREFERENCES ====================
  function renderProfileView() {
    const p = appState.profile;
    document.getElementById('profile-name-input').value = p.name || '';
    document.getElementById('profile-mode-select').value = p.preferenceMode || 'balanced';

    const allInterests = Array.from(new Set([...Data.CURATED_INTERESTS, ...p.interests]));
    document.getElementById('profile-interests-grid').innerHTML = allInterests.map((tag) => {
      const selected = p.interests.includes(tag);
      return `<button type="button" class="select-chip ${selected ? 'selected' : ''}" data-profile-interest="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`;
    }).join('');

    document.getElementById('profile-categories-grid').innerHTML = Data.CATEGORIES.map((cat) => {
      const selected = p.preferredCategories.includes(cat);
      return `<button type="button" class="select-chip ${selected ? 'selected' : ''}" data-profile-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
    }).join('');

    document.getElementById('profile-types-grid').innerHTML = Data.CONTENT_TYPES.map((t) => {
      const selected = p.preferredContentTypes.includes(t);
      return `<button type="button" class="select-chip ${selected ? 'selected' : ''}" data-profile-type="${escapeHtml(t)}">${escapeHtml(t)}</button>`;
    }).join('');

    const w = p.weights || Data.DEFAULT_WEIGHTS;
    const sliderKeys = Object.keys(WEIGHT_LABELS);
    const slidersHtml = sliderKeys.map((k) => {
      const val = Math.round((w[k] !== undefined ? w[k] : Data.DEFAULT_WEIGHTS[k]) * 100);
      return `
        <div class="slider-box">
          <div class="slider-head">
            <span>${WEIGHT_LABELS[k]}</span>
            <strong id="val-weight-${k}">${val}%</strong>
          </div>
          <input type="range" min="0" max="60" value="${val}" data-weight-key="${k}" />
        </div>
      `;
    }).join('') + `
      <div class="slider-box">
        <div class="slider-head">
          <span>Diversity Rerank Strength</span>
          <strong id="val-diversity-strength">${Math.round((p.diversityStrength || 0) * 100)}%</strong>
        </div>
        <input type="range" min="0" max="100" value="${Math.round((p.diversityStrength || 0) * 100)}" id="input-diversity-strength" />
      </div>
    `;
    document.getElementById('weight-sliders-grid').innerHTML = slidersHtml;
  }

  // ==================== INTERACTIONS ====================
  function handlePostInteraction(postId, action, options) {
    const res = Engine.applyInteraction(appState, Data.SAMPLE_POSTS, postId, action, {
      toggle: options && options.toggle !== undefined ? options.toggle : (action === 'like' || action === 'dislike' || action === 'save'),
      nowMs: Data.REFERENCE_NOW_MS
    });

    if (!res.ok) return;
    appState = res.state;
    currentRecommendation = res.recommendation || Engine.recommend(Data.SAMPLE_POSTS, appState, { nowMs: Data.REFERENCE_NOW_MS });
    saveStateToStorage();
    renderFeedView();
    showAdaptationBanner(res);

    if (currentModalPostId === postId) {
      openPostModal(postId, true);
    }
  }

  function openPostModal(postId, skipViewLog) {
    if (!skipViewLog) {
      const res = Engine.applyInteraction(appState, Data.SAMPLE_POSTS, postId, 'view', {
        nowMs: Data.REFERENCE_NOW_MS
      });
      if (res.ok) {
        appState = res.state;
        currentRecommendation = res.recommendation;
        saveStateToStorage();
        renderFeedView();
      }
    }

    const item = currentRecommendation.items.find((i) => i.post.id === postId);
    if (!item) return;

    currentModalPostId = postId;
    const p = item.post;
    const st = item.userStatus;

    document.getElementById('pm-category').textContent = p.category;
    document.getElementById('pm-type').textContent = p.contentType;
    document.getElementById('pm-score').textContent = `${item.scorePercent}% Match`;
    document.getElementById('pm-title').textContent = p.title;
    document.getElementById('pm-creator').textContent = `${p.creator} (${p.creatorHandle}) · ${formatRelativeTime(p.timestamp)} · Trending ${p.trendingScore} · Engagement ${p.engagementScore}`;
    document.getElementById('pm-description').textContent = p.description;
    document.getElementById('pm-tags').innerHTML = p.tags.map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('');
    document.getElementById('pm-reasons').innerHTML = item.explanations.map((r) => `<li>${escapeHtml(r.text)}</li>`).join('');
    document.getElementById('pm-breakdown').innerHTML = renderBreakdownHtml(item);

    document.getElementById('pm-actions').innerHTML = `
      <div class="action-group">
        <button class="act-btn ${st.reaction === 'like' ? 'active-like' : ''}" data-modal-action="like">▲ Like</button>
        <button class="act-btn ${st.reaction === 'dislike' ? 'active-dislike' : ''}" data-modal-action="dislike">▼ Dislike</button>
        <button class="act-btn ${st.isSaved ? 'active-save' : ''}" data-modal-action="save">${st.isSaved ? '★ Saved' : '☆ Save'}</button>
        <button class="act-btn ${st.isSkipped ? 'active-skip' : ''}" data-modal-action="skip">Skip</button>
      </div>
    `;

    document.getElementById('post-modal').classList.remove('hidden');
  }

  // ==================== ONBOARDING WIZARD ====================
  function openOnboardingModal() {
    obStep = 1;
    obDraft = {
      name: appState.profile.name || 'Explorer',
      interests: appState.profile.interests.slice(),
      preferredCategories: appState.profile.preferredCategories.slice(),
      preferredContentTypes: appState.profile.preferredContentTypes.slice(),
      preferenceMode: appState.profile.preferenceMode || 'balanced'
    };
    renderOnboardingStep();
    document.getElementById('onboarding-modal').classList.remove('hidden');
  }

  function renderOnboardingStep() {
    document.querySelectorAll('.step-pill').forEach((pill) => {
      pill.classList.toggle('active', Number(pill.dataset.step) === obStep);
    });
    document.querySelectorAll('.onboarding-pane').forEach((pane) => {
      pane.classList.toggle('active', Number(pane.dataset.pane) === obStep);
    });

    document.getElementById('ob-name').value = obDraft.name;

    document.getElementById('ob-interests-grid').innerHTML = Data.CURATED_INTERESTS.slice(0, 28).map((tag) => {
      const selected = obDraft.interests.includes(tag);
      return `<button type="button" class="select-chip ${selected ? 'selected' : ''}" data-ob-interest="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`;
    }).join('');

    document.getElementById('ob-categories-grid').innerHTML = Data.CATEGORIES.map((cat) => {
      const selected = obDraft.preferredCategories.includes(cat);
      return `<button type="button" class="select-chip ${selected ? 'selected' : ''}" data-ob-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
    }).join('');

    document.getElementById('ob-types-grid').innerHTML = Data.CONTENT_TYPES.map((t) => {
      const selected = obDraft.preferredContentTypes.includes(t);
      return `<button type="button" class="select-chip ${selected ? 'selected' : ''}" data-ob-type="${escapeHtml(t)}">${escapeHtml(t)}</button>`;
    }).join('');

    document.querySelectorAll('input[name="ob-mode"]').forEach((radio) => {
      radio.checked = radio.value === obDraft.preferenceMode;
    });

    document.getElementById('btn-ob-prev').classList.toggle('hidden', obStep === 1);
    document.getElementById('btn-ob-next').classList.toggle('hidden', obStep === 3);
    document.getElementById('btn-ob-finish').classList.toggle('hidden', obStep !== 3);
  }

  function finishOnboarding(coldStartMode) {
    if (coldStartMode) {
      appState = Engine.createInitialState({
        name: 'Guest Explorer',
        onboardingCompleted: true
      });
    } else {
      const modePreset = Engine.MODE_WEIGHT_PRESETS[obDraft.preferenceMode] || Data.DEFAULT_WEIGHTS;
      appState.profile = Engine.createDefaultProfile({
        ...appState.profile,
        name: obDraft.name.trim() || 'Explorer',
        interests: obDraft.interests,
        preferredCategories: obDraft.preferredCategories,
        preferredContentTypes: obDraft.preferredContentTypes,
        preferenceMode: obDraft.preferenceMode,
        weights: { ...modePreset },
        onboardingCompleted: true
      });
    }

    saveStateToStorage();
    recalculateRecommendations();
    document.getElementById('onboarding-modal').classList.add('hidden');
    renderFeedView();
    if (activeView === 'profile') renderProfileView();
  }

  // ==================== TEST RUNNER VIEW ====================
  function runBrowserTests() {
    if (!Tests || typeof Tests.runAllTests !== 'function') return;
    const summary = Tests.runAllTests();
    const badge = document.getElementById('test-summary-badge');
    badge.textContent = `${summary.passed}/${summary.total} Passed (${summary.durationMs}ms)`;
    badge.className = `badge ${summary.failed === 0 ? 'badge-accent' : ''}`;
    if (summary.failed > 0) {
      badge.style.background = 'rgba(244,63,94,0.2)';
      badge.style.color = '#fda4af';
    } else {
      badge.style.background = '';
      badge.style.color = '';
    }

    document.getElementById('test-results-container').innerHTML = summary.results.map((r) => `
      <div class="test-row ${r.passed ? 'pass' : 'fail'}">
        <div>
          <strong>${escapeHtml(r.name)}</strong>
          <div class="test-detail">${escapeHtml(r.expected)} ${r.error ? `— Error: ${escapeHtml(r.error)}` : ''}</div>
        </div>
        <span class="test-status-badge ${r.passed ? 'pass' : 'fail'}">${r.passed ? 'PASS' : 'FAIL'}</span>
      </div>
    `).join('');
  }

  // ==================== EVENT WIRING ====================
  function bindEvents() {
    // Navigation
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('brand-home').addEventListener('click', () => switchView('feed'));
    document.getElementById('btn-back-to-feed').addEventListener('click', () => switchView('feed'));
    document.getElementById('btn-tune-weights').addEventListener('click', () => switchView('profile'));
    document.getElementById('btn-open-onboarding').addEventListener('click', openOnboardingModal);

    // Feed search & quick mode
    document.getElementById('feed-search').addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      renderFeedList();
    });

    document.getElementById('quick-mode-select').addEventListener('change', (e) => {
      const mode = e.target.value;
      appState.profile.preferenceMode = mode;
      appState.profile.weights = { ...(Engine.MODE_WEIGHT_PRESETS[mode] || Data.DEFAULT_WEIGHTS) };
      saveStateToStorage();
      recalculateRecommendations();
      renderFeedView();
    });

    // Category filter strip delegation
    document.getElementById('category-filter-strip').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      activeCategoryFilter = btn.dataset.cat;
      renderCategoryStrip();
      renderFeedList();
    });

    document.getElementById('btn-clear-subfilter').addEventListener('click', () => {
      activeSubFilter = null;
      renderFeedList();
    });

    document.getElementById('btn-close-adaptation').addEventListener('click', () => {
      document.getElementById('adaptation-banner').classList.add('hidden');
    });

    // Feed card interactions (delegation)
    document.getElementById('feed-list').addEventListener('click', (e) => {
      const tagBtn = e.target.closest('[data-filter-tag]');
      if (tagBtn) {
        activeSubFilter = { type: 'tag', value: tagBtn.dataset.filterTag };
        renderFeedList();
        return;
      }

      const creatorBtn = e.target.closest('[data-filter-creator]');
      if (creatorBtn) {
        activeSubFilter = { type: 'creator', value: creatorBtn.dataset.filterCreator };
        renderFeedList();
        return;
      }

      const actEl = e.target.closest('[data-action]');
      if (!actEl) return;
      const action = actEl.dataset.action;
      const id = actEl.dataset.id;

      if (action === 'toggle-breakdown') {
        if (expandedBreakdowns.has(id)) expandedBreakdowns.delete(id);
        else expandedBreakdowns.add(id);
        renderFeedList();
      } else if (action === 'view') {
        openPostModal(id, false);
      } else {
        handlePostInteraction(id, action, { toggle: true });
      }
    });

    // Sidebar trending clicks
    document.querySelector('.trending-sidebar').addEventListener('click', (e) => {
      const tagBtn = e.target.closest('[data-filter-tag]');
      if (tagBtn) {
        activeSubFilter = { type: 'tag', value: tagBtn.dataset.filterTag };
        renderFeedList();
        return;
      }
      const catRow = e.target.closest('[data-filter-cat]');
      if (catRow) {
        activeCategoryFilter = catRow.dataset.filterCat;
        renderCategoryStrip();
        renderFeedList();
        return;
      }
      const creatorRow = e.target.closest('[data-filter-creator]');
      if (creatorRow) {
        activeSubFilter = { type: 'creator', value: creatorRow.dataset.filterCreator };
        renderFeedList();
      }
    });

    // Profile editing
    document.getElementById('view-profile').addEventListener('click', (e) => {
      const intBtn = e.target.closest('[data-profile-interest]');
      if (intBtn) {
        const val = intBtn.dataset.profileInterest;
        const list = appState.profile.interests;
        const idx = list.indexOf(val);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(val);
        renderProfileView();
        return;
      }

      const catBtn = e.target.closest('[data-profile-cat]');
      if (catBtn) {
        const val = catBtn.dataset.profileCat;
        const list = appState.profile.preferredCategories;
        const idx = list.indexOf(val);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(val);
        renderProfileView();
        return;
      }

      const typeBtn = e.target.closest('[data-profile-type]');
      if (typeBtn) {
        const val = typeBtn.dataset.profileType;
        const list = appState.profile.preferredContentTypes;
        const idx = list.indexOf(val);
        if (idx >= 0) list.splice(idx, 1);
        else list.push(val);
        renderProfileView();
      }
    });

    document.getElementById('view-profile').addEventListener('input', (e) => {
      if (e.target.dataset.weightKey) {
        const key = e.target.dataset.weightKey;
        const pct = Number(e.target.value);
        document.getElementById(`val-weight-${key}`).textContent = `${pct}%`;
        appState.profile.weights[key] = pct / 100;
      } else if (e.target.id === 'input-diversity-strength') {
        const pct = Number(e.target.value);
        document.getElementById('val-diversity-strength').textContent = `${pct}%`;
        appState.profile.diversityStrength = pct / 100;
      }
    });

    document.getElementById('profile-mode-select').addEventListener('change', (e) => {
      const mode = e.target.value;
      appState.profile.preferenceMode = mode;
      appState.profile.weights = { ...(Engine.MODE_WEIGHT_PRESETS[mode] || Data.DEFAULT_WEIGHTS) };
      renderProfileView();
    });

    document.getElementById('btn-add-custom-interest').addEventListener('click', () => {
      const input = document.getElementById('custom-interest-input');
      const val = (input.value || '').trim().toLowerCase();
      if (!val) return;
      if (!appState.profile.interests.includes(val)) {
        appState.profile.interests.push(val);
      }
      input.value = '';
      renderProfileView();
    });

    document.getElementById('btn-save-profile').addEventListener('click', () => {
      const nameVal = document.getElementById('profile-name-input').value.trim();
      appState.profile.name = nameVal || 'Explorer';
      appState.profile.onboardingCompleted = true;
      saveStateToStorage();
      recalculateRecommendations();
      switchView('feed');
    });

    document.getElementById('btn-reset-weights').addEventListener('click', () => {
      appState.profile.preferenceMode = 'balanced';
      appState.profile.weights = { ...Data.DEFAULT_WEIGHTS };
      appState.profile.diversityStrength = 0.65;
      saveStateToStorage();
      recalculateRecommendations();
      renderProfileView();
    });

    document.getElementById('btn-reset-history').addEventListener('click', () => {
      const preservedProfile = { ...appState.profile };
      appState = Engine.createInitialState(preservedProfile);
      saveStateToStorage();
      recalculateRecommendations();
      document.getElementById('adaptation-banner').classList.add('hidden');
      renderProfileView();
      renderFeedView();
    });

    document.getElementById('btn-reset-all').addEventListener('click', () => {
      appState = Engine.createInitialState();
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch (_ignore) {
        // Ignore
      }
      saveStateToStorage();
      recalculateRecommendations();
      document.getElementById('adaptation-banner').classList.add('hidden');
      renderProfileView();
      renderFeedView();
      openOnboardingModal();
    });

    // Onboarding modal events
    document.getElementById('onboarding-modal').addEventListener('click', (e) => {
      const intBtn = e.target.closest('[data-ob-interest]');
      if (intBtn) {
        const val = intBtn.dataset.obInterest;
        const idx = obDraft.interests.indexOf(val);
        if (idx >= 0) obDraft.interests.splice(idx, 1);
        else obDraft.interests.push(val);
        intBtn.classList.toggle('selected');
        return;
      }
      const catBtn = e.target.closest('[data-ob-cat]');
      if (catBtn) {
        const val = catBtn.dataset.obCat;
        const idx = obDraft.preferredCategories.indexOf(val);
        if (idx >= 0) obDraft.preferredCategories.splice(idx, 1);
        else obDraft.preferredCategories.push(val);
        catBtn.classList.toggle('selected');
        return;
      }
      const typeBtn = e.target.closest('[data-ob-type]');
      if (typeBtn) {
        const val = typeBtn.dataset.obType;
        const idx = obDraft.preferredContentTypes.indexOf(val);
        if (idx >= 0) obDraft.preferredContentTypes.splice(idx, 1);
        else obDraft.preferredContentTypes.push(val);
        typeBtn.classList.toggle('selected');
      }
    });

    document.getElementById('ob-name').addEventListener('input', (e) => {
      obDraft.name = e.target.value;
    });

    document.querySelectorAll('input[name="ob-mode"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        obDraft.preferenceMode = e.target.value;
      });
    });

    document.getElementById('btn-ob-next').addEventListener('click', () => {
      obStep = Math.min(3, obStep + 1);
      renderOnboardingStep();
    });

    document.getElementById('btn-ob-prev').addEventListener('click', () => {
      obStep = Math.max(1, obStep - 1);
      renderOnboardingStep();
    });

    document.getElementById('btn-ob-finish').addEventListener('click', () => finishOnboarding(false));
    document.getElementById('btn-ob-skip').addEventListener('click', () => finishOnboarding(true));
    document.getElementById('btn-close-onboarding').addEventListener('click', () => {
      document.getElementById('onboarding-modal').classList.add('hidden');
    });

    // Post modal events
    document.getElementById('btn-close-post-modal').addEventListener('click', () => {
      currentModalPostId = null;
      document.getElementById('post-modal').classList.add('hidden');
    });

    document.getElementById('pm-actions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-modal-action]');
      if (!btn || !currentModalPostId) return;
      handlePostInteraction(currentModalPostId, btn.dataset.modalAction, { toggle: true });
    });

    // Test runner button
    document.getElementById('btn-run-tests').addEventListener('click', runBrowserTests);
  }

  // ==================== BOOTSTRAP ====================
  function init() {
    appState = loadStateFromStorage();
    saveStateToStorage();
    recalculateRecommendations();
    bindEvents();
    renderFeedView();

    if (!appState.profile.onboardingCompleted) {
      openOnboardingModal();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
