# Atveyn Community Presets

Official GitHub-powered community timetable preset repository for **[Atveyn](https://github.com/simplyyrosan/Atveyn)** — the offline-first Android attendance tracker and timetable manager.

No backend servers, no Firebase, no Supabase — Atveyn and its companion website fetch timetables directly from this public repository.

## Repository Structure

```text
atveyn-presets/
├── schema/
│   └── preset.schema.json
├── colleges/
│   └── <collegeId>/
│       ├── college.json
│       └── <departmentId>/
│           └── semester-<N>/
│               └── <preset-slug>.json
├── catalog.json
├── scripts/
│   ├── validate-presets.mjs
│   └── generate-catalog.mjs
└── .github/workflows/
    ├── validate-pr.yml
    └── update-catalog.yml
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) to add your college, department, or semester timetable via Pull Request!
