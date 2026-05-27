# Product Decisions

## Why Open Source?

iRacing community values transparency. Closed-source strategy tools get distrust. By open-sourcing the core, we:
- Build credibility (people can audit the math)
- Get community contributions
- Make the premium tier (analytics/history) defensible

## Why Freemium Model?

One-time purchases don't work for tools people use every race. Subscription aligns incentives:
- We're motivated to keep it working
- Users only pay if they get value
- Recurring revenue funds development

Free tier includes the core value prop (fuel/pit/pace). Paid tier adds:
- Multi-session history and analytics
- Track-specific pit loss calibration
- Backmarker traffic projection

## What We Cut from v1 (and why)

**Backmarker projection** — valuable but complex. Requires lap count tracking of full field, lapping window math, safety car logic. v2 feature.

**Tire degradation** — needs per-car, per-track, per-compound historical data. Can't hardcode accurately. v2 with user data inputs.

**Weather** — most iRacing races are short enough to ignore. Added complexity not worth the marginal value in v1.

**Multi-class gaps** — only matters in endurance racing. v3 feature for long-form series.

## Why MIT License?

Permissive open source. Lets people:
- Learn from the code
- Fork and modify
- Even sell their own version

We're not trying to restrict — we're showing confidence in our product (premium features, not code secrecy).

## Why Electron?

Alternatives considered:
- **Browser extension** — can't interact with OS-level shared memory
- **Overlay SDK** — Steam/Discord overlays exist but don't support arbitrary apps
- **Standalone exe** — doable but no web stack, harder to build UI

Electron lets us access Windows APIs (C# interop) + build UI in HTML/CSS/JS.

## Next Major Decision: Cloud Sync

Once analytics are valuable, we'll need cloud storage. Plan:
- Optional auth (GitHub login, cheap)
- Store race history per user
- Track trends over time
- This becomes the premium moat

But this is v2. v1 is local-only.