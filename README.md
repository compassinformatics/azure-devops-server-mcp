# Azure DevOps Server MCP (On-Prem)

MCP server for Azure DevOps Server on-prem collections. Implements the full upstream toolset from [microsoft/azure-devops-mcp](https://github.com/microsoft/azure-devops-mcp) with on-prem patches (auth, identity, and search endpoints routed through the collection URL instead of Azure cloud hosts).

Available tool domains: `core`, `work`, `work-items`, `repositories`, `pipelines`, `wiki`, `search`, `test-plans`, `advanced-security`.

Additional local tools for TFVC:

- `list_projects` — list projects in the collection
- `list_changesets` — list TFVC changesets with optional path/author/range filters
- `get_changeset` — get full changeset details including work items and changed items

## Installation

```
npm install -g ado-server-mcp
```

Or run directly without installing:

```
npx ado-server-mcp
```

## Requirements

- Node.js 20+
- Personal Access Token (PAT) for your Azure DevOps Server instance, supplied through an environment variable or (on Windows) Windows Credential Manager

## Configuration

Set these environment variables before running:

- ADO_SERVER_URL: Azure DevOps Server collection URL, for example https://tfs.example.com/tfs/DefaultCollection/
- ADO_PAT: PAT with required permissions for the operations you want (or ADO_MCP_AUTH_TOKEN / PERSONAL_ACCESS_TOKEN)
- ADO_API_VERSION (optional): defaults to 7.0
- ADO_DOMAINS (optional): comma-separated domains to load, defaults to all

On Windows, you can store the PAT in Windows Credential Manager instead of adding it
to your MCP client's environment settings:

```
ado-server-mcp-credential set https://tfs.example.com/tfs/DefaultCollection/
```

Enter the PAT at the hidden prompt. The server looks up a saved PAT by collection URL
when none of the PAT environment variables are set. Trailing slashes are ignored.
Environment variables take precedence if configured. Remove a saved PAT with
`ado-server-mcp-credential delete <collection-url>`.

At startup, the server reports the PAT source on stderr without printing the token.

Example:

```
ADO_SERVER_URL=https://tfs.example.com/tfs/DefaultCollection/
ADO_PAT=<your_pat>
ADO_DOMAINS=core,work,work-items,repositories,pipelines,wiki,search,test-plans,advanced-security
```

## Run

1. Install dependencies:
   npm install
2. Start server:
   npm start

## Example prompts

- List my open work items for project TEST
- Get work item 11223
- Search for code containing "ApplicationService"
- List recent changesets
- List changesets for item path $/TEST/Main
- List changesets by author pavel
- Get changeset 12345
- List repositories in project TEST
- List recent pipeline runs

## Notes

- This server uses PAT auth for on-prem compatibility.
- Search and identity APIs are routed through your on-prem collection URL instead of cloud-only hosts.
- Some upstream tools depend on features/services that may not be installed in a given on-prem deployment; those tools will return API errors from the server if unavailable.
- TFVC changeset support remains available via the legacy tools and is read-only.

## VS Code

Use the following MCP configuration in VS Code when reading PAT from an environmental variable:

```
"ado-server-2022": {
   "type": "stdio",
   "command": "npx",
   "args": ["-y", "@compassinformatics/ado-server-mcp", "mcp"],
   "env": {
      "ADO_SERVER_URL": "https://tfs.example.com/tfs/DefaultCollection/",
      "ADO_API_VERSION": "7.1",
      "ADO_PAT": "${env:ADO_PAT}"
   }
},
```

Use the following MCP configuration in VS Code when reading PAT from Credentials Manager:

```
"ado-server-2022": {
   "type": "stdio",
   "command": "npx",
   "args": ["-y", "@compassinformatics/ado-server-mcp", "mcp"],
   "env": {
      "ADO_SERVER_URL": "https://tfs.example.com/tfs/DefaultCollection/",
      "ADO_API_VERSION": "7.1"
   }
},
```

and set PAT using the following command in a VS Code terminal:

```
npx -y -p @compassinformatics/ado-server-mcp ado-server-mcp-credential set "https://tfs.example.com/tfs/DefaultCollection"
```
