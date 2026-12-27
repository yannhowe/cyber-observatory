"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useReducedMotion } from "./useReducedMotion";

export function SearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  invalid = false,
  type = "search",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel?: string;
  invalid?: boolean;
  type?: string;
}) {
  const reduced = useReducedMotion();
  const [draft, setDraft] = useState(value);
  const [dissolving, setDissolving] = useState(false);
  const [shake, setShake] = useState(false);
  const timer = useRef(0);

  useEffect(() => {
    if (!dissolving) setDraft(value);
  }, [dissolving, value]);

  useEffect(() => {
    if (!invalid || reduced) return;
    setShake(true);
    const id = window.setTimeout(() => setShake(false), 420);
    return () => window.clearTimeout(id);
  }, [invalid, reduced, value]);

  function clear() {
    if (!draft && !value) return;
    if (reduced) {
      setDraft("");
      onChange("");
      return;
    }
    setDissolving(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setDraft("");
      onChange("");
      setDissolving(false);
    }, 220);
  }

  return (
    <div className={`search-field${dissolving ? " is-dissolving" : ""}${shake ? " is-shake" : ""}${invalid ? " is-invalid" : ""}`}>
      <Input
        type={type}
        value={dissolving ? draft : value}
        aria-label={ariaLabel}
        placeholder={placeholder}
        onChange={(event) => {
          setDissolving(false);
          setDraft(event.target.value);
          onChange(event.target.value);
        }}
      />
      {(value || draft) && (
        <button type="button" className="search-clear" aria-label="Clear search" onClick={clear}>
          <X size={14} />
        </button>
      )}
      {dissolving && <span className="search-dissolve" aria-hidden="true">{draft}</span>}
    </div>
  );
}
