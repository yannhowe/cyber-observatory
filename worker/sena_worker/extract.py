"""Deterministic stub extractor. Model output is untrusted and never writes."""

from __future__ import annotations

FIXTURE_FACTS = {
    "https://news.example.org/sg/harbourline-en": {
        "incident_key": "harbourline-retail-2026",
        "org": "Harbourline Retail",
        "markets": ["SG", "MY"],
        "status": "confirmed",
        "language": "en",
        "initial_access": "T1566",
        "mode": "observed",
        "syndication_family": "harbourline-notice",
        "source_role": "origin",
    },
    "https://news.example.org/my/harbourline-ms": {
        "incident_key": "harbourline-retail-2026",
        "org": "Harbourline Retail",
        "markets": ["SG", "MY"],
        "status": "confirmed",
        "language": "ms",
        "initial_access": "T1566",
        "mode": "observed",
        "syndication_family": "harbourline-my",
        "source_role": "independent",
    },
    "https://news.example.org/wire/harbourline-copy": {
        "incident_key": "harbourline-retail-2026",
        "org": "Harbourline Retail",
        "markets": ["SG", "MY"],
        "status": "reported",
        "language": "en",
        "initial_access": "T1566",
        "mode": "observed",
        "syndication_family": "harbourline-notice",
        "source_role": "syndicated",
    },
}


def extract_stub(url: str, title: str) -> dict | None:
    if url in FIXTURE_FACTS:
        fact = dict(FIXTURE_FACTS[url])
        fact["title"] = title
        return fact
    return None


def validate_model_output(payload: dict) -> dict:
    if not isinstance(payload, dict):
        raise ValueError("model output must be an object")
    citation = str(payload.get("citation", ""))
    if citation and not citation.startswith("https://example.org/"):
        raise ValueError("fabricated or unapproved citation")
    if payload.get("publish") is True:
        raise ValueError("models cannot publish")
    return payload
