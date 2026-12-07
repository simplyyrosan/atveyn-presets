import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const COLLEGES_DIR = path.join(ROOT, "colleges");

const PROHIBITED_KEYS = new Set([
  "attendance", "sessions", "presentCount", "absentCount", "cancelledCount",
  "holidays", "userId", "email", "phone", "password", "token", "notificationsEnabled"
]);

const ALLOWED_ROOT_KEYS = new Set([
  "schemaVersion", "presetId", "title", "collegeId", "collegeName",
  "departmentId", "departmentName", "course", "semester", "section",
  "updatedAt", "author", "subjects", "schedule"
]);

const ALLOWED_SUBJECT_KEYS = new Set(["code", "name", "colorHex", "targetAttendancePercentage"]);
const ALLOWED_SCHEDULE_KEYS = new Set(["subjectCode", "dayOfWeek", "startTime", "endTime", "room", "type"]);
const ALLOWED_TYPES = new Set(["LECTURE", "LAB", "TUTORIAL", "PRACTICAL"]);

function toMinutes(hhmm) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

const errors = [];
const seenPresetIds = new Map();

if (!fs.existsSync(COLLEGES_DIR)) {
  console.error("Missing colleges/ directory.");
  process.exit(1);
}

const collegeDirs = fs.readdirSync(COLLEGES_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());

for (const collegeDir of collegeDirs) {
  const collegeId = collegeDir.name;
  const collegePath = path.join(COLLEGES_DIR, collegeId);
  const collegeMetaPath = path.join(collegePath, "college.json");

  if (!fs.existsSync(collegeMetaPath)) {
    errors.push(`Missing college.json in colleges/${collegeId}/`);
    continue;
  }

  let collegeMeta;
  try {
    collegeMeta = JSON.parse(fs.readFileSync(collegeMetaPath, "utf8"));
  } catch (e) {
    errors.push(`Invalid JSON in colleges/${collegeId}/college.json: ${e.message}`);
    continue;
  }

  if (collegeMeta.collegeId !== collegeId) {
    errors.push(`colleges/${collegeId}/college.json collegeId "${collegeMeta.collegeId}" must match folder "${collegeId}".`);
  }

  const deptDirs = fs.readdirSync(collegePath, { withFileTypes: true }).filter((d) => d.isDirectory());
  for (const deptDir of deptDirs) {
    const deptId = deptDir.name;
    const deptPath = path.join(collegePath, deptId);
    const semDirs = fs.readdirSync(deptPath, { withFileTypes: true }).filter((d) => d.isDirectory());

    for (const semDir of semDirs) {
      const semMatch = /^semester-(\d+)$/.exec(semDir.name);
      if (!semMatch) {
        errors.push(`Invalid semester folder "${semDir.name}" in colleges/${collegeId}/${deptId}/ (expected semester-<N>).`);
        continue;
      }
      const folderSemester = parseInt(semMatch[1], 10);
      const semPath = path.join(deptPath, semDir.name);
      const files = fs.readdirSync(semPath).filter((f) => f.endsWith(".json"));

      for (const file of files) {
        const relPath = `colleges/${collegeId}/${deptId}/${semDir.name}/${file}`;
        let data;
        try {
          data = JSON.parse(fs.readFileSync(path.join(semPath, file), "utf8"));
        } catch (e) {
          errors.push(`${relPath}: Invalid JSON (${e.message})`);
          continue;
        }

        // Prohibited / unknown fields check
        for (const k of Object.keys(data)) {
          if (PROHIBITED_KEYS.has(k) || !ALLOWED_ROOT_KEYS.has(k)) {
            errors.push(`${relPath}: Prohibited or unknown root field "${k}".`);
          }
        }

        if (data.schemaVersion !== 1) errors.push(`${relPath}: schemaVersion must be 1.`);
        if (!data.presetId || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.presetId)) {
          errors.push(`${relPath}: presetId must be lowercase kebab-case.`);
        } else if (seenPresetIds.has(data.presetId)) {
          errors.push(`${relPath}: Duplicate presetId "${data.presetId}" (already defined in ${seenPresetIds.get(data.presetId)}).`);
        } else {
          seenPresetIds.set(data.presetId, relPath);
        }

        if (data.collegeId !== collegeId) errors.push(`${relPath}: collegeId "${data.collegeId}" must match folder "${collegeId}".`);
        if (data.departmentId !== deptId) errors.push(`${relPath}: departmentId "${data.departmentId}" must match folder "${deptId}".`);
        if (data.semester !== folderSemester) errors.push(`${relPath}: semester ${data.semester} must match folder semester-${folderSemester}.`);

        for (const req of ["title", "collegeName", "departmentName", "course", "section"]) {
          if (typeof data[req] !== "string" || !data[req].trim()) {
            errors.push(`${relPath}: Missing required string field "${req}".`);
          }
        }

        if (!Array.isArray(data.subjects) || data.subjects.length === 0) {
          errors.push(`${relPath}: subjects must be a non-empty array.`);
          continue;
        }

        const subjectCodes = new Set();
        for (const [idx, sub] of data.subjects.entries()) {
          for (const k of Object.keys(sub)) {
            if (!ALLOWED_SUBJECT_KEYS.has(k)) errors.push(`${relPath}: subjects[${idx}] has unknown field "${k}".`);
          }
          if (!sub.code || typeof sub.code !== "string") errors.push(`${relPath}: subjects[${idx}].code is required.`);
          if (!sub.name || typeof sub.name !== "string") errors.push(`${relPath}: subjects[${idx}].name is required.`);
          if (!/^#[0-9A-Fa-f]{6}$/.test(sub.colorHex || "")) errors.push(`${relPath}: subjects[${idx}].colorHex must be #RRGGBB.`);
          if (sub.code) {
            if (subjectCodes.has(sub.code)) errors.push(`${relPath}: Duplicate subject code "${sub.code}".`);
            subjectCodes.add(sub.code);
          }
        }

        if (!Array.isArray(data.schedule) || data.schedule.length === 0) {
          errors.push(`${relPath}: schedule must be a non-empty array.`);
          continue;
        }

        const daySlots = new Map();
        for (const [idx, item] of data.schedule.entries()) {
          for (const k of Object.keys(item)) {
            if (!ALLOWED_SCHEDULE_KEYS.has(k)) errors.push(`${relPath}: schedule[${idx}] has unknown field "${k}".`);
          }
          if (!subjectCodes.has(item.subjectCode)) {
            errors.push(`${relPath}: schedule[${idx}].subjectCode "${item.subjectCode}" does not exist in subjects.`);
          }
          if (!Number.isInteger(item.dayOfWeek) || item.dayOfWeek < 1 || item.dayOfWeek > 7) {
            errors.push(`${relPath}: schedule[${idx}].dayOfWeek must be integer 1..7.`);
          }
          const startMin = toMinutes(item.startTime);
          const endMin = toMinutes(item.endTime);
          if (startMin === null) errors.push(`${relPath}: schedule[${idx}].startTime "${item.startTime}" must be HH:mm.`);
          if (endMin === null) errors.push(`${relPath}: schedule[${idx}].endTime "${item.endTime}" must be HH:mm.`);
          if (startMin !== null && endMin !== null && startMin >= endMin) {
            errors.push(`${relPath}: schedule[${idx}] startTime (${item.startTime}) must be before endTime (${item.endTime}).`);
          }
          if (item.type && !ALLOWED_TYPES.has(item.type)) {
            errors.push(`${relPath}: schedule[${idx}].type "${item.type}" invalid.`);
          }

          if (startMin !== null && endMin !== null && Number.isInteger(item.dayOfWeek)) {
            const list = daySlots.get(item.dayOfWeek) || [];
            for (const other of list) {
              if (startMin < other.endMin && endMin > other.startMin) {
                errors.push(`${relPath}: Overlap on day ${item.dayOfWeek} between ${item.subjectCode} (${item.startTime}-${item.endTime}) and ${other.subjectCode} (${other.startTime}-${other.endTime}).`);
              }
            }
            list.push({ startMin, endMin, subjectCode: item.subjectCode, startTime: item.startTime, endTime: item.endTime });
            daySlots.set(item.dayOfWeek, list);
          }
        }
      }
    }
  }
}

if (errors.length > 0) {
  console.error("Preset validation failed with errors:");
  for (const err of errors) console.error(" - " + err);
  process.exit(1);
}

console.log(`Validated ${seenPresetIds.size} preset(s) successfully with 0 errors.`);
