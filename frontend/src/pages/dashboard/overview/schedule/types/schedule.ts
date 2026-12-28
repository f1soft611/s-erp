export type ScheduleScope = 'PERSONAL' | 'COMPANY' | 'SHARED';

export type ScheduleShare = { userId: number; userNm: string; departmentNm: string | null; photoImage?: string | null };

export type Schedule = {
  scheduleId: number;
  scopeCode: ScheduleScope;
  title: string;
  /** yyyy-MM-dd. Date로 변환하지 않고 문자열 그대로 비교한다. */
  scheduleDate: string;
  startTime: string | null;
  endTime: string | null;
  place: string | null;
  content: string | null;
  createdBy: number;
  createdByName: string | null;
  editable: boolean;
  shares: ScheduleShare[];
};

export type ScheduleList = { userId: number; canManageCompany: boolean; schedules: Schedule[] };

export type ScheduleInput = {
  scopeCode: ScheduleScope;
  title: string;
  scheduleDate: string;
  startTime: string | null;
  endTime: string | null;
  place: string;
  content: string;
  shareUserIds: number[];
};
