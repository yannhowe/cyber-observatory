"use client";

import { useEffect, useState, type ReactNode } from "react";

export function AdminForm({ action, children }: { action: string; children: ReactNode }) {
  const [csrf, setCsrf] = useState("");
  useEffect(() => {
    const match = document.cookie.split("; ").find((part) => part.startsWith("sena_csrf="));
    setCsrf(match ? decodeURIComponent(match.split("=")[1]) : "");
  }, []);
  return (
    <form action="/api/admin/action" method="post" className="border border-line p-3 mb-3 grid gap-2">
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="action" value={action} />
      {children}
      <label className="text-xs">Reason<input className="block w-full bg-ink border border-line px-2 py-1" name="reason" required /></label>
      <button className="border border-amber px-3 py-1 w-fit" type="submit">Apply</button>
    </form>
  );
}
