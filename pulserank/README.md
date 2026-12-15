---
title: PulseRank – Intelligent Personalized Recommendation Engine
emoji: ⚡
colorFrom: indigo
colorTo: cyan
sdk: static
app_file: index.html
pinned: false
license: mit
---

# PulseRank – Intelligent Personalized Recommendation Engine

**NEXATHON 2026 Project** — A 100% client-side, deterministic, diversity-aware personalized recommendation engine built with **HTML5, CSS3, Vanilla JavaScript, JSON data, and Browser LocalStorage**.

## Key Features

- **Deterministic Weighted Ranking Engine (`recommender.js`)**: Scores every post across 7 normalized `[0, 1]` signals — Interest Match, Category Preference, Tag Similarity, Interaction History & Format, Content Freshness (96h exponential decay), Trending Signal, and Engagement Signal.
- **Popularity Never Dominates Relevance**: Trending + Engagement combined are capped at ≤ 35% of total weight whenever personalization preferences exist, ensuring niche user interests decisively outrank irrelevant viral posts.
- **Diversity-Aware Reranking**: Prevents consecutive category and creator repetition using capped progressive window penalties plus gentle exploration bonuses without sacrificing genuine relevance.
- **Real-Time Adaptive Personalization**: `Like`, `Dislike`, `Save`, `Skip`, and `View` immediately update learned tag/category/creator/format affinities, recalculate scores, persist to `LocalStorage`, and display a live feed-diff banner showing exactly how rankings changed.
- **Full Explainability**: Every card explains why it appeared and includes an expandable 7-signal breakdown.
- **Cold-Start & Edge-Case Resilience**: Gracefully handles empty profiles, empty/null datasets, duplicate post IDs, missing fields, unknown categories, invalid interaction IDs, repeated likes/dislikes, and unavailable/corrupted `LocalStorage`.
- **Automated Test Suite (`tests.js`)**: 16 deterministic test suites runnable directly inside the **Engine & Tests** tab (or via Node.js).

## Project Structure

```text
pulserank/
├── index.html      # Application shell, dashboard, analytics, profile, tests, modals
├── style.css       # Responsive dark-themed UI design system
├── data.js         # 67 realistic posts across 10 categories & taxonomy
├── recommender.js  # Deterministic weighted scorer, diversity reranker, trending & analytics
├── app.js          # UI controller, real-time adaptation banner, safe LocalStorage sync
├── tests.js        # 16 deterministic automated tests covering ranking & edge cases
└── README.md       # Hugging Face Static Space configuration & docs
```

## Deploying to Hugging Face Static Spaces

1. Create a new Space on [Hugging Face Spaces](https://huggingface.co/new-space).
2. Choose **Static** as the Space SDK (HTML).
3. Upload the contents of `pulserank/` (or push this repository with `index.html` and `README.md` at the root).
4. Hugging Face will immediately serve `index.html` with zero build steps, backend servers, or API keys.
