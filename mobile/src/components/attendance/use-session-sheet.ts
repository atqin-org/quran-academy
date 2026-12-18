import { ApiError, type Api } from '@/api/client';
import type {
  ApiHizb,
  ApiRepetition,
  ApiSessionSheet,
  ApiSessionStudent,
  AttendanceStatus,
  MemorizationInput,
  RepetitionSectionInput,
} from '@/api/types';
import { toSectionInput } from '@/components/sheets/tikrar-sheet';
import { useToast } from '@/components/ui/toast';
import { studentName, studentsCount } from '@/lib/labels';
import { fullName, type Account } from '@/store/auth-store';
import { useCached, useSyncState } from '@/sync/hooks';
import { applyPending } from '@/sync/overlay';
import { cacheKey, syncStore, type NewMutation } from '@/sync/store';

/** One session's attendance sheet, with unsent changes applied, and the ways to change it. */
export function useSessionSheet(account: Account | null, api: Api | null, sessionId: number) {
  const toast = useToast();
  const sync = useSyncState();
  const accountId = account && api ? account.id : null;
  const sheetData = useCached<ApiSessionSheet>(accountId && cacheKey.sheet(accountId, sessionId), () =>
    api!.sessionSheet(sessionId),
  );
  const ahzabData = useCached<ApiHizb[]>(accountId && cacheKey.ahzab(accountId), () => api!.ahzab());
  const ahzab = ahzabData.data ?? [];

  // What the server last sent, with the changes still waiting to be sent applied on top.
  const pending = sync.outbox.filter((item) => item.accountId === accountId && item.sessionId === sessionId);
  const sheet = sheetData.data ? applyPending(sheetData.data, pending, ahzab) : null;
  const roster = sheet?.students ?? [];
  const recorded = roster.filter((student) => student.attendance).length;

  const target = (student: ApiSessionStudent) => ({
    accountId: accountId ?? '',
    sessionId,
    studentId: student.id,
    studentName: studentName(student),
  });

  /** Statuses are queued and shown at once; they are sent immediately when the server is reachable. */
  const saveStatus = (student: ApiSessionStudent, status: AttendanceStatus | null, reason: string | null) =>
    syncStore.enqueue({ ...target(student), kind: 'status', status, reason });

  const setStatus = (student: ApiSessionStudent, status: AttendanceStatus) => {
    const before = student.attendance;
    // A second tap on the chosen status unpicks it, for a tap made by mistake.
    if (before?.status === status) {
      if (before.memorization_rating || student.repetitions.length > 0) {
        toast({ text: 'لا يمكن إلغاء الحالة بعد تسجيل الحفظ أو التكرار', tone: 'danger' });
        return;
      }
      saveStatus(student, null, null);
      toast({
        text: `أُلغيت الحالة · ${studentName(student)}`,
        onUndo: () => saveStatus(student, before.status, before.reason),
      });
      return;
    }
    saveStatus(student, status, null);
    if (before) {
      toast({
        text: `تم الحفظ · ${studentName(student)}`,
        onUndo: () => saveStatus(student, before.status, before.reason),
      });
    } else if (recorded + 1 === roster.length) {
      toast({ text: `تم تسجيل حضور ${studentsCount(roster.length)}.` });
    }
  };

  const setReason = (student: ApiSessionStudent, reason: string) => {
    if (student.attendance) saveStatus(student, student.attendance.status, reason || null);
  };

  /**
   * Forms go straight to the server when possible, so its validation shows in
   * the form. Without a connection, or with earlier changes still queued, the
   * change joins the queue instead.
   */
  const saveForm = async (mutation: NewMutation, direct: () => Promise<ApiSessionStudent>) => {
    if (accountId && syncStore.canSendNow(accountId)) {
      try {
        syncStore.putSheetStudent(accountId, sessionId, await direct());
        return;
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 0) throw error;
        syncStore.setOnline(false);
      }
    }
    syncStore.enqueue(mutation);
  };

  const saveMemorization = async (student: ApiSessionStudent, input: MemorizationInput) => {
    const before = student.attendance;
    const save = (value: MemorizationInput) =>
      saveForm({ ...target(student), kind: 'memorization', input: value }, () =>
        api!.setMemorization(sessionId, student.id, value),
      );
    await save(input);
    const hizbId = before?.hizb_id;
    toast({
      text: `تم الحفظ · ${studentName(student)}`,
      onUndo:
        before && hizbId
          ? () =>
              void save({
                hizb_id: hizbId,
                thoman_id: before.thoman_id,
                rating: before.memorization_rating,
                remark: before.memorization_remark,
              }).catch(() => toast({ text: 'تعذّر التراجع', tone: 'danger' }))
          : undefined,
    });
  };

  const saveRepetitions = async (student: ApiSessionStudent, sections: RepetitionSectionInput[]) => {
    const before = student.repetitions.map(toSectionInput);
    const save = (value: RepetitionSectionInput[]) =>
      saveForm({ ...target(student), kind: 'repetitions', sections: value }, () =>
        api!.setRepetitions(sessionId, student.id, value),
      );
    await save(sections);
    toast({
      text: `تم الحفظ · ${studentName(student)}`,
      onUndo: () => void save(before).catch(() => toast({ text: 'تعذّر التراجع', tone: 'danger' })),
    });
  };

  const listenerName = (repetition: ApiRepetition): string => {
    const classmate = roster.find((student) => student.id === repetition.tester_student_id);
    if (classmate) return studentName(classmate);
    if (repetition.tester_student_id !== null) return `طالب رقم ${repetition.tester_student_id}`;
    return account && repetition.tester_user_id === account.user.id ? fullName(account.user) : 'المشرف';
  };

  return {
    sheetData,
    sheet,
    ahzab,
    roster,
    recorded,
    pendingCount: pending.length,
    unsynced: new Set(pending.map((item) => item.studentId)),
    count: (status: AttendanceStatus) => roster.filter((student) => student.attendance?.status === status).length,
    setStatus,
    setReason,
    saveMemorization,
    saveRepetitions,
    listenerName,
  };
}
