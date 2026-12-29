# EV.AI on ChatGPT Sites

[Back to the project](../README.md)

This edition uses ChatGPT sign-in, a Cloudflare Worker and per-user D1 history. It includes simulated telemetry, the 12 training codes and the OBDex catalog. It does not require model keys. Use the [standalone edition](../README.md#quick-start) for local email login, PDF lookup or optional models.

## Build your own copy

1. Create your own Site in ChatGPT Sites. Use this folder as the source root. Copy [.openai/hosting.example.json](.openai/hosting.example.json) to .openai/hosting.json, replace the placeholder with your own project ID and keep the D1 binding named DB.
2. Run the following commands from this directory to rebuild the React assets and the Worker entry page.

~~~sh
npm ci --prefix client
npm run build --prefix client
node bundle-client.mjs
~~~

3. Use the Sites workflow to set up the outer project, install its dependencies, build and publish. Keep the [database migrations](drizzle) with the source. Hosted and local databases are separate.

The [API implementation](worker/diagnostics.js) expects authenticated identity headers from ChatGPT Sites. Deploy it only behind that trusted identity boundary. The repository contains no accounts, credentials or saved diagnostic history.
