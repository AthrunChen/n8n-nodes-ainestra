#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, "..", "templates");
const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();

if (files.length < 5) {
  console.error(`Expected at least 5 workflow templates, found ${files.length}`);
  process.exit(1);
}

for (const file of files) {
  const full = path.join(DIR, file);
  const raw = fs.readFileSync(full, "utf8");
  const wf = JSON.parse(raw);
  if (!wf.name || !Array.isArray(wf.nodes) || wf.nodes.length < 2 || typeof wf.connections !== "object") {
    console.error(`Invalid n8n workflow structure in ${file}`);
    process.exit(1);
  }
  const nodeNames = new Set(wf.nodes.map((n) => n.name));
  for (const [src, conn] of Object.entries(wf.connections)) {
    if (!nodeNames.has(src)) {
      console.error(`Unknown source node '${src}' in ${file}`);
      process.exit(1);
    }
    for (const branch of conn.main || []) {
      for (const edge of branch || []) {
        if (!nodeNames.has(edge.node)) {
          console.error(`Unknown target node '${edge.node}' in ${file}`);
          process.exit(1);
        }
      }
    }
  }
  if (/sk-[A-Za-z0-9]{16,}/.test(raw)) {
    console.error(`Hardcoded secret detected in ${file}`);
    process.exit(1);
  }
}
console.log(`PASS: validated ${files.length} n8n workflow templates cleanly.`);
