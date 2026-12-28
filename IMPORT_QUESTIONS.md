# Importing Updated Assessment Questions (for the local database)

Questions shown to users are **not** stored in the HTML pages. The live copy is
the `module_mcqs` row (one JSON blob) in the PostgreSQL `site_settings` table,
mirrored to `site-settings-fallback.json`. Editing HTML or
`api/admin-settings.js` defaults alone will **not** update a database that
already has questions saved — use the importer below.

## What to send / copy

Copy the whole project folder (or at minimum these three files together):

| File | Purpose |
|---|---|
| `import-questions.bat` | Double-click launcher (Windows) |
| `import-questions.js` | Importer logic (Node.js) |
| `mcq-questions.json` | **The questions to import — this is the file that gets edited** |

## On the supervisor's PC (has the local DB)

1. Make sure PostgreSQL is running and the app's `.env` is present
   (`DATABASE_URL=postgresql://postgres:<password>@localhost:5432/cybershield`).
   First time on a fresh PC: run `setup-db.bat` once.
2. Double-click **`import-questions.bat`** — that's all. The check/proofread
   step is automated: the BAT first validates the questions file
   (the same `--dry-run` preview), and only imports if the check passes.
   If the check fails, it stops, changes nothing, and shows the reason.
3. Confirm in **Admin Dashboard → Assessment Questions**, and by opening any
   activity. Restart the server if it was running.

> Technical users can still run the check only, without importing:
> `import-questions.bat --dry-run`

## What the importer does

- Validates `mcq-questions.json` (activities need ≥ 5 questions; every question
  needs text, ≥ 2 non-empty options, and `correct` = valid option index
  `0..options.length-1`; duplicate question text is rejected).
- Modules present in the file **replace** that module's questions in the DB
  (same as saving from the Admin dashboard). Modules absent from the file keep
  their existing DB questions. Only `index`, `activity_1` … `activity_4` allowed.
- Backs up the previous questions to `backups/module_mcqs-before-import-<timestamp>.json`.
- Updates `site_settings.module_mcqs` in the database **and** the `moduleMcqs`
  section of `site-settings-fallback.json` so both stay in sync.
- Touches nothing else — users, locks, videos and scores are unchanged.

## Editing the questions (`mcq-questions.json`)

```json
{
  "activity_1": [
    {
      "question": "Question text here?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct": 1,
      "explanation": "Shown after answering (optional, may be empty)."
    }
  ]
}
```

- `correct` is the **index** of the right option: `0` = first option, `1` = second, etc.
- Keep at least 5 questions per activity. Include only the activities you want to change.
- Both wrapped (`{ "moduleMcqs": { ... } }`) and bare (`{ "activity_1": [...] }`) formats are accepted.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "Node.js is not found" | Install Node.js LTS, then re-run. |
| Connection refused / database does not exist | Start the PostgreSQL service; run `setup-db.bat` once to create/provision the `cybershield` DB. |
| Password authentication failed | Set `DATABASE_URL` with the correct password in the repo `.env` (see `DEPLOYMENT_GUIDE.md` Part 3), then re-run. |
| Validation error naming a question | Fix that entry in `mcq-questions.json` and re-run; nothing was written. |

Command-line equivalent: `npm run db:import-questions` (add `-- --dry-run` to preview).
