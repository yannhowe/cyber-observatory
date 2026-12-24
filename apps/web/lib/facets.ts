import { publicQuery } from "./db";

export async function facetOptions() {
  const sectors = await publicQuery<{ value: string }>(`SELECT DISTINCT sector AS value FROM public_organisations WHERE sector IS NOT NULL ORDER BY 1`);
  const organisations = await publicQuery<{ value: string; label: string }>(`SELECT slug AS value, name AS label FROM public_organisations ORDER BY name`);
  const eventTypes = await publicQuery<{ value: string }>(`SELECT DISTINCT unnest(event_types) AS value FROM public_incidents ORDER BY 1`);
  const vectors = await publicQuery<{ value: string }>(`SELECT DISTINCT value_text AS value FROM public_assertions WHERE predicate = 'initial_access' AND value_text IS NOT NULL ORDER BY 1`);
  const actors = await publicQuery<{ value: string }>(`SELECT slug AS value FROM public_entities WHERE kind = 'actor' ORDER BY 1`);
  const products = await publicQuery<{ value: string }>(`SELECT DISTINCT product AS value FROM public_vulnerabilities WHERE product IS NOT NULL ORDER BY 1`);
  const cves = await publicQuery<{ value: string }>(`SELECT cve_id AS value FROM public_vulnerabilities ORDER BY 1`);
  const techniques = await publicQuery<{ value: string }>(
    `SELECT DISTINCT external_id AS value FROM terms
     WHERE framework_id LIKE 'attack-fixture%'
     ORDER BY 1`,
  );
  return {
    sectors: sectors.map((row) => row.value),
    organisations,
    eventTypes: eventTypes.map((row) => row.value),
    vectors: vectors.map((row) => row.value),
    actors: actors.map((row) => row.value),
    products: products.map((row) => row.value),
    cves: cves.map((row) => row.value),
    techniques: techniques.map((row) => row.value),
    clouds: ["confirmed", "unknown"],
  };
}
