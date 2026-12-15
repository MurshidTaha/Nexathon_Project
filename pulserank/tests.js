/**
 * PulseRank – Automated Deterministic Test Suite
 * Tests ranking, personalization, adaptability, diversity, and edge cases.
 * Can run inside the browser UI ("Engine & Tests" tab) or under Node.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const data = require('./data.js');
    const engine = require('./recommender.js');
    const api = factory(data, engine);
    module.exports = api;
    if (require.main === module) {
      const summary = api.runAllTests();
      summary.results.forEach((r) => {
        console.log(`[${r.passed ? 'PASS' : 'FAIL'}] ${r.name} — ${r.expected}${r.error ? ` (${r.error})` : ''}`);
      });
      console.log(`\nSummary: ${summary.passed}/${summary.total} passed in ${summary.durationMs}ms`);
      process.exit(summary.failed > 0 ? 1 : 0);
    }
  } else {
    root.PulseRankTests = factory(root.PulseRankData, root.PulseRankEngine);
  }
}(typeof self !== 'undefined' ? self : this, function (Data, Engine) {
  'use strict';

  const FIXED_NOW_MS = Date.parse('2026-12-15T10:00:00.000Z');
  const hrsAgo = (h) => new Date(FIXED_NOW_MS - h * 3600 * 1000).toISOString();

  function assert(condition, message) {
    if (!condition) {
      throw new Error(message || 'Assertion failed');
    }
  }

  function makeDeterministicPosts() {
    return [
      {
        id: 't-1',
        title: 'Rust Memory Ownership Patterns',
        description: 'Zero-cost abstractions for systems engineering.',
        category: 'Programming',
        tags: ['rust', 'systems', 'performance'],
        creator: 'Alice',
        timestamp: hrsAgo(4),
        engagementScore: 45,
        trendingScore: 40,
        contentType: 'Article'
      },
      {
        id: 't-2',
        title: 'Viral Celebrity Red Carpet Highlights',
        description: 'Trending entertainment moments from last night.',
        category: 'Entertainment',
        tags: ['cinema', 'music'],
        creator: 'Bob',
        timestamp: hrsAgo(2),
        engagementScore: 99,
        trendingScore: 99,
        contentType: 'Video'
      },
      {
        id: 't-3',
        title: 'Quantum Error Correction Basics',
        description: 'Understanding surface codes and qubit stability.',
        category: 'Science',
        tags: ['quantum', 'physics', 'math'],
        creator: 'Carol',
        timestamp: hrsAgo(10),
        engagementScore: 52,
        trendingScore: 48,
        contentType: 'Tutorial'
      },
      {
        id: 't-4',
        title: 'Advanced Quantum Gates in Practice',
        description: 'Deep dive into quantum circuits and physics models.',
        category: 'Science',
        tags: ['quantum', 'physics', 'algorithms'],
        creator: 'Dave',
        timestamp: hrsAgo(14),
        engagementScore: 48,
        trendingScore: 44,
        contentType: 'Article'
      },
      {
        id: 't-5',
        title: 'Modern Design Systems with Tokens',
        description: 'Building accessible UI tokens for dark mode apps.',
        category: 'Design',
        tags: ['ui-ux', 'design-systems', 'typography'],
        creator: 'Eve',
        timestamp: hrsAgo(6),
        engagementScore: 60,
        trendingScore: 55,
        contentType: 'Case Study'
      },
      {
        id: 't-6',
        title: 'Championship Football Tactical Review',
        description: 'High-press transitions and midfield control.',
        category: 'Sports',
        tags: ['football', 'strategy', 'fitness'],
        creator: 'Frank',
        timestamp: hrsAgo(5),
        engagementScore: 70,
        trendingScore: 68,
        contentType: 'Thread'
      }
    ];
  }

  const TEST_CASES = [
    {
      name: '1. Interest Matching',
      expected: 'Post matching explicit user interests ("rust", "systems") ranks #1.',
      fn: () => {
        const posts = makeDeterministicPosts();
        const state = Engine.createInitialState({
          interests: ['rust', 'systems'],
          preferredCategories: ['Programming']
        });
        const res = Engine.recommend(posts, state, { nowMs: FIXED_NOW_MS });
        assert(res.items[0].post.id === 't-1', `Expected t-1 at rank 1, got ${res.items[0].post.id}`);
        assert(res.items[0].components.interestMatch > 0.7, 'Expected strong interestMatch score');
      }
    },
    {
      name: '2. Personalized Ranking Across Different Profiles',
      expected: 'Design user and Sports user receive different #1 recommendations on the same dataset.',
      fn: () => {
        const posts = makeDeterministicPosts();
        const designUser = Engine.createInitialState({
          interests: ['ui-ux', 'design-systems'],
          preferredCategories: ['Design']
        });
        const sportsUser = Engine.createInitialState({
          interests: ['football', 'strategy'],
          preferredCategories: ['Sports']
        });
        const rDesign = Engine.recommend(posts, designUser, { nowMs: FIXED_NOW_MS });
        const rSports = Engine.recommend(posts, sportsUser, { nowMs: FIXED_NOW_MS });
        assert(rDesign.items[0].post.id === 't-5', `Expected Design post t-5 first, got ${rDesign.items[0].post.id}`);
        assert(rSports.items[0].post.id === 't-6', `Expected Sports post t-6 first, got ${rSports.items[0].post.id}`);
      }
    },
    {
      name: '3. Popularity vs Relevance',
      expected: 'Low-popularity relevant post (eng=45, trend=40) beats viral irrelevant post (eng=99, trend=99).',
      fn: () => {
        const posts = makeDeterministicPosts();
        const state = Engine.createInitialState({
          interests: ['rust', 'systems'],
          preferredCategories: ['Programming']
        });
        const res = Engine.recommend(posts, state, { nowMs: FIXED_NOW_MS });
        const rustItem = res.items.find((i) => i.post.id === 't-1');
        const viralItem = res.items.find((i) => i.post.id === 't-2');
        assert(rustItem.rank < viralItem.rank, `Expected t-1 (${rustItem.rank}) to outrank viral t-2 (${viralItem.rank})`);
        assert(rustItem.baseScore > viralItem.baseScore, 'Relevant baseScore must exceed viral irrelevant baseScore');
      }
    },
    {
      name: '4. Like Adaptation',
      expected: 'Liking quantum post t-3 increases score and rank of unseen quantum post t-4.',
      fn: () => {
        const posts = makeDeterministicPosts();
        const state0 = Engine.createInitialState({ interests: ['ui-ux'], preferredCategories: ['Design'] });
        const before = Engine.recommend(posts, state0, { nowMs: FIXED_NOW_MS });
        const t4Before = before.items.find((i) => i.post.id === 't-4');

        const liked = Engine.applyInteraction(state0, posts, 't-3', 'like', { nowMs: FIXED_NOW_MS });
        assert(liked.ok, 'Like interaction should succeed');
        const t4After = liked.recommendation.items.find((i) => i.post.id === 't-4');
        assert(t4After.baseScore > t4Before.baseScore, `Expected t-4 score to rise (${t4Before.baseScore} -> ${t4After.baseScore})`);
      }
    },
    {
      name: '5. Dislike Adaptation',
      expected: 'Disliking t-3 demotes t-3 and lowers score of similar post t-4.',
      fn: () => {
        const posts = makeDeterministicPosts();
        const state0 = Engine.createInitialState({ interests: ['quantum'], preferredCategories: ['Science'] });
        const before = Engine.recommend(posts, state0, { nowMs: FIXED_NOW_MS });
        const t3Before = before.items.find((i) => i.post.id === 't-3');
        const t4Before = before.items.find((i) => i.post.id === 't-4');

        const disliked = Engine.applyInteraction(state0, posts, 't-3', 'dislike', { nowMs: FIXED_NOW_MS });
        const t3After = disliked.recommendation.items.find((i) => i.post.id === 't-3');
        const t4After = disliked.recommendation.items.find((i) => i.post.id === 't-4');

        assert(t3After.rank > t3Before.rank, 'Disliked post t-3 should drop in rank');
        assert(t4After.baseScore < t4Before.baseScore, 'Similar post t-4 should decrease in score after dislike');
      }
    },
    {
      name: '6. Skip Adaptation vs Dislike Severity',
      expected: 'Skipping t-3 applies a smaller negative signal to t-4 than disliking t-3.',
      fn: () => {
        const posts = makeDeterministicPosts();
        const baseState = Engine.createInitialState({ interests: ['quantum'], preferredCategories: ['Science'] });

        const skipped = Engine.applyInteraction(baseState, posts, 't-3', 'skip', { nowMs: FIXED_NOW_MS });
        const disliked = Engine.applyInteraction(baseState, posts, 't-3', 'dislike', { nowMs: FIXED_NOW_MS });

        const t4AfterSkip = skipped.recommendation.items.find((i) => i.post.id === 't-4').baseScore;
        const t4AfterDislike = disliked.recommendation.items.find((i) => i.post.id === 't-4').baseScore;
        const t4Base = Engine.recommend(posts, baseState, { nowMs: FIXED_NOW_MS }).items.find((i) => i.post.id === 't-4').baseScore;

        assert(t4AfterSkip < t4Base, 'Skip should apply negative signal to similar post');
        assert(t4AfterSkip > t4AfterDislike, `Skip (${t4AfterSkip}) must be milder than Dislike (${t4AfterDislike})`);
      }
    },
    {
      name: '7. Changing Interests Dynamically Updates Feed',
      expected: 'Updating profile interests from Sports to Design immediately promotes Design to #1.',
      fn: () => {
        const posts = makeDeterministicPosts();
        let state = Engine.createInitialState({ interests: ['football'], preferredCategories: ['Sports'] });
        const first = Engine.recommend(posts, state, { nowMs: FIXED_NOW_MS });
        assert(first.items[0].post.category === 'Sports', 'Initial top post should be Sports');

        state.profile.interests = ['ui-ux', 'typography'];
        state.profile.preferredCategories = ['Design'];
        const second = Engine.recommend(posts, state, { nowMs: FIXED_NOW_MS });
        assert(second.items[0].post.category === 'Design', `Updated top post should be Design, got ${second.items[0].post.category}`);
      }
    },
    {
      name: '8. Trending Adjustment Without Overriding Interests',
      expected: 'Trending mode boosts trending scores while relevant personalized posts still beat irrelevant viral posts.',
      fn: () => {
        const posts = makeDeterministicPosts();
        const stateBalanced = Engine.createInitialState({
          interests: ['rust', 'systems'],
          preferredCategories: ['Programming'],
          preferenceMode: 'balanced'
        });
        const stateTrending = Engine.createInitialState({
          interests: ['rust', 'systems'],
          preferredCategories: ['Programming'],
          preferenceMode: 'trending'
        });

        const resBal = Engine.recommend(posts, stateBalanced, { nowMs: FIXED_NOW_MS });
        const resTrend = Engine.recommend(posts, stateTrending, { nowMs: FIXED_NOW_MS });

        const viralBal = resBal.items.find((i) => i.post.id === 't-2').baseScore;
        const viralTrend = resTrend.items.find((i) => i.post.id === 't-2').baseScore;
        assert(viralTrend > viralBal, 'Trending mode should increase viral item score');
        assert(resTrend.items[0].post.id === 't-1', 'Even in trending mode, relevant post t-1 stays #1');
      }
    },
    {
      name: '9. Content Diversity Reranking',
      expected: 'Prevents 5 consecutive same-category/same-creator posts from monopolizing top slots.',
      fn: () => {
        const monoPool = [
          { id: 'd1', title: 'AI 1', category: 'AI', tags: ['llm'], creator: 'SameAuthor', timestamp: hrsAgo(1), engagementScore: 80, trendingScore: 80, contentType: 'Article' },
          { id: 'd2', title: 'AI 2', category: 'AI', tags: ['llm'], creator: 'SameAuthor', timestamp: hrsAgo(2), engagementScore: 79, trendingScore: 79, contentType: 'Article' },
          { id: 'd3', title: 'AI 3', category: 'AI', tags: ['llm'], creator: 'SameAuthor', timestamp: hrsAgo(3), engagementScore: 78, trendingScore: 78, contentType: 'Article' },
          { id: 'd4', title: 'AI 4', category: 'AI', tags: ['llm'], creator: 'SameAuthor', timestamp: hrsAgo(4), engagementScore: 77, trendingScore: 77, contentType: 'Article' },
          { id: 'd5', title: 'Prog 1', category: 'Programming', tags: ['llm', 'javascript'], creator: 'AuthorB', timestamp: hrsAgo(2), engagementScore: 75, trendingScore: 75, contentType: 'Tutorial' },
          { id: 'd6', title: 'Design 1', category: 'Design', tags: ['ui-ux', 'llm'], creator: 'AuthorC', timestamp: hrsAgo(2), engagementScore: 74, trendingScore: 74, contentType: 'Article' }
        ];
        const state = Engine.createInitialState({
          interests: ['llm'],
          preferredCategories: ['AI', 'Programming', 'Design'],
          diversityStrength: 0.75
        });
        const res = Engine.recommend(monoPool, state, { nowMs: FIXED_NOW_MS });
        const top3Cats = new Set(res.items.slice(0, 3).map((i) => i.post.category));
        const top3Creators = new Set(res.items.slice(0, 3).map((i) => i.post.creator));
        assert(top3Cats.size >= 2, `Expected >=2 categories in top 3, got ${top3Cats.size}`);
        assert(top3Creators.size >= 2, `Expected >=2 creators in top 3, got ${top3Creators.size}`);
      }
    },
    {
      name: '10. Empty Profile Handling',
      expected: 'User with empty interests/categories receives valid finite scores and explanations.',
      fn: () => {
        const posts = makeDeterministicPosts();
        const emptyState = Engine.createInitialState({ interests: [], preferredCategories: [], preferredContentTypes: [] });
        const res = Engine.recommend(posts, emptyState, { nowMs: FIXED_NOW_MS });
        assert(res.items.length === posts.length, 'All valid posts should be returned');
        res.items.forEach((item) => {
          assert(Number.isFinite(item.baseScore), 'Score must be finite');
          assert(item.explanations.length > 0, 'Every item must have an explanation');
        });
      }
    },
    {
      name: '11. Empty & Null Dataset Handling',
      expected: 'Empty array, null, or undefined dataset returns 0 items without throwing.',
      fn: () => {
        const state = Engine.createInitialState({ interests: ['ai'] });
        const r1 = Engine.recommend([], state, { nowMs: FIXED_NOW_MS });
        const r2 = Engine.recommend(null, state, { nowMs: FIXED_NOW_MS });
        const r3 = Engine.recommend(undefined, state, { nowMs: FIXED_NOW_MS });
        assert(r1.items.length === 0 && r2.items.length === 0 && r3.items.length === 0, 'Empty datasets must return empty items');
      }
    },
    {
      name: '12. Duplicate Content Deduplication',
      expected: 'Duplicate post IDs are deduplicated cleanly to unique entries.',
      fn: () => {
        const posts = makeDeterministicPosts();
        const withDupes = [posts[0], posts[0], posts[1], { ...posts[0] }];
        const state = Engine.createInitialState();
        const res = Engine.recommend(withDupes, state, { nowMs: FIXED_NOW_MS });
        assert(res.items.length === 2, `Expected 2 unique posts after deduplication, got ${res.items.length}`);
      }
    },
    {
      name: '13. Missing Fields & Unknown Categories',
      expected: 'Malformed posts with missing fields or unknown categories sanitize safely without NaN.',
      fn: () => {
        const brokenPosts = [
          { id: 'm-1' },
          { id: 'm-2', title: 'Alien Tech', category: 'QuantumCooking', engagementScore: 'bad', trendingScore: null },
          null,
          'not-an-object'
        ];
        const state = Engine.createInitialState({ interests: ['quantumcooking'] });
        const res = Engine.recommend(brokenPosts, state, { nowMs: FIXED_NOW_MS });
        assert(res.items.length === 2, `Expected 2 sanitized posts, got ${res.items.length}`);
        res.items.forEach((item) => {
          assert(Number.isFinite(item.baseScore) && item.baseScore >= 0 && item.baseScore <= 1, 'Sanitized score must be in [0, 1]');
        });
      }
    },
    {
      name: '14. Invalid Interaction IDs',
      expected: 'Interacting with missing/unknown post ID fails gracefully with ok=false and leaves state intact.',
      fn: () => {
        const posts = makeDeterministicPosts();
        const state = Engine.createInitialState();
        const res1 = Engine.applyInteraction(state, posts, 'nonexistent-id', 'like', { nowMs: FIXED_NOW_MS });
        const res2 = Engine.applyInteraction(state, posts, '', 'dislike', { nowMs: FIXED_NOW_MS });
        const res3 = Engine.applyInteraction(state, posts, null, 'save', { nowMs: FIXED_NOW_MS });
        assert(!res1.ok && !res2.ok && !res3.ok, 'Invalid IDs must return ok=false');
        assert(res1.state.signals.counts.like === 0, 'State must remain unmodified');
      }
    },
    {
      name: '15. New User Cold-Start Recommendations',
      expected: 'New user on the full 67-post dataset gets a diverse multi-category starter feed.',
      fn: () => {
        const freshUser = Engine.createInitialState();
        const fullPosts = Data ? Data.SAMPLE_POSTS : makeDeterministicPosts();
        const res = Engine.recommend(fullPosts, freshUser, { nowMs: FIXED_NOW_MS });
        assert(res.isColdStart === true, 'Should detect cold-start user');
        assert(res.stats.topNUniqueCategories >= 4, `Expected >=4 categories in starter top-12, got ${res.stats.topNUniqueCategories}`);
      }
    },
    {
      name: '16. Repeated Likes/Dislikes Bounds & Save vs View Strength',
      expected: 'Repeated non-toggle likes do not inflate scores unboundedly; Save reinforces stronger than View.',
      fn: () => {
        const posts = makeDeterministicPosts();
        let sLike = Engine.createInitialState();
        for (let i = 0; i < 10; i++) {
          sLike = Engine.applyInteraction(sLike, posts, 't-3', 'like', { toggle: false, nowMs: FIXED_NOW_MS }).state;
        }
        assert(sLike.signals.tagAffinity.quantum <= 5, 'Tag affinity must stay bounded');
        assert(sLike.signals.counts.like === 1, 'Idempotent repeat like should not inflate like count');

        const sSave = Engine.applyInteraction(Engine.createInitialState(), posts, 't-3', 'save', { nowMs: FIXED_NOW_MS }).state;
        const sView = Engine.applyInteraction(Engine.createInitialState(), posts, 't-3', 'view', { nowMs: FIXED_NOW_MS }).state;
        assert(sSave.signals.tagAffinity.quantum > sView.signals.tagAffinity.quantum, 'Save must reinforce stronger than View');
      }
    }
  ];

  function runAllTests() {
    const start = Date.now();
    const results = TEST_CASES.map((tc) => {
      try {
        tc.fn();
        return { name: tc.name, expected: tc.expected, passed: true, error: null };
      } catch (err) {
        return { name: tc.name, expected: tc.expected, passed: false, error: err && err.message ? err.message : String(err) };
      }
    });

    const passed = results.filter((r) => r.passed).length;
    return {
      total: results.length,
      passed,
      failed: results.length - passed,
      durationMs: Math.max(1, Date.now() - start),
      results
    };
  }

  return {
    TEST_CASES,
    runAllTests
  };
}));
