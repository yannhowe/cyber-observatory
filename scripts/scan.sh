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
if docker image inspect aquasec/trivy:0.58.1 >/dev/null 2>&1; then
  docker run --rm aquasec/trivy:0.58.1 image --quiet postgres:16-alpine > tmp/trivy.txt
  echo "trivy ran; findings recorded in tmp/trivy.txt"
  grep -E "Total:|CVE-" tmp/trivy.txt | head -20 || true
else
  echo "trivy image not present; container scan not run"
fi
