# Rex Vault

Unofficial desktop Obsidian prototype: dedicated Rex sessions, snapshot console, approval-gated agent bridge. Repository: Zpankz/rex-vault.

## Status

Version 0.1.0 is desktop-only and experimental. No live Rex/Obsidian or physical-device acceptance has been performed. Mobile support is not implemented. Session scope is NOT an OS sandbox. Commands run as the server account. Use a disposable vault/session first.

## BRAT installation

After the 0.1.0 prerelease is published, add `Zpankz/rex-vault` in BRAT, select 0.1.0 if necessary, and enable Rex Vault Workbench. The preserved plugin ID is rex-vault-workbench. Assets: main.js, manifest.json, styles.css. Rex must be installed separately through Superlogical.

Set the absolute Rex binary path in plugin settings. Open the ribbon terminal, approve Start server, refresh, create a session, then review/send a harmless command. This is a snapshot console, NOT an interactive VT emulator.

State lives outside vault sync under ~/.rex-vault-workbench/<canonical-vault-path-hash>/. The detached server is not intentionally stopped when Obsidian closes. Native Rex/SSH access bypasses plugin approval gates.

## Agents and remote access

Explicitly enable the loopback agent bridge. Copy its discovery-file PATH, not its secret. Run `python3 /absolute/path/agent_mcp.py /absolute/path/agent.json` as a stdio MCP server. Legacy MCP revision 2025-03-26; tools: rex_status, rex_sessions, rex_blocks, rex_capture, rex_command. Commands require exact one-time approval in Obsidian. Never automatically retry uncertain writes. Terminal output is untrusted agent input.

Use independently configured SSH and verified host keys for remote Rex access. For remote agents run the stdio adapter on the Obsidian host over SSH; do not expose the loopback HTTP bridge publicly. Obsidian must stay open for plugin bridge access. No automatic SSH/firewall configuration or vault mounting is provided.

## Checks and releases

Node 18+, Python 3.9+: `npm run check`; `python3 -m py_compile agent_mcp.py`. Included tests cover ownership rejection, approval/denial, no-replay writes, request disconnect handling and local HTTP authentication using fixtures. They do not establish live compatibility. The preserved bundled main.js is the baseline source; original unbundled sources/tests were not included among recovered attachments.

The release workflow runs checks on main pushes and creates GitHub prerelease/tag 0.1.0 with the three BRAT assets if it does not already exist. Existing releases are not overwritten. Live-test the installed Rex CLI flags/JSON schemas, UI, server lifecycle, SSH and approvals before real use.

## Mobile follow-up

Implement a Node-free mobile client, authenticated HTTPS companion gateway, per-device revocable pairing, background/resume handling, and touch/keyboard layout. Test loading with Node imports forbidden, plus physical iOS/Android acceptance, before claiming mobile support.

MIT code; Rex is separately distributed and not relicensed. Unaffiliated with Obsidian or Superlogical.
