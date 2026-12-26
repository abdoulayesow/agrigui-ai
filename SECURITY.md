# Security

## Reporting a problem

Please report it privately with the "Report a vulnerability" button on this repository's Security tab. Do not open a public issue for a problem that could put a user's data or the running service at risk.

Include what you did, what happened and what you expected. This is a one-person project, so a reply can take several days.

## In scope

- The code in this repository: the WhatsApp webhook, the admin, partner and extension-agent endpoints, the public pages, and the handling of personal data.
- Secrets or personal data found in the repository or its history.

## Out of scope

- The limits already listed under "Known limits" in the README, unless you found a way to turn one into something worse.
- WhatsApp, Meta, Anthropic, OpenAI, Render and Neon themselves. Report those to their owners.
- Load or denial-of-service testing against the author's deployment. Test against your own copy.

## Things to know before you deploy it

- `ADMIN_API_KEY` opens every admin route, including reading a person's messages. Use 32 random ASCII characters or more.
- The marketplace rate limit and the limit on wrong admin keys trust the `CF-Connecting-IP` header. See `docs/DEPLOYMENT.md` if you do not host behind Cloudflare.
- `SEED_RESET=1 npx prisma db seed` deletes every existing row, users included. Without `SEED_RESET=1` the seed refuses to touch a database that already holds data.
- Messages from approved numbers cause paid AI calls, with no daily cap in the code. Set a monthly spending limit with Anthropic and OpenAI.
