import { config } from "./config";
import { publicQuery } from "./db";

export async function facetOptions() {
  const sectors = await publicQuery<{ value: string }>(`SELECT DISTINCT sector AS value FROM public_organisations WHERE sector IS NOT NULL ORDER BY 1`);
  const organisations = await publicQuery<{ value: string; label: string }>(`SELECT slug AS value, name AS label FROM public_organisations ORDER BY name`);
  const eventTypes = await publicQuery<{ value: string }>(`SELECT DISTINCT unnest(event_types) AS value FROM public_incidents ORDER BY 1`);
  const vectors = await publicQuery<{ value: string }>(`SELECT DISTINCT value_text AS value FROM public_assertions WHERE predicate = 'initial_access' AND value_text IS NOT NULL ORDER BY 1`);
  const actors = await publicQuery<{ value: string }>(
    config.realPublic
      ? `SELECT slug AS value FROM public_entities WHERE kind = 'actor' AND claim_only = false AND slug NOT LIKE 'fixture%' ORDER BY 1`
      : `SELECT slug AS value FROM public_entities WHERE kind = 'actor' ORDER BY 1`,
  );
  const products = await publicQuery<{ value: string }>(
    `SELECT DISTINCT v.product AS value
     FROM public_vulnerabilities v
     WHERE v.product IS NOT NULL
       AND (
         v.is_demo
         OR EXISTS (SELECT 1 FROM public_incident_cves c WHERE c.cve_id = v.cve_id)
       )
     ORDER BY 1`,
  );
  const cves = await publicQuery<{ value: string }>(
    `SELECT v.cve_id AS value
     FROM public_vulnerabilities v
     WHERE v.is_demo
        OR EXISTS (SELECT 1 FROM public_incident_cves c WHERE c.cve_id = v.cve_id)
     ORDER BY 1`,
  );
  const techniques = await publicQuery<{ value: string }>(
    config.realPublic
      ? `SELECT DISTINCT external_id AS value FROM terms
         WHERE framework_id NOT LIKE '%fixture%'
         ORDER BY 1
         LIMIT 40`
      : `SELECT DISTINCT external_id AS value FROM terms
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
