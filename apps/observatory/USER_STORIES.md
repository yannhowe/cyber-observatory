# User stories

These stories are wired to the static directory UI. They use only recorded public fields. Empty actor, CVE, taxonomy, and severity values stay empty. When a public report records technical details, the evidence drawer shows the technical breakdown and official post-mortem summaries.

## Directory reading

**As a** public reader  
**I want** a maintainable directory of real cyber incidents  
**So that** I can inspect cited disclosures without analyst or sales framing.

Wired UI:

1. Open **Overview**. The page shows first-order counts and the monthly stacked chart of real incidents.
2. Set **Region**, **Industry**, and **Location**. Region defaults to **JPAC**. **Global** reveals every exported market. Those values write to `region`, `industry`, and `location` query params and to localStorage. An omitted `region` param means JPAC.
3. Use **Reset all filters** in the top filter bar. That restores JPAC, all industries, all JPAC locations, the full date window, and clears search and the other facets. Default date bounds stay out of the URL and out of `observatory-session-v2`.
4. Use the shared time scrubber to move the window. Playback writes `to`, `asOf`, and `playbackDate` only after the user drags or plays, and passes `timeMs` and `playing` to the viz mounts. The default full window leaves `from` and `to` empty.
5. Click a ticker item, map mark, or incident row. The evidence drawer opens. The **Evidence** tab shows the technical breakdown when public reports recorded one. The **Record** tab repeats cited fields and related incidents in the same industry, with **Copy shareable link**.
6. Open **Record** from the view nav to stay on the selected incident without the drawer.

Record notes repeat the organisation, markets, date, industry, event type, status, summary, and cited publishers. They state when actor or taxonomy fields are empty. They do not invent techniques or vendors.

## Shared rules

- Industry maps to recorded `sectors` and the `industry` alias. Location maps to recorded `markets` and the `location` alias.
- The default JPAC region keeps ISO codes `JP, KR, TW, HK, MO, CN, SG, MY, ID, TH, VN, PH, KH, LA, MM, BN, TL, AU, NZ, IN, PK, BD, LK, NP, MN, PG, FJ`. Global shows every exported market. Corpus rows stay in the export either way.
- Globe, map, overview counts, monthly stacked chart, incident list, location filter, and any Sankey that reads `scopedIncidents` follow the active region.
- Globe, map, graph, and charts follow the same shell clock: `from`, `to`, `asOf`, and `playbackDate`. Empty `from`/`to` means the full exported date window.
- Overview counts and charts use plain first-order counts of published incidents.
- The verified ticker wraps recent incident names so the full label stays visible at desktop and mobile widths. Event-type chips in the filter column wrap the same way.
- `prefers-reduced-motion` stops stage transitions. Playback remains available as a stepped control.
