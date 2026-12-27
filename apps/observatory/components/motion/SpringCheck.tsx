"use client";

export function SpringCheck({ active }: { active: boolean }) {
  return (
    <svg className={`spring-check${active ? " is-on" : ""}`} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.2 8.4 6.4 11.6 12.8 4.4" />
    </svg>
  );
}
