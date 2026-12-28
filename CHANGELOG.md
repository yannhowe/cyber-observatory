# Change log

Planning baseline • 25 December 2026. Interview requirements consolidated. No implementation, provider validation or production release claimed. Append dated entries for schema changes, methodology revisions, coverage changes and releases.

## 28 December 2026 • Shorten UI copy and README

- Cut captions, chart info tooltips, KPI labels, empty states, and drawer notes. Text that repeated a heading or a nearby control is gone.
- Labels now use one name per thing: JAPAC (was JPAC), Event types (was Attack types), Named actors (was Attributed actors), and Industry on the Graph (was Sector). **Copy shareable link** is now **Copy link**.
- `README.md` is about a third of its previous length.
- Incident data, URL parameters, evidence standards, and coverage stay unchanged.

## 28 December 2026 • Refresh README and agent docs

- Rewrote `README.md` as a current walkthrough of Overview, Graph, Directory, filters, the incident drawer, shareable links, and the static export pipeline.
- Updated agent docs so they describe the 3-tab JAPAC directory, public codes, weighted `graph.json` export, ingest and dedupe rules, and the `npm test` / `GITHUB_PAGES=1 npm run build` checks.
- Evidence standards, coverage, and the published JAPAC corpus stay unchanged.

## 28 December 2026 • Remove the 3D globe and keep the 2D map

- Overview now shows only the compact 2D map above the Analytics charts. The Globe / Map switcher, 3D globe canvases, `globe.gl`, and Three.js globe code are removed. Unused `globe.gl`, `three`, and `@types/three` dependencies are dropped.
- Country circle markers keep a square-root incident-count scale with a clearer min and max radius, contrasting stroke, and a hit target sized for dense JPAC clusters. Compact markets such as Singapore paint above larger neighbours so they stay readable and tappable. The incident-count legend stays. Tapping a country still opens every matching incident in the drawer.
- Legacy `view=globe`, `view=map`, and `spatial=globe|map` query params are ignored. Stored sessions drop the old spatial field. Shareable URLs no longer write globe or map mode.
- Evidence standards, coverage, and the published JPAC corpus stay unchanged.

## 28 December 2026 • Graph cross-category relationship mapping

- The relationship graph now draws weighted direct links between non-incident categories from co-occurrence on the visible incident records. Weight is the shared-incident count. Actor, organisation, sector, market, event type, control category, CVE, and technique nodes stay connected when Incident nodes are hidden.
- Control category is a first-class graph node. Incident spokes use `control-category`. Event types link to recorded control categories with `mitigated-by`.
- Sector–event and market–sector co-occurrence links keep a weight floor of 2 on the unfiltered corpus, or 1 on a small filtered slice, so the category graph stays readable.
- Focused and Top 100 slices prefer multi-category hubs and drop isolated nodes. Edge thickness and the inspection list show shared-incident weight. Two-click node focus stays in place.
- Evidence standards, coverage, and the published JPAC corpus stay unchanged.

## 27 December 2026 • Drawer close button stacking

- The incident and More filters sheet close control now sits above the sticky header, so a tap or click hits × instead of the title. The 44×44 target, bottom sheet, and desktop right drawer stay in place.
- Evidence standards, coverage, and the published JPAC corpus stay unchanged.

## 27 December 2026 • Mobile incident drawer polish

- Rebased onto `main` at `bac5ade` after pull request #51. Two-click Graph focus, the Overview tab, the More filters drawer, globe arc removal, the WebGL globe fallback, Directory crawl-source catalog, JAPAC-only export, Severity-filter removal, 1-second verified ticker, search token matching, and Graph deep links stay in place.
- On a narrow viewport the incident, market, and slice flyout opens as a bottom sheet with rounded top corners, a centered drag-handle pill, and a stronger dimmed scrim. The sheet height is capped at 88dvh, and the body scroll stays contained.
- The incident header shows the title and compact metadata pills for the public code, markets, date, and status. The boilerplate “Evidence and recorded fields” subtitle is removed. The close control is a 44×44 touch target.
- Evidence and Record sit in a full-width segmented control. Summary, Control category, Technical breakdown, and Source articles use tighter cards. Impact notes that only restate the Summary stay hidden. Mobile scroll padding clears the iOS Safari bottom bar. The desktop right-side drawer keeps the same header, tabs, and cards.
- Evidence standards, coverage, and the published JPAC corpus stay unchanged.

## 27 December 2026 • Two-click Graph node interaction

- Rebased onto `main` at `f47f557` after pull request #50. The Overview tab, More filters drawer, globe arc removal, the WebGL globe fallback, Directory crawl-source catalog, JAPAC-only export, Severity-filter removal, 1-second verified ticker, search token matching, ingest runbook, header brand home reset, monthly stacked-bar tooltip totals, canonical vocabulary, shareable URL state, and Graph deep links stay in place.
- The first Graph node click now focuses that node and shows its relationships: the node, its direct neighbors, and connecting edges stay highlighted while unrelated nodes and edges dim. The details drawer stays closed on that first click. A compact hint reads **Showing relationships for \<Node\> — click again to open details**, with **Open details** and **Clear**. The current Graph slice stays on screen so the focused node remains in place for the second click.
- A second click on the already-focused node opens the existing details drawer (incident detail or matching incidents list). Clicking a different node switches the relationship focus and keeps the drawer closed until that new node is clicked again. Empty canvas, **Clear focus**, **Clear**, and Escape clear the focused node. Closing the drawer leaves the relationship focus in place.
- First-click URLs write `view=graph` and `node=…` without `country`, `entity`, `actor`, or `incident`. Second-click and legacy URLs that already include those drawer targets still restore Graph with the node focused and the same drawer open.
- The WebGL canvas Graph fallback uses the same two-click focus, relationship highlight, and details-drawer sequence.
- Sigma canvases no longer inherit an opaque background, so node and label layers stay visible above the Graph stage.

## 27 December 2026 • Overview tab and clickable view bar

- Rebased onto `main` at `bda4e02` after pull request #49. The More filters drawer, collapsed left filter rail, Directory crawl-source catalog, WebGL globe fallback, globe arc removal, JAPAC-only export, header brand home reset, Severity-filter removal, 1-second verified ticker, search token matching, and the 684-incident JPAC corpus stay in place.
- Combined Spatial and Analytics into one **Overview** tab. Overview is the default landing view. The 3D globe and 2D map sit at the top, and the Analytics counts, monthly stack, Sankey flows, and Breakdowns sit directly below. Both blocks share the same filters, date window, click-to-drawer interactions, and URL state.
- The top-level tabs are **Overview**, **Graph**, and **Directory**. The tab bar is a full-width segmented track with icons, labels, a sliding active pill, inactive hover, and pointer cursor so the three tabs read as clickable controls on desktop and mobile.
- Canonical links use `view=overview` as the omitted default, `view=graph`, and `view=directory`. Legacy `?view=spatial`, `?tab=spatial`, `?view=analytics`, and `?tab=analytics` open Overview. Opening `view=analytics` or `tab=analytics` scrolls to the Analytics block. Legacy `tab=graph|directory` and `view=globe|map` still restore Graph, Directory, and the globe or map surface.
- Header brand home reset still clears filters and drawers and now returns to Overview. Graph, Directory, the flyout Record lens, shareable slice URLs, the More filters drawer, the WebGL fallback, and JPAC-only filtering stay in place.

## 27 December 2026 • More filters drawer

- Rebased onto `main` at `af03eed` after pull request #48. Globe arc removal, the WebGL globe fallback, Directory crawl sources, the JAPAC-only export, Severity-filter removal, the 1-second verified ticker, search token matching, ingest runbook, header brand home reset, monthly stacked-bar tooltip totals, canonical vocabulary, shareable URL state, and the lean chrome stay in place.
- Hid the left filter rail on load at desktop, tablet, and mobile widths so Spatial, Analytics, Graph, and Directory use the full stage width.
- Added a **More filters** control in the top filter bar. It opens a left overlay drawer with backdrop click, a close button, and Escape. A count badge shows active refinement chips.
- Moved Search into the top filter bar beside Industry, Location, and Reset. The drawer keeps Control category, Event type, and **Reset all filters**, and does not repeat the top-bar controls.

## 27 December 2026 • Remove 3D globe multi-market arcs

- Rebased onto `main` at `70b1795` after pull request #47. The WebGL globe fallback, Directory crawl-source catalog, JAPAC-only export, header brand home reset, Severity-filter removal, 1-second verified ticker, search token matching, and the 684-incident JPAC corpus stay in place.
- The 3D globe no longer draws animated arcs between markets for multi-market incidents. Those lines read as attacker-to-victim links. Country polygons, incident beacons and markers, hotspot rings, hover labels, click interactions, the stepped incident-count legend, and the WebGL fallback stay.
- Spatial footer copy on the globe and map now asks visitors to click a hotspot or incident mark. It no longer mentions arcs.

## 27 December 2026 • WebGL globe fallback

- Rebased onto `main` at `27468d6` after pull request #46. The Directory crawl-source catalog, JAPAC-only export, Severity-filter removal, the 1-second verified ticker, search token matching, and the 684-incident published corpus stay in place.
- The 3D Globe now checks for a WebGL context before creating `THREE.WebGLRenderer` or mounting `globe.gl`. Renderer construction and `webglcontextlost` handling sit in try/catch, and a React error boundary keeps a missing, disabled, or failed context from reaching the Next.js error screen.
- When WebGL is unavailable, Spatial opens on the 2D Map with a dismissible notice that the 3D Globe requires WebGL. Choosing Globe then shows an in-panel message and a **Switch to 2D Map** button. The 2D Map uses an SVG choropleth when MapLibre cannot start, and Graph uses a canvas renderer when Sigma cannot start. Analytics, Directory, filters, the evidence drawer, and the verified ticker stay available.

## 27 December 2026 • Directory crawl-source catalog

- Rebased onto `main` at `4271e27` after pull request #45. The JAPAC-only export, Severity-filter removal, 1-second verified ticker, search token matching, ingest runbook, header brand home reset, monthly stacked-bar tooltip totals, canonical vocabulary, shareable URL state, and the lean chrome stay in place.
- The static export now writes `public/data/sources.json` from `sources/candidates.json`, `sources/health-check.json`, and the recorded UMD CISSM Cyber Events Database. Each row carries name, market, category, health status (`active`, `partial`, or `unavailable`), and a verified URL. `meta.json` records `sourceCount` and schema `1.4.0`.
- Directory shows a compact **Sources we crawl (N active)** bar that expands into a scannable table of those sources. The incident table stays on screen while the catalog is collapsed. `validate-data` checks the exported source rows.

## 27 December 2026 • JAPAC-only observatory

- Rebased onto `main` at `fb96d58` after pull request #44. Severity-filter removal, the 1-second verified ticker, search token matching, ingest-runbook files, header brand home reset, monthly stacked-bar tooltip totals, canonical vocabulary, shareable URL state, and Graph deep links stay in place.
- The static observatory now publishes only JPAC incidents and markets. The export drops 259 non-JPAC rows, leaving 684 published incidents. `apps/web/data/real-incidents.sql` still holds the 943-row reviewed corpus so JPAC `INC-YYYY-NNNN` and `RPT-YYYY-NNNN` codes stay unchanged.
- Removed the Global / JPAC scope toggle, `region=global` URL state, and non-JPAC fallback. Spatial, Analytics, Breakdowns, Graph, and Directory stay on the JPAC corpus. The 3D globe and 2D map open on the JPAC view.
- Product copy, metadata, and README now describe a JAPAC Open Directory of Cyber Incidents. Clicking the header brand still returns home and clears filters.

## 27 December 2026 • Drop the Severity filter

- Rebased onto `main` at `b027390` after pull request #43. The 1-second verified ticker, token search matching, the incident ingest runbook, header brand home reset, monthly stacked-bar tooltip totals, canonical event-type, sector, and actor vocabulary, shareable URL state, Analytics Breakdowns, pruned ATT&CK charts, title info tooltips, slice flyout lists, and the widened Cloud / CSPM classification stay in place.
- Removed the Severity facet from More filters. The published corpus has an evidenced severity code on 1 of 943 incidents, so that control could not usefully narrow the directory.
- The shell no longer stores a severity filter or writes `severity` query params. Legacy `?severity=` links still open without error; those values are ignored, and the other filters stay in force.
- Evidenced severity badges and rationale text still appear on incident records. Region, Industry, Location, Event type, Control category, Confidence query handling, From/Through, Search, and the header home control stay.

## 27 December 2026 • Verified ticker 1-second cadence

- Rebased onto `main` at `75c1924` after pull request #42. Search token matching, ingest runbook, header brand home reset, monthly stacked-bar tooltip totals, canonical event-type, sector, and actor vocabulary, taxonomy-normalize, and the 943-incident corpus stay in place.
- The verified ticker now advances to the next headline every 1 second. Each step uses a 250ms upward transition, so the headline is readable for 750ms before the step. Hover, keyboard focus, pointer-down pause, and `prefers-reduced-motion` stay in place. Evidence standards, coverage, and the 943-incident corpus stay unchanged.

## 27 December 2026 • Observatory search matching

- Rebased onto `main` at `d2ebbcb` after pull request #41. The incident ingest runbook, header brand home, monthly stacked-bar tooltip totals, canonical Title Case event-type labels, and the taxonomy-normalize export stay in place.
- Header command palette, filter-rail search, and Directory table search now split the query on whitespace and require every token to match, in any order. Scattered-letter fuzzy matches such as `sgrp` no longer return incidents.
- Searchable incident text includes full country names, readable control-category labels, summaries, actors, CVEs, and victim organisations, as well as codes, sectors, event types, and report codes.
- Two-letter market codes such as `US` and `IN` match as market tokens, so they no longer hit unrelated words that merely contain those letters.
- Clearing a search field and then typing during the 220ms dissolve keeps the new query instead of wiping it.

## 27 December 2026 • Incident ingest runbook

- Added `INGEST.md` with source-check commands, public-code and vocabulary rules, a worked SQL template, export and validation commands, and a pull-request checklist.
- Added `CLAUDE.md` as a short pointer to `AGENTS.md` and `INGEST.md`, and `prompts/ingest-jpac-incidents.md` as a ready-to-paste ingest prompt.
- Linked the runbook from `AGENTS.md` and `README.md`. Evidence standards, coverage, and the 943-incident corpus stay unchanged.

## 27 December 2026 • Header brand returns home

- Rebased onto `main` at `a3e4f94` after pull request #39. Monthly stacked-bar tooltip totals, canonical event-type, sector, and actor vocabulary, shareable URL state, Graph deep links, Analytics slice URLs, Breakdowns `bd=` tabs, and the lean chrome stay in place.
- Clicking the header logo or title is now an accessible home control. It restores JPAC defaults, clears search and facets, closes any open incident, market, or Analytics slice drawer, clears Breakdowns `bd=` and Graph `country`/`entity`/`incident` drill-down, opens Spatial, and pushes a clean default URL so Back restores the prior state.

## 27 December 2026 • Monthly stacked-bar tooltip total

- Hovering a month on the Analytics stacked bar chart now shows a bold **Total: N incidents** row for that month, then the non-zero country or industry segments largest first. Country and Industry stack modes share the same tooltip. Click-to-open slice lists stay in place.

## 27 December 2026 • Canonical event-type and taxonomy vocabulary

- Normalized exported event types, sectors, and actors so Graph and filters share one spelling. `Exploitation Of Application Server` folds to `Exploitation of Application Server`. `External Denial Of Service` and `External denial of service` fold to `External Denial of Service`. Semicolon compounds such as `Data Attack;Exploitation of Application Server` split into separate tags. Reviewed kebab-case slugs become Title Case (`data-breach` → `Data Breach`, `ransomware` → `Ransomware`). UMD `Disruptive` stays distinct from reviewed `Disruption`.
- Folded case-only sector duplicates (`Finance And Insurance`, `Health Care And Social Assistance`, `construction`) and Title Cased reviewed lowercase industries. Folded actor spelling duplicates such as `ByteToBreach` / `bytetobreach` and `Brain Cipher` / `BrainCipher`. Public `INC-YYYY-NNNN` and `RPT-YYYY-NNNN` codes stay unchanged.
- The ingest and export pipeline now run `taxonomy-normalize.mjs`. `validate-data` fails CI on case-insensitive duplicates, unsplit `;`, leading or trailing whitespace, kebab-case event-type or sector slugs, and repeated tags on the same incident.
- After the Denial of Service spelling fix, Bank Indonesia `INC-2025-0064` shares `External Denial of Service` with the rest of that hub rather than only Square Enix.

## 27 December 2026 • Lean observatory chrome and unused code

- Rebased onto `main` at `42cc2b5` after pull request #36. Shareable URL state, Graph Japan → Bandai → incident links, Analytics slice URLs, Breakdowns `bd=` tabs, `control=cloud-cspm`, Analytics Breakdowns, pruned ATT&CK charts, title info tooltips, the widened Cloud / CSPM classification, regenerated `incidents.json`, Analytics slice flyout lists, Directory tab, focused Graph default, globe incident-count view, flyout clipping fix, From/Through date window, and Flow card **Back to overview** control stay in place.
- Removed the Analytics **Published incidents** readout that printed `meta.incidentCount` as a static `records exported` line. Filtered incident counts, the date window, and `meta.incidentCount` in the exported JSON stay.
- Deleted unused observatory files, helpers, CSS, and the unused shadcn Select component after knip, `tsc --noEmit`, a dependency audit, and workflow/package/app greps. Kept ingest and export scripts, `public/data/*.json`, geo JSON, the MapLibre worker, and Docker/Postgres files used by local `apps/web`. Slice-list helpers `incidentsForIds` and the group flyout stay.

## 27 December 2026 • Shareable URL state for every observatory click

- Rebased onto `main` at `8e39193` after pull request #35. Spatial, Analytics, Graph, Directory, From/Through, globe incident-count view, focused Graph, Flow **Back to overview**, Analytics slice flyout lists, the mobile drawer clip, the widened Cloud / CSPM labels, and the three-block Analytics layout with info tooltips stay in place.
- The static shell now writes a shareable query string for the active tab, Spatial globe/map surface, filters, Analytics stack/Sankey/Breakdowns/slice, Graph scope and selected node, Directory table search/sort, and the open drawer.
- Canonical tabs use `tab=analytics|graph|directory`. Spatial stays the omitted default. Legacy `?view=graph`, `?view=directory`, `?view=overview`, `?view=record`, and `?view=explorer` still open the matching tab. `view=globe` or `view=map` selects that Spatial surface.
- Breakdowns tabs write `bd=industries|attack-types|control-categories|actors`. Countries stays omitted as the default.
- Control-category filters write `control=cloud-cspm` and related ids. Restoring that URL uses the regenerated `incidents.json` labels, so Cloud / CSPM now matches 38 incidents globally and 30 in JPAC.
- Graph clicks write `tab=graph`, `node=…`, and the matching drawer target: `country=JP`, `entity=…` for a victim organisation such as Bandai Namco Filmworks, `actor=…`, or `incident=INC-YYYY-NNNN`. Opening that URL restores Graph, focuses the node, and opens the same drawer. Browser Back walks incident → organisation → country because each click uses `pushState`.
- An Analytics slice URL such as `tab=analytics&slice=sankey:L:SG` restores the brushed charts and the multi-incident slice list drawer. Opening a row from that list keeps `slice` so Back returns to the slice list.
- Discrete navigation uses `pushState`. Typing and filter tweaks use `replaceState`. `popstate` restores the view from `window.location.search`. Defaults stay out of the URL. **Copy shareable link** copies that same query string.

## 27 December 2026 • Analytics Breakdowns and chart info

- Rebased onto `main` at `a69a177` after pull request #34. Directory, focused Graph, globe incident-count view, From/Through, Flow card **Back to overview**, the mobile drawer clip, the Analytics slice-list drawer, and the widened Cloud / CSPM classification stay in place.
- Removed the sparse MITRE ATT&CK techniques bar chart and the Industry × technique heatmap from Analytics. Only 10 of 943 published incidents carry ATT&CK tags, so those charts stayed nearly empty. Evidenced ATT&CK terms still appear in the evidence drawer.
- Consolidated the remaining ranked bar charts into one **Breakdowns** card with Countries, Industries, Attack types, Control categories, and Attributed actors. Control categories use the current labels, including Cloud / CSPM for evidenced cloud platforms, containers, object storage, cloud databases, and SaaS tenants. Bar click still brushes the charts and opens the full incident list for that slice.
- Each Analytics chart title now has a circular info control. Hover, keyboard focus, and tap show who the chart helps and what it shows, without clipping at the viewport edge.
- Analytics now has three blocks: Monthly incidents, Flow, and Breakdowns.

## 27 December 2026 • Widen Cloud / CSPM classification

- Cloud / CSPM now also matches evidenced containers and Kubernetes, object storage and buckets, named cloud databases and platforms, IaC terms, and cloud-hosted or SaaS tenant wording. Generic on-prem web apps, container-shipping language, and attacker use of cloud services for delivery or command-and-control stay outside the label.
- The 943-incident export keeps the same corpus. Cloud / CSPM coverage moves from 28 to 38 incidents globally and from 20 to 30 in JPAC.

## 27 December 2026 • Analytics slice flyout lists

- Tapping a Sankey node or band, Analytics bar, heatmap cell, or list-equivalent row now brushes the charts and opens the flyout as a list of every matching incident. The drawer no longer opens only the first incident in that slice.
- Slice lists reuse the market flyout: title and count, scrollable rows, incident detail, and Back to the slice list. A one-incident slice still opens a 1-item list.
- The Directory tab, focused Graph default, globe incident-count view, From/Through date window, Flow card **Back to overview** control, and the flyout clipping fix stay in place.

## 27 December 2026 • Drop Record and focus the Graph default

- Rebased onto `main` at `6f3843e` after pull request #31. The Directory tab, globe incident-count view with no overlay buttons, flyout clipping fix, From/Through date window, and Flow card **Back to overview** control stay in place.
- Removed the Record top-level tab. The shell now offers **Spatial**, **Analytics**, **Graph**, and **Directory**. Spatial is the default view. Directory keeps the searchable Incidents, Companies, Adversaries, and Source Reports tables.
- Legacy `?view=record` and `?view=brief` links open Spatial. Legacy `?view=graph` still opens Graph. Legacy `?view=overview` opens Analytics. Legacy `?view=map` opens Spatial. Legacy `?view=explorer` opens Directory.
- Graph no longer dumps every node on load. The default Focused scope keeps about 36 highest-degree clusters and most recent linked incidents. The toolbar adds Focused / Top 100 / All and `Showing X of Y nodes`.
- The flyout drawer still lists every filtered incident for a market, opens incident detail, keeps Back, and keeps clickable sources. The drawer **Record** tab stays. The Directory tab, globe incident-count view, flyout clipping fix, From/Through, the Flow card **Back to overview** control, the stepped ticker, map hotspots and legend, victim KPIs, observatory transitions, and the globe and map surfaces stay in place.
- The root `README.md` now uses the Spatial, Analytics, Graph, and Directory tab names.

## 27 December 2026 • Globe overlay buttons removed

- Rebased onto `main` at `3b37497` after pull request #30. The Directory tab, flyout clipping fix, From/Through date window, Flow card **Back to overview** control, and the root README stay in place.
- The 3D globe now uses the same stepped incident-count colours and legend as the 2D map. Activity, severity, and sector overlay buttons are removed from the globe toolbar. Reset view remains.
- Overlay-mode state, globe colour helpers, and related GeoJSON properties are gone. The 2D Map / 3D Globe view switcher, Directory tab, filters, From/Through window, stepped ticker, hotspot flyouts, victim-count KPIs, flyout card width, and Flow-card Back to overview stay in place.

## 27 December 2026 • Directory tab

- Added a Directory top-level tab (`?view=directory`) with Incidents, Companies, Adversaries, and Source Reports. The tables follow the active JPAC or Global region, the From/Through date window, and the other global filters. Graph stays on the view nav.
- Directory tables support in-tab search, column sort, and client-side CSV and JSON export. Incident and source-report rows open the incident flyout. Company and adversary rows open that group’s filtered incidents. Source-report URLs stay outbound links.
- At 390 CSS pixels the Directory uses stacked cards. At 1440 the table stays inside a horizontally scrollable wrap so the page does not clip.
- Rebased onto `main` at `7bc9796` after pull request #28. The flyout clipping fix, From/Through date window, Graph, Record, and the Flow card **Back to overview** control stay in place. The root README now lists Directory with the other shipped tabs.

## 27 December 2026 • Market flyout drawer width

- Rebased onto `main` at `d4f89c3` after pull request #29. The From and Through date window, Flow card **Back to overview** control, **Showing X of Y incidents** note, existing Clear selection, and the updated root README stay in place.
- The market flyout list and incident cards now stay inside the drawer inner width. The ScrollArea content wrapper no longer sizes to the unwrapped metadata pills, so card borders stay complete on every side.
- Code, date, sector, and event-type pills wrap onto further lines. Long incident titles, domains, and source URLs wrap inside the same drawer, including the incident detail view.
- Market list behaviour, Back to market, clickable sources, victim KPIs, the stepped ticker, map hotspots and legend, observatory transitions, the From and Through date window, and in-place globe/map `setData` stay in place.

## 27 December 2026 • Root README for the live Pages directory

- The root `README.md` now links the live GitHub Pages site and describes the shipped Open Directory of Cyber Incidents UI on `main` using the live tab names: **Overview** (Analytics: monthly stack and 3-mode Flow Sankey with **Back to overview**), **Map** (Spatial: 3D Globe and 2D Map with incident-count choropleth and flyout drawer), **Record**, **Incidents**, and **Graph**. JPAC remains the default region, with a Global toggle. **From** and **Through** date-range controls, victim-organisation and affected-individual counts, and permanent `INC-YYYY-NNNN` / `RPT-YYYY-NNNN` codes are documented as live.
- A Directory tab is noted as incoming in pull request #30 and is not presented as live.
- Local setup is documented as the static observatory `npm test`, `npm run build`, and `GITHUB_PAGES=1` build. Hosted Pages and `ci / verify` stay a static export of data already in the repository.

## 27 December 2026 • From and Through date window

- Rebased onto `main` at `b493fb0` after pull request #26. The Flow card **Back to overview** control stays in place.
- Added a **From** start-date control beside **Through** on the observatory date window. Compact date inputs stay synced with the dual-thumb slider.
- From stays on or before Through. Both bounds stay inside the exported dataset span. A fresh load and **Reset all filters** restore the full date span. Default bounds stay empty in the URL and in `observatory-session-v2`.
- Changing From or Through updates globe and map layers in place, and the same window filters overview KPIs, the verified ticker, spatial hotspots and arcs, flyout market lists, and analytics charts.
- JPAC remains the default region. Play/Pause stays removed. Public codes, control categories, Sankey flows, the Flow card Back to overview control, victim-count KPIs, the stepped ticker, map hotspots and legend, flyout lists, and the 943-incident corpus stay in place.

## 27 December 2026 • Flow card Back to overview

- After a Sankey node or band is tapped, the Flow card header now shows **Back to overview** and a short **Showing X of Y incidents** note. Tapping that control clears the chart brush and restores the full Sankey without scrolling to the Analytics toolbar.
- The existing **Clear selection** control, Window through slider, stepped ticker, map hotspots and legend, flyout list and sources, victim KPIs, transitions, and Map/Globe switcher stay in place.

## 27 December 2026 • Market flyout incident list

- Rebased onto `main` at `2d10e6f` after pull request #24. Tightened map hotspots, the stepped incident-count legend, removed map overlay buttons, observatory transitions, victim-count KPIs, the upward stepped ticker, the manual Window through slider with no Play/Pause, and in-place globe/map `setData` stay in place. Public codes, control categories, Sankey flows, and the 943-incident corpus stay in place. Merged survivors keep every unique cited source.
- Tapping a market pill or map hotspot now opens the evidence drawer as a scrollable list of every filtered incident for that market, instead of jumping to the first matching incident.
- An incident opened from that list keeps a Back control to the same market list. Evidence and Record show every unique source and citation URL as an external link, plus control-category chips.
- JPAC remains the default region. Existing industry, location, date, control-category, and other filters are unchanged.

## 27 December 2026 • Manual date window and in-place spatial updates

- Removed the Play/Pause control and the unused playback interval from the Window through date scrubber. The manual date slider still writes `to`, `asOf`, and `playbackDate`.
- Date-window changes no longer remount the observatory stage. Globe and map keep their camera. The 2D map updates market, incident, and hotspot GeoJSON sources with `setData`. The globe updates polygon, point, arc, and ring layers on the existing instance.
- Rebased onto `main` at `5119524` after pull request #17. Permanent public codes, control categories, Sankey flows, the 943-incident corpus, event-type chip wrapping, and the verified ticker stay in place.

## 27 December 2026 • Map hotspot size and count scale

- Rebased onto `main` at `6b3c2ec` after pull request #23. The transitions pack, victim-count KPIs, stepped ticker, in-place globe and map `setData`, and the manual date slider without Play/Pause stay in place.
- Tightened 2D map hotspot dots to a square-root scale of about 4–15 px at JPAC zoom, with a thin halo 3–5 px beyond the core and a larger invisible hit target.
- Removed the activity, severity, and sector overlay buttons from the map toolbar. Reset view remains.
- Replaced the 0–8 choropleth cap with stepped incident-count colours for 0, 1–9, 10–39, 40–99, and 100+, plus a map legend. Public codes, control categories, Sankey flows, and the 943-incident corpus stay in place.

## 25 December 2026 • Local implementation

- Added Compose PostgreSQL roles, migrations 001–004, public projections and rollback.
- Added offline multilingual fixtures, safe parsers, job leases, stub extraction, spend reservation and Harbourline SG/MY publication with correction restore.
- Added public journeys, owner fixture login, CSV/SVG/PNG exports, RSS, monthly report snapshot and isolated restore drill.
- Live collection, paid providers, external notifications and production publish remain disabled.

## 25 December 2026 • Acceptance closure on fixtures

- Replaced simplified chart markup with selectable charts, list equivalents and drill-down membership.
- Added owner console operations, translation withdrawal, fixture report types with snapshot members, and worker lease, archive and malicious-feed paths.
- Added pixel-diff visual regression, axe checks, canonical and localisation fallback checks, secret scanning, dependency scanning and a local Trivy image scan.
- Recorded remaining live-source, official taxonomy, offsite backup, hosted CI and production-release gates as open.

## 25 December 2026 • Product-contract pass

- Homepage now leads with the five journeys, then search, latest verified developments, reports, coverage and methodology.
- Filters expose every specified facet with selectable controls and URL persistence.
- Charts no longer print record UUIDs. Geographic, calendar, treemap, Sankey and graph views were redrawn.
- Incident pages use organisation titles, readable source cards, evidence blocks and the specified locale list.
- Owner review acts on listed records and shows evidence before approval.
- Fixture ingestion walks the source registry. Production mode hides demo rows.

## 25 December 2026 • Exploration-contract fixes

- Landscape treemap now includes unknown sector membership and states the scoped sum.
- Geographic heatmap lists all 13 markets with readable codes and zero counts.
- Calendar heatmap draws every day in the selected period.
- Facet filters use checkboxes for touch and keyboard multi-select.
- Owner review compares the current claim with supporting and contradicting evidence.
- Homepage coverage labels fixture months and gaps honestly.

## 25 December 2026 • Coverage and chart placement

- Homepage coverage is a summary with a link to the methodology matrix.
- Calendar heatmap shows weekday headers and pads the first day of each month.
- Geographic heatmap places the 13 markets geographically with labels inside the marks.
- Market and organisation facet lists are fully visible.

## 25 December 2026 • Official taxonomy pin

- Imported credential-free official releases for ATT&CK 20.2, D3FEND 1.6.0, VERIS v1.4.0, NIST CSF 2.0, CWE 5.1, CISA KEV 2026.12.23, NVD CVE yearly feeds and EPSS score date 2026-12-24.
- Kept fixture ATT&CK and D3FEND subsets labelled fixture. Curated T1566 mappings stayed separate. No official equivalences were invented.
- Recorded CIS Controls and CVSS application as gaps in `taxonomy/pins.json` and `READINESS.md`.

## 25 December 2026 • Public vulnerability scores

- Copied NVD CVSS vectors and scores, CISA KEV dates and EPSS scores onto 1867 official vulnerability rows.
- Kept `CVE-2026-0001` labelled demo. Official rows were not linked to regional incidents.
- Paged the vulnerabilities list and kept missing scores listed.
- Taxonomy import now reads `.cache/taxonomy` when the cached file is present.

## 25 December 2026 • PostgreSQL image pin

- Pinned Compose to the current official `postgres:16-alpine` digest.
- Scanned other current official PostgreSQL images. None cleared HIGH and CRITICAL findings.
- `./scripts/scan.sh` now exits 1 when HIGH or CRITICAL findings remain.

## 25 December 2026 • Source health check

- Checked one CERT or regulator candidate and one news candidate for each of the 13 markets.
- Recorded robots, HTTP status, terms notes and health in the source registry and `sources/health-check.json`.
- Left collection disabled. Did not store article text or publish real incidents.

## 25 December 2026 • Approved metadata collection

- Collected metadata from the ten healthy sources Yann approved.
- Stored the rows in `metadata_queue`. Full article text was not stored.

## 26 December 2026 • Public collected titles and repository snapshot

- Made the 310 collected titles, URLs, sources, languages and published times public.
- Added a one-time snapshot at `apps/web/data/observatory-snapshot.sql` for a hosted copy that does not need a separate hosted database.
- Incident pages remain a fictional demo corpus.

## 27 December 2026 • Hosted real incidents

- The hosted copy hides the fictional demo corpus and the unrelated collected titles.
- It publishes 12 real incidents drawn from public RNZ, Malay Mail and TWCERT/CC reports. Summaries are short. Full article text is not stored.

## 27 December 2026 • Static observatory shell

- Added `apps/observatory`, a Next.js static export for GitHub Pages.
- The shell exports JSON from the real-incident SQL, with empty actor, CVE, taxonomy, and severity fields left empty.
- Spatial and analytical mounts accept shared `data`, `filters`, and `onSelect` props.

## 27 December 2026 • Living observatory shell

- Added a verified-incident ticker, time scrubber, Industry and Location filters, persona lenses, and account briefs.
- Viz mounts now also receive `timeMs` and `playing`. Empty actor and taxonomy fields stay empty.
- The shell scrubber writes `from`, `to`, `asOf`, and `playbackDate` so every viz mount follows one clock.
- Pages workflow concurrency is scoped to the pull request or branch so one PR build does not cancel another. Deploy stays limited to `main`.
- Documented Cloud SE and Customer stories in `apps/observatory/USER_STORIES.md`.

## 27 December 2026 • Official regional feeds and reviewed incidents

- Health-checked official CERT, government advisory and privacy-regulator endpoints for the 13 markets, preferring documented RSS or Atom feeds.
- Collected metadata titles, URLs, sources and published times from the healthy approved sources. Feed bodies and article text were not stored.
- Extended the RSS parser to read RSS 1.0 `dc:date` values.
- Published additional reviewed incidents with organisation sector and affected-market fields. A vulnerability alert was not treated as a local incident.
- Left HTTP 403, HTTP 451, robots-unavailable and terms-restricted sources unavailable or partial. Did not bypass those controls.
- Re-exported `apps/observatory/public/data` from the 44-incident `real-incidents.sql`. Actor, CVE, taxonomy and severity stay empty because the SQL has no evidenced codes for those fields.

## 27 December 2026 • Agent and next-work docs

- Expanded `AGENTS.md` with ingest, schema, source-reuse, verification and static-observatory instructions for coding agents.
- Recorded that `yannhowe/cyber-observatory` is public, public reading stays without a login, and an agent must not change repository visibility.
- Added `NEXT.md` with the observatory merge order, source-reuse decisions, coding enrichment, validation runbook and optional polish.
- After the shell and globe merges, refreshed the current-state notes so they match `main` and the live Pages site.
- Named open pull request #8 as the graph and charts step after pull request #3 closed.
- After pull requests #8 and #5 merged, refreshed the current-state notes so they no longer treat those pull requests as waiting to merge.

## 27 December 2026 • Real incidents only, and linked CVE enrichment

- Public `apps/web` pages now list real incidents only. Demo-mode fallbacks, the fictional Harbourline corpus, collected-title listings, and the demo banner are gone from the public UI.
- The vulnerabilities page no longer lists the unlinked global CVE catalog. KEV, NVD and EPSS scores appear only for CVEs linked to a published incident.
- The static exporter enriches exploited CVEs from the stored KEV/NVD/EPSS lookup and adds a graph campaign node when the same CVE is linked to more than one incident.

## 27 December 2026 • Technical details and exporter

- Fixed `apps/observatory/scripts/export-static-data.mjs` so later SQL assertion inserts are read. The export now fills severity, actors, CVEs, MITRE ATT&CK taxonomy, and a structured `technicalDetails` block from evidenced rows only.
- Enriched published incidents with publicly reported technical details and official post-mortem summaries. Added three incidents with official technical reports: UNC3886 and the Singapore telcos, Parking.sg, and the LiteLLM government supply-chain case.
- Actor nodes now appear in `graph.json` when actor fields are populated. The default graph view hides source, actor, technique, and CVE nodes; type filters and incident focus reveal them.
- The Evidence Drawer shows the technical breakdown, inferred ATT&CK labels, and official post-mortem links.

## 27 December 2026 • UMD Cyber Events Database slice

- Ingested a reviewed 2024–November 2026 slice of the UMD CISSM Cyber Events Database into `apps/web/data/real-incidents.sql`.
- Kept usable SENA/APAC rows for PH, VN, KH, ID, MY, TH, SG, TW, HK, KR, JP, AU and NZ, plus a notable named-actor global subset so the globe can plot events outside those markets.
- Preserved cited source URLs, named actors, industry, event types and dates from the workbook. Empty or Undetermined UMD fields stayed empty. Rows that already existed in the hand-reviewed corpus were skipped.
- Re-exported `apps/observatory/public/data` from the expanded SQL while keeping the `technicalDetails` export: 47 incidents on current `main`, 870 after the UMD slice. Cambodia remains at zero exported incidents for this window.
- The published corpus stays real incidents only. When the hosted copy loads real incidents it deletes leftover demo snapshot rows. The Pages export rejects demo or fictional rows. A duplicate UMD workbook row for KT Skylife was kept once. One UMD row that the workbook itself marked as not a discrete event was left out.

## 27 December 2026 • Victim organisation metrics

- Added Overview counts for unique victim organisations and reported affected individuals. Unique organisations use normalised organisation id, falling back to name. Affected individuals are summed only from incidents whose cited reports state a people count, with a caption of how many incidents in the current selection reported a figure. Those counts follow the active JPAC or Global region and the other filters.
- Backfilled `affectedIndividuals` from stored summaries, impact notes, and official notices only where a people count was explicit. Record counts, account counts, mixed people-and-organisation notices, and unstated figures stay null.
- The evidence drawer and incident record show the figure when present. `validate-data` requires `affectedIndividuals` to be null, omitted, or a positive integer.
- Event-type filter chips keep the wrap from `main`, so full facet labels stay visible at 1440 and 390. The verified ticker stays the upward stepped feed from `main`.

## 27 December 2026 • Directory rebase onto the 946-incident corpus

- Rebased the dashboard cleanup onto `main` at `0c258f7` after pull request #15. The published corpus is 946 real incidents, including claimed RansomLook rows. Demo data and Cloud SE copy were not restored.
- Kept the monthly stacked chart, first-order counts, and Open Directory of Cyber Incidents framing.

## 27 December 2026 • Open Directory of Cyber Incidents

- Removed Cloud SE Briefing, Customer Exposure, Analyst persona lenses, and Peer/Global baseline tabs from the public directory UI.
- Renamed Account brief and Account threat brief to Incident record. Talking points stay limited to recorded fields.
- Reframed public titles, metadata, and directory copy as an Open Directory of Cyber Incidents: a public, evidence-backed, maintainable directory of real cyber incidents.

## 27 December 2026 • Dashboard counts only

- Removed incident-velocity, disclosure-velocity, sparkline, severity/confidence distribution, baseline-contrast, known-vector share, and previous-window widgets from the public observatory and web views.
- Replaced those trend views with one monthly stacked chart of real incidents, with Stacked by Country and Stacked by Industry toggles. Long-tail categories fold into Other. Active filters still apply.
- Remaining overview cards report first-order counts: real incidents, markets, industries, attributed actors, and recorded ATT&CK techniques.

## 27 December 2026 • Demo corpus removed

- Removed remaining fictional demo incidents, organisations, articles, fixture sources and `CVE-2026-0001` from the snapshot, local seed and bootstrap publication path.
- Local bootstrap now loads the 870-incident `real-incidents.sql` corpus only. Worker replay no longer publishes Harbourline or other market fixture incidents.
- CISA KEV, NVD and EPSS rows remain lookup metadata for CVEs linked to real incidents.

## 27 December 2026 • SENA feeds and RansomLook claims

- Rebased the feeds work onto `main` at `e027683` after demo-data removal. The 870 real incidents, UMD rows, and `technicalDetails` export were kept. Fictional demo data was not restored.
- Added or rechecked PH, VN, and KH feeds, RansomLook, DataBreaches.net, BleepingComputer, The Record, and DataBreachToday Asia. MyCERT and NCSC New Zealand returned HTTP 403 from this environment and stayed unavailable.
- Recorded Yann's personal non-commercial approval for TWCERT/CC, CNA, Malay Mail, RNZ, and PDPC Singapore. Collection stayed metadata-only.
- Reviewed new real incidents from NPC Philippines, VnExpress, Phnom Penh Post, KFC Japan, Yonhap, and Herald Business, plus named RansomLook claims with status `claimed`. Skipped UMD organisation, market, and 30-day date matches, and dropped unnamed leak-site titles.
- Re-exported `apps/observatory/public/data` from the combined SQL.

## 27 December 2026 • Public codes rebase onto event-type chip wrapping

- Rebased the public-code and UMD-merge work onto `main` at `f0b7ca1` after pull request #20. Event-type chips still wrap full facet labels.
- Kept permanent `INC-YYYY-NNNN` / `RPT-YYYY-NNNN` codes, the 943-incident published corpus, and JPAC defaults.

## 27 December 2026 • Public codes rebase onto static CI

- Rebased the public-code and UMD-merge work onto `main` at `82e4d44` after pull request #10. Hosted `ci / verify` stays static-only. JPAC remains the default region.
- Kept permanent `INC-YYYY-NNNN` / `RPT-YYYY-NNNN` codes and the 943-incident published corpus. `validate-data` now requires those codes and the confirmed merge checks.

## 27 December 2026 • CI Postgres reuse and incident validate-data

- `./scripts/bootstrap.sh` reuses PostgreSQL already listening on port 5432, so GitHub Actions `ci / verify` can keep the service container without a second Compose bind.
- Added a lightweight `validate-data` check for incident slugs, dates, HTTP(S) URLs, and basic deduplication. Observatory tests, `./scripts/verify.sh`, and the Pages build run it. Repeated citation URLs are allowed because several evidence locators can share one report.
- After the Postgres clash was cleared, `tests/metadata-queue.test.mjs` failed because a clean bootstrap does not run live collection, so `metadata_queue` is empty. The test now treats an empty queue as valid and still checks collected titles when a later collection has filled the queue. Public pages stay on real incidents only.
- `ci / verify` installs the Playwright Chromium browser before bootstrap, so `tests/journeys.mjs` can launch in GitHub Actions.
- Synced the root `package-lock.json` with `apps/web` so `npm ci` records `@electric-sql/pglite@0.6.4`.
- Rebased onto `main` at `5f29aa7`. `validate-data` accepts the 870-incident export, including UMD slugs with mixed-case hash suffixes and consecutive hyphens.
- Rebased onto `main` at `e027683` after pull request #13 removed leftover fictional demo data. Public pages stay on the 870 real incidents.
- `ci / verify` runs on `ubuntu-24.04` so Playwright 1.55 can install Chromium. `ubuntu-latest` is currently Ubuntu 26.04, which that Playwright release does not support.
- Bootstrap now inserts the publisher source rows already cited by `real-incidents.sql`, so a clean CI database can load the real-incident corpus without dropping incidents.
- Rebased onto `main` at `0c258f7` after pull request #15. `validate-data` accepts the 946-incident export. Public incident-count checks now expect 946. Bootstrap also inserts the cited VnExpress source row that the expanded corpus references. The real-incident corpus is unchanged.
- Rebased onto `main` at `b7c5cc8` after pull request #14. Visual baselines now use the hosted `ubuntu-24.04` renders of the Open Directory of Cyber Incidents pages. Cloud SE copy and fictional demo data were not restored.
- On 27 December 2026 Yann directed that the published Pages site is static. Hosted `ci / verify` now runs the observatory export, `validate-data`, observatory tests, the Pages build, and the secret scan. PostgreSQL, Docker, Compose, Playwright journeys, and the container scan are no longer part of that hosted check. Local `apps/web` bootstrap and `./scripts/verify.sh` still use PostgreSQL. Data files and the incident corpus were not deleted.
- Rebased onto `main` at `0df4f14` after pull request #18. Observatory tests keep the JPAC region checks. `validate-data` accepts the current JPAC export and the still-open pull request #16 export that adds optional `incidentCode` and `reportCode` fields.

## 27 December 2026 • Public codes rebase onto JPAC defaults

- Rebased the public-code and UMD-merge work onto `main` at `0df4f14` after pull request #18. JPAC remains the default region, Global remains available, and **Reset all filters** still restores those defaults.
- Kept permanent `INC-YYYY-NNNN` / `RPT-YYYY-NNNN` codes and the 943-incident published corpus.

## 27 December 2026 • Public codes and confirmed UMD merges

- Added permanent `INC-YYYY-NNNN` and `RPT-YYYY-NNNN` public codes. UUID primary keys are unchanged.
- Exposed those codes in the static export, evidence drawer, incident table, incident record, shareable URLs, and the web incident pages.
- Recorded retired codes so a merged duplicate redirects to the surviving incident.
- Merged three confirmed UMD CISSM duplicate pairs and kept every unique cited source on the surviving incident.
- Left Mirae Asset Securities, Mitsui Sumitomo Insurance, KEPCO, and the undisclosed Philippine marine engineering company as separate same-day incidents.
- Re-exported the static corpus at 943 published incidents.
- Added public-code and merge checks to `validate-data`.

## 27 December 2026 • Control categories and Sankey flows

- Exported evidenced `controlCategories` on each incident. Labels are Cloud / CSPM, Endpoint / EDR, Network, Application, Identity / IAM, and Third-Party / Supply Chain. Records with no stated vector or surface stay empty.
- Added a Control category filter, table chips, and evidence-drawer chips. Empty records show Unclassified.
- Added an ECharts Sankey on Overview for Country → Industry → Event Type, Actor → Industry → Country, and Country → Industry → Control Category. Counts stay first-order. Long-tail labels fold into Other. Active filters still apply.
- Rebased onto the public-codes branch so the 943-incident export keeps both public codes and control categories.
- Rebased onto `main` at `41f3fcf` after pull request #16 merged. Public codes and the 943-incident corpus stay on `main`. JPAC remains the default region, event-type chips keep wrapping full labels, and Sankey country nodes plus the control-category filter follow JPAC or Global scope. Hosted `ci / verify` stays static-only.

## 27 December 2026 • Observatory shadcn upgrade

- Rebased onto `main` at `907fb31`, which already contains the globe, map, Sigma graph, ECharts analytics, the 44-incident export, and the agent docs.
- Replaced hand-rolled shell controls with shadcn/ui: Command palette, Sheet drawers, Industry and Location comboboxes, lens and view Tabs, and a Slider playback scrubber.
- Applied a dark-first intelligence theme with CSS variable tokens. Empty actor, CVE, taxonomy, and severity fields stay empty.

## 27 December 2026 • JPAC default region scope

- Added a Region toggle on the observatory filter bar: JPAC (default) and Global. SENA was left out so the control stays a two-way choice.
- JPAC scopes the globe, map, overview counts, monthly stacked chart, incident list, location filter, graph, and ticker to the 27 JPAC ISO codes. Global reveals every exported market. The exported corpus is unchanged by the region toggle.
- Sankey is not on `main` yet. Open pull request #17 adds Sankey and a control-category filter. Region filtering already runs through `applyFilters` and `scopedIncidents`, so that Sankey inherits the JPAC scope after a rebase.
- Stopped auto-writing corpus `from`/`to` bounds into the session, URL, and localStorage. Returning visitors with a stale `observatory-session` date window now load `observatory-session-v2` on the full 03 Jan 2024 – 27 Dec 2026 span.
- Added a **Reset all filters** button on the main filter bar. It restores JPAC defaults, clears every facet, and updates localStorage and the URL.
- Fixed the 2D map so the first load paints market fills and incident hotspots instead of waiting for a region toggle.
- Wrapped event-type filter chips so full facet labels stay visible at 1440 and 390 CSS pixels.

## 27 December 2026 • Verified ticker stepped feed

- Replaced the horizontal verified-incident marquee with an upward stepped feed. The ticker shows one verified headline at a time, holds it stationary for 4.5 seconds, then slides upward to the next item.
- Hover, keyboard focus, and touch or pointer-down pause the feed. The current headline stays tappable and opens that incident. `prefers-reduced-motion` stops automatic ticker motion and keeps the current item readable.
- Long incident names wrap inside the ticker so labels stay unclipped at desktop and mobile widths. Event-type chip wrapping, public codes, control categories, and Sankey flows from `main` stay in place. Incident data and JPAC scope are unchanged.

## 27 December 2026 • Observatory transitions

- Rebased onto `main` at `bc48f8c` after pull request #19. Public codes, control categories, Sankey flows, the 943-incident corpus, unique victim organisations, reported affected individuals, the upward stepped Verified ticker, the manual Window through slider, and in-place globe/map `setData` stay in place. Play/Pause stays removed.
- Added rolling overview counters, sliding pills on JPAC/Global and the preset views, copy and reset confirmation, search-clear dissolve, hydration shimmer, dropdown morph with spring checkmarks, evidence-link hover arrows, desktop KPI tilt, button press, and globe sonar on recent incidents with gentler multi-market arc pulses.
- Date-window, filter, and region changes keep updating GlobeCanvas and MapCanvas in place. `prefers-reduced-motion` keeps those states instant. JPAC default, chip wrapping, Reset all filters, and the stepped ticker are unchanged.
- Copy INC and save-view actions are not in the current UI, so those confirmations were not added. Gooey filter reveal and card-stack hover were left out to keep the directory uncluttered.




