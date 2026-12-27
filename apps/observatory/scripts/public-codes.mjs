/**
 * Permanent public codes for incidents and source reports.
 * UUIDs remain the internal primary keys. Codes are assigned once from
 * existing dates and stable identifiers so the sequence stays deterministic.
 */

export const INCIDENT_CODE_RE = /^INC-\d{4}-\d{4}$/;
export const REPORT_CODE_RE = /^RPT-\d{4}-\d{4}$/;

export function yearFromDates(...values) {
  for (const value of values) {
    const text = String(value || "").trim();
    const match = text.match(/^(\d{4})-/);
    if (match) return match[1];
  }
  return "";
}

export function formatCode(prefix, year, sequence) {
  return `${prefix}-${year}-${String(sequence).padStart(4, "0")}`;
}

function compareText(left, right) {
  return String(left || "").localeCompare(String(right || ""));
}

export function assignIncidentCodes(incidents) {
  const ranked = [...incidents].sort((left, right) => {
    const leftYear = yearFromDates(left.attackOn, left.disclosedOn);
    const rightYear = yearFromDates(right.attackOn, right.disclosedOn);
    return (
      compareText(leftYear, rightYear) ||
      compareText(left.attackOn || left.disclosedOn, right.attackOn || right.disclosedOn) ||
      compareText(left.disclosedOn, right.disclosedOn) ||
      compareText(left.slug, right.slug)
    );
  });
  const nextByYear = new Map();
  const codes = new Map();
  for (const incident of ranked) {
    const year = yearFromDates(incident.attackOn, incident.disclosedOn);
    if (!year) {
      throw new Error(`Cannot assign an incident code without a year: ${incident.slug}`);
    }
    const sequence = (nextByYear.get(year) || 0) + 1;
    nextByYear.set(year, sequence);
    codes.set(incident.id, formatCode("INC", year, sequence));
  }
  return codes;
}

export function assignReportCodes(articles) {
  const ranked = [...articles].sort((left, right) => {
    const leftYear = yearFromDates(left.publishedAt, left.fetchedAt);
    const rightYear = yearFromDates(right.publishedAt, right.fetchedAt);
    return (
      compareText(leftYear, rightYear) ||
      compareText(left.publishedAt || left.fetchedAt, right.publishedAt || right.fetchedAt) ||
      compareText(left.canonicalUrl, right.canonicalUrl) ||
      compareText(left.id, right.id)
    );
  });
  const nextByYear = new Map();
  const codes = new Map();
  for (const article of ranked) {
    const year = yearFromDates(article.publishedAt, article.fetchedAt) || "1970";
    const sequence = (nextByYear.get(year) || 0) + 1;
    nextByYear.set(year, sequence);
    codes.set(article.id, formatCode("RPT", year, sequence));
  }
  return codes;
}

export function parseSqlValue(input, start) {
  let i = start;
  while (i < input.length && /\s/.test(input[i])) i += 1;
  if (input.startsWith("NULL", i)) return { value: null, next: i + 4 };
  if (input.startsWith("false", i)) return { value: false, next: i + 5 };
  if (input.startsWith("true", i)) return { value: true, next: i + 4 };
  if (input.startsWith("ARRAY[]", i)) {
    const rest = input.slice(i);
    const cast = rest.match(/^ARRAY\[\]::[a-zA-Z0-9_[\]]+/);
    return { value: [], next: i + (cast ? cast[0].length : "ARRAY[]".length) };
  }
  if (input.startsWith("ARRAY[", i)) {
    i += 6;
    const items = [];
    while (i < input.length && input[i] !== "]") {
      while (i < input.length && /[\s,]/.test(input[i])) i += 1;
      if (input[i] === "]") break;
      const parsed = parseSqlValue(input, i);
      items.push(parsed.value);
      i = parsed.next;
    }
    return { value: items, next: i + 1 };
  }
  if (input[i] === "'") {
    i += 1;
    let value = "";
    while (i < input.length) {
      if (input[i] === "'" && input[i + 1] === "'") {
        value += "'";
        i += 2;
        continue;
      }
      if (input[i] === "'") {
        i += 1;
        break;
      }
      value += input[i];
      i += 1;
    }
    return { value, next: i };
  }
  const num = input.slice(i).match(/^-?\d+(?:\.\d+)?/);
  if (num) return { value: Number(num[0]), next: i + num[0].length };
  throw new Error(`Unable to parse SQL value at ${i}: ${input.slice(i, i + 40)}`);
}

export function parseInsertRows(sql, table) {
  const marker = `INSERT INTO ${table} (`;
  const rows = [];
  let from = 0;
  while (from < sql.length) {
    const start = sql.indexOf(marker, from);
    if (start === -1) break;
    const valuesAt = sql.indexOf("VALUES", start);
    if (valuesAt === -1) break;
    let i = valuesAt + 6;
    while (i < sql.length) {
      while (i < sql.length && /\s/.test(sql[i])) i += 1;
      if (sql[i] !== "(") break;
      i += 1;
      const row = [];
      while (i < sql.length) {
        while (i < sql.length && /\s/.test(sql[i])) i += 1;
        if (sql[i] === ")") {
          i += 1;
          break;
        }
        const parsed = parseSqlValue(sql, i);
        row.push(parsed.value);
        i = parsed.next;
        while (i < sql.length && /\s/.test(sql[i])) i += 1;
        if (sql[i] === ",") i += 1;
      }
      rows.push(row);
      while (i < sql.length && /[\s,]/.test(sql[i])) i += 1;
      if (sql[i] === ";") {
        i += 1;
        break;
      }
    }
    from = i;
  }
  return rows;
}
