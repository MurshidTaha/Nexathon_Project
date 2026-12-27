# PulseRank

PulseRank is a local-first reading workspace for developers and technology readers. It retrieves current Hacker News and DEV Community articles, ranks them using transparent interest and feedback signals, and gives you a persistent reading queue. No account, paid model, or backend is required.

## What you can do

- Discover current stories with links to original publishers and discussions.
- Tune ranking using topics, categories, preferred ranking style and variety.
- Save articles, mark them completed, hide them, or restore hidden items.
- Add personal links with notes and topics, even when the public feeds are unavailable.
- Search and filter content, or sort by freshness and source-reported popularity.
- Export a JSON workspace backup and restore it in another browser.

Public source APIs return real content. The app caches successful results locally, preserves saved and completed articles across refreshes, and displays source failures explicitly. The recommendation score is a heuristic, not a measured probability or trained AI model. Data is stored in browser localStorage; clearing site data deletes the workspace unless you export a backup.

## Run locally

From the repository root:

```sh
python -m http.server 8080
```

Open http://localhost:8080. The root page redirects to the application in the pulserank directory.

## Verification

```sh
node pulserank/tests.js
node --test pulserank/workspace.test.js
```

The engine suite covers ranking, personalization, diversity and interaction bounds. The workspace suite covers source normalization, URL safety, duplicates, saved/read lifecycle, cached refresh failure, search, preference handling, backup validation and mocked API response handling.

## Architecture

- feeds.js adapts public Hacker News Firebase and DEV Community responses, validates outbound URLs, assigns topic/category signals, and handles independent source failures.
- recommender.js contains the existing deterministic scoring and diversity engine.
- workspace.js implements the local reading state and persistence model.
- app.js renders the responsive workspace, live source states and reading controls.
- data.js contains historical test fixtures used only by the engine test suite.

## Data sources

- Hacker News API: https://github.com/HackerNews/API
- DEV Community API: https://developers.forem.com/api/v0

PulseRank links to source articles rather than republishing their full contents.

Developed by MurshidTaha.
