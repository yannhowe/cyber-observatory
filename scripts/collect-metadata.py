#!/usr/bin/env python3
"""Collect metadata from the official feeds and news sources Yann approved.

Stores canonical URL, title, language, published time, content hash and source
role in metadata_queue. Does not store article text, bulletin descriptions or
feed bodies, does not publish records, and does not collect from partial or
unavailable sources.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import sys
from datetime import datetime
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse

import psycopg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "worker"))
sys.path.insert(0, os.path.join(ROOT, "scripts"))

from check_sources_loader import load_checker
from sena_worker.parse import ParseError, parse_feed

# Official feeds, Tier-1 local news, discovery feeds and owner-approved sources.
# Collection still requires a healthy health-check row.
APPROVED = {
    "SingCERT",
    "CNA",
    "PDPC",
    "Malay Mail",
    "MyCERT",
    "CyberSecurity Malaysia",
    "ANTARA",
    "NPC Philippines",
    "GMA SciTech",
    "Philstar",
    "Rappler",
    "VnExpress",
    "Tuoi Tre News",
    "TWCERT/CC",
    "TWCERT/CC TVN",
    "HKCERT",
    "GovCERT.HK",
    "KrCERT/CC",
    "PIPC",
    "JPCERT/CC",
    "JVN",
    "IPA",
    "NCO Japan",
    "AusCERT",
    "ACSC",
    "NZ Privacy Commissioner",
    "NCSC",
    "RNZ",
    "CamCERT",
    "Phnom Penh Post",
    "Cambodia Daily",
    "RansomLook",
    "DataBreaches.net",
    "BleepingComputer",
    "The Record",
    "DataBreachToday Asia",
}
SKIP_HTML = re.compile(r"login|log-in|signin|sign-in|member|portal\.|complaint|report-incident|/form/", re.I)
MAX_ITEMS = 40
REPORT = os.path.join(ROOT, "sources", "metadata-collection.json")


class LinkParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[tuple[str, str]] = []
        self._href = ""
        self._text: list[str] = []
        self._capture = False

    def handle_starttag(self, tag, attrs):
        if tag.lower() != "a":
            return
        href = dict(attrs).get("href") or ""
        self._href = href
        self._text = []
        self._capture = True

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self._capture:
            title = " ".join(self._text).strip()
            if self._href and title:
                self.links.append((self._href, title[:300]))
            self._capture = False

    def handle_data(self, data):
        if self._capture:
            self._text.append(data.strip())


def metadata_hash(url: str, title: str, published: str) -> str:
    return hashlib.sha256(f"{url}\n{title}\n{published}".encode()).hexdigest()


def parse_published(value: str):
    if not value:
        return None
    try:
        return parsedate_to_datetime(value)
    except (TypeError, ValueError, IndexError):
        pass
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def html_items(base: str, payload: bytes, language: str) -> list[dict]:
    parser = LinkParser()
    parser.feed(payload.decode("utf-8", errors="replace"))
    items = []
    seen = set()
    host = urlparse(base).hostname
    for href, title in parser.links:
        url = urljoin(base, href)
        parsed = urlparse(url)
        if parsed.scheme != "https" or not parsed.hostname:
            continue
        if parsed.hostname != host and not parsed.hostname.endswith("." + host.split(".", 1)[-1]):
            continue
        if url in seen or len(title) < 8:
            continue
        if SKIP_HTML.search(url) or SKIP_HTML.search(title):
            continue
        seen.add(url)
        items.append({"url": url, "title": title, "language": language, "published": ""})
        if len(items) >= MAX_ITEMS:
            break
    return items


def main() -> None:
    checker = load_checker()
    manifest = json.load(open(os.path.join(ROOT, "sources", "candidates.json"), encoding="utf-8"))
    health = {row["publisher"]: row for row in json.load(open(os.path.join(ROOT, "sources", "health-check.json"), encoding="utf-8"))["results"]}
    summary = []
    conn = psycopg.connect(os.environ.get("DATABASE_URL", "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena"))
    with conn.cursor() as cur:
        for publisher, recorded in health.items():
            cur.execute(
                "UPDATE sources SET health = %s WHERE publisher = %s AND is_demo = false",
                (recorded["health"], publisher),
            )
        conn.commit()
        for candidate in manifest["candidates"]:
            recorded = health.get(candidate["publisher"])
            if candidate["publisher"] not in APPROVED:
                continue
            if not recorded or recorded.get("health") != "healthy":
                summary.append({"publisher": candidate["publisher"], "collected": 0, "failure": "source is not healthy"})
                continue
            hosts = set(candidate["hosts"])
            robots = checker.robots_result(candidate["endpoint"], hosts)
            if robots.get("result") == "disallowed":
                summary.append({"publisher": candidate["publisher"], "collected": 0, "failure": "robots disallow", "robots": robots.get("result")})
                continue
            cur.execute("SELECT id, language FROM sources WHERE feed_url = %s AND is_demo = false", (candidate["endpoint"],))
            source = cur.fetchone()
            if not source:
                summary.append({"publisher": candidate["publisher"], "collected": 0, "failure": "source row missing"})
                continue
            source_id, language = source
            endpoints = [candidate["endpoint"], *(candidate.get("extra_endpoints") or [])]
            items = []
            failure = None
            fetched = {"ok": False, "status": None, "url": candidate["endpoint"]}
            for endpoint in endpoints:
                fetched = checker.fetch(endpoint, hosts)
                if not fetched.get("ok"):
                    failure = fetched.get("error") or "fetch failed"
                    continue
                payload = fetched.get("payload") or b""
                try:
                    if candidate["method"] in {"rss", "atom", "json"}:
                        parsed_items = parse_feed(candidate["method"], payload)
                        limit = 400 if candidate["method"] == "json" else MAX_ITEMS
                        for item in parsed_items[:limit]:
                            url = item.get("url") or ""
                            if url.startswith("/"):
                                url = "https://www.ransomlook.io" + url
                            items.append({
                                "url": url,
                                "title": (item.get("title") or "")[:300],
                                "language": item.get("language") if item.get("language") not in {None, "", "und"} else language,
                                "published": item.get("published") or "",
                                "misp_uuid": item.get("misp_uuid") or "",
                            })
                    else:
                        items.extend(html_items(fetched.get("url") or endpoint, payload, language))
                    failure = None
                except (ParseError, ValueError) as exc:
                    failure = type(exc).__name__
            if not items and failure:
                cur.execute(
                    "INSERT INTO fetch_runs (source_id, finished_at, http_status, outcome, error_class) VALUES (%s, now(), %s, 'failed', %s)",
                    (source_id, fetched.get("status"), failure),
                )
                cur.execute(
                    "UPDATE sources SET approval = 'approved', rights = 'metadata-only', health = 'unavailable', last_success_at = last_success_at WHERE id = %s",
                    (source_id,),
                )
                summary.append({"publisher": candidate["publisher"], "collected": 0, "failure": failure, "http_status": fetched.get("status")})
                conn.commit()
                continue
            if candidate["role"] in {"cert", "regulator"}:
                role = "advisory"
            elif candidate.get("tier") == "claimed":
                role = "claim"
            else:
                role = "report"
            collected = 0
            seen_keys = set()
            for item in items:
                url = item["url"]
                if not item["title"]:
                    continue
                if not url.startswith("https://"):
                    uuid = item.get("misp_uuid") or ""
                    if candidate["publisher"] == "RansomLook" and uuid:
                        url = f"https://www.ransomlook.io/?misp_uuid={uuid}"
                    else:
                        continue
                key = item.get("misp_uuid") or url
                if key in seen_keys:
                    continue
                seen_keys.add(key)
                digest = metadata_hash(url, item["title"], item["published"])
                cur.execute(
                    """
                    INSERT INTO metadata_queue (
                      source_id, canonical_url, title, language, published_at, content_hash, source_role, review_state
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,'queued')
                    ON CONFLICT (canonical_url, content_hash) DO NOTHING
                    """,
                    (source_id, url, item["title"], item["language"] or language, parse_published(item["published"]), digest, role),
                )
                collected += cur.rowcount
            cur.execute(
                "INSERT INTO fetch_runs (source_id, finished_at, http_status, outcome, error_class) VALUES (%s, now(), %s, %s, %s)",
                (source_id, fetched.get("status"), "metadata" if not failure else "failed", failure),
            )
            cur.execute(
                """
                UPDATE sources
                SET approval = 'approved', rights = 'metadata-only', health = 'healthy', last_success_at = now()
                WHERE id = %s
                """,
                (source_id,),
            )
            summary.append({
                "publisher": candidate["publisher"],
                "collected": collected,
                "seen": len(items),
                "failure": failure,
                "http_status": fetched.get("status"),
                "robots": robots.get("result"),
            })
            print(candidate["publisher"], collected, failure or "ok")
            conn.commit()
        # Restore recorded health for sources that were not part of this collection.
        for publisher, recorded in health.items():
            if publisher in APPROVED:
                continue
            cur.execute(
                "UPDATE sources SET health = %s, approval = %s WHERE publisher = %s AND is_demo = false",
                (recorded["health"], recorded["approval"], publisher),
            )
        conn.commit()
    conn.close()
    report = {"collection": "metadata-only", "published": False, "sources": summary}
    with open(REPORT, "w", encoding="utf-8") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")


if __name__ == "__main__":
    main()
