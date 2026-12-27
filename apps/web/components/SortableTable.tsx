"use client";

import { useMemo, useState } from "react";

type Row = { id: string; slug: string; public_code: string; disclosed_on: string; status: string; summary: string };

export function SortableTable({ rows }: { rows: Row[] }) {
  const [key, setKey] = useState<keyof Row>("disclosed_on");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const sorted = useMemo(() => {
    return [...rows].sort((a, b) => {
      const left = String(a[key]);
      const right = String(b[key]);
      return dir === "asc" ? left.localeCompare(right) : right.localeCompare(left);
    });
  }, [rows, key, dir]);

  function toggle(next: keyof Row) {
    if (key === next) setDir(dir === "asc" ? "desc" : "asc");
    else {
      setKey(next);
      setDir("asc");
    }
  }

  return (
    <table data-chart="Sortable incident table">
      <thead>
        <tr>
          {(["public_code", "slug", "disclosed_on", "status", "summary"] as const).map((column) => (
            <th key={column}>
              <button type="button" onClick={() => toggle(column)} aria-sort={key === column ? (dir === "asc" ? "ascending" : "descending") : "none"}>
                {column}
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sorted.map((row) => (
          <tr key={row.id} data-incident-id={row.id}>
            <td><a href={`/incidents/${row.public_code || row.slug}`}>{row.public_code}</a></td>
            <td><a href={`/incidents/${row.public_code || row.slug}`}>{row.slug}</a></td>
            <td>{row.disclosed_on}</td>
            <td>{row.status}</td>
            <td>{row.summary}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
