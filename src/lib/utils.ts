import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { FIELD_LIMITS, SemesterCode } from '../types/rapor';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function sanitizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, FIELD_LIMITS.ID_MAX);
  return cleaned || `id_${Date.now()}`;
}

export function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function clampNumber(val: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function buildAssessmentId(
  tahunAjaran: string,
  semester: SemesterCode,
  classId: string,
  subjectCode: string,
  studentId: string
): string {
  return sanitizeId(`${tahunAjaran.replace('/', '-')}_sem${semester}_${classId}_${subjectCode}_${studentId}`);
}

export function buildHomeroomId(
  tahunAjaran: string,
  semester: SemesterCode,
  classId: string,
  studentId: string
): string {
  return sanitizeId(`${tahunAjaran.replace('/', '-')}_sem${semester}_${classId}_${studentId}`);
}

export function computeNilaiAkhir(tpScores: number[], sasScore: number): number {
  const validTps = tpScores.filter((v) => typeof v === 'number' && v >= 0 && v <= 100);
  const hasSas = typeof sasScore === 'number' && sasScore >= 0 && sasScore <= 100;

  if (validTps.length === 0 && !hasSas) return 0;
  if (validTps.length > 0 && !hasSas) {
    const avgTp = validTps.reduce((a, b) => a + b, 0) / validTps.length;
    return Math.round(avgTp);
  }
  if (validTps.length === 0 && hasSas) {
    return Math.round(sasScore);
  }

  const avgTp = validTps.reduce((a, b) => a + b, 0) / validTps.length;
  return Math.round(avgTp * 0.7 + sasScore * 0.3);
}

export function generateCapaianDeskripsi(
  studentName: string,
  tpScores: number[],
  tpDescriptions: string[]
): { tertinggi: string; perluBimbingan: string } {
  const graded: { idx: number; score: number; desc: string }[] = [];
  for (let i = 0; i < 10; i++) {
    const score = tpScores[i] ?? -1;
    const desc = (tpDescriptions[i] || `Tujuan Pembelajaran ${i + 1}`).trim();
    if (score >= 0 && desc) {
      graded.push({ idx: i, score, desc });
    }
  }

  if (graded.length === 0) {
    return { tertinggi: '', perluBimbingan: '' };
  }

  const sorted = [...graded].sort((a, b) => b.score - a.score);
  const highest = sorted[0];
  const lowest = sorted[sorted.length - 1];
  const firstName = studentName.split(' ')[0] || studentName;

  const tertinggi = clampString(
    `Menunjukkan penguasaan yang sangat baik dalam ${highest.desc.charAt(0).toLowerCase() + highest.desc.slice(1)}`,
    FIELD_LIMITS.DESC_MAX
  );

  let perluBimbingan = '';
  if (lowest.score < 75) {
    perluBimbingan = clampString(
      `${firstName} perlu pendampingan dan penguatan lebih lanjut dalam ${lowest.desc.charAt(0).toLowerCase() + lowest.desc.slice(1)}`,
      FIELD_LIMITS.DESC_MAX
    );
  } else if (sorted.length > 1 && lowest.idx !== highest.idx) {
    perluBimbingan = clampString(
      `Perlu terus meningkatkan ketelitian dalam ${lowest.desc.charAt(0).toLowerCase() + lowest.desc.slice(1)}`,
      FIELD_LIMITS.DESC_MAX
    );
  } else {
    perluBimbingan = clampString(
      `Pertahankan konsistensi belajar dalam seluruh capaian pembelajaran semester ini.`,
      FIELD_LIMITS.DESC_MAX
    );
  }

  return { tertinggi, perluBimbingan };
}
