import type { ApiGuardian, ApiStudentDetail, StudentInput } from '@/api/types';

/** The form while it is being filled in: everything is text until it is sent. */
export type StudentDraft = Omit<StudentInput, 'birthdate' | 'subscription' | 'father' | 'mother'> & {
  /** Digits typed so far, shown as DD/MM/YYYY. */
  birthdate: string;
  subscription: string;
  hasDisease: boolean;
  father: Record<keyof ApiGuardian, string>;
  mother: Record<keyof ApiGuardian, string>;
};

export type DraftErrors = Record<string, string | undefined>;

const PHONE = /^0[567]\d{8}$/;
const NO_PARENT = { name: '', phone: '', job: '' };

export const BLANK_DRAFT: StudentDraft = {
  first_name: '',
  last_name: '',
  gender: null,
  birthdate: '',
  social_status: null,
  hasDisease: false,
  chronic_disease: null,
  family_status: null,
  father: NO_PARENT,
  mother: NO_PARENT,
  club_id: null,
  category_id: null,
  group_id: null,
  subscription: '',
  memorization_direction: 'descending',
  insurance: false,
};

const parent = (guardian: ApiGuardian | null) => ({
  name: guardian?.name ?? '',
  phone: guardian?.phone ?? '',
  job: guardian?.job ?? '',
});

export function draftFrom(student: ApiStudentDetail): StudentDraft {
  const { profile } = student;
  return {
    first_name: student.first_name,
    last_name: student.last_name,
    gender: profile.gender,
    birthdate: profile.birthdate ? profile.birthdate.split('-').reverse().join('') : '',
    social_status: profile.social_status,
    hasDisease: Boolean(profile.chronic_disease),
    chronic_disease: profile.chronic_disease,
    family_status: profile.family_status,
    father: parent(student.guardians.father),
    mother: parent(student.guardians.mother),
    club_id: student.club?.id ?? null,
    category_id: student.category?.id ?? null,
    group_id: student.group?.id ?? null,
    subscription: String(student.subscription.monthly_fee),
    memorization_direction: student.memorization.direction,
    insurance: false,
  };
}

/** 14032016 → 14/03/2016, while typing. */
export function formatBirthdate(digits: string): string {
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join('/');
}

/** YYYY-MM-DD, or null when the digits are not a real date. */
function toDate(digits: string): string | null {
  if (digits.length !== 8) return null;
  const [day, month, year] = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)];
  const value = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const iso = `${year}-${month}-${day}`;
  return !Number.isNaN(value.getTime()) && value.toISOString().slice(0, 10) === iso ? iso : null;
}

/** The server checks everything again; this only saves a round trip for what is plainly missing. */
export function checkStep(draft: StudentDraft, step: number): DraftErrors {
  const errors: DraftErrors = {};
  if (step === 0) {
    if (!draft.first_name.trim()) errors.first_name = 'الاسم مطلوب';
    if (!draft.last_name.trim()) errors.last_name = 'اللقب مطلوب';
    if (!draft.gender) errors.gender = 'الجنس مطلوب';
    if (!toDate(draft.birthdate)) errors.birthdate = 'اكتب اليوم ثم الشهر ثم السنة';
    if (!draft.social_status) errors.social_status = 'الحالة الاجتماعية مطلوبة';
  }
  if (step === 1) {
    const { father, mother } = draft;
    if (!father.phone && !mother.phone) {
      errors['father.phone'] = 'مطلوب: رقم واحد على الأقل';
      errors['mother.phone'] = 'مطلوب: رقم واحد على الأقل';
    }
    if (father.phone && !PHONE.test(father.phone)) errors['father.phone'] = 'مثال: 0550123456';
    if (mother.phone && !PHONE.test(mother.phone)) errors['mother.phone'] = 'مثال: 0550123456';
  }
  if (step === 2) {
    if (!draft.club_id) errors.club_id = 'النادي مطلوب';
    if (!draft.category_id) errors.category_id = 'الفئة مطلوبة';
    if (draft.subscription === '') errors.subscription = 'الاشتراك الشهري مطلوب';
  }
  return errors;
}

/** The step a field of the API belongs to. */
export function stepOf(field: string): number {
  if (/^(father|mother|family_status)/.test(field)) return 1;
  if (/^(club_id|category_id|group_id|subscription|memorization_direction|insurance)/.test(field)) return 2;
  return 0;
}

const text = (value: string | null) => value?.trim() || null;
const guardianInput = (value: Record<keyof ApiGuardian, string>): ApiGuardian => ({
  name: text(value.name),
  phone: text(value.phone),
  job: text(value.job),
});

export function toInput(draft: StudentDraft): StudentInput {
  const { hasDisease, ...rest } = draft;
  return {
    ...rest,
    first_name: draft.first_name.trim(),
    last_name: draft.last_name.trim(),
    birthdate: toDate(draft.birthdate) ?? '',
    chronic_disease: hasDisease ? text(draft.chronic_disease) : null,
    family_status: text(draft.family_status),
    father: guardianInput(draft.father),
    mother: guardianInput(draft.mother),
    subscription: draft.subscription === '' ? null : Number(draft.subscription),
  };
}
