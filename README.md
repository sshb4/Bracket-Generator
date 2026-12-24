# Bates Brackets

A web app to:
- continue as a guest for the current browser session, then optionally register to keep brackets
- register/login
- auto-login immediately after signup
- recover account password via email link
- create brackets by pasting one team per line
- auto-size bracket to next power of two
- pick BYE teams when needed
- seed in pasted order or random
- invite collaborators by email
- vote match winners (winner of each match is based on current vote totals)
- see live vote standings on each matchup
- save brackets per user account
- share via code or link
- share a filled bracket copy or an empty bracket copy

## Run locally

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000

## Deploy on Vercel

Vercel wipes local files, so SQLite can't hold data there. Set these environment variables, then redeploy:

- `DATABASE_URL` (or `POSTGRES_URL`): a hosted Postgres connection string. Adding a Postgres database such as Neon from the project's **Storage** tab sets this for you.
- `SECRET_KEY`: a long random string, e.g. from `python3 -c "import secrets; print(secrets.token_hex(32))"`. Without it, login cookies can be forged.

Tables are created automatically on first request.

## Email setup (free API)

This project is wired for Resend as an email provider.

Optional environment variables:

```bash
export RESEND_API_KEY="your_resend_key"
export FROM_EMAIL="Bates Brackets <onboarding@your-domain.com>"
```

If `RESEND_API_KEY` is not set, invites and recovery links are still generated, but email delivery is skipped and links are logged to server output.

## Notes

- Without `DATABASE_URL`, data is stored in `app.db` (SQLite) in the project root.
- Existing databases are migrated automatically on app start.

## Guest play

Open `/play` to build a bracket without an account or database. The server generates
the initial matchups. Picks, undo, and reset run in the browser. Return to
`/play` in the same tab to resume. Closing the tab ends access. This mode does
not support share codes, invitations, or saving to an account.

On Vercel without Postgres, Continue as Guest uses this mode by default.
With shared storage, solo guest picks appear immediately and sync in click order.
If the server rejects a save, the open bracket remains playable in the tab.
