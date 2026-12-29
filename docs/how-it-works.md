# How EV.AI works

[Back to the project](../README.md)

## From scanner text to an answer

The standalone app separates the reference lookup from optional model commentary. A missing model key or an unavailable provider still leaves the catalog usable.

~~~mermaid
flowchart TD
    A[React terminal] --> B[FastAPI checks session and query]
    B --> C[Extract and normalize codes]
    C --> D{Searchable PDF installed?}
    D -->|Yes| E[Collect matching passages and page numbers]
    D -->|No| F[Search remaining codes]
    E --> F
    F --> G[Simulator catalog]
    F --> H[Generic OBD-II catalog]
    F --> I[Unverified code guidance]
    G --> J[Assemble results with sources]
    H --> J
    I --> J
    J --> K[Optionally add model commentary]
    K --> L[Save per-account result and return to terminal]
~~~

[Search logic](../utils/search.py) recognizes common formatting variations. For example, CHG-002 and CHG_002 resolve to the same simulator entry. Without an explicit code, the app searches for relevant words. With a manual installed, it uses a local FAISS index for keyword search and requires an exact code match for code queries.

For a mixed request such as **U0100, ENC_001**, the app checks each code separately. U0100 has a generic entry. ENC_001 gets an explicitly unverified interpretation. To confirm a manufacturer-specific code, record the vehicle make, model, year, reporting controller and full scan-tool message.

## Optional settings for the standalone app

Create a local **.env** in the repository root only if you need these settings. Restart the server after changes. Keep secrets out of Git.

| Setting | Behavior |
| --- | --- |
| OLLAMA_MODEL | Uses a model already installed in Ollama at 127.0.0.1 on port 11434 for offline generation |
| GOOGLE_API_KEY | Enables Gemini for Online and Auto modes |
| GEMINI_MODEL | Overrides the default Gemini model name |
| EV_ACCOUNT_DB | Sets the local SQLite database path |
| COOKIE_SECURE | Set to 1 for HTTPS deployments |

**Auto** uses Gemini when a Google key is configured and otherwise follows the offline path. **Offline** keeps text lookup on the server. Browser speech recognition can depend on an external service. With Gemini enabled, questions and matching excerpts are sent to Google. Use authorized data only.

For PDF lookup, create a **data** directory at the repository root, put a text-searchable file at **data/manuals.pdf**, and restart the app. No manual is bundled. Scanned documents need OCR first. Every signed-in account on that instance can open the shared PDF. Use the page links to read the surrounding context.

## API and account storage

The [API](../api.py) serves the built React app and JSON endpoints on one origin. Visit [interactive API documentation](http://127.0.0.1:8000/docs) while it runs. Protected requests use the session cookie. POST and DELETE requests also need the **X-EV-Request** header set to **1**.

| Method and path | Purpose |
| --- | --- |
| GET /api/health | Read the configured mode, catalog counts and manual availability |
| POST /api/auth/register or /api/auth/login | Create or authenticate a standalone account |
| GET /api/auth/me | Read the current identity |
| POST /api/diagnose | Submit a query with optional mode and passage limit k from 1 to 20 |
| GET /api/codes?q=U0100 | Find up to 30 matching codes or titles |
| GET /api/telemetry | Read simulated values, histories and alerts |
| GET or DELETE /api/history | Read or clear the current account’s history |
| POST /api/auth/password or /api/auth/logout | Change the password or end the session |

[Standalone account storage](../utils/accounts.py) uses salted scrypt password hashes and expiring sessions. The default SQLite file is accounts.sqlite3. Registration is open. Email verification and recovery are not included. Keep the default server on loopback and protect database backups. Before exposing it to others, review enrollment, HTTPS, persistent storage and who can use paid models.

The [ChatGPT Sites edition](../chatgpt-site/README.md) delegates identity to the hosting platform. The Worker uses that identity to scope database queries. Never expose the Worker directly to clients that can supply their own identity headers.
