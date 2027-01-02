import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import type { MobileAppId } from "./mobile-apps.ts";

export const MOBILE_ROOT = path.resolve(__dirname, "..", "..");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

export function getMobileWebDistDir(appId: MobileAppId): string {
  return path.join(MOBILE_ROOT, ".cache", "mobile-web", appId);
}

/**
 * Exports an Expo app to static web (cached in `.cache/mobile-web/<appId>`)
 * and serves it over localhost with Expo Router SPA fallback.
 */
export async function startMobileWebServer(appId: MobileAppId): Promise<{
  url: string;
  distDir: string;
  stop: () => Promise<void>;
}> {
  const distDir = getMobileWebDistDir(appId);
  const indexHtml = path.join(distDir, "index.html");
  const appDir = path.join(MOBILE_ROOT, "apps", appId);

  if (process.env.MANA_REBUILD_MOBILE_WEB === "1" || !fs.existsSync(indexHtml)) {
    fs.mkdirSync(distDir, { recursive: true });
    const res = spawnSync(
      process.platform === "win32" ? "npx.cmd" : "npx",
      [
        "expo",
        "export",
        "--platform",
        "web",
        "--no-minify",
        "--no-bytecode",
        "--output-dir",
        process.platform === "win32" ? `"${distDir}"` : distDir,
      ],
      {
        cwd: appDir,
        env: {
          ...process.env,
          CI: "1",
          EXPO_PUBLIC_NOD_BRIDGE_URL: process.env.EXPO_PUBLIC_NOD_BRIDGE_URL || "http://127.0.0.1:4320",
          EXPO_PUBLIC_NOD_PUBLIC_URL: process.env.EXPO_PUBLIC_NOD_PUBLIC_URL || "http://127.0.0.1:4310",
        },
        stdio: "pipe",
        shell: process.platform === "win32",
      },
    );
    if (res.status !== 0 || !fs.existsSync(indexHtml)) {
      const stderr = res.stderr?.toString("utf8") || "";
      const stdout = res.stdout?.toString("utf8") || "";
      throw new Error(
        `Failed to export Expo Web bundle for apps/${appId} (exit ${res.status}):\n${stdout}\n${stderr}`,
      );
    }
  }

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    let pathname = decodeURIComponent(reqUrl.pathname);
    if (pathname === "/") pathname = "/index.html";

    const candidate = path.normalize(path.join(distDir, pathname));
    const resolved =
      candidate.startsWith(distDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
        ? candidate
        : fs.existsSync(`${candidate}.html`)
          ? `${candidate}.html`
          : indexHtml;

    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    fs.createReadStream(resolved).pipe(res);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address();
  if (!addr || typeof addr === "string") {
    throw new Error("Could not resolve local HTTP port for mobile web server");
  }

  return {
    url: `http://127.0.0.1:${addr.port}`,
    distDir,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections?.();
      }),
  };
}
