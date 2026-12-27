---
title: PulseRank – Reading Workspace
emoji: 📚
colorFrom: green
colorTo: gray
sdk: static
app_file: index.html
pinned: false
license: mit
---

# PulseRank

A real, local-first technology reading inbox. Discover current stories from Hacker News and DEV Community, personalize the feed, maintain a reading queue, and export your workspace.

The app runs in the browser without a paid API, backend, or account. Existing reading data is cached locally so temporary source failures do not erase your saved articles.

See the [application documentation](pulserank/README.md) for usage, architecture and verification.

```sh
node pulserank/tests.js
node --test pulserank/workspace.test.js
```
