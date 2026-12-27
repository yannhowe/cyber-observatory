#!/usr/bin/env python3
"""Health-check reviewed public source candidates.

Fetches robots.txt, the candidate endpoint and a terms page with the existing
safe-destination rules. Stores metadata only. Does not store article text,
does not execute scripts, and does not enable collection.
"""

from __future__ import annotations

import ipaddress
import json
import os
import re
import socket
import sys
from datetime import datetime
from html.parser import HTMLParser
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener
from zoneinfo import ZoneInfo

import psycopg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "worker"))

from sena_worker.safety import BLOCKED_HOSTS, UnsafeDestination

PROXY_NET = ipaddress.ip_network("198.18.0.0/15")


def assert_check_url(url: str, hosts: set[str]) -> str:
    """Allow reviewed hosts. Block private destinations, except this environment's DNS proxy range."""
    parsed = urlparse(url)
    if parsed.scheme not in {"https", "http"}:
        raise UnsafeDestination("unsafe scheme")
    host = (parsed.hostname or "").lower()
    if not host or host in BLOCKED_HOSTS or host.endswith(".internal"):
        raise UnsafeDestination("blocked host")
    if host not in hosts:
        raise UnsafeDestination("host not approved")
    try:
        ipaddress.ip_address(host)
        raise UnsafeDestination("literal address")
    except ValueError:
        pass
    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror as exc:
        raise UnsafeDestination("unresolvable host") from exc
    for info in infos:
        addr = ipaddress.ip_address(info[4][0])
        if addr in PROXY_NET:
            continue
        if addr.is_private or addr.is_loopback or addr.is_link_local or addr.is_multicast or addr.is_reserved or addr.is_unspecified:
            raise UnsafeDestination("private address")
    return url

MANIFEST = os.path.join(ROOT, "sources", "candidates.json")
REPORT = os.path.join(ROOT, "sources", "health-check.json")
UA = "SENA-observatory-health-check/1.0"
MAX_BYTES = 2_500_000
TIMEOUT = 20
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


OPENER = build_opener(NoRedirect)

DISALLOW_TERMS = re.compile(
    r"(may not|must not|shall not|will not|prohibited|forbidden).{0,80}(scrap|crawl|spider|harvest|robot|automated (access|collection|means|device))"
    r"|(scrap|crawl|automated (access|collection)|robot, spider).{0,60}(prohibited|not permitted|forbidden|without .{0,40}permission)",
    re.I,
)


class TitleParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._in_title = False
        self.title = ""

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "title":
            self._in_title = True

    def handle_endtag(self, tag):
        if tag.lower() == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title and len(self.title) < 160:
            self.title += data.strip()


def fetch(url: str, hosts: set[str]) -> dict:
    try:
        current = assert_check_url(url, hosts)
    except UnsafeDestination as exc:
        return {"ok": False, "status": None, "url": url, "error": str(exc), "payload": b""}
    for _ in range(4):
        request = Request(current, headers={"User-Agent": UA, "Accept": "*/*"})
        try:
            with OPENER.open(request, timeout=TIMEOUT) as response:
                status = response.status
                final = response.geturl()
                if urlparse(final).hostname and urlparse(final).hostname.lower() not in hosts:
                    raise UnsafeDestination("redirect left approved hosts")
                assert_check_url(final, hosts)
                payload = response.read(MAX_BYTES + 1)
                if len(payload) > MAX_BYTES:
                    return {"ok": False, "status": status, "url": final, "error": "response too large", "bytes": len(payload)}
                return {
                    "ok": 200 <= status < 400,
                    "status": status,
                    "url": final,
                    "content_type": response.headers.get("Content-Type", ""),
                    "bytes": len(payload),
                    "payload": payload,
                }
        except HTTPError as exc:
            location = exc.headers.get("Location") if exc.headers else None
            if exc.code in {301, 302, 303, 307, 308} and location:
                try:
                    current = assert_check_url(urljoin(current, location), hosts)
                except UnsafeDestination as redirect_error:
                    return {"ok": False, "status": exc.code, "url": current, "error": str(redirect_error), "payload": b""}
                continue
            return {"ok": False, "status": exc.code, "url": current, "error": f"HTTP {exc.code}", "payload": b""}
        except (URLError, TimeoutError, UnsafeDestination) as exc:
            return {"ok": False, "status": None, "url": current, "error": str(exc)[:200], "payload": b""}
    return {"ok": False, "status": None, "url": current, "error": "too many redirects", "payload": b""}


def robots_result(endpoint: str, hosts: set[str]) -> dict:
    parsed = urlparse(endpoint)
    robots_url = f"{parsed.scheme}://{parsed.hostname}/robots.txt"
    result = fetch(robots_url, hosts)
    if result.get("status") == 404:
        return {"result": "missing", "allowed": True, "status": 404, "url": robots_url}
    if not result.get("ok"):
        return {"result": "unavailable", "allowed": False, "status": result.get("status"), "url": robots_url, "error": result.get("error")}
    text = result.get("payload", b"").decode("utf-8", errors="replace")
    allowed = robots_allows(text, urlparse(endpoint).path or "/")
    return {
        "result": "allowed" if allowed else "disallowed",
        "allowed": allowed,
        "status": result.get("status"),
        "url": result.get("url") or robots_url,
    }


def robots_allows(text: str, path: str) -> bool:
    """Apply the most specific matching rule for User-agent * and our agent."""
    groups: list[tuple[list[str], list[tuple[str, str]]]] = []
    agents: list[str] = []
    rules: list[tuple[str, str]] = []
    for raw in text.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line or ":" not in line:
            continue
        key, value = line.split(":", 1)
        key = key.strip().lower()
        value = value.strip()
        if key == "user-agent":
            if rules and agents:
                groups.append((agents, rules))
                agents, rules = [], []
            agents.append(value.lower())
        elif key in {"allow", "disallow"} and agents:
            rules.append((key, value))
    if agents:
        groups.append((agents, rules))
    applicable = []
    for agents, rules in groups:
        if any(agent == "*" or "sena-observatory" in agent for agent in agents):
            applicable.extend(rules)
    matched = ("allow", "")
    for kind, prefix in applicable:
        if prefix == "":
            continue
        if path.startswith(prefix) and len(prefix) >= len(matched[1]):
            matched = (kind, prefix)
    return matched[0] != "disallow"


def page_title(payload: bytes, content_type: str) -> str:
    if "html" not in content_type.lower() and not payload.lstrip().startswith(b"<"):
        return ""
    parser = TitleParser()
    parser.feed(payload.decode("utf-8", errors="replace")[:20000])
    return parser.title[:160]


def terms_note(payload: bytes) -> tuple[str, bool]:
    text = re.sub(r"\s+", " ", payload.decode("utf-8", errors="replace"))
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    blocked = bool(DISALLOW_TERMS.search(text))
    snippet = ""
    for marker in ("copyright", "licence", "license", "terms of use", "terms & conditions", "terms and conditions", "user agreement", "all rights reserved", "hak cipta", "ketentuan penggunaan", "著作権", "著作權", "版権", "자유に", "利用条件"):
        index = text.lower().find(marker)
        if index >= 0:
            snippet = text[index:index + 180]
            break
    if not snippet:
        snippet = "Terms page fetched. No short licence sentence was extracted."
    return snippet[:180], blocked


def classify(candidate: dict, robots: dict, endpoint: dict, terms: dict, note: str, blocked: bool) -> tuple[str, str, str]:
    if robots.get("result") == "disallowed":
        return "unavailable", "unavailable", "Robots policy disallows this path. The endpoint was not fetched and collection was not enabled."
    if not endpoint.get("fetched"):
        return "unavailable", "pending", "Endpoint was not fetched. Collection was not enabled."
    if not endpoint.get("ok"):
        return "unavailable", "pending", endpoint.get("error") or "Endpoint unavailable."
    owner_approved = bool(candidate.get("owner_approved"))
    personal_use = candidate.get("reuse") == "personal-non-commercial"
    if blocked and not (owner_approved or personal_use):
        return "partial", "pending", "Endpoint was checked, but terms appear to restrict collection or redistribution. Collection was not enabled."
    licence_seen = terms.get("ok") and not note.startswith("Terms page fetched. No short licence") and any(
        marker in note.lower()
        for marker in ("copyright", "licence", "license", "terms of use", "terms & conditions", "terms and conditions", "user agreement", "all rights reserved", "hak cipta", "ketentuan penggunaan", "著作権", "著作權", "版権", "이용조건")
    )
    robots_clear = robots.get("result") in {"allowed", "missing"}
    if owner_approved and robots_clear:
        approval = "approved"
        if personal_use:
            return "healthy", approval, "Endpoint available. Owner approved personal non-commercial metadata collection."
        return "healthy", approval, "Endpoint available. Owner approved metadata collection after the health check."
    if terms.get("ok") and licence_seen and robots_clear:
        return "healthy", "pending", "Endpoint available and terms were readable. Collection stays disabled pending owner approval."
    if not robots_clear:
        return "partial", "pending", "Endpoint status was recorded separately. Robots.txt could not be read, so collection stays disabled."
    if not terms.get("ok"):
        return "partial", "pending", "Endpoint available, but no public terms page was readable. Collection stays disabled."
    return "partial", "pending", "Endpoint available, but terms or licence evidence is incomplete. Collection stays disabled."


def main() -> None:
    manifest = json.load(open(MANIFEST, encoding="utf-8"))
    checked_at = datetime.now(ZoneInfo("Asia/Singapore")).isoformat(timespec="seconds")
    rows = []
    conn = psycopg.connect(os.environ.get("DATABASE_URL", "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena"))
    with conn.cursor() as cur:
        for candidate in manifest["candidates"]:
            hosts = set(candidate["hosts"])
            robots = robots_result(candidate["endpoint"], hosts)
            parsed = urlparse(candidate["endpoint"])
            homepage_url = candidate.get("homepage_url") or f"{parsed.scheme}://{parsed.hostname}/"
            homepage = {"ok": False, "status": None}
            endpoint = {"ok": False, "fetched": False, "status": None, "error": "not fetched because robots disallowed the path", "payload": b"", "content_type": ""}
            terms = {"ok": False, "status": None, "payload": b""}
            note = "Terms page was not fetched."
            blocked = False
            if robots.get("result") != "disallowed":
                homepage = fetch(homepage_url, hosts)
                endpoint = fetch(candidate["endpoint"], hosts)
                endpoint["fetched"] = True
                terms = fetch(candidate["terms_url"], hosts)
                if terms.get("ok"):
                    note, blocked = terms_note(terms.get("payload", b""))
                else:
                    note = "No public terms page was readable. " + (terms.get("error") or "Terms page unavailable.")
            health, approval, reason = classify(candidate, robots, endpoint, terms, note, blocked)
            record = {
                "market": candidate["market"],
                "role": candidate["role"],
                "publisher": candidate["publisher"],
                "endpoint": candidate["endpoint"],
                "ownership": candidate["owner"],
                "terms_or_licence": note,
                "language": candidate["language"],
                "rights": "collection-not-enabled",
                "attribution": candidate["attribution"],
                "robots": robots.get("result"),
                "robots_status": robots.get("status"),
                "robots_error": robots.get("error"),
                "homepage_url": homepage_url,
                "homepage_status": homepage.get("status"),
                "http_status": endpoint.get("status"),
                "endpoint_fetched": bool(endpoint.get("fetched")),
                "available": bool(endpoint.get("ok")),
                "health": health,
                "approval": approval,
                "reason": reason,
                "final_url": endpoint.get("url"),
                "checked_at": checked_at,
            }
            rows.append(record)
            host = urlparse(candidate["endpoint"]).hostname
            cur.execute(
                """
                INSERT INTO sources (
                  publisher, canonical_domain, feed_url, method, language, rights, approval, health, notes, is_demo, last_success_at
                ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,false, CASE WHEN %s THEN now() ELSE NULL END)
                ON CONFLICT (canonical_domain, feed_url) DO UPDATE SET
                  publisher = EXCLUDED.publisher,
                  rights = EXCLUDED.rights,
                  approval = EXCLUDED.approval,
                  health = EXCLUDED.health,
                  notes = EXCLUDED.notes,
                  last_success_at = EXCLUDED.last_success_at
                RETURNING id
                """,
                (
                    candidate["publisher"],
                    host,
                    candidate["endpoint"],
                    candidate["method"],
                    candidate["language"],
                    "metadata-check-only",
                    approval,
                    health,
                    json.dumps({k: record[k] for k in record if k != "checked_at"}, ensure_ascii=False)[:1500],
                    bool(endpoint.get("ok")),
                ),
            )
            source_id = cur.fetchone()[0]
            markets = ["SG", "MY", "TH", "ID", "PH", "VN", "TW", "HK", "KR", "JP", "AU", "NZ", "KH"] if candidate.get("role") in {"aggregator"} or candidate.get("tier") in {"discovery", "claimed"} else [candidate["market"]]
            for market in markets:
                cur.execute(
                    "INSERT INTO source_markets (source_id, market) VALUES (%s,%s) ON CONFLICT DO NOTHING",
                    (source_id, market),
                )
            cur.execute(
                """
                INSERT INTO fetch_runs (source_id, finished_at, http_status, outcome, error_class)
                VALUES (%s, now(), %s, %s, %s)
                """,
                (source_id, endpoint.get("status"), health, None if endpoint.get("ok") else (endpoint.get("error") or robots.get("result"))),
            )
            print(candidate["market"], candidate["role"], health, endpoint.get("status"), robots.get("result"))
        urls = [candidate["endpoint"] for candidate in manifest["candidates"]]
        cur.execute(
            """
            DELETE FROM fetch_runs WHERE source_id IN (
              SELECT id FROM sources WHERE is_demo = false AND feed_url <> ALL(%s)
            )
            """,
            (urls,),
        )
        cur.execute(
            """
            DELETE FROM source_markets WHERE source_id IN (
              SELECT id FROM sources WHERE is_demo = false AND feed_url <> ALL(%s)
            )
            """,
            (urls,),
        )
        cur.execute(
            """
            DELETE FROM sources
            WHERE is_demo = false
              AND feed_url <> ALL(%s)
              AND id NOT IN (SELECT source_id FROM metadata_queue)
              AND id NOT IN (SELECT source_id FROM articles)
            """,
            (urls,),
        )
        conn.commit()
    conn.close()
    report = {
        "checked_at": checked_at,
        "collection_enabled": False,
        "article_text_stored": False,
        "results": rows,
    }
    with open(REPORT, "w", encoding="utf-8") as handle:
        json.dump(report, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


if __name__ == "__main__":
    main()
