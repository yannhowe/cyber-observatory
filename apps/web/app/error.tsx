"use client";

export default function ErrorState({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert">
      <h1 className="text-xl mb-2">Public records could not be loaded</h1>
      <p className="text-sm mb-3">The observatory returned an error. No private records are shown.</p>
      <button className="border border-amber px-3 py-1" type="button" onClick={() => reset()}>Try again</button>
    </div>
  );
}
