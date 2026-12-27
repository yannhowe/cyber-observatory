# User stories

These stories are wired to the static observatory UI. They use only recorded public fields. Empty actor, CVE, taxonomy, and severity values stay empty. When a public report records technical details, the evidence drawer shows the technical breakdown and official post-mortem summaries.

## Cloud SE briefing

**As a** cloud solutions engineer  
**I want** a briefing lens over verified incidents  
**So that** I can prepare a customer conversation from cited public statements.

Wired UI:

1. Choose **Cloud SE Briefing** in the lens tabs. The observatory map opens and the peer baseline is selected.
2. Set **Industry** and **Location**. Those values write to `industry` and `location` query params and to localStorage.
3. Use the shared time scrubber to move the window. Playback writes `from`, `to`, `asOf`, and `playbackDate`, and passes `timeMs` and `playing` to the viz mounts.
4. Click a ticker item or map mark. The evidence drawer opens. The **Evidence** tab shows the technical breakdown when public reports recorded one. The **Account brief** tab shows talking points, a peer summary, and **Copy shareable link**.
5. Open **Account brief** from the view nav to stay on the brief without the drawer.

Talking points repeat the organisation, markets, date, industry, event type, status, summary, and cited publishers. They state when actor or taxonomy fields are empty. They do not invent techniques or vendors.

## Customer exposure

**As a** customer reader  
**I want** a plain exposure view of published incidents  
**So that** I can see what was disclosed for an industry or location without analyst chrome.

Wired UI:

1. Choose **Customer Exposure** in the lens tabs. Overview opens and the global baseline is selected.
2. Filter by **Industry** and **Location**. The shareable URL keeps those filters.
3. Read the overview counts, monthly stacked chart, and first-order breakdowns. Counts are published records, not attack rates.
4. Open an incident to read the summary and public citations. The account brief uses customer wording and repeats that the brief is not an exposure score.

## Shared rules

- Industry maps to recorded `sectors` and the `industry` alias. Location maps to recorded `markets` and the `location` alias.
- Globe, map, graph, and charts follow the same shell clock: `from`, `to`, `asOf`, and `playbackDate`.
- Peer baseline compares other incidents in the same industry. Global baseline compares the rest of the current record.
- `prefers-reduced-motion` stops ticker travel and stage transitions. Playback remains available as a stepped control.
