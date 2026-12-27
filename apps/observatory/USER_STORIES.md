# User stories

These stories are wired to the static directory UI. They use only recorded public fields. Empty actor, CVE, taxonomy, and severity values stay empty. When a public report records technical details, the evidence drawer shows the technical breakdown and official post-mortem summaries.

## Directory reading

**As a** public reader  
**I want** a maintainable directory of real cyber incidents  
**So that** I can inspect cited disclosures without analyst or sales framing.

Wired UI:

1. Open **Overview**. The page shows first-order counts and the monthly stacked chart of real incidents.
2. Set **Industry** and **Location**. Those values write to `industry` and `location` query params and to localStorage.
3. Use the shared time scrubber to move the window. Playback writes `from`, `to`, `asOf`, and `playbackDate`, and passes `timeMs` and `playing` to the viz mounts.
4. Click a ticker item, map mark, or incident row. The evidence drawer opens. The **Evidence** tab shows the technical breakdown when public reports recorded one. The **Record** tab repeats cited fields and related incidents in the same industry, with **Copy shareable link**.
5. Open **Record** from the view nav to stay on the selected incident without the drawer.

Record notes repeat the organisation, markets, date, industry, event type, status, summary, and cited publishers. They state when actor or taxonomy fields are empty. They do not invent techniques or vendors.

## Shared rules

- Industry maps to recorded `sectors` and the `industry` alias. Location maps to recorded `markets` and the `location` alias.
- Globe, map, graph, and charts follow the same shell clock: `from`, `to`, `asOf`, and `playbackDate`.
- Overview counts and charts use plain first-order counts of published incidents.
- `prefers-reduced-motion` stops ticker travel and stage transitions. Playback remains available as a stepped control.
