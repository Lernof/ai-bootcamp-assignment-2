import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { exec } from "child_process";
import util from "util";
import Database from "better-sqlite3";

const execAsync = util.promisify(exec);

// Initialize SQLite connection in read-only mode to safely restrict to SELECT queries
// Update the path to point to your actual local SQLite file
const DB_PATH = process.env.DB_PATH || "./database.sqlite";
const db = new Database(DB_PATH, { readonly: true });

const server = new Server(
  {
    name: "mock-backend-tools",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Define the available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "get_container_logs",
        description: "Get the last N lines of logs from a specific Docker container.",
        inputSchema: {
          type: "object",
          properties: {
            container_name: {
              type: "string",
              description: "The name or ID of the Docker container",
            },
            lines: {
              type: "number",
              description: "The number of log lines to retrieve from the end",
            },
          },
          required: ["container_name", "lines"],
        },
      },
      {
        name: "query_test_db",
        description: "Execute a SELECT query against the local SQLite test database.",
        inputSchema: {
          type: "object",
          properties: {
            sql_query: {
              type: "string",
              description: "The SELECT SQL query to execute",
            },
          },
          required: ["sql_query"],
        },
      },
    ],
  };
});

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "get_container_logs") {
    const containerName = String(args?.container_name);
    const lines = Number(args?.lines) || 100;

    try {
      const { stdout, stderr } = await execAsync(
        `docker logs --tail ${lines} ${containerName}`
      );
      
      // Docker sometimes writes logs to stderr instead of stdout depending on the container
      const output = stdout.trim() || stderr.trim() || "No logs found.";
      
      return {
        content: [{ type: "text", text: output }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error fetching logs: ${error.message}` }],
        isError: true,
      };
    }
  }

  if (name === "query_test_db") {
    const query = String(args?.sql_query);

    // Basic safety check (better-sqlite3 readonly mode is the primary defense)
    if (!query.toUpperCase().trim().startsWith("SELECT")) {
      return {
        content: [{ type: "text", text: "Error: Only SELECT queries are permitted." }],
        isError: true,
      };
    }

    try {
      const stmt = db.prepare(query);
      const rows = stmt.all();
      return {
        content: [{ type: "text", text: JSON.stringify(rows, null, 2) }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Database error: ${error.message}` }],
        isError: true,
      };
    }
  }

  throw new Error(`Tool not found: ${name}`);
});

// Start the server using stdio transport
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Mock Backend MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error starting server:", error);
  process.exit(1);
});
