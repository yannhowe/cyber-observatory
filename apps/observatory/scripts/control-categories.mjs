/**
 * Evidenced control-category labels for the static observatory export.
 * A category is added only when the summary, assertions, event types, or
 * technical details state that vector or surface. Empty stays unclassified.
 */

export const CONTROL_CATEGORIES = [
  { id: "cloud-cspm", label: "Cloud / CSPM" },
  { id: "endpoint-edr", label: "Endpoint / EDR" },
  { id: "network", label: "Network" },
  { id: "application", label: "Application" },
  { id: "identity-iam", label: "Identity / IAM" },
  { id: "third-party", label: "Third-Party / Supply Chain" },
];

export const CONTROL_CATEGORY_IDS = CONTROL_CATEGORIES.map((row) => row.id);

const EVENT_CATEGORY = [
  { id: "endpoint-edr", match: /^(ransomware|exploitation of end hosts)$/i },
  {
    id: "network",
    match: /^(exploitation of network infrastructure|(?:external|internal) denial of service)$/i,
  },
  { id: "application", match: /^exploitation of application server$/i },
];

function cleanEvidence(text) {
  return String(text || "")
    .replace(/did not name[^.]*\./gi, " ")
    .replace(/\bno backdoors?[^.]*\./gi, " ")
    .replace(/[^.]*\bunaffected\b[^.]*\./gi, " ")
    .replace(/[^.]*follow-on phishing[^.]*\./gi, " ")
    .replace(/[^.]*later added[^.]*\./gi, " ")
    .replace(/[^.]*as a precaution[^.]*\./gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function textOf(incident) {
  const details = incident.technicalDetails ?? {};
  const citations = incident.citations ?? [];
  return cleanEvidence(
    [
      incident.summary ?? "",
      ...(incident.eventTypes ?? []),
      details.initialAccess ?? "",
      details.attackVector ?? "",
      details.malwareFamily ?? "",
      details.ransomwareGroup ?? "",
      details.impactNotes ?? "",
      ...(details.affectedSystems ?? []),
      ...citations
        .filter((row) => row.predicate !== "postmortem")
        .map((row) => `${row.predicate ?? ""} ${row.value ?? ""}`),
    ].join(" . "),
  );
}

function has(text, pattern) {
  return pattern.test(text);
}

function mentionsThirdPartySurface(text) {
  if (/\bthird-party\b/i.test(text)) return true;
  if (/\bsupply[- ]chain\b/i.test(text)) return true;
  if (
    /\b(?:technology|service|hosting|software|cloud|data[- ]cent(?:er|re)|internet[- ]service|website) provider\b/i.test(
      text,
    )
  ) {
    return true;
  }
  if (/\b(?:vendor|supplier)(?:'s|’s)\b/i.test(text)) return true;
  if (/\bvendor [A-Z]/.test(text)) return true;
  if (/\b(?:externally provided|external employee-management|external cloud)\b/i.test(text)) return true;
  if (/\b(?:gift-voucher|technology) provider\b/i.test(text)) return true;
  if (/\bIBM-managed\b/i.test(text)) return true;
  if (/\b(?:held|information) on [A-Z][\w.-]+ systems\b/.test(text)) return true;
  if (/\b(?:system|systems|service|platform) operated by\b/i.test(text)) return true;
  return false;
}

export function classifyControlCategories(incident) {
  const text = textOf(incident);
  const types = (incident.eventTypes ?? []).map((value) => String(value).trim()).filter(Boolean);
  const found = new Set();

  for (const type of types) {
    for (const rule of EVENT_CATEGORY) {
      if (rule.match.test(type)) found.add(rule.id);
    }
  }

  const details = incident.technicalDetails ?? {};
  const predicates = new Set((incident.citations ?? []).map((row) => row.predicate));
  if (
    details.malwareFamily ||
    details.ransomwareGroup ||
    predicates.has("ransomware") ||
    predicates.has("ransomware_claim") ||
    predicates.has("malware_family")
  ) {
    found.add("endpoint-edr");
  }

  if (
    has(
      text,
      /\b(ransomware|malware|infostealer|trojan|wiper|rootkit|backdoor|coinminer|cryptominer|xmrig|info[- ]stealing)\b/i,
    )
  ) {
    found.add("endpoint-edr");
  }

  if (
    has(
      text,
      /\b(ddos|denial[- ]of[- ]service|vpn|virtual private network|firewall|perimeter firewall|network devices?)\b/i,
    )
  ) {
    found.add("network");
  }

  if (
    has(
      text,
      /\b(sql injection|sqli|wordpress|\bcms\b|web application|application weakness|websites?|portal|defac(?:e|ed|ement)|api endpoints?|\bapis?\b|administrator page|online application)\b/i,
    )
  ) {
    found.add("application");
  }
  if (
    types.some((type) => /^message manipulation$/i.test(type)) &&
    has(text, /\b(defac(?:e|ed|ement)|websites?|subdomains?)\b/i)
  ) {
    found.add("application");
  }

  if (
    has(
      text,
      /\b(phish(?:ing)?|spear[- ]phish(?:ing)?|credentials?|account takeover|mfa|multi[- ]factor|stolen (?:login|password|account)|login (?:details|information|page|method)|passwordless|hijacked)\b/i,
    )
  ) {
    found.add("identity-iam");
  }

  if (has(text, /\b(cloud(?:-based)?|aws|azure|gcp|google cloud|s3|cspm|virtual private cloud)\b/i)) {
    found.add("cloud-cspm");
  }
  if (has(text, /\b(?:exposed|public(?:ly)? accessible) (?:s3 |storage )?buckets?\b/i)) {
    found.add("cloud-cspm");
  }

  if (mentionsThirdPartySurface(text)) found.add("third-party");

  return CONTROL_CATEGORY_IDS.filter((id) => found.has(id));
}

export function controlCategoryLabel(id) {
  return CONTROL_CATEGORIES.find((row) => row.id === id)?.label ?? id;
}
