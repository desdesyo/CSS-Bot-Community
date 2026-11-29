import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const ledgerUrl = new URL('../docs/WG2_REQUIREMENTS.json', import.meta.url);
const ledger = JSON.parse(await readFile(ledgerUrl, 'utf8'));
const allowed = new Set(['not_implemented', 'partial', 'implemented', 'verified', 'blocked']);
assert.equal(ledger.schemaVersion, 1, 'Unsupported WG2 requirements schema');
assert.equal(ledger.releasePolicy?.userRequirementsAreBinding, true);
assert.equal(ledger.releasePolicy?.noSilentSubstitution, true);
assert.equal(ledger.releasePolicy?.noCompletionWithoutEvidence, true);
assert.equal(ledger.releasePolicy?.botsEnabledByDefault, false);
assert.equal(ledger.releasePolicy?.visualAcceptanceRequiresFreshScreenshots, true);
assert.ok(Array.isArray(ledger.requirements) && ledger.requirements.length > 0, 'Requirements ledger is empty');

const ids = new Set();
const incompleteBlocking = [];
for (const item of ledger.requirements) {
  assert.ok(item.id && !ids.has(item.id), `Missing or duplicate requirement id: ${item.id}`);
  ids.add(item.id);
  assert.ok(item.title && item.requirement, `Requirement ${item.id} needs a title and exact requirement`);
  assert.ok(allowed.has(item.status), `Invalid status for ${item.id}: ${item.status}`);
  assert.ok(Array.isArray(item.evidence) && item.evidence.length > 0, `Requirement ${item.id} needs evidence or an explicit reason`);
  if (item.releaseBlocking && !['implemented', 'verified'].includes(item.status)) {
    incompleteBlocking.push(`${item.id} [${item.status}]`);
  }
}

const engine = await readFile(new URL('../engine/v2/engine.js', import.meta.url), 'utf8');
assert.match(engine, /const BOT_SYSTEM_ENABLED\s*=\s*false/, 'Bots must remain disabled unless the user explicitly authorizes them');

console.log(`WG2 ledger valid: ${ledger.requirements.length} requirements; ${incompleteBlocking.length} release-blocking items remain incomplete.`);
if (incompleteBlocking.length) {
  console.log('Open release requirements:');
  for (const item of incompleteBlocking) console.log(` - ${item}`);
}
