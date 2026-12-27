export function HydrationSkeleton() {
  return (
    <main className="stage hydration-skeleton" aria-busy="true" aria-live="polite">
      <p className="telemetry">Loading the incident directory…</p>
      <div className="skeleton-block skeleton-kicker" />
      <div className="skeleton-readout">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="skeleton-block skeleton-kpi" style={{ animationDelay: `${index * 70}ms` }} />
        ))}
      </div>
      <div className="skeleton-block skeleton-globe" />
      <div className="skeleton-charts">
        <div className="skeleton-block skeleton-chart" />
        <div className="skeleton-block skeleton-chart" />
      </div>
    </main>
  );
}

export function ChartSkeleton({ label = "Loading chart…" }: { label?: string }) {
  return (
    <div className="chart-skeleton" aria-busy="true">
      <span className="telemetry">{label}</span>
      <div className="skeleton-block skeleton-chart" />
    </div>
  );
}

export function SpatialSkeleton({ label }: { label: string }) {
  return (
    <div className="spatial-fallback spatial-skeleton" aria-busy="true">
      <span className="telemetry">{label}</span>
      <div className="skeleton-block skeleton-globe" />
    </div>
  );
}
