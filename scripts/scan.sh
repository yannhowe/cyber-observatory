#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
mkdir -p tmp
echo "secret scan"
if grep -RInE --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.venv --exclude-dir=.git --exclude-dir=tmp --exclude='*.png' 'AKIA[0-9A-Z]{16}|BEGIN (RSA |OPENSSH )?PRIVATE KEY|ghp_[A-Za-z0-9]{20,}' . > tmp/secret-scan.txt; then
  echo "secret scan found matches"
  cat tmp/secret-scan.txt
  exit 1
fi
echo "secret scan pass"
echo "dependency scan"
npm audit --omit=dev > tmp/npm-audit.txt || true
cat tmp/npm-audit.txt
if grep -q "found 0 vulnerabilities" tmp/npm-audit.txt; then
  echo "npm audit pass"
else
  echo "npm audit reported findings"
fi
worker/.venv/bin/pip install -q pip-audit >/dev/null 2>&1 || true
if worker/.venv/bin/pip-audit -r worker/requirements.txt > tmp/pip-audit.txt 2>&1; then
  echo "pip-audit pass"
else
  echo "pip-audit findings or unavailable"
  cat tmp/pip-audit.txt || true
fi
echo "container scan"
IMAGE="postgres:16-alpine@sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93"
if docker image inspect aquasec/trivy:0.58.1 >/dev/null 2>&1; then
  docker run --rm aquasec/trivy:0.58.1 image --quiet "$IMAGE" > tmp/trivy.txt
  docker run --rm aquasec/trivy:0.58.1 image --quiet --format json "$IMAGE" > tmp/trivy.json
  echo "trivy ran against $IMAGE; findings recorded in tmp/trivy.txt and tmp/trivy.json"
  python3 - <<'PY'
import json
report = json.load(open("tmp/trivy.json"))
remaining = []
for result in report.get("Results") or []:
    target = result.get("Target")
    for vuln in result.get("Vulnerabilities") or []:
        severity = vuln.get("Severity")
        if severity in ("HIGH", "CRITICAL"):
            remaining.append((severity, vuln.get("VulnerabilityID"), target, vuln.get("PkgName")))
print(f"remaining HIGH or CRITICAL findings: {len(remaining)}")
for severity, cve, target, pkg in remaining:
    print(f"{severity} {cve} {pkg} {target}")
print("container scan recorded; HIGH or CRITICAL findings do not fail this script")
PY
else
  echo "trivy image not present; container scan not run"
  exit 1
fi
