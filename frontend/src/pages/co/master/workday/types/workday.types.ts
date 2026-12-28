export type WorkdayType =
  | 'WORK'
  | 'PUBLIC_HOLIDAY'
  | 'COMPANY_HOLIDAY'
  | 'SUBSTITUTE_HOLIDAY'
  | 'SPECIAL_WORK';

export type WorkdayItem = {
  workdayDate: string;
  dayType: WorkdayType;
  dayName: string;
  memo: string;
  source: 'API' | 'PATTERN' | 'MANUAL';
};

export type WorkdayWeek = {
  year: number;
  week: number;
  fromDate: string;
  toDate: string;
};

export type WorkdayGenerateRequest = {
  year: number;
  weeklyOffDays: number[];
  includePublicHolidays: boolean;
  overwrite: boolean;
};
