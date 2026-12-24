#!/usr/bin/env python3
"""Import official public taxonomy releases without credentials.

Pins release identifiers, keeps deprecation, and does not invent equivalences.
Fixture frameworks stay labelled as fixture. A failed fetch is recorded as a gap.
"""

from __future__ import annotations

import csv
import gzip
import hashlib
import io
import json
import os
import re
import urllib.request
import zipfile
from datetime import date, datetime
from xml.etree import ElementTree as ET
from zoneinfo import ZoneInfo

import psycopg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, ".cache", "taxonomy")
PIN_PATH = os.path.join(ROOT, "taxonomy", "pins.json")
UA = "SENA-observatory-local-import/1.0"

ATTACK_INDEX = "https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/index.json"
D3FEND_URL = "https://d3fend.mitre.org/ontologies/d3fend.json"
VERIS_RELEASES = "https://api.github.com/repos/vz-risk/veris/releases/latest"
NIST_URL = "https://csrc.nist.gov/extensions/nudp/services/json/csf/download?olirids=all"
CWE_URL = "https://cwe.mitre.org/data/xml/cwec_latest.xml.zip"
KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"
EPSS_URL = "https://epss.cyentia.com/epss_scores-current.csv.gz"
NVD_META = "https://nvd.nist.gov/feeds/json/cve/2.0/nvdcve-2.0-{year}.meta"
NVD_FEED = "https://nvd.nist.gov/feeds/json/cve/2.0/nvdcve-2.0-{year}.json.gz"


def local_today() -> str:
    return datetime.now(ZoneInfo("Asia/Singapore")).date().isoformat()


def fetch(name: str, url: str) -> tuple[bytes, str]:
    os.makedirs(CACHE, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=180) as response:
        payload = response.read()
        final_url = response.geturl()
    with open(os.path.join(CACHE, name), "wb") as handle:
        handle.write(payload)
    return payload, final_url


def load(name: str, url: str) -> tuple[bytes, str, str]:
    """Use the local cache when present so bootstrap can run offline."""
    path = os.path.join(CACHE, name)
    if os.path.isfile(path) and os.path.getsize(path) > 0:
        with open(path, "rb") as handle:
            return handle.read(), url, "cache"
    try:
        payload, final_url = fetch(name, url)
        return payload, final_url, "network"
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(f"fetch failed and cache missing for {name}: {exc}") from exc


def sha256(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def upsert_framework(cur, framework_id: str, scheme: str, release: str, terms: str) -> None:
    cur.execute(
        """
        INSERT INTO frameworks (id, scheme, release, usage_terms, pinned_at)
        VALUES (%s, %s, %s, %s, %s)
        ON CONFLICT (id) DO UPDATE
          SET release = EXCLUDED.release,
              usage_terms = EXCLUDED.usage_terms,
              pinned_at = EXCLUDED.pinned_at
        """,
        (framework_id, scheme, release, terms, local_today()),
    )


def upsert_terms(cur, rows: list[tuple]) -> None:
    if not rows:
        return
    cur.executemany(
        """
        INSERT INTO terms (framework_id, external_id, name, tactic, deprecated, canonical_url)
        VALUES (%s, %s, %s, %s, %s, %s)
        ON CONFLICT (framework_id, external_id) DO UPDATE
          SET name = EXCLUDED.name,
              tactic = EXCLUDED.tactic,
              deprecated = EXCLUDED.deprecated,
              canonical_url = EXCLUDED.canonical_url
        """,
        rows,
    )


def attack_url_from_index(payload: bytes) -> tuple[str, str]:
    index = json.loads(payload)
    for collection in index.get("collections") or []:
        if collection.get("name") == "Enterprise ATT&CK":
            latest = (collection.get("versions") or [None])[0]
            if not latest or not latest.get("url") or not latest.get("version"):
                raise RuntimeError("Enterprise ATT&CK index has no latest version")
            return str(latest["version"]), str(latest["url"])
    raise RuntimeError("Enterprise ATT&CK collection missing from official index")


def import_attack(cur, payload: bytes) -> dict:
    data = json.loads(payload)
    version = None
    modified = None
    for obj in data.get("objects", []):
        if obj.get("type") == "x-mitre-collection":
            version = str(obj.get("x_mitre_version") or "")
            modified = obj.get("modified")
            break
    if not version:
        raise RuntimeError("ATT&CK bundle has no x-mitre-collection version")
    framework_id = f"attack-enterprise-{version}"
    upsert_framework(
        cur,
        framework_id,
        "MITRE ATT&CK",
        version,
        "MITRE ATT&CK Terms of Use: https://attack.mitre.org/resources/legal-and-branding/terms-of-use/",
    )
    rows = []
    deprecated = 0
    for obj in data.get("objects", []):
        if obj.get("type") != "attack-pattern":
            continue
        external_id = None
        url = None
        for ref in obj.get("external_references") or []:
            if ref.get("source_name") == "mitre-attack" and ref.get("external_id"):
                external_id = ref["external_id"]
                url = ref.get("url")
                break
        if not external_id:
            continue
        phases = obj.get("kill_chain_phases") or []
        tactic = phases[0].get("phase_name") if phases else None
        is_deprecated = bool(obj.get("x_mitre_deprecated") or obj.get("revoked"))
        rows.append((
            framework_id,
            external_id,
            (obj.get("name") or external_id)[:300],
            tactic,
            is_deprecated,
            url or f"https://attack.mitre.org/techniques/{external_id.replace('.', '/')}/",
        ))
        deprecated += int(is_deprecated)
    upsert_terms(cur, rows)
    return {
        "framework_id": framework_id,
        "release": version,
        "modified": modified,
        "terms": len(rows),
        "deprecated": deprecated,
    }


def label_of(node: dict, fallback: str) -> str:
    label = node.get("rdfs:label") or fallback
    if isinstance(label, dict):
        label = label.get("@value") or fallback
    if isinstance(label, list):
        label = label[0] if label else fallback
        if isinstance(label, dict):
            label = label.get("@value") or fallback
    return str(label)


def is_deprecated_flag(value) -> bool:
    if value is True or value == "true":
        return True
    if isinstance(value, dict) and value.get("@value") in (True, "true"):
        return True
    return False


def import_d3fend(cur, payload: bytes) -> dict:
    data = json.loads(payload)
    version = None
    released = None
    for node in data.get("@graph", []):
        if node.get("owl:versionInfo"):
            version = str(node["owl:versionInfo"])
            released_node = node.get("d3f:release-date")
            if isinstance(released_node, dict):
                released = released_node.get("@value")
            elif released_node:
                released = str(released_node)
            break
    if not version:
        raise RuntimeError("D3FEND ontology has no owl:versionInfo")
    framework_id = f"d3fend-{version}"
    upsert_framework(
        cur,
        framework_id,
        "MITRE D3FEND",
        version,
        "D3FEND ontology release metadata states license MIT. Source: https://d3fend.mitre.org/",
    )
    rows = []
    seen = set()
    deprecated = 0
    attack_refs = 0
    for node in data.get("@graph", []):
        if node.get("d3f:attack-id"):
            attack_refs += 1
        external_id = node.get("d3f:d3fend-id")
        if not external_id or external_id in seen:
            continue
        seen.add(external_id)
        deprecated_flag = is_deprecated_flag(node.get("owl:deprecated"))
        rows.append((
            framework_id,
            str(external_id),
            label_of(node, str(external_id))[:300],
            None,
            deprecated_flag,
            f"https://d3fend.mitre.org/technique/{external_id}/",
        ))
        deprecated += int(deprecated_flag)
    upsert_terms(cur, rows)
    return {
        "framework_id": framework_id,
        "release": version,
        "released": released,
        "terms": len(rows),
        "deprecated": deprecated,
        "attack_id_references_seen": attack_refs,
        "equivalences_imported": 0,
    }


def walk_veris(prefix: str, value, rows: list[tuple[str, str]]) -> None:
    if isinstance(value, dict):
        for key, child in value.items():
            walk_veris(f"{prefix}.{key}" if prefix else key, child, rows)
    elif isinstance(value, list):
        for item in value:
            if isinstance(item, str):
                rows.append((f"{prefix}:{item}", item))
    elif isinstance(value, str) and prefix:
        rows.append((prefix, value))


def import_veris(cur, payload: bytes, release: str) -> dict:
    data = json.loads(payload)
    framework_id = f"veris-{release}"
    upsert_framework(
        cur,
        framework_id,
        "VERIS",
        release,
        "VERIS enumeration published by the VERIS project. Release tag pinned from the official GitHub release.",
    )
    found: list[tuple[str, str]] = []
    walk_veris("", data, found)
    rows = [
        (framework_id, external_id[:200], name[:300], None, False, f"https://github.com/vz-risk/veris/tree/{release}")
        for external_id, name in found
    ]
    upsert_terms(cur, rows)
    return {"framework_id": framework_id, "release": release, "terms": len(rows)}


def nist_identifier(text: str) -> str | None:
    match = re.search(r"\b([A-Z]{2}(?:\.[A-Z]{2})?(?:-\d{2})?)\b", text or "")
    if not match:
        return None
    identifier = match.group(1)
    if identifier in {"CSF", "ID"} and " (" not in text and not text.startswith(identifier):
        return None
    return identifier


def import_nist(cur, payload: bytes) -> dict:
    archive = zipfile.ZipFile(io.BytesIO(payload))
    strings_xml = ET.fromstring(archive.read("xl/sharedStrings.xml"))
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    strings = []
    for item in strings_xml.findall("m:si", ns):
        strings.append("".join(node.text or "" for node in item.findall(".//m:t", ns)))
    sheet = ET.fromstring(archive.read("xl/worksheets/sheet2.xml"))
    framework_id = "nist-csf-2.0"
    upsert_framework(
        cur,
        framework_id,
        "NIST CSF 2.0",
        "2.0",
        "NIST Cybersecurity Framework 2.0 public workbook from csrc.nist.gov. Informative references were not imported as equivalences.",
    )
    rows = []
    seen = set()
    for row in sheet.findall("m:sheetData/m:row", ns):
        values = []
        for cell in row.findall("m:c", ns):
            raw = cell.find("m:v", ns)
            if raw is None or raw.text is None:
                values.append("")
            elif cell.get("t") == "s":
                values.append(strings[int(raw.text)])
            else:
                values.append(raw.text)
        for cell in values[:3]:
            identifier = nist_identifier(cell)
            if not identifier or identifier in seen:
                continue
            if not re.fullmatch(r"[A-Z]{2}(?:\.[A-Z]{2}(?:-\d{2})?)?", identifier):
                continue
            seen.add(identifier)
            name = cell.split(":", 1)[0].strip() if ":" in cell else cell.strip()
            rows.append((
                framework_id,
                identifier,
                name[:300] or identifier,
                identifier.split(".")[0],
                False,
                "https://www.nist.gov/cyberframework",
            ))
    upsert_terms(cur, rows)
    return {"framework_id": framework_id, "release": "2.0", "terms": len(rows)}


def import_cwe(cur, payload: bytes) -> dict:
    archive = zipfile.ZipFile(io.BytesIO(payload))
    xml_name = next(name for name in archive.namelist() if name.endswith(".xml"))
    root = ET.fromstring(archive.read(xml_name))
    version = root.attrib.get("Version") or "unknown"
    catalog_date = root.attrib.get("Date")
    ns = root.tag.split("}")[0] + "}" if root.tag.startswith("{") else ""
    framework_id = f"cwe-{version}"
    upsert_framework(
        cur,
        framework_id,
        "CWE",
        version,
        "MITRE CWE Terms of Use: https://cwe.mitre.org/about/termsofuse.html",
    )
    rows = []
    deprecated = 0
    for weakness in root.findall(f".//{ns}Weakness"):
        cwe_id = weakness.attrib.get("ID")
        if not cwe_id:
            continue
        status = weakness.attrib.get("Status", "")
        is_deprecated = status.lower() == "deprecated"
        rows.append((
            framework_id,
            f"CWE-{cwe_id}",
            (weakness.attrib.get("Name") or cwe_id)[:300],
            status or None,
            is_deprecated,
            f"https://cwe.mitre.org/data/definitions/{cwe_id}.html",
        ))
        deprecated += int(is_deprecated)
    upsert_terms(cur, rows)
    return {
        "framework_id": framework_id,
        "release": version,
        "released": catalog_date,
        "terms": len(rows),
        "deprecated": deprecated,
    }


def import_kev(cur, payload: bytes) -> dict:
    data = json.loads(payload)
    version = str(data.get("catalogVersion") or "unknown")
    framework_id = f"cisa-kev-{version}"
    upsert_framework(
        cur,
        framework_id,
        "CISA KEV",
        version,
        "CISA Known Exploited Vulnerabilities catalog, public JSON feed. Catalog membership is not regional incident evidence.",
    )
    rows = []
    for item in data.get("vulnerabilities") or []:
        cve = item.get("cveID")
        if not cve:
            continue
        rows.append((
            framework_id,
            cve,
            (item.get("vulnerabilityName") or cve)[:300],
            item.get("dateAdded"),
            False,
            "https://www.cisa.gov/known-exploited-vulnerabilities-catalog",
        ))
        if cve == "CVE-2026-0001":
            continue
        cwes = item.get("cwes") or []
        cur.execute(
            """
            INSERT INTO vulnerabilities (cve_id, cwe, vendor, product, advisory_url, kev_date, is_demo)
            VALUES (%s, %s, %s, %s, %s, %s, false)
            ON CONFLICT (cve_id) DO UPDATE SET
              cwe = COALESCE(EXCLUDED.cwe, vulnerabilities.cwe),
              vendor = COALESCE(EXCLUDED.vendor, vulnerabilities.vendor),
              product = COALESCE(EXCLUDED.product, vulnerabilities.product),
              advisory_url = EXCLUDED.advisory_url,
              kev_date = EXCLUDED.kev_date
            WHERE vulnerabilities.is_demo = false
            """,
            (
                cve,
                cwes[0] if cwes else None,
                item.get("vendorProject"),
                item.get("product"),
                f"https://nvd.nist.gov/vuln/detail/{cve}",
                item.get("dateAdded"),
            ),
        )
    upsert_terms(cur, rows)
    return {
        "framework_id": framework_id,
        "release": version,
        "released": data.get("dateReleased"),
        "terms": len(rows),
    }


def import_epss(cur, payload: bytes, source: str) -> dict:
    text = gzip.decompress(payload).decode("utf-8", errors="replace")
    score_date = local_today()
    model_version = None
    for line in text.splitlines():
        if line.startswith("#") and "score_date:" in line:
            score_date = line.split("score_date:")[-1].strip()[:10]
        if line.startswith("#") and "model_version:" in line:
            model_version = line.split("model_version:")[-1].split(",")[0].strip()
    lines = [line for line in text.splitlines() if line and not line.startswith("#")]
    reader = csv.DictReader(lines)
    cur.execute("SELECT cve_id FROM vulnerabilities WHERE is_demo = false")
    known = {row[0] for row in cur.fetchall()}
    matched = 0
    for row in reader:
        cve = row.get("cve")
        if cve not in known:
            continue
        cur.execute(
            """
            INSERT INTO score_history (cve_id, kind, as_of, score)
            VALUES (%s, 'epss', %s, %s)
            ON CONFLICT (cve_id, kind, as_of) DO UPDATE SET score = EXCLUDED.score
            """,
            (cve, score_date, row.get("epss")),
        )
        matched += 1
    release = score_date
    framework_id = f"first-epss-{release}"
    upsert_framework(
        cur,
        framework_id,
        "FIRST EPSS",
        release,
        f"FIRST EPSS daily scores. Model {model_version or 'unspecified'}. Scores were stored only for CVEs already in the local vulnerability table.",
    )
    return {
        "framework_id": framework_id,
        "release": release,
        "model_version": model_version,
        "scores_matched": matched,
        "source": source,
    }


def english_description(cve: dict) -> str:
    for item in cve.get("descriptions") or []:
        if item.get("lang") == "en" and item.get("value"):
            return item["value"]
    return cve.get("id") or "CVE"


def cvss_from_nvd(cve: dict) -> tuple[str, str, float] | None:
    metrics = cve.get("metrics") or {}
    for key in ("cvssMetricV40", "cvssMetricV31", "cvssMetricV30", "cvssMetricV2"):
        rows = metrics.get(key) or []
        if not rows:
            continue
        data = rows[0].get("cvssData") or {}
        version = data.get("version")
        vector = data.get("vectorString")
        score = data.get("baseScore")
        if version and vector and score is not None:
            return str(version), str(vector), float(score)
    return None


def apply_nvd_scores(cur, payload: bytes) -> int:
    data = json.loads(gzip.decompress(payload))
    updated = 0
    for item in data.get("vulnerabilities") or []:
        cve = item.get("cve") or {}
        cve_id = cve.get("id")
        parsed = cvss_from_nvd(cve)
        if not cve_id or not parsed:
            continue
        version, vector, score = parsed
        cur.execute(
            """
            UPDATE vulnerabilities
            SET cvss_version = %s, cvss_vector = %s, cvss_score = %s,
                advisory_url = COALESCE(advisory_url, %s)
            WHERE cve_id = %s AND is_demo = false
            """,
            (version, vector, score, f"https://nvd.nist.gov/vuln/detail/{cve_id}", cve_id),
        )
        if cur.rowcount:
            as_of = (cve.get("lastModified") or local_today())[:10]
            cur.execute(
                """
                INSERT INTO score_history (cve_id, kind, as_of, score, vector)
                VALUES (%s, 'cvss', %s, %s, %s)
                ON CONFLICT (cve_id, kind, as_of) DO UPDATE SET score = EXCLUDED.score, vector = EXCLUDED.vector
                """,
                (cve_id, as_of, score, vector),
            )
            updated += 1
    return updated


def import_nvd_year(cur, payload: bytes, year: int, framework_id: str) -> int:
    data = json.loads(gzip.decompress(payload))
    rows = []
    for item in data.get("vulnerabilities") or []:
        cve = item.get("cve") or {}
        cve_id = cve.get("id")
        if not cve_id:
            continue
        status = cve.get("vulnStatus") or ""
        rows.append((
            framework_id,
            cve_id,
            english_description(cve)[:300],
            status or None,
            status.lower() == "rejected",
            f"https://nvd.nist.gov/vuln/detail/{cve_id}",
        ))
    upsert_terms(cur, rows)
    return len(rows)


def main() -> None:
    pins = {
        "imported_on": local_today(),
        "releases": {},
        "gaps": [],
        "notes": [
            "Fixture frameworks attack-fixture-2026.1 and d3fend-fixture-2026.1 stay labelled fixture.",
            "No ATT&CK, D3FEND, CSF, CIS, CWE or KEV equivalences were invented.",
            "NIST informative references and D3FEND ATT&CK class references were not imported as mappings.",
            "CISA KEV entries were copied onto non-demo vulnerability rows. They were not linked to regional incidents.",
            "NVD CVSS vectors and scores were copied onto those vulnerability rows when the pinned feed contained them.",
            "EPSS scores were stored for non-demo vulnerability rows and were not applied to the fictional demo CVE.",
            "Taxonomy import reads the local cache when the cached file is present.",
            "D3FEND 1.6.0 marks deprecated ontology classes that have no d3fend-id. Those classes were not imported as D3FEND techniques.",
        ],
    }
    conn = psycopg.connect(os.environ.get("DATABASE_URL", "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena"))
    with conn.cursor() as cur:
        try:
            index_payload, index_url, index_from = load("attack-index.json", ATTACK_INDEX)
            version, attack_url = attack_url_from_index(index_payload)
            payload, final_url, loaded_from = load("enterprise-attack.json", attack_url)
            result = import_attack(cur, payload)
            if result["release"] != version:
                raise RuntimeError(f"ATT&CK file version {result['release']} does not match index {version}")
            result.update({"sha256": sha256(payload), "source": final_url, "index": index_url, "loaded_from": loaded_from, "index_loaded_from": index_from})
            pins["releases"]["attack"] = result
            conn.commit()
            print("attack", result["release"], result["terms"])
        except Exception as exc:  # noqa: BLE001
            conn.rollback()
            pins["gaps"].append({"scheme": "MITRE ATT&CK", "reason": str(exc)[:300], "source": ATTACK_INDEX})
            print("attack GAP", exc)

        for name, url, importer in (
            ("d3fend", D3FEND_URL, lambda cur, payload, _url: import_d3fend(cur, payload)),
            ("nist", NIST_URL, lambda cur, payload, _url: import_nist(cur, payload)),
            ("cwe", CWE_URL, lambda cur, payload, _url: import_cwe(cur, payload)),
            ("kev", KEV_URL, lambda cur, payload, _url: import_kev(cur, payload)),
        ):
            try:
                payload, final_url, loaded_from = load(name, url)
                result = importer(cur, payload, final_url)
                result.update({"sha256": sha256(payload), "source": final_url, "loaded_from": loaded_from})
                pins["releases"][name] = result
                conn.commit()
                print(name, result.get("release"), result.get("terms"))
            except Exception as exc:  # noqa: BLE001
                conn.rollback()
                pins["gaps"].append({"scheme": name, "reason": str(exc)[:300], "source": url})
                print(name, "GAP", exc)

        try:
            release_payload, _, release_from = load("veris-release.json", VERIS_RELEASES)
            release_info = json.loads(release_payload)
            tag = release_info.get("tag_name")
            if not tag:
                raise RuntimeError("VERIS latest release has no tag")
            veris_url = f"https://raw.githubusercontent.com/vz-risk/veris/{tag}/verisc-enum.json"
            payload, final_url, loaded_from = load("veris-enum.json", veris_url)
            result = import_veris(cur, payload, tag)
            result.update({
                "sha256": sha256(payload),
                "source": final_url,
                "published_at": release_info.get("published_at"),
                "loaded_from": loaded_from,
                "release_loaded_from": release_from,
            })
            pins["releases"]["veris"] = result
            conn.commit()
            print("veris", tag, result["terms"])
        except Exception as exc:  # noqa: BLE001
            conn.rollback()
            pins["gaps"].append({"scheme": "VERIS", "reason": str(exc)[:300], "source": VERIS_RELEASES})
            print("veris GAP", exc)

        nvd_years = []
        nvd_terms = 0
        nvd_rejected = 0
        cvss_copied = 0
        try:
            framework_id = "nvd-cve-feeds"
            upsert_framework(
                cur,
                framework_id,
                "NVD CVE",
                "yearly-feeds",
                "NVD CVE JSON 2.0 yearly feeds. CVSS vectors are copied onto matching non-demo vulnerability rows.",
            )
            for year in range(2002, datetime.now(ZoneInfo("Asia/Singapore")).year + 1):
                meta_payload, meta_url, _ = load(f"nvd-{year}.meta", NVD_META.format(year=year))
                meta_text = meta_payload.decode("utf-8", errors="replace")
                meta = dict(line.split(":", 1) for line in meta_text.splitlines() if ":" in line)
                payload, final_url, loaded_from = load(f"nvd-{year}.json.gz", NVD_FEED.format(year=year))
                digest = sha256(gzip.decompress(payload))
                expected = (meta.get("sha256") or "").strip().lower()
                if expected and digest != expected:
                    raise RuntimeError(f"NVD {year} sha256 mismatch")
                count = import_nvd_year(cur, payload, year, framework_id)
                cvss_copied += apply_nvd_scores(cur, payload)
                nvd_terms += count
                nvd_years.append({
                    "year": year,
                    "terms": count,
                    "sha256": digest,
                    "lastModifiedDate": meta.get("lastModifiedDate"),
                    "source": final_url,
                    "meta": meta_url,
                    "loaded_from": loaded_from,
                })
                conn.commit()
                print("nvd", year, count)
            cur.execute("SELECT count(*) FROM terms WHERE framework_id = 'nvd-cve-feeds' AND deprecated")
            nvd_rejected = cur.fetchone()[0]
            pins["releases"]["nvd"] = {
                "framework_id": "nvd-cve-feeds",
                "release": "yearly-feeds",
                "terms": nvd_terms,
                "rejected": nvd_rejected,
                "cvss_rows_updated": cvss_copied,
                "years": nvd_years,
            }
        except Exception as exc:  # noqa: BLE001
            conn.rollback()
            pins["gaps"].append({
                "scheme": "NVD CVE",
                "reason": str(exc)[:300],
                "source": "https://nvd.nist.gov/vuln/data-feeds",
                "years_imported": nvd_years,
            })
            print("nvd GAP", exc)

        try:
            payload, final_url, loaded_from = load("epss.csv.gz", EPSS_URL)
            result = import_epss(cur, payload, final_url)
            result.update({"sha256": sha256(payload), "source": final_url, "loaded_from": loaded_from})
            pins["releases"]["epss"] = result
            conn.commit()
            print("epss", result["release"], result["scores_matched"])
        except Exception as exc:  # noqa: BLE001
            conn.rollback()
            pins["gaps"].append({"scheme": "FIRST EPSS", "reason": str(exc)[:300], "source": EPSS_URL})
            print("epss GAP", exc)

        pins["gaps"].append({
            "scheme": "CIS Controls",
            "reason": "No official machine-readable CIS Controls file was available without a form, login or credentials. The fixture taxonomy was not relabelled as CIS.",
            "source": "https://www.cisecurity.org/controls",
        })
        cur.execute("SELECT count(*) FROM vulnerabilities WHERE is_demo = false AND cvss_score IS NOT NULL")
        scored = cur.fetchone()[0]
        if scored == 0:
            pins["gaps"].append({
                "scheme": "CVSS",
                "reason": "No official CVSS score was copied onto a public vulnerability row in this import.",
                "source": "https://nvd.nist.gov/vuln/data-feeds",
            })

    os.makedirs(os.path.dirname(PIN_PATH), exist_ok=True)
    with open(PIN_PATH, "w", encoding="utf-8") as handle:
        json.dump(pins, handle, indent=2)
        handle.write("\n")
    conn.close()


if __name__ == "__main__":
    main()
