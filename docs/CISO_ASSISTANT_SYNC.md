# Keeping CISO Assistant up to date

[Українською](CISO_ASSISTANT_SYNC.uk.md)

Kreslenyk publishes a [CISO Assistant](https://github.com/intuitem/ciso-assistant-community) library for each mapped act, its mapping to ISO/IEC 27001:2022 and NIST CSF 2.0, and the cyber risk scenarios. When an act is amended, a mapping reviewed or a scenario added, the library's version goes up. CISO Assistant does not check our site by itself, so `ciso_assistant_sync.py` does it for you: it compares the versions on the site with those in your instance, uploads the newer ones and applies the update, as the **Update** button in CISO Assistant's library catalog does.

The script runs on your side, on a schedule. The site never reaches your instance and never sees your token.

## What it changes and what it does not

- It updates **only the Kreslenyk libraries you have already loaded**. To load new ones, name them with `--add`.
- An update is CISO Assistant's own library update: new and changed requirements, threats and reference controls appear in your audits and risk assessments that use the library. Your answers, applied controls, assets and ratings stay.
- A requirement missing from a new version is deleted by CISO Assistant together with its assessment. So an update that removes a requirement, threat or reference control is **held**: the report says which version removed what, and the script exits with code 1. Read the note, then rerun with `--allow-removals` to apply it. Mapping libraries are not held: a removed mapping deletes none of your work.
- If a framework's score boundaries change, CISO Assistant asks a person to choose how to convert the scores. The script then stops on that library, reports "needs a decision" and exits with code 1: open the library catalog in CISO Assistant and press **Update** there.

## Set up

1. **Get the script.** Download [`ciso_assistant_sync.py`](https://ivan-gokin.github.io/grc-foundation-ua/data/ciso-assistant/ciso_assistant_sync.py) (Python 3.9 or later, no packages to install).
2. **Create a token.** In CISO Assistant: **My Profile → Settings → Personal access tokens**, generate a token. The user must be allowed to add libraries (an administrator by default). Give it an expiry date and keep it in a secret store, not in the script.
3. **Try it.**

   ```sh
   export CA_URL=https://ciso.example.org      # your instance; /api is added if missing
   export CA_TOKEN=...                         # the token from step 2
   python3 ciso_assistant_sync.py --dry-run
   ```

   If the instance answers on another address for the API (for example `http://host:8000/api` for the backend), use that as `CA_URL`. For an internal certificate, add `--ca-file /path/to/ca.pem`.
4. **Run it.** `python3 ciso_assistant_sync.py` updates what you have loaded. To load more:

   ```sh
   python3 ciso_assistant_sync.py --add ua-nbu-95-2017 risk-scenarios   # an act brings its mapping
   python3 ciso_assistant_sync.py --add all                             # every Kreslenyk library
   ```

   The ids are those of the register (`ua-nbu-95-2017`), as listed in [`index.json`](https://ivan-gokin.github.io/grc-foundation-ua/data/ciso-assistant/index.json).

The report lists each library that changed, its old and new version, and what changed in it:

```text
Kreslenyk -> https://ciso.example.org/api: 12 libraries checked, 2 to change, 0 failed
  update  ua-nbu-95-2017                   2026111800 -> 2026120200   updated
          Changes in version 2026120200 (data data-2026.12.02), requirements: 2 changed (...)
```

## Run it on a schedule

Weekly is enough: the register changes a few times a month.

**cron**, on a host that can reach the instance:

```cron
# Mondays at 06:17; the token is in a root-only file
17 6 * * 1  . /etc/kreslenyk-sync.env && python3 /opt/kreslenyk/ciso_assistant_sync.py >> /var/log/kreslenyk-sync.log 2>&1
```

**GitHub Actions** (or any CI with a runner that can reach the instance), with `CA_URL` and `CA_TOKEN` as repository secrets:

```yaml
name: Kreslenyk → CISO Assistant
on:
  schedule: [{cron: "17 6 * * 1"}]
  workflow_dispatch:
jobs:
  sync:
    runs-on: self-hosted        # a runner inside your network
    steps:
      - run: curl -fsSLO https://ivan-gokin.github.io/grc-foundation-ua/data/ciso-assistant/ciso_assistant_sync.py
      - run: python3 ciso_assistant_sync.py
        env:
          CA_URL: ${{ secrets.CA_URL }}
          CA_TOKEN: ${{ secrets.CA_TOKEN }}
```

To review changes before they land, run with `--dry-run` on the schedule and apply by hand. `--json` prints the report for other tools.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Done, or nothing to do |
| 1 | At least one library failed, was held for removals, or needs a decision in CISO Assistant; the others were updated |
| 2 | Bad arguments, or the site or the instance could not be reached, or the token was refused |

## How it works

The build publishes `data/ciso-assistant/index.json`: every library with its file, URN, version, kind, dependencies and change note. The script reads it, lists the loaded libraries from `GET /api/loaded-libraries/`, uploads each newer file to `POST /api/stored-libraries/upload/` and applies it with `GET /api/loaded-libraries/<urn>/update/`. Acts go first, then the risk scenarios, then the mappings, because a mapping library depends on its act (and on CISO Assistant's own ISO/IEC 27001 and CSF 2.0 libraries, which ship with it). `scripts/test_ciso_assistant_sync.py` runs it against a stand-in instance in CI.

It has been checked against CISO Assistant's source, not yet against a live instance: if a call fails on yours, [open an issue](https://github.com/Ivan-Gokin/grc-foundation-ua/issues) with the report.
