# Contributing a Timetable Preset

Thank you for helping fellow students! Every preset in this repository is reviewed via Pull Request and validated automatically by GitHub Actions.

## Destination Path

Place your preset JSON at:

```text
colleges/<collegeId>/<departmentId>/semester-<semester>/<presetId>.json
```

If you are adding a **new college**, also create `colleges/<collegeId>/college.json` with `collegeId`, `collegeName`, `shortName`, and `location`.

## Validation Rules

1. Must conform to [`schema/preset.schema.json`](schema/preset.schema.json) (`schemaVersion: 1`).
2. `presetId` must be unique across the entire repository and lowercase kebab-case (e.g. `iter-cse-aiml-3a`).
3. Every `schedule[].subjectCode` must exist in `subjects[].code`.
4. `dayOfWeek` must be `1` (Monday) through `7` (Sunday).
5. `startTime` and `endTime` must be 24-hour `HH:mm` format, with `startTime < endTime` and no overlapping classes on the same day.
6. **No personal or attendance data** (`attendance`, `sessions`, `holidays`, `email`, etc.) is permitted.

## Local Check

```bash
node scripts/validate-presets.mjs
node scripts/generate-catalog.mjs
```
