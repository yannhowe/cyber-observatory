export const dynamic = "force-dynamic";

export default function Collected() {
  return (
    <div>
      <h1 className="text-2xl mb-2">Collected titles are not incident records</h1>
      <p className="text-sm">The public record lists real disclosed incidents only. Unrelated collected titles are not shown. Full article text is not published. <a href="/incidents">Open the incident list</a>.</p>
    </div>
  );
}
