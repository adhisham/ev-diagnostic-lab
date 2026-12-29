# EV.AI · Electric vehicle diagnostic lab

### [Open the EV.AI web app](https://ev-ai-diagnostics-lab.nimblepond26.chatgpt.site/)

Explore the battery, charging and motor examples without an account. Select **Open dashboard** and sign in with ChatGPT to look up codes and save your results.

EV.AI helps EV owners, students and technicians understand a fault code before a service visit. Enter a code from a scanner, compare possible causes with the symptoms you observed, and save the result for a technician.

**9,533 generic OBD-II entries** · **12 simulated EV faults** · **No API key required for local lookup**

[Quick start](#quick-start) · [Guided example](#guided-example) · [How it works](docs/how-it-works.md) · [ChatGPT Sites edition](chatgpt-site/README.md)

[![EV.AI homepage showing a battery fault on an illustrated electric car](docs/images/home.png)](https://ev-ai-diagnostics-lab.nimblepond26.chatgpt.site/)

> EV.AI is a training and reference tool. It has no connection to a vehicle. The telemetry is simulated, and a code alone cannot establish which part has failed.

## Quick start

Use Python 3.12, Node.js 22.14 or later, npm and Git. Run the commands from the directory where you want to clone the project.

~~~sh
git clone https://github.com/adhisham/ev-diagnostic-lab.git
cd ev-diagnostic-lab
~~~

### Windows PowerShell

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-app.txt
npm.cmd ci --prefix frontend
npm.cmd run build --prefix frontend
.\Start-EV.cmd
~~~

### macOS or Linux

~~~sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-app.txt
npm ci --prefix frontend
npm run build --prefix frontend
python -m uvicorn api:app --host 127.0.0.1 --port 8000
~~~

Open [the dashboard](http://127.0.0.1:8000), select **Create account**, and use a password of at least 12 characters. The standalone server stores accounts locally. Press Ctrl+C to stop it.

## Guided example

Suppose an AC charging session stops unexpectedly. Open **Diagnostic Terminal**, select **Offline**, and enter **CHG_002**. This simulator example describes a pilot signal fault. Record when charging stopped and any message the station displayed. The source label tells you this is a training scenario.

![Terminal response to CHG_002 with a simulator source label](docs/images/terminal.png)

Try these inputs to see how the source changes.

| Input | What to look for |
| --- | --- |
| U0100 | A generic communication code with possible causes and symptoms from OBDex |
| ENC_001 | An unverified code with a possible encoder interpretation and the details needed to confirm it |
| P0A80, CHG_002 | A generic OBD-II entry and a simulator example in one response |
| motor overheating | Keyword matches from the training catalog |

### Follow a simulated alert

**Fleet Telemetry** refreshes every three seconds. Compare voltage, state of charge, temperature and motor speed. Choose **Open in terminal** on an alert to copy its code into the diagnostic input.

![Simulated EV telemetry with trend charts and alert details](docs/images/telemetry.png)

### Search and save a result

Search **Knowledge Base** by code or keyword, then select a result to open it in the terminal. **System Config** lets you adjust voice settings, export your history as text or clear it. Each account retains its latest 50 completed queries.

![Knowledge base search for U0100 showing the matching communication fault](docs/images/search.png)

## Choose an edition

| | Standalone app | ChatGPT Sites app |
| --- | --- | --- |
| Source | [React frontend](frontend/src) and [FastAPI server](api.py) | [React client](chatgpt-site/client/src) and [Worker](chatgpt-site/worker/diagnostics.js) |
| Identity | Email and password on your server | ChatGPT sign-in |
| History | SQLite by default | D1, scoped to each visitor |
| Lookup | Bundled catalogs, optional searchable PDF, optional Gemini or Ollama | Bundled catalogs and simulator examples |

The two editions have separate accounts and history. Use the live web app above or follow the setup guide to run your own copy.

## Development

Keep the API running on port 8000. In another terminal, run **npm run dev --prefix frontend** for the Vite development server. On Windows, use npm.cmd if PowerShell blocks npm scripts. The dev server proxies API calls to FastAPI. Rebuild after editing the frontend to update the app served on port 8000.

With the Python virtual environment active, run the checks below. The tests use temporary accounts, a generated test PDF and mocked model responses.

~~~sh
python -m unittest discover -s tests -v
npm run lint --prefix frontend
npm run build --prefix frontend
~~~

See [How EV.AI works](docs/how-it-works.md) for the lookup rules, optional models, PDF setup, API routes and privacy considerations.

## Data credits

The generic definitions, selected causes and symptoms come from the [OBDex dataset](https://github.com/foerbsnavi/OBDex), distributed under [CC0 1.0](utils/OBDex-LICENSE.txt). The [12 simulator entries](frontend/src/codes.json) are separate training examples. Screenshots show a temporary demonstration account.
