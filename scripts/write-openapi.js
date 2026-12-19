import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOpenApiDocument } from '../src/openapi/document.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = join(__dirname, '..', 'openapi.json');
const doc = buildOpenApiDocument();
writeFileSync(outPath, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
// eslint-disable-next-line no-console
console.log(`Wrote ${outPath}`);
