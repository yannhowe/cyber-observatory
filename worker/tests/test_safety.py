from pathlib import Path

import pytest

from sena_worker.extract import validate_model_output
from sena_worker.parse import ParseError, parse_feed
from sena_worker.safety import UnsafeDestination, assert_safe_url

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"


def test_parse_multilingual_fixtures():
    atom = parse_feed("atom", (FIXTURES / "harbourline-en.atom.xml").read_bytes())
    rss = parse_feed("rss", (FIXTURES / "harbourline-ms.rss.xml").read_bytes())
    js = parse_feed("json", (FIXTURES / "my-cert.json").read_bytes())
    html = parse_feed("html", (FIXTURES / "id-page.html").read_bytes())
    km = parse_feed("atom", (FIXTURES / "kh-note.atom.xml").read_bytes())
    rss1 = parse_feed("rss", (FIXTURES / "jpcert-rss1.rdf").read_bytes())
    assert atom[0]["url"].startswith("https://news.example.org/")
    assert "Harbourline" in rss[0]["title"]
    assert js[0]["language"] == "ms"
    assert html[0]["url"].endswith("garuda-note")
    assert km[0]["language"] == "km"
    assert rss1[0]["published"] == "2026-03-12T10:00:00+09:00"
    assert rss1[0]["url"].endswith("harbourline-note")


def test_malformed_and_xxe_do_not_execute():
    with pytest.raises(ParseError):
        parse_feed("rss", (FIXTURES / "malformed.xml").read_bytes())
    with pytest.raises(Exception):
        parse_feed("rss", (FIXTURES / "xxe.xml").read_bytes())


def test_private_redirect_blocked():
    with pytest.raises(UnsafeDestination):
        assert_safe_url("http://127.0.0.1/secret", {"example.org"})
    with pytest.raises(UnsafeDestination):
        assert_safe_url("file:///etc/passwd")


def test_fabricated_citation_rejected():
    with pytest.raises(ValueError):
        validate_model_output({"citation": "https://evil.example/x"})
    with pytest.raises(ValueError):
        validate_model_output({"publish": True, "citation": "https://example.org/ok"})
