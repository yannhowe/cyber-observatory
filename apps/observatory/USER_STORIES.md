# User stories

These stories are wired to the static directory UI. They use only recorded public fields. Empty actor, CVE, taxonomy, and severity values stay empty. When a public report records technical details, the evidence drawer shows the technical breakdown and official post-mortem summaries.

## Directory reading

**As a** public reader  
**I want** a maintainable directory of real cyber incidents  
**So that** I can inspect cited disclosures without analyst or sales framing.

Wired UI:

1. Open the directory. **Spatial** is the default view and shows the 3D globe and 2D map, with the Map/Globe surfaces sharing the same filters and date window. **Analytics** shows first-order counts, including unique victim organisations and reported affected individuals, the monthly stacked chart of real incidents, and a Sankey flow of country, industry, event type, actor, and control category. The affected-individuals figure is the sum of cited people counts and is captioned with how many incidents in the current selection reported a figure. Those counts follow the active JPAC or Global region. Tapping a Sankey node or band, or another Analytics bar or cell, filters the charts to that slice and opens the flyout as a scrollable list of every matching incident, titled like **Singapore · 12 incidents**. A one-incident slice still opens that 1-item list. Tapping a row opens that incident. **Back to Singapore (12)** returns to the slice list. The Flow card header then shows **Back to overview** and a note such as **Showing X of Y incidents**. That control restores the full Sankey without scrolling to the Analytics toolbar. **Graph** opens a focused relationship slice by default, with Focused / Top 100 / All and a `Showing X of Y nodes` caption. **Directory** lists Incidents, Companies, Adversaries, and Source Reports. Legacy `?view=record` and `?view=brief` links open Spatial. Legacy `?view=graph` still opens Graph. Legacy `?view=overview` opens Analytics. Legacy `?view=explorer` opens Directory.
2. Set **Region**, **Industry**, and **Location**. Region defaults to **JPAC**. **Global** reveals every exported market. Those values write to `region`, `industry`, and `location` query params and to localStorage. An omitted `region` param means JPAC.
3. Use **Reset all filters** in the top filter bar. That restores JPAC, all industries, all JPAC locations, the full date window, and clears search and the other facets, including control category. Default date bounds stay out of the URL and out of `observatory-session-v2`.
4. Use the shared date window to set **From** and **Through**. Compact date inputs and the dual-thumb slider stay in sync. Changing either bound clamps so From stays on or before Through, and both stay inside the exported date span. A fresh load and **Reset all filters** show the full dataset dates. Dragging Through still writes `to`, `asOf`, and `playbackDate`, and passes `timeMs` to the viz mounts. The default full window leaves `from` and `to` empty. The globe and map keep their camera while the filtered incident layers update.
5. Use **Control category** in More filters. Incidents with no stated vector or surface stay Unclassified. Facet counts and Sankey flows follow the active JPAC or Global region.
6. Click the current verified ticker headline, map incident mark, or incident row. The evidence drawer opens and shows the permanent `INC-YYYY-NNNN` code. The **Evidence** tab shows control-category chips, every unique source or citation URL as a clickable external link, cited `RPT-YYYY-NNNN` reports, the technical breakdown when public reports recorded one, and the reported affected-individuals figure when a cited report stated one. The **Record** tab repeats cited fields, the same unique source links, and related incidents in the same industry, with **Copy shareable link**. Search and the shareable URL accept the public incident code. The ticker holds each headline for 4.5 seconds, then steps upward. Hover, keyboard focus, and pointer-down pause that motion.
7. Click a country or market pill, such as **SG 60**, or a map or globe market hotspot. The flyout opens a scrollable list of every filtered incident for that market, titled like **Singapore · 60 incidents**, with date, industry, and type badges. Tapping a row opens that incident. **Back to Singapore (60)** returns to the market list. JPAC stays the default region and the other filters stay as they were.
8. Open **Directory** (`?view=directory`). The tab lists four tables that follow the active JPAC or Global region, the From/Through date window, and the other global filters: Incidents, Companies, Adversaries, and Source Reports. Each table has its own search, column sort, and client-side CSV and JSON export. An incident or source-report row opens that incident in the flyout. A company or adversary row opens that group’s filtered incidents. Source-report URLs open in a new tab.

The flyout **Record** tab repeats the organisation, markets, date, industry, event type, status, summary, and cited publishers. They state when actor or taxonomy fields are empty. They do not invent techniques or vendors.

## Shared rules

- Industry maps to recorded `sectors` and the `industry` alias. Location maps to recorded `markets` and the `location` alias.
- The default JPAC region keeps ISO codes `JP, KR, TW, HK, MO, CN, SG, MY, ID, TH, VN, PH, KH, LA, MM, BN, TL, AU, NZ, IN, PK, BD, LK, NP, MN, PG, FJ`. Global shows every exported market. Corpus rows stay in the export either way.
- Globe, map, overview counts, monthly stacked chart, incident list, location filter, control-category facets, and Sankey flows follow the active region. Country Sankey nodes use only markets visible in that region.
- Globe, map, graph, and charts follow the same shell clock: `from`, `to`, `asOf`, and `playbackDate`. Empty `from`/`to` means the full exported date window. The From and Through controls keep `from` on or before `to`.
- Analytics counts and charts use plain first-order counts of published incidents.
- Event-type chips in the filter column wrap so full facet labels stay visible at 1440 and 390 CSS pixels.
- The verified ticker shows one wrapped headline at a time. Long names stay fully visible at 1440 and 390 CSS pixels.
- Analytics counts roll when filters or region change. JPAC/Global and the view tabs use a sliding pill. Copy shareable link and Reset all filters confirm with a short toast. Search clear dissolves the query instead of wiping it instantly.
- The 2D map and 3D globe show incident volume with a stepped count scale and legend. Map hotspot dots stay distinct at JPAC zoom. Both toolbars keep Reset view.
- `prefers-reduced-motion` stops automatic ticker motion, stage transitions, rolling counters, sliding pills, shimmer, globe sonar, toast springs, and confetti. The current ticker headline stays readable and tappable. Those states snap in place. The date window stays a manual slider.
