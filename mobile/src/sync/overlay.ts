import type {
  ApiAttendance,
  ApiHizb,
  ApiMemorization,
  ApiRepetition,
  ApiSession,
  ApiSessionSheet,
  ApiSessionStudent,
} from '@/api/types';

import type { Mutation } from './store';

const BLANK_ATTENDANCE: ApiAttendance = {
  status: 'present',
  reason: null,
  hizb_id: null,
  thoman_id: null,
  memorization_rating: null,
  memorization_remark: null,
};

/**
 * What the envelope will be once this hizb is recorded, mirroring the
 * backend: it grows in the student's current direction and never shrinks.
 */
function growEnvelope(memorization: ApiMemorization, hizbNumber: number): ApiMemorization {
  let { last_hizb_ascending: up, last_hizb_descending: down } = memorization;
  if (memorization.direction === 'ascending') {
    if (up === null || hizbNumber > up) up = hizbNumber;
  } else if (down === null || hizbNumber < down) {
    down = hizbNumber;
  }
  const ascending = up ?? 0;
  const descending = down === null ? 0 : 60 - down + 1;
  const overlap = up !== null && down !== null && up >= down ? up - down + 1 : 0;
  const total = Math.min(60, Math.max(0, ascending + descending - overlap));
  return {
    ...memorization,
    last_hizb_ascending: up,
    last_hizb_descending: down,
    total_hizbs: total,
    percentage: Math.round((total / 60) * 1000) / 10,
  };
}

function applyOne(student: ApiSessionStudent, mutation: Mutation, ahzab: ApiHizb[]): ApiSessionStudent {
  switch (mutation.kind) {
    case 'status':
      if (mutation.status === null) return { ...student, attendance: null };
      return {
        ...student,
        attendance: {
          ...BLANK_ATTENDANCE,
          ...student.attendance,
          status: mutation.status,
          reason: mutation.reason,
        },
      };

    case 'memorization': {
      const hizb = ahzab.find((item) => item.id === mutation.input.hizb_id);
      return {
        ...student,
        attendance: {
          ...BLANK_ATTENDANCE,
          ...student.attendance,
          hizb_id: mutation.input.hizb_id,
          thoman_id: mutation.input.thoman_id,
          memorization_rating: mutation.input.rating,
          memorization_remark: mutation.input.remark,
        },
        memorization: hizb ? growEnvelope(student.memorization, hizb.number) : student.memorization,
      };
    }

    case 'repetitions': {
      const repetitions: ApiRepetition[] = mutation.sections.map((section, index) => {
        const hizb = ahzab.find((item) => item.id === section.hizb_id);
        return {
          // Not saved yet, so it has no server id.
          id: -(index + 1),
          hizb_id: section.hizb_id,
          hizb_number: hizb?.number ?? 0,
          tester_user_id: section.tester_user_id,
          tester_student_id: section.tester_student_id,
          overall_rating: section.overall_rating,
          remark: section.remark,
          thumns: section.thumns.map((thumn) => ({
            thoman_id: thumn.thoman_id,
            thoman_number: hizb?.athman.find((item) => item.id === thumn.thoman_id)?.number ?? 0,
            result: thumn.result,
            mistakes_count: thumn.result === 'bad' ? (thumn.mistakes_count ?? null) : null,
            note: thumn.result === 'bad' ? (thumn.note ?? null) : null,
          })),
        };
      });
      return { ...student, repetitions };
    }
  }
}

/**
 * The attendance sheet as the teacher should see it: the server's last
 * version with the changes still waiting to be sent applied on top.
 */
export function applyPending(sheet: ApiSessionSheet, pending: Mutation[], ahzab: ApiHizb[]): ApiSessionSheet {
  const relevant = pending.filter((mutation) => mutation.sessionId === sheet.session.id);
  if (relevant.length === 0) return sheet;
  return {
    ...sheet,
    students: sheet.students.map((student) =>
      relevant
        .filter((mutation) => mutation.studentId === student.id)
        .reduce((current, mutation) => applyOne(current, mutation, ahzab), student),
    ),
  };
}

/**
 * A session's recorded count for the home screen, including statuses not yet
 * sent. Uses the cached sheet when there is one; otherwise assumes each queued
 * status is for a student the server has no status for yet.
 */
export function recordedCount(session: ApiSession, sheet: ApiSessionSheet | null, pending: Mutation[]): number {
  const statuses = pending.filter((mutation) => mutation.sessionId === session.id && mutation.kind === 'status');
  const fromServer = session.attendance_count ?? 0;
  const clearing = statuses.some((mutation) => mutation.kind === 'status' && mutation.status === null);
  if (sheet) {
    const onSheet = applyPending(sheet, statuses, []).students.filter((student) => student.attendance).length;
    // Statuses are mostly added, so the fresher of the list and the sheet has the higher count.
    // A queued clear lowers it, and then only the sheet knows.
    return clearing ? onSheet : Math.max(fromServer, onSheet);
  }
  const added = statuses.filter((mutation) => mutation.kind === 'status' && mutation.status !== null);
  return fromServer + new Set(added.map((mutation) => mutation.studentId)).size;
}
