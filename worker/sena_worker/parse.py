from __future__ import annotations

import hashlib
import json
from defusedxml import ElementTree as ET


MAX_BYTES = 2_500_000


class ParseError(ValueError):
    pass


def content_hash(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def parse_feed(method: str, payload: bytes) -> list[dict]:
    if len(payload) > MAX_BYTES:
        raise ParseError("response too large")
    if method in {"rss", "atom", "html"}:
        return _parse_xml_or_html(method, payload)
    if method == "json":
        return _parse_json(payload)
    raise ParseError("unsupported method")


def _parse_json(payload: bytes) -> list[dict]:
    data = json.loads(payload.decode("utf-8"))
    items = data["items"] if isinstance(data, dict) and "items" in data else data
    if not isinstance(items, list):
        raise ParseError("json feed is not a list")
    out = []
    for item in items:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or item.get("post_title") or "")[:300]
        url = str(item.get("url") or item.get("link") or "")
        published = str(item.get("published") or item.get("discovered") or "")
        group = str(item.get("group_name") or "")
        misp_uuid = str(item.get("misp_uuid") or "")
        if group and title:
            title = f"{group}: {title}"[:300]
        out.append(
            {
                "title": title,
                "url": url,
                "language": str(item.get("language", "und")),
                "published": published,
                "summary": "",
                "group_name": group,
                "misp_uuid": misp_uuid,
            }
        )
    return out


def _parse_xml_or_html(method: str, payload: bytes) -> list[dict]:
    text = payload.decode("utf-8", errors="replace")
    if "<script" in text.lower() or "javascript:" in text.lower():
        # Retain metadata only; never execute.
        text = text
    if method == "html":
        return _parse_html(text)
    try:
        root = ET.fromstring(payload)
    except ET.ParseError as exc:
        raise ParseError("malformed xml") from exc
    items = []
    for node in root.iter():
        tag = node.tag.split("}")[-1].lower()
        if tag in {"item", "entry"}:
            title = _child(node, "title")
            link = _child(node, "link") or node.attrib.get("href", "")
            if not link:
                for child in node:
                    if child.tag.split("}")[-1].lower() == "link":
                        link = child.attrib.get("href") or (child.text or "")
            if not link:
                link = node.attrib.get("{http://www.w3.org/1999/02/22-rdf-syntax-ns#}about", "")
            items.append(
                {
                    "title": title[:300],
                    "url": link,
                    "language": root.attrib.get("{http://www.w3.org/XML/1998/namespace}lang", "und"),
                    "published": (
                        _child(node, "pubDate")
                        or _child(node, "updated")
                        or _child(node, "published")
                        or _child(node, "date")
                    ),
                    "summary": (_child(node, "description") or _child(node, "summary"))[:500],
                }
            )
    return items


def _child(node, name: str) -> str:
    for child in node:
        if child.tag.split("}")[-1].lower() == name.lower():
            return (child.text or "").strip()
    return ""


def _parse_html(text: str) -> list[dict]:
    items = []
    for line in text.splitlines():
        if "data-sena-item" in line and "href=" in line:
            href = line.split('href="', 1)[1].split('"', 1)[0]
            title = line.split(">", 1)[-1].split("<", 1)[0]
            items.append({"title": title[:300], "url": href, "language": "und", "published": "", "summary": title[:500]})
    return items
