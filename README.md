# Cloudy.Email MCP

Official local Model Context Protocol server for Node.js 22 or newer. Use it to preview drafts, check website authentication and inspect list metadata on eligible websites. No send, publish, import, membership update, credit adjustment or billing tools are registered. Keep this project on a trusted machine.

## Quick start

For a local stdio client, add this entry under your existing MCP servers or use this complete configuration for a new setup.

```json
{
  "mcpServers": {
    "cloudy-email": {
      "command": "npx",
      "args": ["-y", "@cloudy-email/mcp@0.1.1"],
      "env": { "CLOUDY_MCP_MODE": "demo" }
    }
  }
}
```

Ask the assistant to call `cloudy_status`, then `cloudy_lists` with purpose `marketing`. Demo mode returns fictional results.

## Production read access

Install with `npm install --ignore-scripts @cloudy-email/mcp@0.1.1` in a trusted directory. Configure the client to launch the absolute path to `node_modules/.bin/cloudy-email-mcp` there. Inject the following server environment variables through your local secret manager before launch.

| Variable | Value |
| --- | --- |
| CLOUDY_MCP_MODE | read |
| CLOUDY_WEBSITE | Website UUID from Developers |
| CLOUDY_API_KEY | Matching production API key from Developers |

Use a separate process for each website. Run `cloudy_status` first. Expect authenticated true, keyMode live and deliveryEnabled false. The SDK checks the website, mode and scope again before every list request. Each read uses two API requests and is subject to rate limits. The Contacts API separately enforces website eligibility, so an authenticated key can still receive a permission error. List access is limited to approved websites. Never give a remote or shared MCP host your production key.

See the [Cloudy.Email API documentation](https://app.cloudy.email/docs/).

## Source development and fictional data

Run `npm ci --ignore-scripts` then `npm test`. The suite builds a local demo and briefly listens on an ephemeral IPv4 loopback port. It needs no account. For a standard MCP client launch `node src/stdio.mjs` with CLOUDY_MCP_MODE=demo. The process speaks JSON-RPC on standard input and output. A terminal by itself is not a chat interface.

The generated build/demo.cjs and build/cloudy-demo.mcpb always use fictional data, even if a key is present. Neither includes the Cloudy.Email SDK. Run `npm run bundle` after moving this directory or changing Node versions. This regenerates the client configurations with absolute paths. Do not share those machine-specific paths publicly.

- Claude Desktop — the unsigned local MCPB is a demo extension. Alternatively merge the single entry under mcpServers from build/claude_desktop_config.json into the existing configuration, preserving other entries. Restart the client after saving work. Use only one method.
- Cursor — merge the server entry from build/cursor-mcp.json into the project’s .cursor/mcp.json. Review the command before enabling. Remove the entry after testing.
- ChatGPT — requires a supported remote MCP connection. The web-standard handler in src/demo-http.mjs supports Streamable HTTP with JSON responses, POST only. It has no customer access and cannot read local credentials. No public endpoint is provided. A hosted test requires HTTPS or a supported secure tunnel, explicit account approval and teardown. Do not expose a live key through this handler.

For each app, list the tools, call cloudy_status with no arguments, then call cloudy_lists with purpose marketing. Expect deliveryEnabled false, mode demo and one example marketing list. Use cloudy_list_summary with its listId to see 42 example contacts. Call cloudy_simulate with fictional subject, text and eventId. Expect sent false and creditsUsed 0. Do not provide real personal data or credentials.

## Stdio modes

- demo (default) — no credentials or API calls. The simulation response is an example, with no persistence or replay tracking.
- test — set CLOUDY_MCP_MODE=test, CLOUDY_API_KEY to a simulation key, CLOUDY_WEBSITE to its website UUID, and CLOUDY_FROM to a verified sender. Status checks the key. Simulation uses Cloudy’s test endpoint with a fixed example recipient, consumes test quota and requires a stable event ID. No list access.
- read — set CLOUDY_MCP_MODE=read, CLOUDY_WEBSITE and a matching production key. Only status, list metadata, counts and local helpers are exposed. The underlying production key can have wider privileges. Keep it in a trusted local secret store, outside chats, source files and shared configuration. Never expose this mode remotely. List names may contain private or untrusted text and will be visible to the host when requested.

All modes offer cloudy_docs, cloudy_template and cloudy_draft. Drafts return escaped HTML and plain text to the client. They are not saved in Cloudy. No real addresses or password-reset tokens should be placed in prompts. Credentials and website selection are never tool inputs.

## Test coverage

The MCP reference client exercises stdio, the two desktop configurations, the extracted bundle and Web Standard requests. The OpenAI Agents core test calls stdio and an actual loopback HTTP server with tracing disabled. No models are called. Connected modes use the published SDK with mocked network responses. Native app installation, account authorization and hosted integrations require separate verification.

## License

MIT. See LICENSE.

## Related Cloudy.Email projects

[API quickstart](https://app.cloudy.email/docs/) · [Node.js and TypeScript](https://www.npmjs.com/package/@cloudy-email/sdk) · [Python](https://pypi.org/project/cloudy-email/) · [MCP setup](https://app.cloudy.email/mcp/) · [MCP package](https://www.npmjs.com/package/@cloudy-email/mcp) · [Starter projects](https://github.com/marufyusupov/cloudy-email-integrations) · [Developer guides](https://app.cloudy.email/guides/)
