import { publicQuery } from "./db";

export async function membersBy(ids: string[], sql: string, params: unknown[] = []) {
  if (!ids.length) return [] as { key: string; slug: string; id: string }[];
  return publicQuery<{ key: string; slug: string; id: string }>(sql, [ids, ...params]);
}

export function groupMembers(rows: { key: string; slug: string; id: string }[]) {
  const map = new Map<string, { slugs: string[]; ids: string[] }>();
  for (const row of rows) {
    const current = map.get(row.key) || { slugs: [], ids: [] };
    if (!current.ids.includes(row.id)) {
      current.ids.push(row.id);
      current.slugs.push(row.slug);
    }
    map.set(row.key, current);
  }
  return map;
}
