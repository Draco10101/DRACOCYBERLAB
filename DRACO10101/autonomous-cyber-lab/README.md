# DRACO10101 — Autonomous Cyber Lab (Core v1.0)

Independent, offline-first multi-agent defensive framework built for authorised security assessment, log review, vulnerability intelligence matching, configuration auditing, human-approved remediation, and reporting.

## Design Boundaries
- Runs cleanly on Android Termux and Windows/Linux without Docker, background daemons, or an AI API.
- **Scope Controller** blocks any target without an active, non-expired, documented authorisation reference.
- **Human Approval Gate** queues every defensive recommendation as `pending_approval` — agents never apply system changes autonomously.
- **Zero shell execution**: no `subprocess`, `os.system`, `eval`, or `exec` calls.
- **Strict HTTP security headers**: FastAPI emits `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. Dashboard CSS/JS are served as external static files so `script-src 'self'; style-src 'self'` works without inline scripts.

## Quick Start — Android Termux (Pure Stdlib CLI)
```bash
cd DRACO10101/autonomous-cyber-lab
python3 -m unittest discover -s tests -v
python3 -m agents.coordinator --target tecra-a9-lab --mode OFFLINE --export-md
```

## Quick Start — Optional FastAPI Local Server (Termux or Windows)
```bash
pip install -r requirements.txt
# Optional: protect write endpoints with a local bearer token
export DRACO_API_TOKEN="your-random-local-token"
python3 app.py
# Open http://127.0.0.1:8000
```

## Windows PowerShell Note
All filesystem paths use `pathlib.Path`. On Windows, swap `python3` with `py` and `export` with `$env:DRACO_API_TOKEN = "..."`.

## Included Hardening Baselines
- `config/security_headers.conf`: Reverse-proxy template for CSP (`script-src 'self'`, `style-src 'self'`), HSTS, `nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- `android/HardenedWebViewConfig.java`: Locked-down `WebSettings` disabling file/content URL access and mixed content.
- `middleware/draco-guard.js`: Lightweight Node.js/Express edge defence middleware with bounded client tracking, decoded trap-path matching, scanner UA filtering, and configurable `trustProxy` (defaults to `false`).

