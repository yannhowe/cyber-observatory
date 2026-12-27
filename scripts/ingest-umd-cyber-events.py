#!/usr/bin/env python3
"""Ingest a reviewed UMD Cyber Events Database slice into real-incidents.sql.

Reads the public UMD workbook, keeps 2024–November 2026 rows for the 13
observatory markets, and adds a notable global subset so the globe can plot
events outside SENA/APAC. Fields stay empty when UMD does not provide them.
Existing real-incidents.sql rows are left in place and used for deduplication.
"""

from __future__ import annotations

import argparse
import json
import re
import uuid
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
SQL_PATH = ROOT / "apps/web/data/real-incidents.sql"
SLICE_PATH = ROOT / "sources/umd-cyber-events-2024-2026-slice.json"
TAXONOMY_MAPS = json.loads((ROOT / "apps/observatory/scripts/taxonomy-maps.json").read_text())
SMALL_WORDS = {"of", "and", "the", "for", "in", "on", "to"}
DEFAULT_XLSX = Path("/tmp/umd-ced/Cyber-Events-Database.xlsx")
WORKBOOK_URL = (
    "https://gotech.umd.edu/sites/default/files/2026-12/"
    "Cyber%20Events%20Database%20-%202014-November2026.xlsx"
)

BEGIN_MARK = "-- BEGIN UMD CYBER EVENTS DATABASE SLICE"
END_MARK = "-- END UMD CYBER EVENTS DATABASE SLICE"
UMD_SOURCE_ID = "f2000000-0000-4000-8000-000000000001"
NS = uuid.UUID("6ba7b811-9dad-11d1-80b4-00c04fd430c8")

SENA_ISO3 = {
    "PHL": "PH",
    "VNM": "VN",
    "KHM": "KH",
    "IDN": "ID",
    "MYS": "MY",
    "THA": "TH",
    "SGP": "SG",
    "TWN": "TW",
    "HKG": "HK",
    "KOR": "KR",
    "JPN": "JP",
    "AUS": "AU",
    "NZL": "NZ",
}

ISO3_TO_ISO2 = {
    **SENA_ISO3,
    "AFG": "AF",
    "AGO": "AO",
    "ALB": "AL",
    "AND": "AD",
    "ARE": "AE",
    "ARG": "AR",
    "ARM": "AM",
    "ASM": "AS",
    "AUT": "AT",
    "AZE": "AZ",
    "BEL": "BE",
    "BES": "BQ",
    "BGD": "BD",
    "BGR": "BG",
    "BHR": "BH",
    "BHS": "BS",
    "BIH": "BA",
    "BLR": "BY",
    "BLZ": "BZ",
    "BMU": "BM",
    "BOL": "BO",
    "BRA": "BR",
    "BRB": "BB",
    "BWA": "BW",
    "CAN": "CA",
    "CHE": "CH",
    "CHL": "CL",
    "CHN": "CN",
    "CIV": "CI",
    "COD": "CD",
    "COL": "CO",
    "CPV": "CV",
    "CRI": "CR",
    "CUB": "CU",
    "CUW": "CW",
    "CYM": "KY",
    "CYP": "CY",
    "CZE": "CZ",
    "DEU": "DE",
    "DJI": "DJ",
    "DNK": "DK",
    "DOM": "DO",
    "DZA": "DZ",
    "ECU": "EC",
    "EGY": "EG",
    "ESP": "ES",
    "EST": "EE",
    "ETH": "ET",
    "FIN": "FI",
    "FJI": "FJ",
    "FRA": "FR",
    "GAB": "GA",
    "GBR": "GB",
    "GEO": "GE",
    "GGY": "GG",
    "GHA": "GH",
    "GIB": "GI",
    "GLP": "GP",
    "GRC": "GR",
    "GRL": "GL",
    "GTM": "GT",
    "GUF": "GF",
    "GUM": "GU",
    "HRV": "HR",
    "HUN": "HU",
    "IMN": "IM",
    "IND": "IN",
    "IRL": "IE",
    "IRN": "IR",
    "IRQ": "IQ",
    "ISL": "IS",
    "ISR": "IL",
    "ITA": "IT",
    "JAM": "JM",
    "JOR": "JO",
    "KAZ": "KZ",
    "KEN": "KE",
    "KGZ": "KG",
    "KIR": "KI",
    "KWT": "KW",
    "LAO": "LA",
    "LBN": "LB",
    "LBR": "LR",
    "LBY": "LY",
    "LIE": "LI",
    "LKA": "LK",
    "LSO": "LS",
    "LTU": "LT",
    "LUX": "LU",
    "LVA": "LV",
    "MAC": "MO",
    "MAR": "MA",
    "MCO": "MC",
    "MDA": "MD",
    "MDV": "MV",
    "MEX": "MX",
    "MKD": "MK",
    "MLI": "ML",
    "MLT": "MT",
    "MMR": "MM",
    "MNE": "ME",
    "MNG": "MN",
    "MWI": "MW",
    "NAM": "NA",
    "NER": "NE",
    "NGA": "NG",
    "NIC": "NI",
    "NLD": "NL",
    "NOR": "NO",
    "NPL": "NP",
    "NRU": "NR",
    "OMN": "OM",
    "PAK": "PK",
    "PAN": "PA",
    "PER": "PE",
    "PLW": "PW",
    "PNG": "PG",
    "POL": "PL",
    "PRI": "PR",
    "PRK": "KP",
    "PRT": "PT",
    "PRY": "PY",
    "PSE": "PS",
    "QAT": "QA",
    "ROU": "RO",
    "RUS": "RU",
    "RWA": "RW",
    "SAU": "SA",
    "SDN": "SD",
    "SEN": "SN",
    "SLE": "SL",
    "SLV": "SV",
    "SOM": "SO",
    "SRB": "RS",
    "SVK": "SK",
    "SVN": "SI",
    "SWE": "SE",
    "SXM": "SX",
    "SYC": "SC",
    "SYR": "SY",
    "TGO": "TG",
    "TJK": "TJ",
    "TKM": "TM",
    "TON": "TO",
    "TTO": "TT",
    "TUN": "TN",
    "TUR": "TR",
    "TZA": "TZ",
    "UGA": "UG",
    "UKR": "UA",
    "URY": "UY",
    "USA": "US",
    "UZB": "UZ",
    "VAT": "VA",
    "VCT": "VC",
    "VEN": "VE",
    "VUT": "VU",
    "YEM": "YE",
    "ZAF": "ZA",
    "ZMB": "ZM",
    "ZWE": "ZW",
}

COUNTRY_NAMES = {
    "AF": "Afghanistan",
    "AL": "Albania",
    "DZ": "Algeria",
    "AS": "American Samoa",
    "AD": "Andorra",
    "AO": "Angola",
    "AR": "Argentina",
    "AM": "Armenia",
    "AU": "Australia",
    "AT": "Austria",
    "AZ": "Azerbaijan",
    "BS": "Bahamas",
    "BH": "Bahrain",
    "BD": "Bangladesh",
    "BB": "Barbados",
    "BY": "Belarus",
    "BE": "Belgium",
    "BZ": "Belize",
    "BM": "Bermuda",
    "BO": "Bolivia",
    "BQ": "Bonaire, Sint Eustatius and Saba",
    "BA": "Bosnia and Herzegovina",
    "BW": "Botswana",
    "BR": "Brazil",
    "BG": "Bulgaria",
    "KH": "Cambodia",
    "CA": "Canada",
    "CV": "Cabo Verde",
    "KY": "Cayman Islands",
    "CL": "Chile",
    "CN": "China",
    "CO": "Colombia",
    "CR": "Costa Rica",
    "HR": "Croatia",
    "CU": "Cuba",
    "CW": "Curaçao",
    "CY": "Cyprus",
    "CZ": "Czechia",
    "CD": "Democratic Republic of the Congo",
    "DK": "Denmark",
    "DJ": "Djibouti",
    "DO": "Dominican Republic",
    "EC": "Ecuador",
    "EG": "Egypt",
    "SV": "El Salvador",
    "EE": "Estonia",
    "ET": "Ethiopia",
    "FJ": "Fiji",
    "FI": "Finland",
    "FR": "France",
    "GF": "French Guiana",
    "GA": "Gabon",
    "GE": "Georgia",
    "DE": "Germany",
    "GH": "Ghana",
    "GI": "Gibraltar",
    "GR": "Greece",
    "GL": "Greenland",
    "GP": "Guadeloupe",
    "GU": "Guam",
    "GT": "Guatemala",
    "GG": "Guernsey",
    "VA": "Holy See",
    "HK": "Hong Kong",
    "HU": "Hungary",
    "IS": "Iceland",
    "IN": "India",
    "ID": "Indonesia",
    "IR": "Iran",
    "IQ": "Iraq",
    "IE": "Ireland",
    "IM": "Isle of Man",
    "IL": "Israel",
    "IT": "Italy",
    "CI": "Ivory Coast",
    "JM": "Jamaica",
    "JP": "Japan",
    "JO": "Jordan",
    "KZ": "Kazakhstan",
    "KE": "Kenya",
    "KI": "Kiribati",
    "KW": "Kuwait",
    "KG": "Kyrgyzstan",
    "LA": "Laos",
    "LV": "Latvia",
    "LB": "Lebanon",
    "LS": "Lesotho",
    "LR": "Liberia",
    "LY": "Libya",
    "LI": "Liechtenstein",
    "LT": "Lithuania",
    "LU": "Luxembourg",
    "MO": "Macau",
    "MG": "Madagascar",
    "MW": "Malawi",
    "MY": "Malaysia",
    "MV": "Maldives",
    "ML": "Mali",
    "MT": "Malta",
    "MX": "Mexico",
    "MD": "Moldova",
    "MC": "Monaco",
    "MN": "Mongolia",
    "ME": "Montenegro",
    "MA": "Morocco",
    "MM": "Myanmar",
    "NA": "Namibia",
    "NR": "Nauru",
    "NP": "Nepal",
    "NL": "Netherlands",
    "NZ": "New Zealand",
    "NI": "Nicaragua",
    "NE": "Niger",
    "NG": "Nigeria",
    "KP": "North Korea",
    "MK": "North Macedonia",
    "NO": "Norway",
    "OM": "Oman",
    "PK": "Pakistan",
    "PW": "Palau",
    "PS": "Palestine",
    "PA": "Panama",
    "PG": "Papua New Guinea",
    "PY": "Paraguay",
    "PE": "Peru",
    "PH": "Philippines",
    "PL": "Poland",
    "PT": "Portugal",
    "PR": "Puerto Rico",
    "QA": "Qatar",
    "RO": "Romania",
    "RU": "Russia",
    "RW": "Rwanda",
    "VC": "Saint Vincent and the Grenadines",
    "SA": "Saudi Arabia",
    "SN": "Senegal",
    "RS": "Serbia",
    "SC": "Seychelles",
    "SL": "Sierra Leone",
    "SG": "Singapore",
    "SX": "Sint Maarten",
    "SK": "Slovakia",
    "SI": "Slovenia",
    "SO": "Somalia",
    "ZA": "South Africa",
    "KR": "South Korea",
    "ES": "Spain",
    "LK": "Sri Lanka",
    "SD": "Sudan",
    "SE": "Sweden",
    "CH": "Switzerland",
    "SY": "Syria",
    "TW": "Taiwan",
    "TJ": "Tajikistan",
    "TZ": "Tanzania",
    "TH": "Thailand",
    "TG": "Togo",
    "TO": "Tonga",
    "TT": "Trinidad and Tobago",
    "TN": "Tunisia",
    "TR": "Turkey",
    "TM": "Turkmenistan",
    "UG": "Uganda",
    "UA": "Ukraine",
    "AE": "United Arab Emirates",
    "GB": "United Kingdom",
    "US": "United States",
    "UY": "Uruguay",
    "UZ": "Uzbekistan",
    "VU": "Vanuatu",
    "VE": "Venezuela",
    "VN": "Vietnam",
    "YE": "Yemen",
    "ZM": "Zambia",
    "ZW": "Zimbabwe",
}

TIMEZONES = {
    "SG": "Asia/Singapore",
    "MY": "Asia/Kuala_Lumpur",
    "TH": "Asia/Bangkok",
    "ID": "Asia/Jakarta",
    "PH": "Asia/Manila",
    "VN": "Asia/Ho_Chi_Minh",
    "TW": "Asia/Taipei",
    "HK": "Asia/Hong_Kong",
    "KR": "Asia/Seoul",
    "JP": "Asia/Tokyo",
    "AU": "Australia/Sydney",
    "NZ": "Pacific/Auckland",
    "KH": "Asia/Phnom_Penh",
    "US": "America/New_York",
    "GB": "Europe/London",
    "CN": "Asia/Shanghai",
    "IN": "Asia/Kolkata",
}

EMPTY_TOKENS = {"", "na", "n/a", "undetermined", "none", "null"}
LEAK_HOSTS = {"t.me", "telegram.me", "pastebin.com", "ghostbin.com"}
ORG_STOP = {
    "the",
    "of",
    "and",
    "ltd",
    "limited",
    "inc",
    "co",
    "group",
    "holdings",
    "company",
    "corporation",
    "plc",
    "llc",
}


def uid(kind: str, key: str) -> str:
    return str(uuid.uuid5(NS, f"umd-ced:{kind}:{key}"))


def sloppy_cp1252_bytes(text: str) -> bytes:
    encoded = bytearray()
    for char in text:
        try:
            encoded.extend(char.encode("cp1252"))
        except UnicodeEncodeError:
            code = ord(char)
            if code < 256:
                encoded.append(code)
            else:
                raise
    return bytes(encoded)


def repair_mojibake(text: str) -> str:
    """Undo repeated UTF-8 mis-decoding present in the UMD workbook."""
    current = text
    for _ in range(4):
        try:
            repaired = sloppy_cp1252_bytes(current).decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            break
        if repaired == current:
            break
        current = repaired
    return current


def clean(value) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    text = repair_mojibake(str(value).strip())
    return "" if text.lower() in EMPTY_TOKENS else text


def sql_str(value: str | None) -> str:
    if value is None or value == "":
        return "NULL"
    return "'" + value.replace("'", "''") + "'"


def sql_array(values: list[str]) -> str:
    if not values:
        return "ARRAY[]::text[]"
    return "ARRAY[" + ", ".join(sql_str(item) for item in values) + "]"


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:48] or "org"


def host_of(url: str) -> str:
    try:
        return (urlparse(url).hostname or "").lower().removeprefix("www.")
    except Exception:
        return ""


def is_leak_url(url: str) -> bool:
    host = host_of(url)
    return host in LEAK_HOSTS or host.endswith(".t.me")


def parse_day(value) -> str:
    text = clean(value)
    if not text:
        return ""
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    match = re.match(r"(\d{4}-\d{2}-\d{2})", text)
    return match.group(1) if match else ""


def fold_label(value: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[-_]+", " ", (value or "").strip())).strip().lower()


def fold_actor(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", (value or "").strip().lower())


def title_case_label(value: str) -> str:
    words = [word for word in fold_label(value).split(" ") if word]
    out = []
    for index, word in enumerate(words):
        if index > 0 and word in SMALL_WORDS:
            out.append(word)
        else:
            out.append(word[:1].upper() + word[1:])
    return " ".join(out)


def normalize_event_type(value: str) -> str:
    folded = fold_label(value)
    if not folded:
        return ""
    return TAXONOMY_MAPS["eventTypes"].get(folded) or title_case_label(value)


def normalize_sector(value: str) -> str:
    trimmed = re.sub(r"\s+", " ", (value or "").strip())
    if not trimmed:
        return ""
    folded = fold_label(trimmed)
    if folded in TAXONOMY_MAPS["sectors"]:
        return TAXONOMY_MAPS["sectors"][folded]
    if trimmed == trimmed.lower() or re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", trimmed):
        return title_case_label(trimmed)
    titled = title_case_label(trimmed)
    if fold_label(titled) == folded and titled != trimmed and re.search(r" Of | And | The ", trimmed):
        return titled
    return trimmed


ACTOR_PHRASE_REPLACEMENTS = (
    ("NullSec Philippines", "Nullsec Philippines"),
    ("HappyGoLuckyPH", "Happy Go Lucky PH"),
    ("BrainCipher", "Brain Cipher"),
    ("Bytetobreach", "ByteToBreach"),
    ("bytetobreach", "ByteToBreach"),
    ("DireWolf", "Direwolf"),
    ("Settra", "SETTRA"),
)


def normalize_actor(value: str) -> str:
    trimmed = re.sub(r"\s+", " ", (value or "").strip())
    if not trimmed:
        return ""
    exact = TAXONOMY_MAPS["actors"].get(fold_actor(trimmed)) or TAXONOMY_MAPS["actors"].get(fold_label(trimmed))
    if exact:
        return exact
    out = trimmed
    for source, target in ACTOR_PHRASE_REPLACEMENTS:
        out = out.replace(source, target)
    return out


def actor_names(raw: str) -> list[str]:
    if not raw:
        return []
    parts = [part.strip() for part in raw.split(";") if part.strip()]
    names = []
    for part in parts:
        label = normalize_actor(part)
        if label.lower() not in EMPTY_TOKENS and label not in names:
            names.append(label)
    return names


def event_types(event_type: str, subtype: str) -> list[str]:
    values = []
    for item in [event_type, *re.split(r"\s*[,;]\s*", subtype or "")]:
        for piece in re.split(r"\s*;\s*", item or ""):
            label = normalize_event_type(piece)
            if not label or label.lower() in EMPTY_TOKENS:
                continue
            if label not in values:
                values.append(label)
    return values


def industry_label(raw: str) -> str:
    if not raw or raw.lower() in EMPTY_TOKENS:
        return ""
    return normalize_sector(raw)


def norm_org(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", name.lower()).strip()


def org_tokens(name: str) -> set[str]:
    return {token for token in norm_org(name).split() if token and token not in ORG_STOP}


def orgs_match(left: str, right: str) -> bool:
    a, b = norm_org(left), norm_org(right)
    if not a or not b:
        return False
    if a == b or a in b or b in a:
        return True
    ta, tb = org_tokens(left), org_tokens(right)
    if not ta or not tb:
        return False
    return len(ta & tb) / min(len(ta), len(tb)) >= 0.8


def parse_existing(sql: str) -> dict:
    urls = set(re.findall(r"https?://[^'\s]+", sql))
    slugs = set(re.findall(r"'([a-z0-9][a-z0-9-]{2,})'", sql))
    orgs = []
    for org_block in re.finditer(
        r"INSERT INTO organisations \(id, slug, name, headquarters_market, sector, is_demo\) VALUES\n(.*?)(?:\nON CONFLICT|\nINSERT INTO|\Z)",
        sql,
        re.S,
    ):
        for match in re.finditer(
            r"\('([^']+)', '([^']+)', '((?:[^']|'')+)', (?:'([A-Z]{2})'|NULL)",
            org_block.group(1),
        ):
            orgs.append(
                {
                    "id": match.group(1),
                    "slug": match.group(2),
                    "name": match.group(3).replace("''", "'"),
                    "market": match.group(4) or "",
                }
            )
    incidents = []
    for match in re.finditer(
        r"\('([^']+)', '([^']+)', 1, 'published', '[^']+', '(\d{4}-\d{2}-\d{2})'",
        sql,
    ):
        incidents.append({"id": match.group(1), "slug": match.group(2), "date": match.group(3)})
    markets_by_incident = defaultdict(set)
    for match in re.finditer(
        r"\('([0-9a-f-]{36})', '([A-Z]{2})', true, false\)",
        sql,
    ):
        markets_by_incident[match.group(1)].add(match.group(2))
    org_by_incident = {}
    org_by_id = {org["id"]: org for org in orgs}
    for org_links in re.finditer(
        r"INSERT INTO incident_organisations \(incident_id, organisation_id\) VALUES\n(.*?)(?:\nON CONFLICT|\nINSERT INTO|\Z)",
        sql,
        re.S,
    ):
        for match in re.finditer(
            r"\('([0-9a-f-]{36})', '([0-9a-f-]{36})'\)",
            org_links.group(1),
        ):
            org = org_by_id.get(match.group(2))
            if org:
                org_by_incident[match.group(1)] = org
    existing = []
    for incident in incidents:
        org = org_by_incident.get(incident["id"], {})
        existing.append(
            {
                **incident,
                "org": org.get("name", ""),
                "markets": markets_by_incident.get(incident["id"], set()),
            }
        )
    return {"urls": urls, "slugs": slugs, "incidents": existing, "orgs": orgs}


def days_apart(left: str, right: str) -> int | None:
    try:
        return abs((date.fromisoformat(left) - date.fromisoformat(right)).days)
    except ValueError:
        return None


def is_duplicate(row: dict, existing: dict) -> str | None:
    url = row["source_url"].rstrip("/")
    for known in existing["urls"]:
        if known.rstrip("/") == url:
            return f"url:{url}"
    for incident in existing["incidents"]:
        if not orgs_match(row["organization"], incident["org"]):
            continue
        if incident["markets"] and row["market"] not in incident["markets"]:
            continue
        gap = days_apart(row["disclosed_on"], incident["date"])
        if gap is not None and gap <= 45:
            return f"org-date:{incident['slug']}"
    return None


def load_workbook(path: Path) -> list[dict]:
    try:
        import openpyxl
    except ImportError as exc:
        raise SystemExit("openpyxl is required to read the UMD workbook") from exc
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
    sheet = workbook[workbook.sheetnames[0]]
    rows = sheet.iter_rows(values_only=True)
    header = [str(cell).strip() if cell is not None else "" for cell in next(rows)]
    index = {name: i for i, name in enumerate(header)}
    required = [
        "slug",
        "event_date",
        "reported_date",
        "year",
        "actor",
        "organization",
        "industry",
        "event_type",
        "event_subtype",
        "description",
        "source_url",
        "country",
        "country_iso3",
    ]
    missing = [name for name in required if name not in index]
    if missing:
        raise SystemExit(f"UMD workbook missing columns: {missing}")
    records = []
    for raw in rows:
        year = raw[index["year"]]
        if year is None:
            continue
        try:
            year_n = int(year)
        except (TypeError, ValueError):
            continue
        if year_n < 2024 or year_n > 2026:
            continue
        iso3 = clean(raw[index["country_iso3"]]).upper()
        market = ISO3_TO_ISO2.get(iso3, "")
        event_date = parse_day(raw[index["event_date"]])
        reported = parse_day(raw[index["reported_date"]])
        url = clean(raw[index["source_url"]])
        org = clean(raw[index["organization"]])
        description = clean(raw[index["description"]])
        records.append(
            {
                "umd_slug": clean(raw[index["slug"]]),
                "event_date": event_date,
                "reported_date": reported,
                "disclosed_on": reported or event_date,
                "year": year_n,
                "actor": clean(raw[index["actor"]]),
                "actors": actor_names(clean(raw[index["actor"]])),
                "organization": org,
                "industry": industry_label(clean(raw[index["industry"]])),
                "event_type": clean(raw[index["event_type"]]),
                "event_subtype": clean(raw[index["event_subtype"]]),
                "event_types": event_types(
                    clean(raw[index["event_type"]]),
                    clean(raw[index["event_subtype"]]),
                ),
                "description": description,
                "source_url": url,
                "country": clean(raw[index["country"]]),
                "country_iso3": iso3,
                "market": market,
                "sena": iso3 in SENA_ISO3,
            }
        )
    return records


def usable(row: dict) -> bool:
    if not row["umd_slug"] or not row["organization"] or not row["source_url"]:
        return False
    if not row["market"] or not row["disclosed_on"] or not row["description"]:
        return False
    if not row["source_url"].startswith(("http://", "https://")):
        return False
    if is_leak_url(row["source_url"]):
        return False
    if "example.org" in row["source_url"].lower():
        return False
    description = row["description"].lower()
    if "no discrete victim outcome" in description or "not an event" in description:
        return False
    return True


def dedupe_umd_rows(rows: list[dict]) -> list[dict]:
    seen: set[str] = set()
    unique = []
    for row in rows:
        key = row["umd_slug"]
        if key in seen:
            continue
        seen.add(key)
        unique.append(row)
    return unique


def select_slice(records: list[dict]) -> tuple[list[dict], dict]:
    sena = dedupe_umd_rows([row for row in records if row["sena"] and usable(row)])
    global_rows = dedupe_umd_rows([row for row in records if not row["sena"] and usable(row)])
    by_country = defaultdict(list)
    for row in global_rows:
        by_country[row["market"]].append(row)
    notable = []
    for market, items in by_country.items():
        named = [row for row in items if row["actors"]]
        named.sort(key=lambda row: (row["disclosed_on"], row["umd_slug"]), reverse=True)
        if named:
            notable.extend(named[:4])
        else:
            items_sorted = sorted(
                items, key=lambda row: (row["disclosed_on"], row["umd_slug"]), reverse=True
            )
            notable.append(items_sorted[0])
    selected = sena + notable
    selected.sort(key=lambda row: (row["disclosed_on"], row["market"], row["umd_slug"]))
    stats = {
        "workbook_2024_2026": len(records),
        "sena_usable": len(sena),
        "global_usable": len(global_rows),
        "notable_global": len(notable),
        "notable_countries": len({row["market"] for row in notable}),
        "sena_by_market": {
            code: sum(1 for row in sena if row["market"] == code)
            for code in SENA_ISO3.values()
        },
    }
    return selected, stats


def unique_slug(row: dict, used: set[str]) -> str:
    base = f"umd-{slugify(row['organization'])}-{row['disclosed_on']}-{row['umd_slug'][:8]}"
    slug = base
    n = 2
    while slug in used:
        slug = f"{base}-{n}"
        n += 1
    used.add(slug)
    return slug


def render_sql(rows: list[dict], extra_markets: list[str]) -> str:
    lines = [
        BEGIN_MARK,
        "-- Reviewed slice of the UMD CISSM Cyber Events Database, 2024-November 2026.",
        f"-- Workbook: {WORKBOOK_URL}",
        "-- SENA/APAC rows are complete usable events. Global rows are a notable named-actor subset.",
        "-- Empty UMD fields stay empty. Existing hand-reviewed incidents above are unchanged.",
        "",
    ]
    if extra_markets:
        values = []
        for code in extra_markets:
            name = COUNTRY_NAMES.get(code, code)
            tz = TIMEZONES.get(code, "UTC")
            values.append(
                f"  ({sql_str(code)}, {sql_str(name)}, ARRAY['en']::text[], {sql_str(tz)})"
            )
        lines.append(
            "INSERT INTO markets (code, name, languages, timezone) VALUES\n"
            + ",\n".join(values)
            + "\nON CONFLICT (code) DO NOTHING;"
        )
        lines.append("")

    lines.append(
        "INSERT INTO sources (id, publisher, canonical_domain, feed_url, method, language, rights, approval, health, notes, is_demo) VALUES\n"
        f"  ({sql_str(UMD_SOURCE_ID)}, 'UMD CISSM Cyber Events Database', 'gotech.umd.edu', {sql_str(WORKBOOK_URL)}, 'html', 'en', 'public-dataset', 'approved', 'healthy', 'Reviewed academic cyber-event dataset; incident rows keep the cited public source URL', false)\n"
        "ON CONFLICT (canonical_domain, feed_url) DO NOTHING;"
    )
    lines.append("")

    organisations = {}
    articles = {}
    incidents = []
    used_slugs = set()
    for row in rows:
        org_key = f"{row['market']}|{norm_org(row['organization'])}"
        if org_key not in organisations:
            organisations[org_key] = {
                "id": uid("org", org_key),
                "slug": f"umd-{slugify(row['organization'])}-{row['market'].lower()}-{uid('org', org_key)[:8]}",
                "name": row["organization"],
                "market": row["market"],
                "sector": row["industry"],
            }
        article_key = row["source_url"]
        if article_key not in articles:
            published = row["reported_date"] or row["event_date"]
            articles[article_key] = {
                "id": uid("article", article_key),
                "url": row["source_url"],
                "title": row["organization"],
                "published": published,
                "hash": f"umd-{uid('article', article_key)[:12]}",
            }
        slug = unique_slug(row, used_slugs)
        rationale_parts = [part for part in [row["event_type"], row["event_subtype"]] if part]
        rationale = (
            "UMD Cyber Events Database records this event as " + " / ".join(rationale_parts) + "."
            if rationale_parts
            else ""
        )
        incidents.append(
            {
                **row,
                "id": uid("incident", row["umd_slug"]),
                "slug": slug,
                "org_id": organisations[org_key]["id"],
                "article_id": articles[article_key]["id"],
                "rationale": rationale,
            }
        )

    org_values = []
    for org in organisations.values():
        org_values.append(
            "  ({id}, {slug}, {name}, {market}, {sector}, false)".format(
                id=sql_str(org["id"]),
                slug=sql_str(org["slug"]),
                name=sql_str(org["name"]),
                market=sql_str(org["market"]),
                sector=sql_str(org["sector"]) if org["sector"] else "NULL",
            )
        )
    lines.append(
        "INSERT INTO organisations (id, slug, name, headquarters_market, sector, is_demo) VALUES\n"
        + ",\n".join(org_values)
        + "\nON CONFLICT (id) DO NOTHING;"
    )
    lines.append("")

    article_values = []
    for article in articles.values():
        published_at = f"{article['published']} 00:00:00+00" if article["published"] else None
        article_values.append(
            "  ({id}, {source}, {url}, {url}, {title}, 'en', {published}, NULL, 'day', '2026-12-27 07:00:00+00', {hash}, NULL, 'report', false)".format(
                id=sql_str(article["id"]),
                source=sql_str(UMD_SOURCE_ID),
                url=sql_str(article["url"]),
                title=sql_str(article["title"]),
                published=sql_str(published_at) if published_at else "NULL",
                hash=sql_str(article["hash"]),
            )
        )
    lines.append(
        "INSERT INTO articles (id, source_id, canonical_url, original_url, title, original_language, published_at, published_tz, published_precision, fetched_at, content_hash, syndication_family, source_role, is_demo) VALUES\n"
        + ",\n".join(article_values)
        + "\nON CONFLICT (canonical_url, content_hash) DO NOTHING;"
    )
    lines.append("")

    incident_values = []
    for incident in incidents:
        tz = TIMEZONES.get(incident["market"])
        incident_values.append(
            "  ({id}, {slug}, 1, 'published', 'reported', {disclosed}, 'day', {tz}, {attack}, NULL, {events}, {rationale}, {summary}, false, ARRAY[]::text[])".format(
                id=sql_str(incident["id"]),
                slug=sql_str(incident["slug"]),
                disclosed=sql_str(incident["disclosed_on"]),
                tz=sql_str(tz) if tz else "NULL",
                attack=sql_str(incident["event_date"]) if incident["event_date"] else "NULL",
                events=sql_array(incident["event_types"]),
                rationale=sql_str(incident["rationale"]) if incident["rationale"] else "NULL",
                summary=sql_str(incident["description"]),
            )
        )
    lines.append(
        "INSERT INTO incidents (id, slug, current_revision, publication_state, status, disclosed_on, disclosed_precision, disclosed_tz, attack_on, discovered_on, event_types, severity_rationale, summary, is_demo, sensitivity_flags) VALUES\n"
        + ",\n".join(incident_values)
        + "\nON CONFLICT (id) DO NOTHING;"
    )
    lines.append("")
    lines.append(
        "INSERT INTO incident_versions (incident_id, version, status, publication_state, summary, revision_reason, created_at)\n"
        "SELECT id, 1, status, publication_state, summary, 'UMD Cyber Events Database reviewed slice', '2026-12-27 07:00:00+00'\n"
        "FROM incidents WHERE id IN (\n  "
        + ",\n  ".join(sql_str(incident["id"]) for incident in incidents)
        + "\n)\nON CONFLICT (incident_id, version) DO NOTHING;"
    )
    lines.append("")

    market_values = [
        f"  ({sql_str(incident['id'])}, {sql_str(incident['market'])}, true, false)"
        for incident in incidents
    ]
    lines.append(
        "INSERT INTO incident_markets (incident_id, market, material_impact, headquarters_only) VALUES\n"
        + ",\n".join(market_values)
        + "\nON CONFLICT DO NOTHING;"
    )
    lines.append("")
    lines.append(
        "INSERT INTO incident_organisations (incident_id, organisation_id) VALUES\n"
        + ",\n".join(
            f"  ({sql_str(incident['id'])}, {sql_str(incident['org_id'])})"
            for incident in incidents
        )
        + "\nON CONFLICT DO NOTHING;"
    )
    lines.append("")
    lines.append(
        "INSERT INTO incident_articles (incident_id, article_id) VALUES\n"
        + ",\n".join(
            f"  ({sql_str(incident['id'])}, {sql_str(incident['article_id'])})"
            for incident in incidents
        )
        + "\nON CONFLICT DO NOTHING;"
    )
    lines.append("")

    assertion_values = []
    evidence_values = []
    for incident in incidents:
        assertion_id = uid("assertion", incident["umd_slug"] + ":dataset")
        assertion_values.append(
            "  ({id}, {incident}, 'umd_event', {value}, 'observed', 'active')".format(
                id=sql_str(assertion_id),
                incident=sql_str(incident["id"]),
                value=sql_str(incident["umd_slug"]),
            )
        )
        evidence_values.append(
            "  ({id}, {assertion}, {article}, {locator}, 'support', 'en')".format(
                id=sql_str(uid("evidence", incident["umd_slug"] + ":dataset")),
                assertion=sql_str(assertion_id),
                article=sql_str(incident["article_id"]),
                locator=sql_str(
                    f"UMD Cyber Events Database slug {incident['umd_slug']}; cited source URL"
                ),
            )
        )
        for actor in incident["actors"]:
            actor_assertion = uid("assertion", incident["umd_slug"] + ":actor:" + actor)
            assertion_values.append(
                "  ({id}, {incident}, 'actor', {value}, 'observed', 'active')".format(
                    id=sql_str(actor_assertion),
                    incident=sql_str(incident["id"]),
                    value=sql_str(actor),
                )
            )
            evidence_values.append(
                "  ({id}, {assertion}, {article}, {locator}, 'support', 'en')".format(
                    id=sql_str(uid("evidence", incident["umd_slug"] + ":actor:" + actor)),
                    assertion=sql_str(actor_assertion),
                    article=sql_str(incident["article_id"]),
                    locator=sql_str(
                        f"UMD Cyber Events Database actor field for slug {incident['umd_slug']}"
                    ),
                )
            )
    lines.append(
        "INSERT INTO assertions (id, incident_id, predicate, value_text, mode, status) VALUES\n"
        + ",\n".join(assertion_values)
        + "\nON CONFLICT (id) DO NOTHING;"
    )
    lines.append("")
    lines.append(
        "INSERT INTO evidence (id, assertion_id, article_id, locator, stance, language) VALUES\n"
        + ",\n".join(evidence_values)
        + "\nON CONFLICT (id) DO NOTHING;"
    )
    lines.append("")
    lines.append(END_MARK)
    lines.append("")
    return "\n".join(lines)


def write_sql(original: str, appendix: str) -> str:
    if BEGIN_MARK in original and END_MARK in original:
        pattern = re.compile(
            re.escape(BEGIN_MARK) + r".*?" + re.escape(END_MARK) + r"\n?",
            re.S,
        )
        return pattern.sub(appendix, original)
    return original.rstrip() + "\n\n" + appendix


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--xlsx", type=Path, default=DEFAULT_XLSX)
    parser.add_argument("--sql", type=Path, default=SQL_PATH)
    parser.add_argument("--slice", type=Path, default=SLICE_PATH)
    args = parser.parse_args()
    if not args.xlsx.exists():
        raise SystemExit(f"Workbook not found: {args.xlsx}")

    original = args.sql.read_text()
    if BEGIN_MARK in original:
        original = re.sub(
            re.escape(BEGIN_MARK) + r".*?" + re.escape(END_MARK) + r"\n?",
            "",
            original,
            flags=re.S,
        )
    existing = parse_existing(original)
    records = load_workbook(args.xlsx)
    selected, stats = select_slice(records)

    kept = []
    skipped = []
    for row in selected:
        reason = is_duplicate(row, existing)
        if reason:
            skipped.append({"umd_slug": row["umd_slug"], "organization": row["organization"], "reason": reason})
            continue
        kept.append(row)

    extra_markets = sorted(
        {row["market"] for row in kept if row["market"] not in SENA_ISO3.values()}
    )
    appendix = render_sql(kept, extra_markets)
    args.sql.write_text(write_sql(original, appendix))
    slice_doc = {
        "workbook": WORKBOOK_URL,
        "generatedAt": "2026-12-27",
        "coverage": "2024-01-01 through 2026-11-30",
        "rules": {
            "sena": "All usable 2024-2026 rows in PH VN KH ID MY TH SG TW HK KR JP AU NZ",
            "global": "For each other identified country, up to 4 newest named-actor events; if none, the newest usable event",
            "empty": "Undetermined, NA and blank UMD fields stay empty",
            "dedup": "Skip a row when its source URL or organisation-plus-date already exists in real-incidents.sql",
        },
        "stats": {
            **stats,
            "kept": len(kept),
            "skipped_duplicates": skipped,
            "sena_kept": sum(1 for row in kept if row["sena"]),
            "global_kept": sum(1 for row in kept if not row["sena"]),
            "kept_by_market": {
                market: sum(1 for row in kept if row["market"] == market)
                for market in sorted({row["market"] for row in kept})
            },
        },
        "events": [
            {
                "umd_slug": row["umd_slug"],
                "organization": row["organization"],
                "market": row["market"],
                "country_iso3": row["country_iso3"],
                "event_date": row["event_date"],
                "reported_date": row["reported_date"],
                "actors": row["actors"],
                "industry": row["industry"],
                "event_types": row["event_types"],
                "source_url": row["source_url"],
                "sena": row["sena"],
            }
            for row in kept
        ],
    }
    args.slice.write_text(json.dumps(slice_doc, indent=2, ensure_ascii=False) + "\n")
    print(
        json.dumps(
            {
                "existing_incidents": len(existing["incidents"]),
                "kept": len(kept),
                "sena_kept": slice_doc["stats"]["sena_kept"],
                "global_kept": slice_doc["stats"]["global_kept"],
                "skipped": len(skipped),
                "extra_markets": extra_markets,
                "sena_by_market": stats["sena_by_market"],
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
