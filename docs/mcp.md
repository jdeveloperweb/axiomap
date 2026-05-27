# MCP Server

AxioMap ships an [MCP](https://modelcontextprotocol.io) server that exposes
codebase intelligence as tools an AI client (Claude Desktop, Claude Code,
Cursor, …) can call. The server is a thin wrapper over `@axiomap/core`: it
analyzes the repository once at startup and serves the results — no logic is
duplicated.

## Running

The server reads the repository in the current working directory (it expects a
`.axiomap/config.yml`) and speaks MCP over stdio:

```bash
axiomap-mcp
```

Set `AXIOMAP_CONFIG` to point at a non-default config path.

## Tools

| Tool                          | Input                          | Returns                                              |
| ----------------------------- | ------------------------------ | ---------------------------------------------------- |
| `get_codebase_map`            | —                              | Summary and module list.                             |
| `get_module_dependencies`     | `module`                       | Modules depended on / depended on by.                |
| `get_architecture_violations` | `severity?`                    | Architecture/dependency findings.                    |
| `get_critical_files`          | —                              | Critical-path files (with test status) + hotspots.   |
| `get_pr_risk_score`           | `base?`, `head?`               | PR risk level, score and reasons (uses `git diff`).  |
| `get_agent_instructions`      | `target?`                      | `AGENTS.md` or Copilot instructions text.            |

## Claude Desktop configuration

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "axiomap": {
      "command": "axiomap-mcp",
      "cwd": "/absolute/path/to/your/repo"
    }
  }
}
```

## Notes

- The snapshot is computed once at startup. Restart the server to pick up code
  changes.
- `get_pr_risk_score` shells out to `git`; run the server inside a git
  repository for that tool to work.
