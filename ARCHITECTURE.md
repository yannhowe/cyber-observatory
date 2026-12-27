# Runtime and trust boundaries

## Current shipped path • 28 December 2026

The public product on `main` is the static GitHub Pages directory in `apps/observatory`. It exports `apps/web/data/real-incidents.sql` to JSON and serves Overview, Graph, and Directory with no database at request time. GitHub Actions builds and deploys Pages from `main`. Local `apps/web` still uses PostgreSQL for the owner console and worker collection. The original Vercel, Supabase, and container plan below remains the longer-term SENA design. It is not the current Pages runtime.



Use Next.js and TypeScript on Vercel, Tailwind and accessible components, managed Supabase PostgreSQL and Supabase Auth for admins. Containerise Python workers on a low-cost scheduler or host. Use Docker Compose locally with PostgreSQL, web, worker and test adapters. Keep infrastructure configuration and CI/CD in the private repository. Prefer relational edges, indexed search, a PostgreSQL job queue and optional vector similarity only when benchmarks justify it.

```mermaid
flowchart TD
  A[Approved public sources] --> B[Scheduled collectors]
  B --> C[Normalise and deduplicate]
  C --> D[Structured extraction]
  D --> E[Validate facts and evidence]
  E --> F{Review required?}
  F -->|Yes| G[Owner review]
  F -->|No| H[Published revisions]
  G -->|Approved| H
  H --> I[Shared SQL filters and snapshots]
  I --> J[Website and exports]
  I --> K[Reports and RSS]
```

```mermaid
flowchart LR
  R[Reader] --> W[Vercel web]
  W --> P[Public read views]
  P --> D[(Supabase)]
  A[Owner] --> S[Authorised server actions]
  S --> D
  C[Container workers] --> D
  D --> B[Encrypted independent backups]
```

Make public reads depend only on approved projections. Separate collector, reviewer, reporting and public roles. Enforce database grants, row-level rules and server-side authorisation. Keep service credentials server-side. Isolate private reviewer notes from search, graphs, counts, feeds, translations and exports. Add input limits, output sanitisation, rate limits, CSRF protection, secure sessions and cache isolation.

Claim due jobs transactionally with expiring leases, idempotency keys, bounded retry, jitter and a dead-letter queue. Commit facts, publication changes and invalidation events atomically. Retry outbox events safely. Cache results by normalised filters, data revision and locale. Support a local stub provider and at least one configurable live adapter behind a common schema. Prevent model fallback from changing evidence requirements.
