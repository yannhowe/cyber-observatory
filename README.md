# SENA Cyber Observatory

Personal independent portfolio observatory maintained by Yann Howe Kwan. Local and hosted copies list the 870 real disclosed incidents. Parser fixtures stay in worker tests and are not published.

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
