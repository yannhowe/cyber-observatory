# Open Directory of Cyber Incidents

Personal independent public directory maintained by Yann Howe Kwan. Local and hosted copies list the 946 real disclosed incidents, including claimed leak-site rows kept distinct from confirmed breaches. Parser fixtures stay in worker tests and are not published. The directory is evidence-backed and maintainable: each published row keeps cited sources and does not invent missing fields.

## One bootstrap command

```bash
./scripts/bootstrap.sh
```

## One verification command

```bash
./scripts/verify.sh
```

Open http://127.0.0.1:3000. Owner console: http://127.0.0.1:3000/admin with the local fixture in `.env.example`.

The static Pages shell lives in `apps/observatory`. Build it with `npm run build` in that directory. The intended public URL is `https://yannhowe.github.io/cyber-observatory/`.

Production activation, paid services and live collection stay disabled until the owner approves them.
