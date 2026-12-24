export default function Login() {
  return (
    <form action="/api/admin/login" method="post" className="max-w-sm border border-line bg-panel p-4">
      <h1 className="text-xl mb-3">Owner sign-in</h1>
      <label className="block text-sm mb-2">Username<input className="block w-full bg-ink border border-line px-2 py-1" name="username" autoComplete="username" /></label>
      <label className="block text-sm mb-2">Password<input className="block w-full bg-ink border border-line px-2 py-1" name="password" type="password" autoComplete="current-password" /></label>
      <button className="border border-amber px-3 py-1" type="submit">Sign in</button>
    </form>
  );
}
