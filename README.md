# Gati — landing page

Static landing page for [usegati.com](https://usegati.com), the marketing site for Gati.

No build step, no framework, no external requests — served directly by Caddy's `file_server`.

## Deploy

Deployed from the `deploy/` repo alongside the app:

```
cd ../deploy && ./deploy.sh himujjalupadhyaya gati-01 gati-api:latest
```

Hostnames: `usegati.com` (this page), `app.usegati.com` (the product), `api.usegati.com` (API).
