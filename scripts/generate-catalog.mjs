import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const COLLEGES_DIR = path.join(ROOT, "colleges");

const colleges = [];
const presetIndex = [];

for (const collegeDir of fs.readdirSync(COLLEGES_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
  const collegeId = collegeDir.name;
  const collegePath = path.join(COLLEGES_DIR, collegeId);
  const collegeMetaPath = path.join(collegePath, "college.json");
  if (!fs.existsSync(collegeMetaPath)) continue;

  const collegeMeta = JSON.parse(fs.readFileSync(collegeMetaPath, "utf8"));
  const deptMap = new Map();
  const collegePresets = [];
  const semSet = new Set();

  for (const deptDir of fs.readdirSync(collegePath, { withFileTypes: true }).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    const deptId = deptDir.name;
    const deptPath = path.join(collegePath, deptId);
    const coursesSet = new Set();
    const deptSemSet = new Set();
    let deptName = deptId.toUpperCase();

    for (const semDir of fs.readdirSync(deptPath, { withFileTypes: true }).filter((d) => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
      const semMatch = /^semester-(\d+)$/.exec(semDir.name);
      if (!semMatch) continue;
      const semPath = path.join(deptPath, semDir.name);

      for (const file of fs.readdirSync(semPath).filter((f) => f.endsWith(".json")).sort()) {
        const relPath = `colleges/${collegeId}/${deptId}/${semDir.name}/${file}`;
        const preset = JSON.parse(fs.readFileSync(path.join(semPath, file), "utf8"));
        deptName = preset.departmentName || deptName;
        coursesSet.add(preset.course);
        deptSemSet.add(preset.semester);
        semSet.add(preset.semester);

        const summary = {
          presetId: preset.presetId,
          title: preset.title,
          departmentId: preset.departmentId,
          departmentName: preset.departmentName,
          course: preset.course,
          semester: preset.semester,
          section: preset.section,
          path: relPath,
          subjectCount: preset.subjects.length,
          classCount: preset.schedule.length,
          updatedAt: preset.updatedAt || new Date().toISOString().slice(0, 10)
        };
        collegePresets.push(summary);
        presetIndex.push({
          presetId: preset.presetId,
          collegeId: preset.collegeId,
          collegeName: preset.collegeName,
          path: relPath
        });
      }
    }

    if (collegePresets.length > 0) {
      deptMap.set(deptId, {
        departmentId: deptId,
        departmentName: deptName,
        courses: Array.from(coursesSet).sort(),
        semesters: Array.from(deptSemSet).sort((a, b) => a - b)
      });
    }
  }

  collegeMeta.departments = Array.from(deptMap.values());
  collegeMeta.presets = collegePresets;
  fs.writeFileSync(collegeMetaPath, JSON.stringify(collegeMeta, null, 2) + "\n", "utf8");

  colleges.push({
    collegeId: collegeMeta.collegeId,
    collegeName: collegeMeta.collegeName,
    shortName: collegeMeta.shortName || collegeMeta.collegeId.toUpperCase(),
    location: collegeMeta.location || "",
    metadataPath: `colleges/${collegeId}/college.json`,
    departments: collegeMeta.departments.map((d) => d.departmentId),
    semesters: Array.from(semSet).sort((a, b) => a - b),
    presetCount: collegePresets.length
  });
}

const catalog = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString().slice(0, 10),
  totalPresets: presetIndex.length,
  colleges,
  presetIndex
};

fs.writeFileSync(path.join(ROOT, "catalog.json"), JSON.stringify(catalog, null, 2) + "\n", "utf8");
console.log(`Generated catalog.json with ${colleges.length} colleges and ${presetIndex.length} presets.`);
