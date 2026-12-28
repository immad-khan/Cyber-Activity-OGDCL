// ==============================================================================
// CyberShield MCQ Importer — update assessment questions in the local database
// ==============================================================================
// Why this exists
// ---------------
// Questions added in Admin are NOT stored in the HTML pages. The live copy is
// the `module_mcqs` row (one JSON blob) in the `site_settings` table, mirrored
// to `site-settings-fallback.json`. Editing HTML, `api/admin-settings.js`
// defaults, or the fallback file alone does NOT update a database that already
// has a `module_mcqs` row (the seed in admin-settings.js is ON CONFLICT DO
// NOTHING, and reads prefer the DB). This importer upserts that row properly.
//
// Usage (Windows, double-click):  import-questions.bat
// Usage (command line):           node import-questions.js [file] [--dry-run]
//   file      Questions JSON to import. Default: mcq-questions.json (repo root)
//   --dry-run Validate + print counts only; writes nothing anywhere.
//
// File format (mcq-questions.json) — either a bare module map:
//   { "activity_1": [ { "question": "...", "options": ["..."], "correct": 0,
//                       "explanation": "..." } ], ... }
// or wrapped: { "moduleMcqs": { "activity_1": [...] } }
//
// Behaviour
// ---------
// * Modules present in the file REPLACE that module's questions in the DB
//   (same semantics as saving from the Admin dashboard). Modules absent from
//   the file keep whatever is already in the DB. Users/records are untouched.
// * The previous DB value is backed up to backups/ before overwriting.
// * site-settings-fallback.json is updated for the imported modules so the
//   file fallback matches the DB.
// * Connection uses the same settings as the app (api/db.js): DATABASE_URL
//   from .env / environment, else the local default
//   postgresql://postgres:azeema01@localhost:5432/cybershield
//   If that DB does not exist yet, run setup-db.bat first.
// ==============================================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const KNOWN_MODULE_IDS = ['index', 'activity_1', 'activity_2', 'activity_3', 'activity_4'];
const ACTIVITY_MODULE_IDS = new Set(['activity_1', 'activity_2', 'activity_3', 'activity_4']);
const MIN_ACTIVITY_QUESTIONS = 5; // mirrors validateActivityMcqs() in api/admin-settings.js

const DEFAULT_INPUT_FILE = path.join(__dirname, 'mcq-questions.json');
const FALLBACK_FILE = path.join(__dirname, 'site-settings-fallback.json');
const BACKUP_DIR = path.join(__dirname, 'backups');

/** Accept `{ moduleMcqs: {...} }` or a bare `{ activity_1: [...] }` map. */
export function extractModuleMcqs(data) {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    if (data.moduleMcqs && typeof data.moduleMcqs === 'object') return data.moduleMcqs;
    return data;
  }
  throw new Error('Questions file must be a JSON object keyed by module id (e.g. "activity_1").');
}

/** Validate + normalize one module's question list. Throws with a human-readable reason. */
export function normalizeModuleMcqs(moduleId, mcqs) {
  if (!KNOWN_MODULE_IDS.includes(moduleId)) {
    throw new Error(`Unknown module "${moduleId}". Allowed modules: ${KNOWN_MODULE_IDS.join(', ')}.`);
  }
  if (!Array.isArray(mcqs)) {
    throw new Error(`Module "${moduleId}": expected an array of questions.`);
  }
  if (ACTIVITY_MODULE_IDS.has(moduleId) && mcqs.length < MIN_ACTIVITY_QUESTIONS) {
    throw new Error(
      `Module "${moduleId}": activities require at least ${MIN_ACTIVITY_QUESTIONS} questions, got ${mcqs.length}.`
    );
  }
  if (mcqs.length === 0) {
    throw new Error(`Module "${moduleId}": no questions to import.`);
  }

  const seen = new Set();
  return mcqs.map((raw, idx) => {
    const label = `${moduleId} question #${idx + 1}`;
    if (!raw || typeof raw !== 'object') throw new Error(`${label}: expected an object with question/options/correct.`);

    const question = String(raw.question ?? '').trim();
    if (!question) throw new Error(`${label}: "question" is empty.`);

    const fingerprint = question.toLowerCase();
    if (seen.has(fingerprint)) throw new Error(`${label}: duplicate question text "${question.slice(0, 60)}...".`);
    seen.add(fingerprint);

    if (!Array.isArray(raw.options) || raw.options.length < 2) {
      throw new Error(`${label}: needs at least 2 options.`);
    }
    const options = raw.options.map((o, oIdx) => {
      const text = String(o ?? '').trim();
      if (!text) throw new Error(`${label} option #${oIdx + 1}: empty option text.`);
      return text;
    });

    const correct = Number(raw.correct);
    if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) {
      throw new Error(`${label}: "correct" must be an option index between 0 and ${options.length - 1}, got ${raw.correct}.`);
    }

    return {
      question,
      options,
      correct,
      explanation: raw.explanation == null ? '' : String(raw.explanation).trim()
    };
  });
}

/** Validate + normalize every module present in the parsed file content. */
export function validateAndNormalize(data) {
  const rawModules = extractModuleMcqs(data);
  const moduleIds = Object.keys(rawModules);
  if (moduleIds.length === 0) {
    throw new Error('No modules found in the questions file. Expected e.g. "activity_1": [...].');
  }
  const normalized = {};
  for (const moduleId of moduleIds) {
    normalized[moduleId] = normalizeModuleMcqs(moduleId, rawModules[moduleId]);
  }
  return normalized;
}

/** Incoming modules replace the same module in `existing`; other modules are preserved. */
export function mergeModuleMcqs(existing, incoming) {
  return { ...(existing && typeof existing === 'object' ? existing : {}), ...incoming };
}

function loadJsonFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `Questions file not found: ${filePath}\n` +
      'Pass a file explicitly: node import-questions.js <path-to-json>'
    );
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (err) {
    throw new Error(`Could not parse ${path.basename(filePath)} as JSON: ${err.message}`);
  }
}

/**
 * Mirror the verified DB questions into site-settings-fallback.json so the
 * file fallback exactly matches the DB (same sync admin-settings.js GET does).
 * Other settings already in the file (locks, videos) are kept intact.
 */
function updateFallbackFile(verifiedModules) {
  let data = {};
  if (fs.existsSync(FALLBACK_FILE)) {
    try {
      data = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf-8'));
    } catch (err) {
      console.warn(`⚠️  Existing site-settings-fallback.json is unreadable (${err.message}); rewriting it with imported questions only.`);
      data = {};
    }
  }
  data.moduleMcqs = verifiedModules;
  fs.writeFileSync(FALLBACK_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

async function importIntoDatabase(normalizedModules) {
  // Loaded lazily so `--dry-run` and unit tests never open a DB connection.
  const { pool } = await import('./api/db.js');
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS site_settings (
        key VARCHAR(255) PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    const identity = await pool.query('SELECT current_database(), current_user');
    const { current_database, current_user } = identity.rows[0];

    const current = await pool.query("SELECT value FROM site_settings WHERE key = 'module_mcqs'");
    let existingModules = {};
    if (current.rows.length > 0) {
      try {
        existingModules = JSON.parse(current.rows[0].value);
      } catch (err) {
        console.warn(`⚠️  Existing module_mcqs value is not valid JSON (${err.message}); treating it as empty and backing it up as-is.`);
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = path.join(BACKUP_DIR, `module_mcqs-before-import-${stamp}.json`);
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
      fs.writeFileSync(backupPath, current.rows[0].value, 'utf-8');
      console.log(`   Previous questions backed up to: ${path.relative(__dirname, backupPath)}`);
    }

    const merged = mergeModuleMcqs(existingModules, normalizedModules);
    await pool.query(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES ('module_mcqs', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
      [JSON.stringify(merged), JSON.stringify(merged)]
    );

    // Read back and verify what the app will actually serve.
    const verify = await pool.query("SELECT value FROM site_settings WHERE key = 'module_mcqs'");
    const verified = JSON.parse(verify.rows[0].value);

    console.log(`   Connected to database "${current_database}" as "${current_user}".`);
    return verified;
  } finally {
    await pool.end();
  }
}

async function main(argv = process.argv.slice(2)) {
  const dryRun = argv.includes('--dry-run');
  const fileArg = argv.find((a) => !a.startsWith('--'));
  const inputFile = fileArg ? path.resolve(fileArg) : DEFAULT_INPUT_FILE;

  console.log('============================================================');
  console.log('🛡️ CyberShield — Import Assessment Questions (MCQs)');
  console.log('============================================================\n');
  console.log(`   Questions file: ${path.relative(__dirname, inputFile) || path.basename(inputFile)}`);

  const normalized = validateAndNormalize(loadJsonFile(inputFile));
  for (const [moduleId, questions] of Object.entries(normalized)) {
    console.log(`   ✅ ${moduleId}: ${questions.length} questions`);
  }

  if (dryRun) {
    console.log('\n🔍 Dry run only — validation passed, nothing was written to the database or files.\n');
    return 0;
  }

  console.log('\n⏳ Updating local database (site_settings → module_mcqs)...');
  const verified = await importIntoDatabase(normalized);
  for (const moduleId of Object.keys(normalized)) {
    const count = Array.isArray(verified[moduleId]) ? verified[moduleId].length : 0;
    console.log(`   ✅ ${moduleId} in database: ${count} questions`);
  }

  updateFallbackFile(verified);
  console.log('   ✅ site-settings-fallback.json updated to match.');

  console.log('\n============================================================');
  console.log('🎉 Questions imported successfully!');
  console.log('   Restart the server (or wait a few seconds) and check');
  console.log('   Admin Dashboard → Assessment Questions to confirm.');
  console.log('============================================================\n');
  return 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  main()
    .then((code) => process.exit(code))
    .catch((err) => {
      const reason =
        (err?.message && err.message.trim()) ||
        err?.errors?.[0]?.message ||
        err?.code ||
        String(err);
      console.error(`\n❌ Import failed: ${reason}`);
      console.error(
        '\n💡 Troubleshooting:\n' +
        '1. Is PostgreSQL running? (Windows Service: postgresql-x64-...)\n' +
        '2. Does the "cybershield" database exist? If not, run setup-db.bat first.\n' +
        '3. Database password different? Set DATABASE_URL in the repo .env file:\n' +
        '   DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/cybershield\n' +
        '4. Fix the questions file error above and run import-questions.bat again.\n'
      );
      process.exit(1);
    });
}
