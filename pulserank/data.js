/**
 * PulseRank – Dataset & Domain Taxonomy
 * Contains 66 unique, realistic social media posts across 10 categories,
 * plus curated interests, content types, and default algorithm weights.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PulseRankData = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CATEGORIES = [
    'Technology',
    'Programming',
    'AI',
    'Sports',
    'Education',
    'Business',
    'Entertainment',
    'Science',
    'Gaming',
    'Design'
  ];

  const CONTENT_TYPES = [
    'Article',
    'Tutorial',
    'Video',
    'Thread',
    'Case Study',
    'Podcast'
  ];

  const CURATED_INTERESTS = [
    'javascript', 'web-dev', 'python', 'rust', 'systems', 'algorithms',
    'open-source', 'llm', 'machine-learning', 'neural-nets', 'ai-agents',
    'computer-vision', 'cloud', 'cybersecurity', 'hardware', 'robotics',
    'ui-ux', 'design-systems', 'typography', '3d-art', 'product-strategy',
    'startups', 'fintech', 'leadership', 'space', 'physics', 'biotech',
    'climate', 'neuroscience', 'football', 'basketball', 'f1', 'fitness',
    'esports', 'game-dev', 'indie-games', 'rpg', 'cinema', 'music',
    'storytelling', 'math', 'study-tips', 'career', 'data-viz'
  ];

  const DEFAULT_WEIGHTS = {
    interestMatch: 0.28,
    categoryPreference: 0.22,
    tagSimilarity: 0.20,
    interactionHistory: 0.12,
    freshness: 0.08,
    trending: 0.05,
    engagement: 0.05
  };

  // Reference timestamp anchored to 2026-12-15T10:00:00Z for deterministic relative offsets
  const REFERENCE_NOW_MS = Date.parse('2026-12-15T10:00:00.000Z');
  const hoursAgo = (h) => new Date(REFERENCE_NOW_MS - h * 3600 * 1000).toISOString();

  const SAMPLE_POSTS = [
    // ======================== AI (7 posts) ========================
    {
      id: 'pr-ai-001',
      title: 'Designing Deterministic Tool-Use Loops for Autonomous AI Agents',
      description: 'A practical architecture breakdown on bounding retries, validating tool schemas, and preventing infinite planner loops in production LLM agents.',
      category: 'AI',
      tags: ['ai-agents', 'llm', 'systems', 'architecture'],
      creator: 'Maya Lin',
      creatorHandle: '@mayalin_ai',
      timestamp: hoursAgo(2),
      engagementScore: 86,
      trendingScore: 91,
      contentType: 'Article'
    },
    {
      id: 'pr-ai-002',
      title: 'Quantizing Small Language Models to Run Smoothly in the Browser',
      description: 'Step-by-step benchmarks comparing 4-bit weight packing, WebGPU shader kernels, and token latency on consumer laptops.',
      category: 'AI',
      tags: ['llm', 'machine-learning', 'web-dev', 'performance'],
      creator: 'Devon Park',
      creatorHandle: '@devonkernels',
      timestamp: hoursAgo(8),
      engagementScore: 79,
      trendingScore: 84,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-ai-003',
      title: 'Why Retrieval Evaluation Matters More Than Prompt Tweaking',
      description: 'Case study from a 4M-document enterprise search team showing how recall@5 diagnostics beat endless system prompt rewrites.',
      category: 'AI',
      tags: ['machine-learning', 'data-viz', 'llm', 'search'],
      creator: 'Elena Rostova',
      creatorHandle: '@erostova',
      timestamp: hoursAgo(19),
      engagementScore: 74,
      trendingScore: 71,
      contentType: 'Case Study'
    },
    {
      id: 'pr-ai-004',
      title: 'Visualizing Attention Heads Across Multimodal Transformers',
      description: 'Interactive walkthrough of how vision-language models align image patches with semantic tokens during spatial reasoning.',
      category: 'AI',
      tags: ['neural-nets', 'computer-vision', 'machine-learning', 'data-viz'],
      creator: 'Dr. Kenji Sato',
      creatorHandle: '@kenji_vision',
      timestamp: hoursAgo(34),
      engagementScore: 68,
      trendingScore: 63,
      contentType: 'Video'
    },
    {
      id: 'pr-ai-005',
      title: '7 Failure Modes We Hit Deploying Voice AI in Noisy Warehouses',
      description: 'Field notes on endpointing latency, acoustic echo cancellation, and domain-specific vocabulary biasing.',
      category: 'AI',
      tags: ['ai-agents', 'robotics', 'hardware', 'engineering'],
      creator: 'Samir Patel',
      creatorHandle: '@samirbuilds',
      timestamp: hoursAgo(52),
      engagementScore: 62,
      trendingScore: 55,
      contentType: 'Thread'
    },
    {
      id: 'pr-ai-006',
      title: 'Sparse Autoencoders and the Quest for Interpretable Neural Features',
      description: 'How mechanistic interpretability researchers isolate monosemantic features inside dense transformer layers.',
      category: 'AI',
      tags: ['neural-nets', 'machine-learning', 'math', 'research'],
      creator: 'Nadia Vance',
      creatorHandle: '@nadiavance',
      timestamp: hoursAgo(96),
      engagementScore: 59,
      trendingScore: 49,
      contentType: 'Podcast'
    },
    {
      id: 'pr-ai-007',
      title: 'On-Device Computer Vision for Real-Time Sign Language Translation',
      description: 'Lightweight pose-estimation pipelines that achieve 60fps hand-tracking without sending video frames to the cloud.',
      category: 'AI',
      tags: ['computer-vision', 'mobile', 'accessibility', 'machine-learning'],
      creator: 'Tessa Brooks',
      creatorHandle: '@tessabrooks',
      timestamp: hoursAgo(140),
      engagementScore: 81,
      trendingScore: 76,
      contentType: 'Case Study'
    },

    // ======================== PROGRAMMING (7 posts) ========================
    {
      id: 'pr-prog-001',
      title: 'Zero-Dependency State Machines in Vanilla JavaScript',
      description: 'Replace sprawling boolean flags with clean finite-state transitions, predictable side effects, and 100% testable reducers.',
      category: 'Programming',
      tags: ['javascript', 'web-dev', 'algorithms', 'clean-code'],
      creator: 'Lucas Meyer',
      creatorHandle: '@lucasmeyer_js',
      timestamp: hoursAgo(3),
      engagementScore: 83,
      trendingScore: 88,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-prog-002',
      title: 'Inside Rust Async Executors: Wakers, Pinning, and Zero-Copy I/O',
      description: 'Build a minimal single-threaded async runtime from scratch in 180 lines to demystify Futures and polling.',
      category: 'Programming',
      tags: ['rust', 'systems', 'performance', 'concurrency'],
      creator: 'Hannah Kim',
      creatorHandle: '@hannah_systems',
      timestamp: hoursAgo(11),
      engagementScore: 88,
      trendingScore: 82,
      contentType: 'Article'
    },
    {
      id: 'pr-prog-003',
      title: 'Why Our Team Migrated Back from Microservices to a Modular Monolith',
      description: 'Cutting p99 latency by 62% and eliminating distributed transaction headaches while keeping strict domain boundaries.',
      category: 'Programming',
      tags: ['systems', 'architecture', 'cloud', 'career'],
      creator: 'Omar Farooq',
      creatorHandle: '@omar_arch',
      timestamp: hoursAgo(22),
      engagementScore: 92,
      trendingScore: 89,
      contentType: 'Case Study'
    },
    {
      id: 'pr-prog-004',
      title: 'CSS Subgrid and Container Queries: Real Layouts Without Media-Query Soup',
      description: 'Modern responsive component architecture using intrinsic sizing, clamp(), and container-aware grid tracks.',
      category: 'Programming',
      tags: ['web-dev', 'javascript', 'ui-ux', 'design-systems'],
      creator: 'Clara Diaz',
      creatorHandle: '@claracss',
      timestamp: hoursAgo(40),
      engagementScore: 71,
      trendingScore: 67,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-prog-005',
      title: 'How Git Calculates Packfiles and Delta Compression Under the Hood',
      description: 'A visual tour of content-addressable blobs, sliding-window diffs, and why rebasing keeps repositories lean.',
      category: 'Programming',
      tags: ['algorithms', 'open-source', 'systems', 'git'],
      creator: 'Andre Silva',
      creatorHandle: '@andresilva',
      timestamp: hoursAgo(65),
      engagementScore: 64,
      trendingScore: 54,
      contentType: 'Video'
    },
    {
      id: 'pr-prog-006',
      title: 'Writing Deterministic Tests for Time-Dependent Recommendation Pipelines',
      description: 'Injecting virtual clocks, seeding pseudo-random shuffles, and asserting ranking invariants without flaky CI runs.',
      category: 'Programming',
      tags: ['javascript', 'python', 'testing', 'algorithms'],
      creator: 'Priya Nair',
      creatorHandle: '@priya_qa',
      timestamp: hoursAgo(110),
      engagementScore: 58,
      trendingScore: 50,
      contentType: 'Article'
    },
    {
      id: 'pr-prog-007',
      title: 'Python 3.14 Free-Threading Benchmarks on CPU-Bound Data Pipelines',
      description: 'Measuring real scaling curves with no-GIL builds across matrix transforms, JSON parsing, and web workers.',
      category: 'Programming',
      tags: ['python', 'performance', 'concurrency', 'open-source'],
      creator: 'Devon Park',
      creatorHandle: '@devonkernels',
      timestamp: hoursAgo(155),
      engagementScore: 76,
      trendingScore: 69,
      contentType: 'Thread'
    },

    // ======================== TECHNOLOGY (7 posts) ========================
    {
      id: 'pr-tech-001',
      title: 'Silicon Photonics Interconnects Are Quietly Reshaping Data Centers',
      description: 'Why optical chip-to-chip links solve the copper memory wall and slash rack power budgets by over 30%.',
      category: 'Technology',
      tags: ['hardware', 'cloud', 'systems', 'performance'],
      creator: 'Marcus Chen',
      creatorHandle: '@marcus_hw',
      timestamp: hoursAgo(4),
      engagementScore: 84,
      trendingScore: 87,
      contentType: 'Article'
    },
    {
      id: 'pr-tech-002',
      title: 'Passkeys at Scale: Lessons from Migrating 12 Million User Accounts',
      description: 'Handling cross-device sync, fallback recovery flows, and WebAuthn edge cases across legacy mobile browsers.',
      category: 'Technology',
      tags: ['cybersecurity', 'web-dev', 'cloud', 'product-strategy'],
      creator: 'Zoe Mercer',
      creatorHandle: '@zoemercer_sec',
      timestamp: hoursAgo(14),
      engagementScore: 77,
      trendingScore: 79,
      contentType: 'Case Study'
    },
    {
      id: 'pr-tech-003',
      title: 'Inside Open-Source RISC-V Laptops: Ready for Daily Coding Yet?',
      description: 'Two weeks compiling C++, running containers, and debugging Wayland on an all-RISC-V developer workstation.',
      category: 'Technology',
      tags: ['hardware', 'open-source', 'systems', 'rust'],
      creator: 'Tariq Mansour',
      creatorHandle: '@tariqtech',
      timestamp: hoursAgo(29),
      engagementScore: 73,
      trendingScore: 74,
      contentType: 'Video'
    },
    {
      id: 'pr-tech-004',
      title: 'Solid-State Micro-Batteries for Ultra-Thin Wearables',
      description: 'How ceramic electrolytes enable safer 7-day smart rings and faster charge cycles without thermal throttling.',
      category: 'Technology',
      tags: ['hardware', 'climate', 'engineering', 'robotics'],
      creator: 'Elena Rostova',
      creatorHandle: '@erostova',
      timestamp: hoursAgo(48),
      engagementScore: 65,
      trendingScore: 61,
      contentType: 'Thread'
    },
    {
      id: 'pr-tech-005',
      title: 'Zero-Trust Home Labs: WireGuard Mesh, Tailscale ACLs, and Self-Hosting',
      description: 'Securing personal servers behind CGNAT with ephemeral SSH certificates and automated off-site encrypted backups.',
      category: 'Technology',
      tags: ['cybersecurity', 'cloud', 'open-source', 'systems'],
      creator: 'Noah Lindqvist',
      creatorHandle: '@noahlind',
      timestamp: hoursAgo(80),
      engagementScore: 80,
      trendingScore: 72,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-tech-006',
      title: 'The Economics of Edge Computing vs Centralized Cloud Regions',
      description: 'When pushing compute to 250 edge PoPs actually saves money—and when cold starts ruin the math.',
      category: 'Technology',
      tags: ['cloud', 'web-dev', 'startups', 'performance'],
      creator: 'Omar Farooq',
      creatorHandle: '@omar_arch',
      timestamp: hoursAgo(130),
      engagementScore: 67,
      trendingScore: 58,
      contentType: 'Podcast'
    },
    {
      id: 'pr-tech-007',
      title: 'Tactile Actuators in Modern Humanoid Grippers Explained',
      description: 'Combining optical gel-pad sensors with low-latency torque control to pick up fragile glassware reliably.',
      category: 'Technology',
      tags: ['robotics', 'hardware', 'ai-agents', 'computer-vision'],
      creator: 'Samir Patel',
      creatorHandle: '@samirbuilds',
      timestamp: hoursAgo(190),
      engagementScore: 70,
      trendingScore: 64,
      contentType: 'Article'
    },

    // ======================== DESIGN (7 posts) ========================
    {
      id: 'pr-des-001',
      title: 'Designing High-Density Dark Dashboards Without Visual Fatigue',
      description: 'Using layered luminance steps, muted slate borders, and tabular figures so data-rich interfaces feel calm and effortless.',
      category: 'Design',
      tags: ['ui-ux', 'design-systems', 'data-viz', 'typography'],
      creator: 'Sora Takahashi',
      creatorHandle: '@soraux',
      timestamp: hoursAgo(5),
      engagementScore: 87,
      trendingScore: 86,
      contentType: 'Article'
    },
    {
      id: 'pr-des-002',
      title: 'Tokenizing Motion: Duration, Easing Curves, and Reduced-Motion Parity',
      description: 'How mature design systems standardize micro-interactions so every drawer, toast, and card feels cohesive.',
      category: 'Design',
      tags: ['design-systems', 'ui-ux', 'web-dev', 'accessibility'],
      creator: 'Clara Diaz',
      creatorHandle: '@claracss',
      timestamp: hoursAgo(16),
      engagementScore: 75,
      trendingScore: 72,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-des-003',
      title: 'Optical Kerning and Variable Fonts for Multilingual Product UI',
      description: 'Pairing geometric sans-serifs with CJK and Arabic scripts while maintaining crisp baseline rhythm across viewports.',
      category: 'Design',
      tags: ['typography', 'ui-ux', 'design-systems', 'branding'],
      creator: 'Amira Haddad',
      creatorHandle: '@amiratype',
      timestamp: hoursAgo(33),
      engagementScore: 69,
      trendingScore: 60,
      contentType: 'Case Study'
    },
    {
      id: 'pr-des-004',
      title: 'Procedural Shaders and Real-Time 3D Product Storytelling on the Web',
      description: 'Keeping GLB assets under 400KB while preserving believable metallic reflections and crisp lighting.',
      category: 'Design',
      tags: ['3d-art', 'web-dev', 'performance', 'storytelling'],
      creator: 'Julian Cole',
      creatorHandle: '@juliancole3d',
      timestamp: hoursAgo(58),
      engagementScore: 78,
      trendingScore: 73,
      contentType: 'Video'
    },
    {
      id: 'pr-des-005',
      title: 'Why Empty States Are the Highest-Leverage Screen in Onboarding',
      description: 'Turning blank dashboards into guided, confidence-building first steps that double day-7 retention.',
      category: 'Design',
      tags: ['ui-ux', 'product-strategy', 'startups', 'storytelling'],
      creator: 'Sora Takahashi',
      creatorHandle: '@soraux',
      timestamp: hoursAgo(92),
      engagementScore: 82,
      trendingScore: 70,
      contentType: 'Thread'
    },
    {
      id: 'pr-des-006',
      title: 'Colorblind-Safe Palettes for Complex Multi-Series Analytics Charts',
      description: 'Testing categorical palettes under deuteranopia and protanopia simulations using perceptually uniform OKLCH.',
      category: 'Design',
      tags: ['data-viz', 'accessibility', 'ui-ux', 'math'],
      creator: 'Nadia Vance',
      creatorHandle: '@nadiavance',
      timestamp: hoursAgo(145),
      engagementScore: 64,
      trendingScore: 52,
      contentType: 'Article'
    },
    {
      id: 'pr-des-007',
      title: 'Critiquing 50 SaaS Pricing Pages: Clarity Beats Cleverness',
      description: 'Patterns that help buyers compare tiers in under ten seconds without hidden toggle traps.',
      category: 'Design',
      tags: ['ui-ux', 'product-strategy', 'business', 'copywriting'],
      creator: 'Amira Haddad',
      creatorHandle: '@amiratype',
      timestamp: hoursAgo(210),
      engagementScore: 72,
      trendingScore: 59,
      contentType: 'Podcast'
    },

    // ======================== BUSINESS (7 posts) ========================
    {
      id: 'pr-biz-001',
      title: 'Usage-Based Pricing Without Bill Shock: Lessons from Top DevTools',
      description: 'Structuring predictable base tiers, soft-cap alerts, and transparent metering that enterprise procurement actually approves.',
      category: 'Business',
      tags: ['startups', 'product-strategy', 'fintech', 'saas'],
      creator: 'Rachel Lin',
      creatorHandle: '@rachellin_vc',
      timestamp: hoursAgo(6),
      engagementScore: 85,
      trendingScore: 83,
      contentType: 'Article'
    },
    {
      id: 'pr-biz-002',
      title: 'How Bootstrapped B2B Micro-SaaS Teams Reach $50k MRR with Two People',
      description: 'Narrow vertical focus, founder-led onboarding calls, and boring tech stacks that minimize support burden.',
      category: 'Business',
      tags: ['startups', 'leadership', 'product-strategy', 'career'],
      creator: 'Liam O\'Connor',
      creatorHandle: '@liam_bootstraps',
      timestamp: hoursAgo(18),
      engagementScore: 90,
      trendingScore: 88,
      contentType: 'Case Study'
    },
    {
      id: 'pr-biz-003',
      title: 'Real-Time Cross-Border Settlement Rails Are Changing Treasury Ops',
      description: 'Comparing instant payment corridors, FX spread compression, and automated liquidity sweeping for mid-market firms.',
      category: 'Business',
      tags: ['fintech', 'systems', 'cloud', 'finance'],
      creator: 'Vikram Mehta',
      creatorHandle: '@vikram_fintech',
      timestamp: hoursAgo(37),
      engagementScore: 69,
      trendingScore: 66,
      contentType: 'Thread'
    },
    {
      id: 'pr-biz-004',
      title: 'Running Blameless Postmortems That Actually Change Engineering Habits',
      description: 'Replacing vague action items with owned guardrails, time-boxed experiments, and measurable reliability budgets.',
      category: 'Business',
      tags: ['leadership', 'career', 'systems', 'management'],
      creator: 'Maya Lin',
      creatorHandle: '@mayalin_ai',
      timestamp: hoursAgo(64),
      engagementScore: 76,
      trendingScore: 62,
      contentType: 'Article'
    },
    {
      id: 'pr-biz-005',
      title: 'Why Distribution Moats Beat Feature Parity in Crowded AI Markets',
      description: 'Workflow lock-in, proprietary feedback loops, and trust certifications as durable competitive advantages.',
      category: 'Business',
      tags: ['product-strategy', 'startups', 'ai-agents', 'leadership'],
      creator: 'Rachel Lin',
      creatorHandle: '@rachellin_vc',
      timestamp: hoursAgo(105),
      engagementScore: 81,
      trendingScore: 75,
      contentType: 'Podcast'
    },
    {
      id: 'pr-biz-006',
      title: 'Reading Cohort Retention Curves Like a Seasoned Product Lead',
      description: 'Spotting flattening curves, early activation cliffs, and resurrection loops using clean SQL cohort tables.',
      category: 'Business',
      tags: ['product-strategy', 'data-viz', 'math', 'startups'],
      creator: 'Vikram Mehta',
      creatorHandle: '@vikram_fintech',
      timestamp: hoursAgo(170),
      engagementScore: 63,
      trendingScore: 51,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-biz-007',
      title: 'Negotiating Your First Staff Engineer Offer Beyond Base Salary',
      description: 'Evaluating equity refreshers, scope clarity, signing bonuses, and remote flexibility with calm leverage.',
      category: 'Business',
      tags: ['career', 'leadership', 'fintech', 'negotiation'],
      creator: 'Liam O\'Connor',
      creatorHandle: '@liam_bootstraps',
      timestamp: hoursAgo(230),
      engagementScore: 89,
      trendingScore: 74,
      contentType: 'Video'
    },

    // ======================== SCIENCE (7 posts) ========================
    {
      id: 'pr-sci-001',
      title: 'Mapping Subsurface Oceans on Icy Moons with Magnetometer Flybys',
      description: 'How induced magnetic fields reveal salinity, depth, and heat flux beneath kilometers of planetary ice.',
      category: 'Science',
      tags: ['space', 'physics', 'data-viz', 'astronomy'],
      creator: 'Dr. Aris Thorne',
      creatorHandle: '@aris_cosmos',
      timestamp: hoursAgo(7),
      engagementScore: 85,
      trendingScore: 89,
      contentType: 'Article'
    },
    {
      id: 'pr-sci-002',
      title: 'CRISPR Prime Editing Hits Higher Precision in Rare Liver Disorders',
      description: 'Breaking down new clinical readouts on scarless base corrections and lipid nanoparticle delivery.',
      category: 'Science',
      tags: ['biotech', 'neuroscience', 'research', 'medicine'],
      creator: 'Dr. Mei Zhou',
      creatorHandle: '@meizhou_bio',
      timestamp: hoursAgo(21),
      engagementScore: 78,
      trendingScore: 80,
      contentType: 'Case Study'
    },
    {
      id: 'pr-sci-003',
      title: 'Direct Air Capture Materials That Cut Regeneration Heat by Half',
      description: 'Metal-organic frameworks tuned for rapid CO2 release using low-grade industrial waste heat.',
      category: 'Science',
      tags: ['climate', 'physics', 'hardware', 'chemistry'],
      creator: 'Prof. Jonas Berg',
      creatorHandle: '@jonas_climate',
      timestamp: hoursAgo(44),
      engagementScore: 72,
      trendingScore: 68,
      contentType: 'Thread'
    },
    {
      id: 'pr-sci-004',
      title: 'What Sleep Spindles Reveal About Overnight Memory Consolidation',
      description: 'High-density EEG studies showing how hippocampal ripples replay daytime problem-solving sequences.',
      category: 'Science',
      tags: ['neuroscience', 'study-tips', 'fitness', 'biotech'],
      creator: 'Dr. Clara Novak',
      creatorHandle: '@novak_neuro',
      timestamp: hoursAgo(72),
      engagementScore: 84,
      trendingScore: 77,
      contentType: 'Video'
    },
    {
      id: 'pr-sci-005',
      title: 'Quantum Error Correction Crosses the Break-Even Lifetime Threshold',
      description: 'Understanding surface codes, syndrome extraction latency, and what logical qubits still need before scaling.',
      category: 'Science',
      tags: ['physics', 'math', 'algorithms', 'hardware'],
      creator: 'Dr. Aris Thorne',
      creatorHandle: '@aris_cosmos',
      timestamp: hoursAgo(118),
      engagementScore: 76,
      trendingScore: 65,
      contentType: 'Podcast'
    },
    {
      id: 'pr-sci-006',
      title: 'Rewilding Kelp Forests to Buffer Coastal Storms and Sequester Carbon',
      description: 'Five-year marine telemetry from cold-water restoration plots showing rapid biodiversity rebounds.',
      category: 'Science',
      tags: ['climate', 'biotech', 'data-viz', 'ecology'],
      creator: 'Prof. Jonas Berg',
      creatorHandle: '@jonas_climate',
      timestamp: hoursAgo(180),
      engagementScore: 61,
      trendingScore: 50,
      contentType: 'Article'
    },
    {
      id: 'pr-sci-007',
      title: 'Protein Folding Meets Generative Diffusion: Designing Enzyme Catalysts',
      description: 'Wet-lab validation of de novo plastic-degrading enzymes engineered in silico in under three weeks.',
      category: 'Science',
      tags: ['biotech', 'machine-learning', 'neural-nets', 'chemistry'],
      creator: 'Dr. Mei Zhou',
      creatorHandle: '@meizhou_bio',
      timestamp: hoursAgo(240),
      engagementScore: 82,
      trendingScore: 71,
      contentType: 'Article'
    },

    // ======================== SPORTS (6 posts) ========================
    {
      id: 'pr-spt-001',
      title: 'How High-Pressing Football Teams Use Pitch Control Heatmaps',
      description: 'Tracking off-ball sprint triggers and passing-lane compression with optical tracking data at 25 frames per second.',
      category: 'Sports',
      tags: ['football', 'data-viz', 'fitness', 'strategy'],
      creator: 'Mateo Alvarez',
      creatorHandle: '@mateo_tactics',
      timestamp: hoursAgo(1),
      engagementScore: 94,
      trendingScore: 96,
      contentType: 'Video'
    },
    {
      id: 'pr-spt-002',
      title: 'Formula 1 Active Aerodynamics: Balancing Straight-Line Drag and Corner Load',
      description: 'Breaking down floor venturi geometry, tire thermal windows, and undercut pit-wall simulations.',
      category: 'Sports',
      tags: ['f1', 'physics', 'performance', 'data-viz'],
      creator: 'Gina Rossi',
      creatorHandle: '@ginarossi_f1',
      timestamp: hoursAgo(12),
      engagementScore: 88,
      trendingScore: 90,
      contentType: 'Article'
    },
    {
      id: 'pr-spt-003',
      title: 'The Five-Out Spacing Revolution in Modern Basketball Offenses',
      description: 'Why corner gravity and ghost screens force rim protectors into impossible two-on-one rotations.',
      category: 'Sports',
      tags: ['basketball', 'strategy', 'data-viz', 'fitness'],
      creator: 'Darius Cole',
      creatorHandle: '@darius_hoops',
      timestamp: hoursAgo(28),
      engagementScore: 79,
      trendingScore: 76,
      contentType: 'Thread'
    },
    {
      id: 'pr-spt-004',
      title: 'Zone 2 Aerobic Base vs VO2Max Intervals for Amateur Marathoners',
      description: '12-week heart-rate drift experiments showing how polarized training prevents burnout while shaving minutes off PRs.',
      category: 'Sports',
      tags: ['fitness', 'neuroscience', 'performance', 'science'],
      creator: 'Kira Lindholm',
      creatorHandle: '@kira_endurance',
      timestamp: hoursAgo(62),
      engagementScore: 74,
      trendingScore: 64,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-spt-005',
      title: 'Inside Track Cycling Wind-Tunnel Testing: Saving 14 Watts at 55 km/h',
      description: 'How helmet tail geometry and fabric seam placement matter more than frame weight on flat time trials.',
      category: 'Sports',
      tags: ['fitness', 'physics', 'hardware', 'performance'],
      creator: 'Gina Rossi',
      creatorHandle: '@ginarossi_f1',
      timestamp: hoursAgo(125),
      engagementScore: 60,
      trendingScore: 48,
      contentType: 'Case Study'
    },
    {
      id: 'pr-spt-006',
      title: 'Set-Piece Analytics: Why Corners Became Football\'s Quietest Goldmine',
      description: 'Blocking screens, far-post overload routines, and expected-threat modeling from dead-ball restarts.',
      category: 'Sports',
      tags: ['football', 'math', 'data-viz', 'strategy'],
      creator: 'Mateo Alvarez',
      creatorHandle: '@mateo_tactics',
      timestamp: hoursAgo(200),
      engagementScore: 83,
      trendingScore: 72,
      contentType: 'Podcast'
    },

    // ======================== GAMING (6 posts) ========================
    {
      id: 'pr-gam-001',
      title: 'Frame-by-Frame Netcode: How Rollback Keeps Fighting Games Crisp',
      description: 'Predicting remote inputs, snapshotting deterministic game state, and masking 120ms transatlantic jitter.',
      category: 'Gaming',
      tags: ['game-dev', 'esports', 'algorithms', 'systems'],
      creator: 'Ken Takahashi',
      creatorHandle: '@ken_netcode',
      timestamp: hoursAgo(9),
      engagementScore: 86,
      trendingScore: 85,
      contentType: 'Article'
    },
    {
      id: 'pr-gam-002',
      title: 'Why Cozy Indie Games Dominated Wishlist Velocity This Quarter',
      description: 'Low-friction demos, tactile sound design, and creator-friendly Steam Next Fest loops that drove 200k wishlists.',
      category: 'Gaming',
      tags: ['indie-games', 'game-dev', 'product-strategy', 'storytelling'],
      creator: 'Mina Alvarez',
      creatorHandle: '@mina_indie',
      timestamp: hoursAgo(24),
      engagementScore: 81,
      trendingScore: 82,
      contentType: 'Case Study'
    },
    {
      id: 'pr-gam-003',
      title: 'Designing Branching RPG Dialogues Without Exponential Writer Burnout',
      description: 'Using state flags, reactive barks, and hub-and-spoke narrative arcs that make choices genuinely matter.',
      category: 'Gaming',
      tags: ['rpg', 'storytelling', 'game-dev', 'design-systems'],
      creator: 'Rowan Mercer',
      creatorHandle: '@rowan_lore',
      timestamp: hoursAgo(47),
      engagementScore: 75,
      trendingScore: 67,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-gam-004',
      title: 'Breaking Down the Macro Economy of Competitive Esports Drafts',
      description: 'How tournament teams balance comfort picks, flex threats, and patch-day information asymmetry.',
      category: 'Gaming',
      tags: ['esports', 'strategy', 'data-viz', 'leadership'],
      creator: 'Jin-Woo Park',
      creatorHandle: '@jinwoo_gg',
      timestamp: hoursAgo(88),
      engagementScore: 77,
      trendingScore: 73,
      contentType: 'Video'
    },
    {
      id: 'pr-gam-005',
      title: 'Hand-Painted Low-Poly Shaders That Look Like Watercolor Illustrations',
      description: 'Combining normal-map quantization, edge-wear masks, and custom post-processing outlines in Godot.',
      category: 'Gaming',
      tags: ['indie-games', '3d-art', 'game-dev', 'open-source'],
      creator: 'Mina Alvarez',
      creatorHandle: '@mina_indie',
      timestamp: hoursAgo(135),
      engagementScore: 84,
      trendingScore: 74,
      contentType: 'Thread'
    },
    {
      id: 'pr-gam-006',
      title: 'Procedural Dungeon Generators That Feel Hand-Crafted by Designers',
      description: 'Blending wave-function collapse rooms with lock-and-key pacing graphs for memorable exploration.',
      category: 'Gaming',
      tags: ['game-dev', 'rpg', 'algorithms', 'indie-games'],
      creator: 'Ken Takahashi',
      creatorHandle: '@ken_netcode',
      timestamp: hoursAgo(215),
      engagementScore: 72,
      trendingScore: 57,
      contentType: 'Podcast'
    },

    // ======================== ENTERTAINMENT (6 posts) ========================
    {
      id: 'pr-ent-001',
      title: 'How Sound Designers Built Tension Without a Single Musical Note',
      description: 'Analyzing sub-bass room tone, Foley perspective shifts, and sudden silence in modern thriller cinema.',
      category: 'Entertainment',
      tags: ['cinema', 'music', 'storytelling', '3d-art'],
      creator: 'Nolan Vance',
      creatorHandle: '@nolan_frames',
      timestamp: hoursAgo(10),
      engagementScore: 91,
      trendingScore: 93,
      contentType: 'Video'
    },
    {
      id: 'pr-ent-002',
      title: 'Why Modular Analog Synths Are Back in Modern Film Scores',
      description: 'Blending tape saturation and polyrhythmic patches with live chamber strings for unforgettable motifs.',
      category: 'Entertainment',
      tags: ['music', 'cinema', 'hardware', 'storytelling'],
      creator: 'Aria Chen',
      creatorHandle: '@ariasounds',
      timestamp: hoursAgo(26),
      engagementScore: 79,
      trendingScore: 78,
      contentType: 'Podcast'
    },
    {
      id: 'pr-ent-003',
      title: 'Practical Miniatures vs Full CGI: Why Tactile Lighting Still Wins',
      description: 'Comparing physical scale-model photography with hybrid virtual production LED volumes.',
      category: 'Entertainment',
      tags: ['cinema', '3d-art', 'storytelling', 'design-systems'],
      creator: 'Nolan Vance',
      creatorHandle: '@nolan_frames',
      timestamp: hoursAgo(55),
      engagementScore: 83,
      trendingScore: 75,
      contentType: 'Article'
    },
    {
      id: 'pr-ent-004',
      title: 'The Anatomy of a Tight 22-Minute Comedy Pilot Script',
      description: 'Cold opens, A/B plot convergence, and callback rhythm mapped across five beloved ensemble shows.',
      category: 'Entertainment',
      tags: ['storytelling', 'cinema', 'writing', 'career'],
      creator: 'Sienna Brooks',
      creatorHandle: '@siennawrites',
      timestamp: hoursAgo(99),
      engagementScore: 68,
      trendingScore: 60,
      contentType: 'Thread'
    },
    {
      id: 'pr-ent-005',
      title: 'Spatial Audio Mixing for Live Concert Streams: From Arena to Headphones',
      description: 'Capturing crowd ambience without phase smear using binaural dummy heads and stem-level delay alignment.',
      category: 'Entertainment',
      tags: ['music', 'hardware', 'performance', 'streaming'],
      creator: 'Aria Chen',
      creatorHandle: '@ariasounds',
      timestamp: hoursAgo(160),
      engagementScore: 64,
      trendingScore: 53,
      contentType: 'Case Study'
    },
    {
      id: 'pr-ent-006',
      title: 'How Independent Animation Studios Ship Feature Films on Lean Budgets',
      description: 'Open-source Blender pipelines, stylized rigging shortcuts, and community-backed distribution.',
      category: 'Entertainment',
      tags: ['cinema', '3d-art', 'open-source', 'startups'],
      creator: 'Julian Cole',
      creatorHandle: '@juliancole3d',
      timestamp: hoursAgo(225),
      engagementScore: 77,
      trendingScore: 66,
      contentType: 'Video'
    },

    // ======================== EDUCATION (7 posts) ========================
    {
      id: 'pr-edu-001',
      title: 'Spaced Repetition Done Right: Retaining Complex Technical Papers',
      description: 'Writing atomic concept prompts instead of trivia flashcards so knowledge transfers into real engineering judgment.',
      category: 'Education',
      tags: ['study-tips', 'neuroscience', 'career', 'learning'],
      creator: 'Prof. Maya Nair',
      creatorHandle: '@prof_mayanair',
      timestamp: hoursAgo(13),
      engagementScore: 85,
      trendingScore: 81,
      contentType: 'Article'
    },
    {
      id: 'pr-edu-002',
      title: 'Linear Algebra Visually: Eigenvalues as Stretched Space, Not Dry Matrices',
      description: 'Interactive intuition behind eigenvectors, SVD compression, and why recommendation engines love dot products.',
      category: 'Education',
      tags: ['math', 'data-viz', 'machine-learning', 'algorithms'],
      creator: 'Grant Wells',
      creatorHandle: '@grant_mathviz',
      timestamp: hoursAgo(30),
      engagementScore: 93,
      trendingScore: 87,
      contentType: 'Video'
    },
    {
      id: 'pr-edu-003',
      title: 'The Feynman Debugging Method for Learning Unfamiliar Codebases Fast',
      description: 'Tracing one end-to-end request, sketching data flow from memory, and spotting gaps before touching a line of code.',
      category: 'Education',
      tags: ['study-tips', 'programming', 'career', 'javascript'],
      creator: 'Lucas Meyer',
      creatorHandle: '@lucasmeyer_js',
      timestamp: hoursAgo(50),
      engagementScore: 78,
      trendingScore: 71,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-edu-004',
      title: 'Building Interactive Science Simulations with Plain HTML Canvas',
      description: 'Helping high school physics students experiment with orbital mechanics and wave interference in the browser.',
      category: 'Education',
      tags: ['physics', 'javascript', 'web-dev', 'math'],
      creator: 'Grant Wells',
      creatorHandle: '@grant_mathviz',
      timestamp: hoursAgo(84),
      engagementScore: 73,
      trendingScore: 63,
      contentType: 'Tutorial'
    },
    {
      id: 'pr-edu-005',
      title: 'Why Active Recall Beats Passive Highlighting by 2x in Exam Prep',
      description: 'Meta-analysis of retrieval practice, desirable difficulties, and interleaved problem sets across STEM cohorts.',
      category: 'Education',
      tags: ['study-tips', 'neuroscience', 'math', 'science'],
      creator: 'Dr. Clara Novak',
      creatorHandle: '@novak_neuro',
      timestamp: hoursAgo(120),
      engagementScore: 80,
      trendingScore: 68,
      contentType: 'Thread'
    },
    {
      id: 'pr-edu-006',
      title: 'Portfolio Projects That Actually Impress Engineering Hiring Panels',
      description: 'Why well-tested, deployed vertical slices with clear architecture notes beat cloned todo apps every time.',
      category: 'Education',
      tags: ['career', 'web-dev', 'open-source', 'product-strategy'],
      creator: 'Prof. Maya Nair',
      creatorHandle: '@prof_mayanair',
      timestamp: hoursAgo(175),
      engagementScore: 88,
      trendingScore: 76,
      contentType: 'Podcast'
    },
    {
      id: 'pr-edu-007',
      title: 'Probability Paradoxes Every Data Scientist Should Know by Heart',
      description: 'Simpson\'s paradox, base-rate neglect, and survivorship bias explained with crisp real-world social examples.',
      category: 'Education',
      tags: ['math', 'data-viz', 'machine-learning', 'study-tips'],
      creator: 'Grant Wells',
      creatorHandle: '@grant_mathviz',
      timestamp: hoursAgo(260),
      engagementScore: 76,
      trendingScore: 62,
      contentType: 'Article'
    }
  ];

  return {
    CATEGORIES,
    CONTENT_TYPES,
    CURATED_INTERESTS,
    DEFAULT_WEIGHTS,
    REFERENCE_NOW_MS,
    SAMPLE_POSTS
  };
}));
