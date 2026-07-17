import { createServer } from "vite";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");

async function main() {
  console.log("🚀 Starting Atlas dev server...\n");

  const server = await createServer({
    root: ROOT,
    configFile: resolve(ROOT, "vite.config.ts"),
    mode: "development",
    logLevel: "info",
    server: {
      port: 5173,
      strictPort: true,
      hmr: true,
    },
  });

  await server.listen();

  const address = server.httpServer?.address();
  const url =
    typeof address === "object" && address
      ? `http://localhost:${address.port}`
      : "http://localhost:5173";

  console.log(`\n🔧 Dev server running at ${url}`);
  console.log("📝 Press Ctrl+C to stop\n");
}

main().catch((err) => {
  console.error("❌ Dev server failed:", err);
  process.exit(1);
});
