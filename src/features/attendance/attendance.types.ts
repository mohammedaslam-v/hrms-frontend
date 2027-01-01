import type { LeaveType } from '../leave'

export type AttendanceStatus =
  | 'On time'
  | 'Late'
  | 'Absent'
  | 'Half day'
  | 'Leave'
  | 'Weekly off'
  | 'Holiday'
  | 'Not in yet'
  | 'Not joined'

/**
 * Where one day's hours came from.
 *
 * `punch`    — the employee declared it by checking in and out.
 * `activity` — the admin portals observed them working, in half-hour slots.
 *
 * Per DAY, not per person: somebody whose role joined the activity list midweek
 * has declared days behind them and observed days ahead.
 */
export type DaySource = 'punch' | 'activity'

/** The Today card. Always the person's own declaration, whatever their role. */
export interface TodayView {
  date: string
  /** The database's own clock. The browser's clock is never used for a time. */
  serverTime: string
  status: AttendanceStatus
  loginAt: string | null
  logoutAt: string | null
  recheckInAt?: string | null
  /** Settled hours. Zero until check-out — see the running clock in MyPage. */
  activeHours: number
  lateByMinutes: number
  shiftStart: string
  shiftEnd: string
  canCheckIn: boolean
  canCheckOut: boolean
  /**
   * Set for WFO (office or home) and WFH (home): punching is only allowed inside
   * one of these circles. Null means punch from anywhere. The server judges the
   * location again on every punch.
   */
  geofence: GeofencePolicy | null
  /** The shift's break hour. Null until checked in for the shift. */
  break?: BreakView | null
}

/** Today's breaks. The server holds every rule; this only shows them. */
export interface BreakView {
  allowanceMinutes: number
  /** Used this shift, a running break counted up to serverTime. */
  usedMinutes: number
  /** 'HH:MM' while on a break. */
  runningSince: string | null
  /** 'HH:MM' the running break stops by itself. */
  endsBy: string | null
  /** "Chrome on Windows" — where the running break must be ended. */
  startedOn: string | null
  /** The running break was started in this browser. */
  onThisDevice: boolean
  canStart: boolean
  startBlockedReason: string | null
}

export type ZoneKind = 'office' | 'home' | 'second'

/** One allowed place: a circle on the map. */
export interface GeofenceZone {
  kind: ZoneKind
  lat: number
  lng: number
  /** The radius people are told about — every message says this number. */
  radiusM: number
  /** Hidden extra metres for GPS drift: decides, never displayed. */
  graceM?: number
}

export interface GeofencePolicy {
  zones: GeofenceZone[]
  /** A fix vaguer than this is "not precise enough", never "outside". */
  maxAccuracyM: number
  /** WFH with no saved home location: blocked until they save one. */
  homeMissing?: boolean
}

/** Sent with a punch — what the browser's Geolocation API reported. */
export interface DeviceFix {
  lat: number
  lng: number
  accuracy: number
}

export const STATUS_CLASS: Record<AttendanceStatus, string> = {
  'On time': 'c-in',
  Late: 'c-pend',
  Absent: 'c-abs',
  'Half day': 'c-leave',
  Leave: 'c-leave',
  'Weekly off': 'c-out',
  Holiday: 'c-wfh',
  'Not in yet': 'c-out',
  'Not joined': 'c-out',
}

export const STATUS_LABEL: Record<AttendanceStatus, string> = {
  'On time': 'On time',
  Late: 'Late',
  Absent: 'Not Marked',
  'Half day': 'Half day',
  Leave: 'Leave',
  'Weekly off': 'Weekly off',
  Holiday: 'Holiday',
  'Not in yet': 'Not in yet',
  'Not joined': 'Not joined',
}

/** A stretch of a day. `to` is null only while a punch is still running. */
export interface TimeRange {
  from: string
  /** '24:00' means midnight at the END of the day, never the start of it. */
  to: string | null
}

export interface WeekBar {
  date: string
  dayName: string
  status: AttendanceStatus
  hours: number
  /** Height as a percentage of the chart's scale, 0–100. */
  percent: number
  isToday: boolean
  /**
   * When the person was actually working, in order. One stretch for a declared
   * day; possibly several for an observed one, and the gaps between them are
   * what the total on its own hides.
   */
  segments: TimeRange[]
  /** Whether this day's hours were declared or observed. */
  source: DaySource
  /** On a Leave or Half day: which kind. Unpaid is shown as LOP. Null otherwise. */
  leaveType: LeaveType | null
  recheckInAt?: string | null
  /**
   * Calendar only: why the day was set by hand — an admin's edit, an
   * auto-closed check-out, or the Sales productivity rule.
   */
  note?: string | null
}

/** How a day is shown on the calendar: its code, its colour, and its name. */
export interface DayCode {
  code: string
  /** A class in calendar.css. */
  tone: string
  label: string
}

/**
 * The calendar's codes: P, EL, LOP, HD, HDLOP, Hol (optional holiday), WO.
 *
 * There is no code for absence. A past working day with nothing on it is
 * deducted from pay as loss of pay, so it is shown as LOP — the same thing the
 * payslip says about it.
 */
export function dayCodeOf(bar: Pick<WeekBar, 'status' | 'leaveType'>): DayCode {
  switch (bar.status) {
    case 'On time':
      return { code: 'P', tone: 'present', label: 'On time' }
    case 'Late':
      return { code: 'P', tone: 'present late', label: 'Late' }
    case 'Leave':
      if (bar.leaveType === 'Holiday') return { code: 'Hol', tone: 'hol', label: 'Optional holiday' }
      return bar.leaveType === 'Unpaid'
        ? { code: 'LOP', tone: 'lop', label: 'Loss of pay' }
        : { code: 'EL', tone: 'leave', label: 'Leave' }
    case 'Half day':
      // An unpaid half day (late check-in penalty, or HR's 'LOP half day')
      // costs half a day's pay, so it says so. Any other half day is a plain
      // HD: paid from the balance, or a late arrival that was never charged.
      return bar.leaveType === 'Unpaid'
        ? { code: 'HDLOP', tone: 'halflop', label: 'Half day · loss of pay' }
        : { code: 'HD', tone: 'half', label: 'Half day' }
    case 'Absent':
      return { code: 'LOP', tone: 'lop', label: 'Not marked · LOP' }
    case 'Weekly off':
      return { code: 'WO', tone: 'off', label: 'Weekly off' }
    case 'Holiday':
      return { code: 'H', tone: 'off', label: 'Holiday' }
    case 'Not joined':
      return { code: '', tone: '', label: 'Not joined' }
    default:
      return { code: '', tone: '', label: STATUS_LABEL[bar.status] ?? bar.status }
  }
}

/** A month (or any window) for the calendar card. */
export interface CalendarView {
  from: string
  to: string
  /** The database's date — today's ring is drawn from this, never the browser. */
  today: string
  /** An admin looking at somebody else. The server checks again on save. */
  canEdit: boolean
  days: WeekBar[]
}

/** What an admin can set a day to. Leave kinds are written as approved leave. */
export const DAY_EDIT_STATUSES = [
  'Present',
  'Earned leave',
  'Half earned leave',
  'LOP full day',
  'LOP half day',
  'Weekly off',
] as const
export type DayEditStatus = (typeof DAY_EDIT_STATUSES)[number]

export interface EditDayInput {
  status: DayEditStatus
  loginAt: string | null
  logoutAt: string | null
  halfDaySession: 'first' | 'second' | null
  note: string
}

export interface TodayBoardKpis {
  onTime: number
  late: number
  absent: number
  leave: number
  off: number
  total: number
}

export interface TodayBoardRow {
  employeeId: number
  code: string
  name: string
  department: string | null
  managerId?: number | null
  managerName?: string | null
  workMode: string
  shiftStart: string
  shiftEnd: string
  loginAt: string | null
  logoutAt: string | null
  recheckInAt?: string | null
  activeHours: number
  lateByMinutes: number
  status: AttendanceStatus
  leaveType: string | null
}

export interface TodayBoardDto {
  date: string
  kpis: TodayBoardKpis
  quickCounts: Record<string, number>
  roster: TodayBoardRow[]
}

export interface AttendanceRangeRow {
  date: string
  dayName: string
  employeeId: number
  code: string
  name: string
  department: string | null
  shiftStart: string
  shiftEnd: string
  loginAt: string | null
  logoutAt: string | null
  recheckInAt?: string | null
  activeHours: number
  lateByMinutes: number
  status: AttendanceStatus
}

export interface AttendanceRangeDto {
  from: string
  to: string
  totalCount: number
  rows: AttendanceRangeRow[]
}

export interface PunctualityEmployeeSummary {
  employeeId: number
  code: string
  name: string
  department: string | null
  workingDays: number
  onTime: number
  late: number
  absent: number
  leave: number
  halfDay: number
  totalActiveHours: number
  avgActiveHours: number
  punctuality: number
}

export interface PunctualitySummaryDto {
  from: string
  to: string
  summary: PunctualityEmployeeSummary[]
}

export type AttendanceTab = 'today' | 'range' | 'summary' | 'active' | 'activities'

// ── Active time tab ──────────────────────────────────────────────────────────

/**
 * A day's status as the reports read it. 'No login' = a working day with no
 * check-in (shown as Absent); 'Not in yet' = today, before the shift starts.
 */
export type ActiveTimeStatus =
  | 'On time'
  | 'Late'
  | 'Half day'
  | 'Leave'
  | 'Weekly off'
  | 'Holiday'
  | 'Not in yet'
  | 'No login'

export interface ActiveTimeDay {
  date: string
  /** Active on the Bambinos panels (every tracked panel added together). */
  panelSeconds: number
  /** Checked in; today's open check-in counts up to now. */
  shiftMinutes: number
  /** Null = not with the company that day (before joining, after leaving). */
  status: ActiveTimeStatus | null
}

export interface ActiveTimeRow {
  employeeId: number
  code: string
  name: string
  department: string | null
  shiftStart: string
  shiftEnd: string
  days: ActiveTimeDay[]
  totals: { panelSeconds: number; shiftMinutes: number }
}

export interface ActiveTimePerson {
  id: number
  code: string
  name: string
  department: string | null
}

export interface ActiveTimeView {
  from: string
  to: string
  today: string
  dates: string[]
  /** Everyone the viewer may pick: the whole company for an admin, the team for a manager. */
  people: ActiveTimePerson[]
  rows: ActiveTimeRow[]
}

// ── Activities tab ───────────────────────────────────────────────────────────

export interface ActivityItem {
  id: number
  type: 'phone_call' | 'external_meeting' | 'other'
  note: string | null
  /** HH:MM, India time. */
  startTime: string
  endTime: string
  minutes: number
}

/** One person's day: panel time plus the activities they recorded. */
export interface ActivityDayRow {
  date: string
  employeeId: number
  code: string
  name: string
  department: string | null
  panelSeconds: number
  /** Shown under the date. */
  dayOff: 'Weekly off' | 'Holiday' | null
  activityMinutes: number
  activities: ActivityItem[]
}

export interface ActivitiesView {
  from: string
  to: string
  today: string
  /** Everyone the viewer may pick: all for an admin, the team for a manager. */
  people: ActiveTimePerson[]
  /** Newest date first, then by name. */
  rows: ActivityDayRow[]
}

