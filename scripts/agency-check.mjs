#!/usr/bin/env node
/**
 * Agency Pre-Flight & Security Check Script
 * Usage:
 *   node scripts/agency-check.mjs                 -> Full check (security scan + .env.local + Supabase ping)
 *   node scripts/agency-check.mjs --security-only -> Static security scan only (safe for CI without secrets)
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");
const ENV_LOCAL = path.join(ROOT, ".env.local");
const SECURITY_ONLY = process.argv.includes("--security-only");

let errors = 0;
let warnings = 0;

function ok(msg) {
  console.log(`  [OK]   ${msg}`);
}
function warn(msg) {
  warnings++;
  console.warn(`  [WARN] ${msg}`);
}
function fail(msg) {
  errors++;
  console.error(`  [FAIL] ${msg}`);
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function parseEnvFile(filePath) {
  const vars = {};
  if (!fs.existsSync(filePath)) return vars;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

console.log("\n=== 1. Static Security Scan (src/) ===");
const files = walkFiles(SRC_DIR);
const forbiddenPublicPatterns = [
  /NEXT_PUBLIC_.*SERVICE_ROLE/i,
  /NEXT_PUBLIC_.*RESEND_API_KEY/i,
  /NEXT_PUBLIC_.*SECRET/i,
];
const secretPatterns = [
  /process\.env\.SUPABASE_SERVICE_ROLE_KEY/,
  /process\.env\.RESEND_API_KEY/,
  /from\s+["']@\/lib\/supabase\/admin["']/,
  /from\s+["']@\/lib\/auth-admin["']/,
  /from\s+["']@\/lib\/email["']/,
];

let secretLeaks = 0;
for (const file of files) {
  const rel = path.relative(ROOT, file);
  const text = fs.readFileSync(file, "utf8");
  const firstLine = text.trimStart().slice(0, 30);
  const isClient =
    firstLine.startsWith('"use client"') ||
    firstLine.startsWith("'use client'");

  for (const rx of forbiddenPublicPatterns) {
    if (rx.test(text)) {
      fail(`Forbidden NEXT_PUBLIC_ secret reference in ${rel}`);
      secretLeaks++;
    }
  }

  if (isClient) {
    for (const rx of secretPatterns) {
      if (rx.test(text)) {
        fail(`Server-only secret or helper referenced in Client Component: ${rel}`);
        secretLeaks++;
      }
    }
  }
}

if (secretLeaks === 0) {
  ok(`Scanned ${files.length} source files — 0 secret leak detected.`);
}

const serverOnlyFiles = [
  "src/lib/supabase/admin.ts",
  "src/lib/auth-admin.ts",
  "src/lib/email.ts",
];
for (const rel of serverOnlyFiles) {
  const full = path.join(ROOT, rel);
  if (fs.existsSync(full)) {
    const content = fs.readFileSync(full, "utf8");
    if (content.includes('import "server-only"') || content.includes("import 'server-only'")) {
      ok(`server-only guard present in ${rel}`);
    } else {
      fail(`Missing import "server-only" in ${rel}`);
    }
  }
}

if (!SECURITY_ONLY) {
  console.log("\n=== 2. Environment Variables (.env.local) ===");
  if (!fs.existsSync(ENV_LOCAL)) {
    warn(".env.local not found (copy .env.example to .env.local for local dev).");
  } else {
    const env = parseEnvFile(ENV_LOCAL);
    const required = [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ];
    const recommended = [
      "SUPABASE_SERVICE_ROLE_KEY",
      "RESEND_API_KEY",
      "ADMIN_CONTACT_EMAIL",
    ];

    for (const key of required) {
      if (env[key] && !env[key].includes("your-")) {
        ok(`${key} is set`);
      } else {
        fail(`${key} is missing or still a placeholder in .env.local`);
      }
    }
    for (const key of recommended) {
      if (env[key] && !env[key].includes("your-")) {
        ok(`${key} is set`);
      } else {
        warn(`${key} is not set in .env.local (required in Vercel production)`);
      }
    }

    if (env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      console.log("\n=== 3. Supabase Connectivity Ping ===");
      try {
        const pingUrl = `${env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")}/rest/v1/site_settings?select=id&limit=1`;
        const res = await fetch(pingUrl, {
          headers: {
            apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
            Authorization: `Bearer ${env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
          },
        });
        if (res.ok) {
          ok(`Supabase reachable (HTTP ${res.status}, site_settings table OK)`);
        } else {
          fail(`Supabase returned HTTP ${res.status} on site_settings (check migrations/keys)`);
        }
      } catch (err) {
        fail(`Supabase unreachable: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }
}

console.log(
  `\nSummary: ${errors} error(s), ${warnings} warning(s).\n`
);
process.exitCode = errors > 0 ? 1 : 0;
