# Security Specification — Rapor Kurikulum  (SD Anak Saleh)

## 1. Data Invariants
1. **Identity & Role Integrity**: `users/{uid}` documents can only have `uid == request.auth.uid` on self-creation, and non-admins can only self-register with `role == 'siswa'` unless matched to an admin-created `roleInvites` or `teachers` entry with verified email. Role escalation by non-admins is strictly blocked.
2. **School Configuration Integrity**: `schoolSettings/{settingId}` can only be created or modified by verified administrators (`isAdmin()`).
3. **Master Data Integrity**: `classes`, `subjects`, `teachers`, and `students` master records can only be created, updated, or deleted by verified administrators (`isAdmin()`).
4. **Assessment Ownership & Bound Validation**: `assessments/{assessmentId}` requires valid `studentId`, `classId`, `subjectCode`, `tahunAjaran`, `semester`, `teacherUid == request.auth.uid`, bounded `tpScores` (max 10 numeric items), valid `sasScore` (-1..100), and `nilaiAkhir` (0..100). Only verified `guru_mapel`, `guru_kelas`, or `admin` may write assessments.
5. **Homeroom Record Ownership**: `homeroomRecords/{recordId}` requires `waliKelasUid == request.auth.uid` (or `isAdmin()`), bounded `ekstrakurikuler` array (max 6 items), and non-negative attendance counts (`sakit`, `izin`, `alpha` between 0 and 180).
6. **PII Isolation**: `users/{uid}`, `teachers/{teacherId}`, and `students/{studentId}` restrict reads to the owner/linked user, authorized educators, or administrators. No unauthenticated or blanket `isSignedIn()` reads exist.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time` via `serverTimestamp()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Privilege Escalation (`users`)**: Non-admin user attempts to create `users/{uid}` with `role: "admin"`. Expected: `PERMISSION_DENIED`.
2. **Shadow Field Injection (`students`)**: Admin or user sends `isVerified: true` or unknown `ghostField: "hack"` on `students/{id}`. Expected: `PERMISSION_DENIED` via `hasOnly()`.
3. **Unverified Email Spoofing (`admins` / `schoolSettings`)**: User with `email: "ichwan.laruku@gmail.com"` and `email_verified: false` attempts write. Expected: `PERMISSION_DENIED`.
4. **Path ID Poisoning (`assessments`)**: Attacker writes to `assessments/bad id with spaces and $$$` or >128 chars. Expected: `PERMISSION_DENIED` via `isValidId()`.
5. **Assessment Score Overflow (`assessments`)**: User submits `nilaiAkhir: 999` or `tpScores` array with 25 items. Expected: `PERMISSION_DENIED`.
6. **Student Tampering with Grades (`assessments`)**: User with `role: "siswa"` attempts to update their own `assessments/{id}`. Expected: `PERMISSION_DENIED`.
7. **Teacher Impersonation (`assessments`)**: User sets `teacherUid` to another teacher's UID on create. Expected: `PERMISSION_DENIED`.
8. **Blanket User Scraping (`users`)**: Non-admin user attempts `list` on `/users` without matching `uid`. Expected: `PERMISSION_DENIED`.
9. **Client Timestamp Forgery (`assessments`)**: Client sends static ISO string or past timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
10. **Homeroom Attendance Overflow (`homeroomRecords`)**: User submits `sakit: -5` or `ekstrakurikuler` list of 20 items. Expected: `PERMISSION_DENIED`.
11. **Non-Admin Master Data Deletion (`classes`)**: `guru_mapel` attempts to delete `/classes/kelas-4a`. Expected: `PERMISSION_DENIED`.
12. **Immutable Field Mutation (`users`)**: User attempts to change `createdAt` or `uid` on update. Expected: `PERMISSION_DENIED`.
