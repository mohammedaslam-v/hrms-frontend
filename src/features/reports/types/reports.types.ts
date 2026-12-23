export type ReportType =
  | 'activity_log'
  | 'attendance'
  | 'attsummary'
  | 'late'
  | 'nologin'
  | 'lop'
  | 'active'
  | 'salary'
  | 'income_tax'
  | 'loan'
  | 'loan_details'
  | 'net_pay'
  | 'pf'
  | 'provident_fund'
  | 'pt'
  | 'profession_tax'
  | 'tds'
  | 'appraisals'
  | 'all_employees'
  | 'recent_joinees'
  | 'recent_resignees'
  | 'leave'
  | 'goals'
  | 'basic'
  | 'shift_roster'
  | 'productivity_lop'
  | 'breaks';

export interface ReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  isNumeric?: boolean;
  isCurrency?: boolean;
  width?: string;
}

export interface ReportMeta {
  companyName: string;
  companyAddress: string;
  reportTitle: string;
  reportSubtitle?: string;
  periodLabel?: string;
  generatedAt: string;
  totalRecords: number;
  note?: string;
}

export interface ReportResult {
  type: ReportType;
  meta: ReportMeta;
  columns: ReportColumn[];
  rows: Record<string, any>[];
  totals?: Record<string, number | string>;
  note?: string;
}

export interface ReportFilterDto {
  type: ReportType;
  period?: 'daily' | 'weekly' | 'monthly' | 'range' | 'fytd';
  date?: string;
  week?: string;
  month?: string;
  from?: string;
  to?: string;
  state?: string;
  department?: string;
  employeeId?: number | string;
  /** The screen's search box, so a download matches the table on screen. */
  search?: string;
  lopCategory?: 'all' | 'half_day' | 'full_day';
  /** The table's Status dropdown, so a download matches the table on screen. */
  status?: string;
  /** The table's Work mode dropdown, so a download matches the table on screen. */
  workMode?: string;
}

export interface ReportCatalogItem {
  type: ReportType;
  title: string;
  category: string;
  description: string;
  filterType: string;
}
