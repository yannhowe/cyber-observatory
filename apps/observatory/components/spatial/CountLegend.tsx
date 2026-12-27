import { COUNT_STEPS } from "./count-scale";

export function CountLegend({ theme }: { theme: "dark" | "light" }) {
  return (
    <aside className="map-count-legend" aria-label="Incident count colour scale">
      <p className="map-count-legend-title">Incidents</p>
      <ul>
        {COUNT_STEPS.map((step) => (
          <li key={step.label}>
            <span
              className="map-count-swatch"
              style={{ background: theme === "light" ? step.light : step.dark }}
              aria-hidden="true"
            />
            <span>{step.label}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
