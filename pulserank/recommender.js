/**
 * PulseRank – Deterministic Personalized Recommendation Engine
 * Pure JavaScript, zero dependencies, runs 100% locally in browser or Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const data = require('./data.js');
    module.exports = factory(data);
  } else {
    root.PulseRankEngine = factory(root.PulseRankData);
  }
}(typeof self !== 'undefined' ? self : this, function (Data) {
  'use strict';

  const DEFAULT_WEIGHTS = (Data && Data.DEFAULT_WEIGHTS) || {
    interestMatch: 0.28,
    categoryPreference: 0.22,
    tagSimilarity: 0.20,
    interactionHistory: 0.12,
    freshness: 0.08,
    trending: 0.05,
    engagement: 0.05
  };

  const MODE_WEIGHT_PRESETS = {
    balanced: { ...DEFAULT_WEIGHTS },
    personalized: {
      interestMatch: 0.32,
      categoryPreference: 0.25,
      tagSimilarity: 0.23,
      interactionHistory: 0.12,
      freshness: 0.04,
      trending: 0.02,
      engagement: 0.02
    },
    discover: {
      interestMatch: 0.20,
      categoryPreference: 0.16,
      tagSimilarity: 0.18,
      interactionHistory: 0.10,
      freshness: 0.16,
      trending: 0.12,
      engagement: 0.08
    },
    trending: {
      interestMatch: 0.22,
      categoryPreference: 0.18,
      tagSimilarity: 0.14,
      interactionHistory: 0.10,
      freshness: 0.12,
      trending: 0.14,
      engagement: 0.10
    }
  };

  const AFFINITY_MIN = -5;
  const AFFINITY_MAX = 5;

  function clamp(val, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function clamp01(val) {
    return clamp(val, 0, 1);
  }

  function tanhNorm(val, scale) {
    const s = scale || 2.2;
    if (!Number.isFinite(val) || val === 0) return 0;
    return Math.tanh(val / s);
  }

  function normalizeToken(str) {
    return String(str || '').trim().toLowerCase();
  }

  function tokenizeText(str) {
    return normalizeToken(str)
      .split(/[^a-z0-9+#-]+/)
      .filter((t) => t.length >= 2);
  }

  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function createDefaultProfile(overrides) {
    const mode = overrides && overrides.preferenceMode && MODE_WEIGHT_PRESETS[overrides.preferenceMode]
      ? overrides.preferenceMode
      : 'balanced';
    const presetWeights = MODE_WEIGHT_PRESETS[mode] || DEFAULT_WEIGHTS;
    const base = {
      name: 'Explorer',
      interests: [],
      preferredCategories: [],
      preferredContentTypes: [],
      preferenceMode: mode,
      diversityStrength: 0.65,
      weights: { ...presetWeights },
      onboardingCompleted: false
    };
    if (!overrides || typeof overrides !== 'object') return base;
    return {
      ...base,
      ...overrides,
      preferenceMode: mode,
      interests: Array.isArray(overrides.interests)
        ? Array.from(new Set(overrides.interests.map(normalizeToken).filter(Boolean)))
        : base.interests,
      preferredCategories: Array.isArray(overrides.preferredCategories)
        ? Array.from(new Set(overrides.preferredCategories.map((c) => String(c || '').trim()).filter(Boolean)))
        : base.preferredCategories,
      preferredContentTypes: Array.isArray(overrides.preferredContentTypes)
        ? Array.from(new Set(overrides.preferredContentTypes.map((t) => String(t || '').trim()).filter(Boolean)))
        : base.preferredContentTypes,
      diversityStrength: overrides.diversityStrength !== undefined
        ? clamp01(overrides.diversityStrength)
        : base.diversityStrength,
      weights: overrides.weights ? { ...presetWeights, ...overrides.weights } : { ...presetWeights }
    };
  }

  function createInitialState(profileOverrides) {
    return {
      version: 1,
      profile: createDefaultProfile(profileOverrides),
      signals: {
        tagAffinity: {},
        categoryAffinity: {},
        creatorAffinity: {},
        contentTypeAffinity: {},
        postReactions: {},
        savedIds: [],
        skippedIds: [],
        viewedIds: [],
        interactionLog: [],
        counts: {
          like: 0,
          dislike: 0,
          save: 0,
          skip: 0,
          view: 0
        }
      }
    };
  }

  function sanitizeState(rawState) {
    const base = createInitialState();
    if (!rawState || typeof rawState !== 'object') return base;

    const profile = createDefaultProfile(rawState.profile || {});
    const rawSig = rawState.signals && typeof rawState.signals === 'object' ? rawState.signals : {};

    const cleanMap = (obj) => {
      const out = {};
      if (!obj || typeof obj !== 'object') return out;
      for (const key of Object.keys(obj)) {
        const val = Number(obj[key]);
        if (Number.isFinite(val)) {
          out[key] = clamp(val, AFFINITY_MIN, AFFINITY_MAX);
        }
      }
      return out;
    };

    const cleanArr = (arr) => (Array.isArray(arr) ? Array.from(new Set(arr.map(String).filter(Boolean))) : []);

    const rawReactions = rawSig.postReactions && typeof rawSig.postReactions === 'object' ? rawSig.postReactions : {};
    const postReactions = {};
    for (const pid of Object.keys(rawReactions)) {
      if (rawReactions[pid] === 'like' || rawReactions[pid] === 'dislike') {
        postReactions[pid] = rawReactions[pid];
      }
    }

    const counts = {
      like: Number.isFinite(Number(rawSig.counts && rawSig.counts.like)) ? Math.max(0, Number(rawSig.counts.like)) : 0,
      dislike: Number.isFinite(Number(rawSig.counts && rawSig.counts.dislike)) ? Math.max(0, Number(rawSig.counts.dislike)) : 0,
      save: Number.isFinite(Number(rawSig.counts && rawSig.counts.save)) ? Math.max(0, Number(rawSig.counts.save)) : 0,
      skip: Number.isFinite(Number(rawSig.counts && rawSig.counts.skip)) ? Math.max(0, Number(rawSig.counts.skip)) : 0,
      view: Number.isFinite(Number(rawSig.counts && rawSig.counts.view)) ? Math.max(0, Number(rawSig.counts.view)) : 0
    };

    return {
      version: 1,
      profile,
      signals: {
        tagAffinity: cleanMap(rawSig.tagAffinity),
        categoryAffinity: cleanMap(rawSig.categoryAffinity),
        creatorAffinity: cleanMap(rawSig.creatorAffinity),
        contentTypeAffinity: cleanMap(rawSig.contentTypeAffinity),
        postReactions,
        savedIds: cleanArr(rawSig.savedIds),
        skippedIds: cleanArr(rawSig.skippedIds),
        viewedIds: cleanArr(rawSig.viewedIds),
        interactionLog: Array.isArray(rawSig.interactionLog) ? rawSig.interactionLog.slice(0, 200) : [],
        counts
      }
    };
  }

  /**
   * Sanitizes and deduplicates raw content dataset.
   * Gracefully handles null/empty arrays, duplicate IDs, missing fields, and invalid numbers/dates.
   */
  function sanitizeDataset(posts, referenceNowMs) {
    if (!Array.isArray(posts) || posts.length === 0) return [];

    const nowMs = Number.isFinite(referenceNowMs)
      ? referenceNowMs
      : (Data && Data.REFERENCE_NOW_MS) || Date.now();

    const seenIds = new Set();
    const cleaned = [];

    for (let i = 0; i < posts.length; i++) {
      const raw = posts[i];
      if (!raw || typeof raw !== 'object') continue;

      const id = raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== ''
        ? String(raw.id).trim()
        : `generated-post-${i + 1}`;

      if (seenIds.has(id)) continue;
      seenIds.add(id);

      const title = typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim()
        : 'Untitled Community Post';

      const description = typeof raw.description === 'string'
        ? raw.description.trim()
        : '';

      const category = typeof raw.category === 'string' && raw.category.trim()
        ? raw.category.trim()
        : 'General';

      const rawTags = Array.isArray(raw.tags)
        ? raw.tags
        : (typeof raw.tags === 'string' ? raw.tags.split(',') : []);
      const tags = Array.from(new Set(rawTags.map(normalizeToken).filter(Boolean)));

      const creator = typeof raw.creator === 'string' && raw.creator.trim()
        ? raw.creator.trim()
        : 'Community Creator';

      const creatorHandle = typeof raw.creatorHandle === 'string' && raw.creatorHandle.trim()
        ? raw.creatorHandle.trim()
        : '@' + normalizeToken(creator).replace(/[^a-z0-9]+/g, '') || '@creator';

      const parsedTime = raw.timestamp ? Date.parse(raw.timestamp) : NaN;
      const timestampMs = Number.isFinite(parsedTime) ? parsedTime : nowMs - 72 * 3600 * 1000;
      const timestamp = new Date(timestampMs).toISOString();

      const engagementScore = clamp(
        raw.engagementScore !== undefined ? raw.engagementScore : 40,
        0,
        100
      );
      const trendingScore = clamp(
        raw.trendingScore !== undefined ? raw.trendingScore : 35,
        0,
        100
      );

      const contentType = typeof raw.contentType === 'string' && raw.contentType.trim()
        ? raw.contentType.trim()
        : 'Article';

      cleaned.push({
        id,
        title,
        description,
        category,
        categoryNorm: normalizeToken(category),
        tags,
        creator,
        creatorHandle,
        timestamp,
        timestampMs,
        engagementScore,
        trendingScore,
        contentType,
        contentTypeNorm: normalizeToken(contentType)
      });
    }

    return cleaned;
  }

  function normalizeWeights(customWeights, preferenceMode) {
    const preset = MODE_WEIGHT_PRESETS[preferenceMode] || DEFAULT_WEIGHTS;
    const merged = { ...preset, ...(customWeights || {}) };
    const keys = Object.keys(DEFAULT_WEIGHTS);

    let sum = 0;
    const clean = {};
    for (const k of keys) {
      const v = Number(merged[k]);
      clean[k] = Number.isFinite(v) && v > 0 ? v : 0;
      sum += clean[k];
    }

    if (sum <= 0) {
      return { ...DEFAULT_WEIGHTS };
    }

    for (const k of keys) {
      clean[k] = clean[k] / sum;
    }

    // Enforce anti-popularity-dominance invariant:
    // Ensure trending + engagement never exceeds 0.35 of total score when personalization weights exist
    const popSum = clean.trending + clean.engagement;
    const persSum = clean.interestMatch + clean.categoryPreference + clean.tagSimilarity + clean.interactionHistory;
    if (popSum > 0.35 && persSum > 0) {
      const excess = popSum - 0.35;
      const popScale = 0.35 / popSum;
      clean.trending *= popScale;
      clean.engagement *= popScale;
      const persScale = (persSum + excess) / persSum;
      clean.interestMatch *= persScale;
      clean.categoryPreference *= persScale;
      clean.tagSimilarity *= persScale;
      clean.interactionHistory *= persScale;
    }

    return clean;
  }

  function computeInterestMatch(post, interests) {
    if (!interests || interests.length === 0) {
      return { score: 0, matchedInterests: [] };
    }

    const postTags = post.tags || [];
    const textTokens = tokenizeText(`${post.title} ${post.description} ${post.category}`);
    const matched = [];
    let rawPoints = 0;

    for (const interest of interests) {
      const norm = normalizeToken(interest);
      if (!norm) continue;

      let itemHit = 0;
      if (postTags.includes(norm)) {
        itemHit = 1.0;
      } else if (post.categoryNorm === norm) {
        itemHit = 0.85;
      } else {
        // Check partial tag overlap (e.g., 'web' vs 'web-dev' or 'ai' vs 'ai-agents')
        const interestParts = norm.split(/[-_\s]+/).filter((p) => p.length >= 2);
        const hasTagPartial = postTags.some((t) =>
          t.includes(norm) || norm.includes(t) ||
          interestParts.some((p) => t.split(/[-_]+/).includes(p))
        );
        if (hasTagPartial) {
          itemHit = 0.72;
        } else if (textTokens.includes(norm) || interestParts.some((p) => textTokens.includes(p))) {
          itemHit = 0.45;
        }
      }

      if (itemHit > 0) {
        matched.push(interest);
        rawPoints += itemHit;
      }
    }

    if (rawPoints === 0) return { score: 0, matchedInterests: [] };

    // Smooth saturation: 1 strong match ~ 0.68, 2+ strong matches -> ~0.92-1.0
    const score = clamp01(1 - Math.exp(-rawPoints * 1.15));
    return { score, matchedInterests: matched };
  }

  function computeCategoryPreference(post, profile, signals) {
    const preferredCats = (profile.preferredCategories || []).map(normalizeToken);
    const hasExplicit = preferredCats.length > 0;
    const isPreferred = preferredCats.includes(post.categoryNorm);
    const catAff = Number((signals.categoryAffinity || {})[post.categoryNorm] || 0);
    const learnedDelta = tanhNorm(catAff, 2.2); // [-1, 1]

    let score;
    if (hasExplicit) {
      score = isPreferred
        ? 0.72 + (learnedDelta >= 0 ? 0.28 * learnedDelta : 0.45 * learnedDelta)
        : 0.12 + 0.38 * learnedDelta;
    } else {
      score = 0.30 + 0.50 * learnedDelta;
    }

    return {
      score: clamp01(score),
      isPreferred,
      learnedDelta
    };
  }

  function computeTagSimilarity(post, signals) {
    const tagAffMap = signals.tagAffinity || {};
    const tags = post.tags || [];
    if (tags.length === 0) {
      return { score: 0.40, positiveTags: [], negativeTags: [] };
    }

    let sum = 0;
    let maxPos = 0;
    let minNeg = 0;
    let activeCount = 0;
    const positiveTags = [];
    const negativeTags = [];

    for (const tag of tags) {
      const val = Number(tagAffMap[tag] || 0);
      if (val !== 0) {
        activeCount++;
        sum += val;
        if (val > 0) {
          positiveTags.push(tag);
          if (val > maxPos) maxPos = val;
        } else {
          negativeTags.push(tag);
          if (val < minNeg) minNeg = val;
        }
      }
    }

    if (activeCount === 0) {
      return { score: 0.40, positiveTags: [], negativeTags: [] };
    }

    const avgVal = sum / tags.length;
    const combined = 0.65 * avgVal + 0.35 * (maxPos + minNeg);
    const shift = tanhNorm(combined, 1.8); // [-1, 1]
    const score = clamp01(0.40 + (shift >= 0 ? 0.60 * shift : 0.40 * shift));

    return { score, positiveTags, negativeTags };
  }

  function computeInteractionHistoryScore(post, profile, signals) {
    const preferredTypes = (profile.preferredContentTypes || []).map(normalizeToken);
    const isPreferredType = preferredTypes.includes(post.contentTypeNorm);
    const creatorAff = Number((signals.creatorAffinity || {})[post.creator] || 0);
    const typeAff = Number((signals.contentTypeAffinity || {})[post.contentTypeNorm] || 0);

    const creatorShift = tanhNorm(creatorAff, 2.0);
    const typeShift = tanhNorm(typeAff, 2.0);

    let base = 0.35;
    if (preferredTypes.length > 0) {
      base = isPreferredType ? 0.68 : 0.22;
    }

    const score = clamp01(base + 0.24 * creatorShift + 0.16 * typeShift);

    // Direct post status adjustments
    const reaction = (signals.postReactions || {})[post.id] || null;
    const isSaved = (signals.savedIds || []).includes(post.id);
    const isSkipped = (signals.skippedIds || []).includes(post.id);
    const isViewed = (signals.viewedIds || []).includes(post.id);

    let directAdjustment = 0;
    if (reaction === 'dislike') directAdjustment -= 0.45;
    else if (isSkipped) directAdjustment -= 0.22;
    if (isSaved) directAdjustment += 0.03;

    return {
      score,
      isPreferredType,
      creatorShift,
      reaction,
      isSaved,
      isSkipped,
      isViewed,
      directAdjustment
    };
  }

  function computeFreshness(post, nowMs) {
    const ageHours = Math.max(0, (nowMs - post.timestampMs) / 3600000);
    // 96h (~4 days) decay constant gives rich gradation across 1h to 14d
    return clamp01(Math.exp(-ageHours / 96));
  }

  function buildExplanations(post, components, meta, isColdStart) {
    const reasons = [];

    if (meta.matchedInterests.length > 0) {
      const top = meta.matchedInterests.slice(0, 2).join(' & ');
      reasons.push({
        type: 'interest',
        weight: components.interestMatch,
        text: `Matches your ${top} interests`
      });
    }

    if (meta.positiveTags.length > 0) {
      const topTags = meta.positiveTags.slice(0, 2).join(', ');
      reasons.push({
        type: 'similarity',
        weight: components.tagSimilarity,
        text: `Similar to content you liked (${topTags})`
      });
    }

    if (meta.isPreferredCategory) {
      reasons.push({
        type: 'category',
        weight: components.categoryPreference,
        text: `Relevant to your preferred ${post.category} category`
      });
    } else if (meta.categoryDelta > 0.2) {
      reasons.push({
        type: 'category',
        weight: components.categoryPreference,
        text: `Fits your growing affinity for ${post.category}`
      });
    }

    if (meta.creatorShift > 0.22) {
      reasons.push({
        type: 'creator',
        weight: components.interactionHistory,
        text: `From ${post.creator}, a creator you engage with`
      });
    } else if (meta.isPreferredType) {
      reasons.push({
        type: 'format',
        weight: components.interactionHistory,
        text: `Matches your preferred ${post.contentType} format`
      });
    }

    if (components.freshness >= 0.72) {
      reasons.push({
        type: 'freshness',
        weight: components.freshness,
        text: 'Recently published'
      });
    }

    if (components.trending >= 0.76) {
      reasons.push({
        type: 'trending',
        weight: components.trending,
        text: 'Trending across PulseRank right now'
      });
    }

    if (meta.negativeTags.length > 0 && reasons.length === 0) {
      reasons.push({
        type: 'demoted',
        weight: 0.1,
        text: `Lowered due to previous feedback on ${meta.negativeTags[0]}`
      });
    }

    if (reasons.length === 0) {
      if (isColdStart) {
        reasons.push({
          type: 'starter',
          weight: components.engagement,
          text: `Curated ${post.category} starter pick for new users`
        });
      } else {
        reasons.push({
          type: 'explore',
          weight: components.engagement,
          text: `Discovery pick in ${post.category} to broaden your feed`
        });
      }
    }

    reasons.sort((a, b) => b.weight - a.weight);
    return reasons.slice(0, 3);
  }

  function hasAnyActivityOrPrefs(state) {
    const p = state.profile || {};
    const s = state.signals || {};
    const hasPrefs =
      (p.interests && p.interests.length > 0) ||
      (p.preferredCategories && p.preferredCategories.length > 0) ||
      (p.preferredContentTypes && p.preferredContentTypes.length > 0);

    const hasHistory =
      Object.keys(s.tagAffinity || {}).length > 0 ||
      Object.keys(s.categoryAffinity || {}).length > 0 ||
      (s.interactionLog && s.interactionLog.length > 0);

    return { hasPrefs, hasHistory, isColdStart: !hasPrefs && !hasHistory };
  }

  function scorePost(post, rawState, options) {
    const state = sanitizeState(rawState);
    const opts = options || {};
    const nowMs = Number.isFinite(opts.nowMs)
      ? opts.nowMs
      : (Data && Data.REFERENCE_NOW_MS) || Date.now();

    const { isColdStart } = hasAnyActivityOrPrefs(state);
    const weights = normalizeWeights(
      opts.weights || state.profile.weights,
      opts.preferenceMode || state.profile.preferenceMode
    );

    const interestRes = computeInterestMatch(post, state.profile.interests);
    const catRes = computeCategoryPreference(post, state.profile, state.signals);
    const tagRes = computeTagSimilarity(post, state.signals);
    const histRes = computeInteractionHistoryScore(post, state.profile, state.signals);
    const freshness = computeFreshness(post, nowMs);
    const trending = clamp01(post.trendingScore / 100);
    const engagement = clamp01(post.engagementScore / 100);

    const components = {
      interestMatch: interestRes.score,
      categoryPreference: catRes.score,
      tagSimilarity: tagRes.score,
      interactionHistory: histRes.score,
      freshness,
      trending,
      engagement
    };

    let weightedSum = 0;
    for (const key of Object.keys(weights)) {
      weightedSum += weights[key] * components[key];
    }

    const baseScore = clamp01(weightedSum + histRes.directAdjustment);

    const explanations = buildExplanations(
      post,
      components,
      {
        matchedInterests: interestRes.matchedInterests,
        isPreferredCategory: catRes.isPreferred,
        categoryDelta: catRes.learnedDelta,
        positiveTags: tagRes.positiveTags,
        negativeTags: tagRes.negativeTags,
        isPreferredType: histRes.isPreferredType,
        creatorShift: histRes.creatorShift
      },
      isColdStart
    );

    return {
      post,
      score: baseScore,
      baseScore,
      scorePercent: Math.round(baseScore * 100),
      components,
      weights,
      explanations,
      userStatus: {
        reaction: histRes.reaction,
        isSaved: histRes.isSaved,
        isSkipped: histRes.isSkipped,
        isViewed: histRes.isViewed
      }
    };
  }

  /**
   * Diversity-aware greedy reranking:
   * - Prevents back-to-back category & creator repetition
   * - Applies progressive window penalty for over-represented categories/creators
   * - Caps diversity penalty relative to baseScore so relevance is never destroyed
   */
  function rerankWithDiversity(scoredItems, diversityStrength, isColdStart) {
    if (!Array.isArray(scoredItems) || scoredItems.length <= 1) {
      return scoredItems ? scoredItems.slice() : [];
    }

    const strength = clamp01(diversityStrength !== undefined ? diversityStrength : 0.65);
    const effectiveStrength = isColdStart ? Math.max(strength, 0.8) : strength;

    if (effectiveStrength === 0) {
      return scoredItems.slice().sort((a, b) =>
        b.baseScore - a.baseScore ||
        b.post.timestampMs - a.post.timestampMs ||
        a.post.id.localeCompare(b.post.id)
      );
    }

    const pool = scoredItems.slice().sort((a, b) =>
      b.baseScore - a.baseScore ||
      b.post.timestampMs - a.post.timestampMs ||
      a.post.id.localeCompare(b.post.id)
    );

    const selected = [];
    const catCounts = {};
    const creatorCounts = {};
    const recentCategories = [];

    while (pool.length > 0) {
      let bestIdx = 0;
      let bestAdjusted = -Infinity;
      let bestWasExplored = false;

      const lastItem = selected.length > 0 ? selected[selected.length - 1] : null;
      const lastCat = lastItem ? lastItem.post.categoryNorm : null;
      const lastCreator = lastItem ? lastItem.post.creator : null;

      for (let i = 0; i < pool.length; i++) {
        const item = pool[i];
        const cat = item.post.categoryNorm;
        const creator = item.post.creator;

        let penalty = 0;
        if (lastCat && cat === lastCat) {
          penalty += 0.11 * effectiveStrength;
        }
        const recentCatCount = recentCategories.filter((c) => c === cat).length;
        if (recentCatCount > 0) {
          penalty += 0.055 * recentCatCount * effectiveStrength;
        }
        const totalCatCount = catCounts[cat] || 0;
        if (totalCatCount > 0) {
          penalty += 0.02 * totalCatCount * effectiveStrength;
        }

        if (lastCreator && creator === lastCreator) {
          penalty += 0.16 * effectiveStrength;
        }
        const totalCreatorCount = creatorCounts[creator] || 0;
        if (totalCreatorCount > 0) {
          penalty += 0.075 * totalCreatorCount * effectiveStrength;
        }

        // Relevance guardrail: never wipe out a genuinely strong relevance lead
        const maxAllowedPenalty = Math.min(0.24 * effectiveStrength, item.baseScore * 0.42 + 0.04);
        const cappedPenalty = Math.min(penalty, maxAllowedPenalty);

        // Mild exploration nudge for unseen categories within the first 12 slots
        let explorationBonus = 0;
        if (selected.length < 12 && totalCatCount === 0 && item.baseScore >= 0.18) {
          explorationBonus = 0.03 * effectiveStrength;
        }

        const adjusted = item.baseScore - cappedPenalty + explorationBonus;
        if (adjusted > bestAdjusted + 1e-12) {
          bestAdjusted = adjusted;
          bestIdx = i;
          bestWasExplored = explorationBonus > 0 && cappedPenalty === 0 && bestIdx > 0;
        }
      }

      const [chosen] = pool.splice(bestIdx, 1);
      const cat = chosen.post.categoryNorm;
      const creator = chosen.post.creator;

      catCounts[cat] = (catCounts[cat] || 0) + 1;
      creatorCounts[creator] = (creatorCounts[creator] || 0) + 1;
      recentCategories.push(cat);
      if (recentCategories.length > 5) recentCategories.shift();

      const updatedExplanations = chosen.explanations.slice();
      if (bestWasExplored && updatedExplanations.length < 3 && !updatedExplanations.some((e) => e.type === 'explore')) {
        updatedExplanations.push({
          type: 'explore',
          weight: 0.25,
          text: `Added to keep your ${chosen.post.category} mix diverse`
        });
      }

      selected.push({
        ...chosen,
        rank: selected.length + 1,
        diversityAdjustedScore: clamp01(bestAdjusted),
        explanations: updatedExplanations
      });
    }

    return selected;
  }

  function computeFeedStats(items) {
    if (!items || items.length === 0) {
      return {
        totalPosts: 0,
        avgScorePercent: 0,
        topNUniqueCategories: 0,
        topNUniqueCreators: 0,
        diversityScorePercent: 0,
        categoryDistribution: {}
      };
    }

    const topN = items.slice(0, Math.min(12, items.length));
    const catSet = new Set();
    const creatorSet = new Set();
    const dist = {};
    let scoreSum = 0;

    for (const item of topN) {
      catSet.add(item.post.category);
      creatorSet.add(item.post.creator);
      dist[item.post.category] = (dist[item.post.category] || 0) + 1;
      scoreSum += item.scorePercent;
    }

    // Shannon-like normalized diversity over topN categories + creator uniqueness
    const total = topN.length;
    let entropy = 0;
    const catCount = Object.keys(dist).length;
    if (catCount > 1) {
      for (const c of Object.keys(dist)) {
        const p = dist[c] / total;
        entropy -= p * Math.log(p);
      }
      entropy /= Math.log(catCount);
    }
    const creatorRatio = creatorSet.size / total;
    const diversityScorePercent = Math.round((0.55 * entropy + 0.45 * creatorRatio) * 100);

    return {
      totalPosts: items.length,
      avgScorePercent: Math.round(scoreSum / total),
      topNUniqueCategories: catCount,
      topNUniqueCreators: creatorSet.size,
      diversityScorePercent,
      categoryDistribution: dist
    };
  }

  /**
   * Main recommendation entry point.
   */
  function recommend(rawPosts, rawState, options) {
    const opts = options || {};
    const state = sanitizeState(rawState);
    const posts = sanitizeDataset(rawPosts, opts.nowMs);

    if (posts.length === 0) {
      return {
        items: [],
        stats: computeFeedStats([]),
        weights: normalizeWeights(opts.weights || state.profile.weights, opts.preferenceMode || state.profile.preferenceMode),
        isColdStart: true
      };
    }

    const { isColdStart } = hasAnyActivityOrPrefs(state);
    const scored = posts.map((post) => scorePost(post, state, opts));

    const items = opts.skipDiversity
      ? scored
          .slice()
          .sort((a, b) => b.baseScore - a.baseScore || b.post.timestampMs - a.post.timestampMs || a.post.id.localeCompare(b.post.id))
          .map((item, idx) => ({ ...item, rank: idx + 1, diversityAdjustedScore: item.baseScore }))
      : rerankWithDiversity(scored, opts.diversityStrength !== undefined ? opts.diversityStrength : state.profile.diversityStrength, isColdStart);

    return {
      items,
      stats: computeFeedStats(items),
      weights: items[0] ? items[0].weights : normalizeWeights(state.profile.weights, state.profile.preferenceMode),
      isColdStart
    };
  }

  function addAffinity(map, key, delta) {
    if (!key) return;
    const next = clamp(Number(map[key] || 0) + delta, AFFINITY_MIN, AFFINITY_MAX);
    if (Math.abs(next) < 1e-6) {
      delete map[key];
    } else {
      map[key] = Number(next.toFixed(4));
    }
  }

  function applyPostSignalDelta(signals, post, multiplier) {
    for (const tag of post.tags || []) {
      addAffinity(signals.tagAffinity, tag, 0.9 * multiplier);
    }
    addAffinity(signals.categoryAffinity, post.categoryNorm, 1.0 * multiplier);
    addAffinity(signals.creatorAffinity, post.creator, 0.75 * multiplier);
    addAffinity(signals.contentTypeAffinity, post.contentTypeNorm, 0.45 * multiplier);
  }

  function computeFeedDiff(beforeItems, afterItems, actedPostId) {
    const beforeRank = {};
    beforeItems.forEach((item, idx) => { beforeRank[item.post.id] = idx + 1; });

    const changes = [];
    afterItems.forEach((item, idx) => {
      const newRank = idx + 1;
      const oldRank = beforeRank[item.post.id] || newRank;
      const delta = oldRank - newRank; // positive = moved up
      if (delta !== 0) {
        changes.push({
          id: item.post.id,
          title: item.post.title,
          category: item.post.category,
          oldRank,
          newRank,
          delta
        });
      }
    });

    const movedUp = changes.filter((c) => c.delta > 0 && c.id !== actedPostId).sort((a, b) => b.delta - a.delta);
    const movedDown = changes.filter((c) => c.delta < 0).sort((a, b) => a.delta - b.delta);

    return {
      movedUpCount: movedUp.length,
      movedDownCount: movedDown.length,
      topMover: movedUp[0] || null,
      topDemoted: movedDown[0] || null,
      changes: changes.slice(0, 8)
    };
  }

  /**
   * Records a user interaction ('like' | 'dislike' | 'save' | 'skip' | 'view')
   * and returns updated state + adaptation diff.
   */
  function applyInteraction(rawState, rawPosts, postId, action, options) {
    const opts = options || {};
    const state = sanitizeState(rawState);
    const posts = sanitizeDataset(rawPosts, opts.nowMs);
    const validActions = ['like', 'dislike', 'save', 'skip', 'view'];

    if (!validActions.includes(action)) {
      return { ok: false, reason: `Unsupported action: ${action}`, state, diff: null };
    }

    const targetId = postId !== undefined && postId !== null ? String(postId).trim() : '';
    const post = posts.find((p) => p.id === targetId);
    if (!post) {
      return { ok: false, reason: `Post ID "${targetId}" not found`, state, diff: null };
    }

    const beforeRec = opts.skipDiff ? null : recommend(posts, state, opts);
    const next = cloneState(state);
    const sig = next.signals;
    const prevReaction = sig.postReactions[post.id] || null;
    const toggle = Boolean(opts.toggle);
    let effectDescription = '';

    if (action === 'like') {
      if (prevReaction === 'like') {
        if (toggle) {
          applyPostSignalDelta(sig, post, -1.0);
          delete sig.postReactions[post.id];
          effectDescription = `Removed like on "${post.title}"`;
        } else {
          // Idempotent repeat like: avoid runaway inflation
          effectDescription = `Already liked "${post.title}" (weights preserved)`;
        }
      } else {
        if (prevReaction === 'dislike') {
          applyPostSignalDelta(sig, post, 1.0); // reverse prior dislike
        }
        applyPostSignalDelta(sig, post, 1.0);
        sig.postReactions[post.id] = 'like';
        sig.skippedIds = sig.skippedIds.filter((id) => id !== post.id);
        sig.counts.like += 1;
        effectDescription = `Boosted ${post.category} and topics (${post.tags.slice(0, 3).join(', ')})`;
      }
    } else if (action === 'dislike') {
      if (prevReaction === 'dislike') {
        if (toggle) {
          applyPostSignalDelta(sig, post, 1.0);
          delete sig.postReactions[post.id];
          effectDescription = `Removed dislike on "${post.title}"`;
        } else {
          effectDescription = `Already disliked "${post.title}" (weights preserved)`;
        }
      } else {
        if (prevReaction === 'like') {
          applyPostSignalDelta(sig, post, -1.0); // reverse prior like
        }
        applyPostSignalDelta(sig, post, -1.0);
        sig.postReactions[post.id] = 'dislike';
        sig.counts.dislike += 1;
        effectDescription = `Reduced relevance for ${post.category} & ${post.tags.slice(0, 3).join(', ')}`;
      }
    } else if (action === 'save') {
      const alreadySaved = sig.savedIds.includes(post.id);
      if (alreadySaved) {
        if (toggle) {
          sig.savedIds = sig.savedIds.filter((id) => id !== post.id);
          applyPostSignalDelta(sig, post, -0.85);
          effectDescription = `Removed "${post.title}" from saved items`;
        } else {
          effectDescription = `Already saved "${post.title}"`;
        }
      } else {
        sig.savedIds.push(post.id);
        applyPostSignalDelta(sig, post, 1.15);
        sig.counts.save += 1;
        effectDescription = `Strongly reinforced ${post.tags.slice(0, 3).join(', ')} from saved post`;
      }
    } else if (action === 'skip') {
      if (!sig.skippedIds.includes(post.id)) {
        sig.skippedIds.push(post.id);
        // Smaller negative signal than dislike
        applyPostSignalDelta(sig, post, -0.35);
        sig.counts.skip += 1;
        effectDescription = `Applied mild negative signal to ${post.tags.slice(0, 2).join(', ')} and demoted post`;
      } else {
        effectDescription = `Already skipped "${post.title}"`;
      }
    } else if (action === 'view') {
      if (!sig.viewedIds.includes(post.id)) {
        sig.viewedIds.push(post.id);
        applyPostSignalDelta(sig, post, 0.22);
      } else {
        // Gentle reinforcement capped by affinity bounds
        applyPostSignalDelta(sig, post, 0.05);
      }
      sig.counts.view += 1;
      effectDescription = `Recorded view on "${post.title}"`;
    }

    sig.interactionLog.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      postId: post.id,
      postTitle: post.title,
      category: post.category,
      action,
      timestamp: new Date(Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now()).toISOString(),
      effect: effectDescription
    });
    if (sig.interactionLog.length > 200) {
      sig.interactionLog = sig.interactionLog.slice(0, 200);
    }

    const afterRec = opts.skipDiff ? null : recommend(posts, next, opts);
    const diff = beforeRec && afterRec ? computeFeedDiff(beforeRec.items, afterRec.items, post.id) : null;

    return {
      ok: true,
      action,
      post,
      state: next,
      effectDescription,
      recommendation: afterRec,
      diff
    };
  }

  /**
   * Computes dynamic trending topics, categories, and popular creators.
   */
  function computeTrending(rawPosts, rawState, options) {
    const opts = options || {};
    const posts = sanitizeDataset(rawPosts, opts.nowMs);
    const state = sanitizeState(rawState);
    const nowMs = Number.isFinite(opts.nowMs)
      ? opts.nowMs
      : (Data && Data.REFERENCE_NOW_MS) || Date.now();

    if (posts.length === 0) {
      return { topics: [], categories: [], creators: [] };
    }

    const tagScores = {};
    const tagCounts = {};
    const catScores = {};
    const catCounts = {};
    const creatorScores = {};

    for (const post of posts) {
      const freshness = computeFreshness(post, nowMs);
      const momentum = 0.55 * post.trendingScore + 0.30 * post.engagementScore + 15 * freshness;

      for (const tag of post.tags) {
        const userBoost = Number((state.signals.tagAffinity || {})[tag] || 0) * 2.5;
        tagScores[tag] = (tagScores[tag] || 0) + momentum + Math.max(0, userBoost);
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }

      catScores[post.category] = (catScores[post.category] || 0) + momentum;
      catCounts[post.category] = (catCounts[post.category] || 0) + 1;

      if (!creatorScores[post.creator]) {
        creatorScores[post.creator] = {
          name: post.creator,
          handle: post.creatorHandle,
          totalScore: 0,
          posts: 0,
          topCategory: post.category
        };
      }
      creatorScores[post.creator].totalScore += momentum;
      creatorScores[post.creator].posts += 1;
    }

    const topics = Object.keys(tagScores)
      .map((tag) => ({
        tag,
        score: Math.round(tagScores[tag] / Math.sqrt(tagCounts[tag])),
        postCount: tagCounts[tag]
      }))
      .sort((a, b) => b.score - a.score || a.tag.localeCompare(b.tag))
      .slice(0, 10);

    const categories = Object.keys(catScores)
      .map((category) => ({
        category,
        score: Math.round(catScores[category] / catCounts[category]),
        postCount: catCounts[category]
      }))
      .sort((a, b) => b.score - a.score || a.category.localeCompare(b.category))
      .slice(0, 6);

    const creators = Object.values(creatorScores)
      .map((c) => ({
        name: c.name,
        handle: c.handle,
        score: Math.round(c.totalScore / Math.sqrt(c.posts)),
        postCount: c.posts,
        topCategory: c.topCategory
      }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
      .slice(0, 6);

    return { topics, categories, creators };
  }

  /**
   * Computes live analytics from user state and current recommendation feed.
   */
  function computeAnalytics(rawPosts, rawState, recResult) {
    const state = sanitizeState(rawState);
    const sig = state.signals;
    const rec = recResult || recommend(rawPosts, state);
    const counts = sig.counts;
    const totalInteractions = counts.like + counts.dislike + counts.save + counts.skip + counts.view;

    const categorySource = (Data && Data.CATEGORIES) || Array.from(new Set(rec.items.map((i) => i.post.category)));
    const categoryPreferences = categorySource.map((cat) => {
      const norm = normalizeToken(cat);
      const isExplicit = (state.profile.preferredCategories || []).map(normalizeToken).includes(norm);
      const learned = Number((sig.categoryAffinity || {})[norm] || 0);
      const score = Math.round(clamp01((isExplicit ? 0.55 : 0.15) + 0.45 * ((tanhNorm(learned, 2.2) + 1) / 2)) * 100);
      return {
        category: cat,
        isExplicit,
        learned: Number(learned.toFixed(2)),
        score
      };
    }).sort((a, b) => b.score - a.score);

    const topicAffinities = Object.keys(sig.tagAffinity || {})
      .map((tag) => ({
        tag,
        weight: Number(sig.tagAffinity[tag].toFixed(2))
      }))
      .sort((a, b) => b.weight - a.weight);

    const topPositiveTopics = topicAffinities.filter((t) => t.weight > 0).slice(0, 8);
    const negativeTopics = topicAffinities.filter((t) => t.weight < 0).sort((a, b) => a.weight - b.weight).slice(0, 5);

    const top15 = rec.items.slice(0, 15);
    const distributionMap = {};
    for (const item of top15) {
      distributionMap[item.post.category] = (distributionMap[item.post.category] || 0) + 1;
    }
    const recommendationDistribution = Object.keys(distributionMap)
      .map((cat) => ({
        category: cat,
        count: distributionMap[cat],
        percent: Math.round((distributionMap[cat] / Math.max(1, top15.length)) * 100)
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalInteractions,
      counts: { ...counts },
      likedCount: Object.values(sig.postReactions).filter((v) => v === 'like').length,
      dislikedCount: Object.values(sig.postReactions).filter((v) => v === 'dislike').length,
      savedCount: sig.savedIds.length,
      categoryPreferences,
      topPositiveTopics,
      negativeTopics,
      recommendationDistribution,
      feedStats: rec.stats,
      recentLog: sig.interactionLog.slice(0, 20)
    };
  }

  return {
    DEFAULT_WEIGHTS,
    MODE_WEIGHT_PRESETS,
    createDefaultProfile,
    createInitialState,
    sanitizeState,
    sanitizeDataset,
    normalizeWeights,
    scorePost,
    rerankWithDiversity,
    recommend,
    applyInteraction,
    computeTrending,
    computeAnalytics
  };
}));
