/**
 * Shapes returned by the Athar API (`/api/v1`). Field names are the API's own.
 * Source of truth: the backend's OpenAPI document at `/docs/api.json`.
 */

/** `attendances.status` */
export type AttendanceStatus = 'present' | 'absent' | 'excused' | 'late_excused' | 'kicked';

export type Rating = 'great' | 'good' | 'mid' | 'bad' | 'not_memorized';

export type UserRole = 'admin' | 'moderator' | 'staff' | 'teacher';

export type Named = { id: number; name: string };

export type ServerInfo = {
  name: string;
  api_version: number;
  /** IANA timezone the server's dates and times are expressed in. */
  timezone: string;
  login_field: string;
};

export type ApiUser = {
  id: number;
  name: string;
  last_name: string | null;
  email: string;
  role: UserRole;
  must_change_password: boolean;
  clubs: Named[];
  /** The profile picture chosen on the website. Missing on accounts saved by an older version of the app. */
  avatar?: {
    style: 'initials' | 'boring' | 'hashvatar';
    /** `#rrggbb` behind the initials, or null for the default grey. */
    color: string | null;
    variant: 'beam' | 'marble' | 'pixel' | 'sunset' | 'ring' | 'bauhaus' | null;
    mode: 'gradient' | 'dither' | null;
    tones: string | null;
  };
};

export type ApiProgram = Named & {
  subject?: Named | null;
  club?: Named;
  category?: Named;
  group?: Named | null;
  /** YYYY-MM-DD. The schedule fields come from servers with `api_version` 3 or later. */
  start_date?: string | null;
  end_date?: string | null;
  /** English day names; saved programs use three letters (`Sat`). */
  days_of_week?: string[];
  /** Only in the list. */
  sessions_count?: number;
  /** Every session, oldest first, canceled ones included. Only in the detail. */
  sessions?: ApiSession[];
  /**
   * False when the user is limited to some groups and the program is for the whole category: they record their
   * own students in its sessions but cannot change the program or its sessions. From `api_version` 6; a missing
   * value means they can.
   */
  can_manage?: boolean;
};

export type ProgramSessionInput = {
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  start_time: string | null;
  end_time: string | null;
};

export type ProgramInput = {
  name: string;
  subject_id: number;
  club_id: number;
  category_id: number;
  group_id: number | null;
  /** YYYY-MM-DD */
  start_date: string;
  end_date: string;
  days_of_week: string[];
  /** The sessions to keep, one per date. */
  sessions: ProgramSessionInput[];
};

export type SessionInput = {
  /** YYYY-MM-DD */
  session_date: string;
  /** HH:mm */
  start_time: string | null;
  end_time: string | null;
};

export type ApiSession = {
  id: number;
  /** YYYY-MM-DD */
  session_date: string;
  /** HH:mm in the server's timezone, or null for an all-day session. */
  start_time: string | null;
  end_time: string | null;
  status: 'scheduled' | 'completed' | 'canceled';
  is_optional: boolean;
  program?: ApiProgram;
  /** Students with a recorded status. Only in the list. */
  attendance_count?: number;
  expected_count?: number;
};

export type ApiRepetitionThumn = {
  thoman_id: number;
  /** 1–8 inside the hizb. */
  thoman_number: number;
  result: 'good' | 'bad';
  mistakes_count: number | null;
  note: string | null;
};

/** One tested hizb in a session. */
export type ApiRepetition = {
  id: number;
  hizb_id: number;
  hizb_number: number;
  tester_user_id: number | null;
  tester_student_id: number | null;
  overall_rating: Rating | null;
  remark: string | null;
  thumns: ApiRepetitionThumn[];
};

export type ApiAttendance = {
  status: AttendanceStatus;
  reason: string | null;
  hizb_id: number | null;
  thoman_id: number | null;
  memorization_rating: Rating | null;
  memorization_remark: string | null;
};

export type ApiMemorization = {
  total_hizbs: number;
  percentage: number;
  direction: 'ascending' | 'descending';
  /** Memorized 1..this. */
  last_hizb_ascending: number | null;
  /** Memorized this..60. */
  last_hizb_descending: number | null;
};

export type ApiCredits = { unlimited: boolean; remaining: number | null };

/** A student on a session's attendance sheet. */
export type ApiSessionStudent = {
  id: number;
  first_name: string;
  last_name: string;
  group: Named | null;
  /** Archived since the status was recorded; shown for history only. */
  is_deleted: boolean;
  /** Null until a status has been recorded. */
  attendance: ApiAttendance | null;
  memorization: ApiMemorization;
  credits: ApiCredits;
  repetition: { tested_hizbs: number; percentage: number };
  repetitions: ApiRepetition[];
};

export type ApiSessionSheet = {
  session: ApiSession;
  students: ApiSessionStudent[];
};

export type ApiActivity = {
  type: 'memorization' | 'repetition';
  date: string | null;
  hizb_number: number | null;
  thoman_number: number | null;
  rating: Rating | null;
  /** Tested athman, for a repetition. */
  count: number | null;
};

/** A row of the students list. */
export type ApiStudent = {
  id: number;
  first_name: string;
  last_name: string;
  club: Named | null;
  category: Named | null;
  group: Named | null;
  is_deleted: boolean;
  memorization: ApiMemorization;
  repetition: { tested_hizbs: number; percentage: number };
  attendance: { attended: number; total: number; percentage: number | null };
  /** Latest memorization rating. */
  rating: Rating | null;
  credits: ApiCredits;
  /** YYYY-MM-DD. Only in the balances list. */
  last_payment_at?: string | null;
};

export type ApiGuardian = { name: string | null; phone: string | null; job: string | null };

export type ApiPayment = {
  id: number;
  /** `sub` is the monthly subscription, `ins` the yearly insurance. */
  type: 'sub' | 'ins';
  value: number;
  start_at: string | null;
  end_at: string | null;
  created_at: string | null;
  recorded_by: string | null;
};

export type SocialStatus = 'good' | 'mid' | 'low';

export type ApiStudentDetail = ApiStudent & {
  attendance_by_status: Record<AttendanceStatus, number>;
  subscription: {
    /** DZD per month; 0 means exempt. */
    monthly_fee: number;
    paid_until: string | null;
    insured_until: string | null;
    last_payment: ApiPayment | null;
  };
  guardians: { father: ApiGuardian | null; mother: ApiGuardian | null };
  profile: {
    gender: 'male' | 'female';
    birthdate: string | null;
    social_status: SocialStatus;
    chronic_disease: string | null;
    family_status: string | null;
  };
  recent_activities: ApiActivity[];
};

/** Everything the payments screen of one student needs. */
export type ApiStudentAccount = {
  student: { id: number; first_name: string; last_name: string };
  monthly_fee: number;
  sessions_per_month: number;
  credits: ApiCredits;
  paid_until: string | null;
  next_start_at: string;
  insurance: { value: number; expires_at: string | null; renewal_open: boolean; next_expiry: string };
  payments: ApiPayment[];
};

export type BalanceFilter = 'all' | 'out' | 'low' | 'ok';

export type ApiBalances = Paginated<ApiStudent> & {
  meta: { counts: { out: number; low: number; payments_today: number } };
};

export type ApiStudentOptions = {
  /** `category_ids` is null when every category of the club is allowed. */
  clubs: (Named & { category_ids: number[] | null })[];
  categories: (Named & { gender: 'male' | 'female' | null })[];
  /** Yearly insurance fee in DZD. */
  insurance_fee: number;
};

export type ApiGroup = Named & { students_count: number };

/**
 * The groups of a class the user can use. `restricted`: the user is limited to these groups, so what they
 * save in this class must be in one of them. Servers before `api_version` 6 never limit a user to groups.
 */
export type ApiGroupChoices = { items: ApiGroup[]; restricted: boolean };

/** The student form as sent to `POST /students` and `PUT /students/{id}`. */
export type StudentInput = {
  first_name: string;
  last_name: string;
  gender: 'male' | 'female' | null;
  /** YYYY-MM-DD */
  birthdate: string;
  social_status: SocialStatus | null;
  chronic_disease: string | null;
  family_status: string | null;
  father: ApiGuardian;
  mother: ApiGuardian;
  club_id: number | null;
  category_id: number | null;
  group_id: number | null;
  subscription: number | null;
  memorization_direction: 'ascending' | 'descending';
  insurance: boolean;
};

export type ApiStatistics = {
  students_count: number;
  memorization: { average_hizbs: number; average_percentage: number };
  repetition: { average_hizbs: number; average_percentage: number };
  attendance: { rate: number | null; attended: number; total: number; by_status: Record<AttendanceStatus, number> };
  ratings: { memorization: Record<Rating, number>; repetition: Record<Rating, number> };
  programs: {
    id: number;
    name: string;
    category: Named | null;
    start_date: string | null;
    end_date: string | null;
    sessions_completed: number;
    sessions_total: number;
  }[];
  ranking: ApiStudent[];
};

export type ApiNotification = {
  id: string;
  type: NotificationType;
  /** Keys depend on `type`. */
  data: Record<string, string | number | null>;
  /** False when it only clears once its cause is resolved. */
  dismissable: boolean;
  read_at: string | null;
  created_at: string | null;
};

export type ApiNotifications = Paginated<ApiNotification> & { meta: { unread_count: number } };

export type ApiThoman = { id: number; number: number; start: string | null };

export type ApiHizb = { id: number; number: number; start: string | null; athman: ApiThoman[] };

export type NotificationType =
  | 'class_over_capacity'
  | 'session_attendance_pending'
  | 'payment_overdue'
  | 'personnel_invite_accepted'
  | 'session_starting_soon'
  | 'session_attendance_reminder';

export type ApiNotificationPreference = {
  type: NotificationType;
  label: string;
  description: string;
  allow_email: boolean;
  allow_push: boolean;
  in_app: boolean;
  email: boolean;
  push: boolean;
};

export type Paginated<T> = {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
    /** Server-local time, `YYYY-MM-DDTHH:mm:ss`, on the same clock as session times. */
    server_time: string;
  };
};

/** A repetition section as sent to `PUT …/repetitions`. */
export type RepetitionSectionInput = {
  hizb_id: number;
  tester_user_id: number | null;
  tester_student_id: number | null;
  overall_rating: Rating | null;
  remark: string | null;
  thumns: { thoman_id: number; result: 'good' | 'bad'; mistakes_count?: number; note?: string | null }[];
};

/** Memorization as sent to `PUT …/memorization`. */
export type MemorizationInput = {
  hizb_id: number;
  thoman_id: number | null;
  rating: Rating | null;
  remark: string | null;
};
