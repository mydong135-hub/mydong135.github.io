export type CalendarViewMode = 'month' | 'week' | 'day' | 'agenda';
export type CalendarDisplayFilter = 'integrated' | 'events_only' | 'log_habit_only';
export type MainTab = 'calendar' | 'todos' | 'daily_log' | 'analytics';

export type CalendarType = 'solar' | 'lunar';

export interface EventCategory {
  id: string;
  name: string;
  color: string; // Hex color e.g. '#10B981'
  visible: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  /** YYYY-MM-DD (양력 기준 저장, 음력 기념일일 경우 등록 기준 양력 날짜) */
  date: string;
  endDate?: string;
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  isAllDay: boolean;
  location?: string; // 선택 사항
  memo?: string;
  categoryId: string;
  isAnniversary: boolean;
  calendarType: CalendarType;
  /** 음력 기념일 윤달 여부 (윤달 구분 옵션만 유지) */
  isLeapMonth?: boolean;
  lunarMonth?: number;
  lunarDay?: number;
  repeatYearly: boolean;
  createdAt: number;
}

export type TodoPriority = 'low' | 'medium' | 'high';

export interface TodoItem {
  id: string;
  title: string;
  dueDate?: string; // YYYY-MM-DD
  priority: TodoPriority;
  categoryId: string;
  completed: boolean;
  completedAt?: number;
  createdAt: number;
}

export type MoodLevel = 1 | 2 | 3 | 4 | 5; // 1: 끔찍함, 2: 나쁨, 3: 보통, 4: 좋음, 5: 정말 좋음

export interface DailyMetrics {
  stress?: number; // 1~5
  sleepQuality?: number; // 1~5
  foodHealth?: number; // 1~5
}

export interface VoiceMemo {
  id: string;
  durationSec: number;
  note?: string;
  createdAt: number;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  mood: MoodLevel;
  activityIds: string[];
  metrics: DailyMetrics;
  completedGoalIds: string[];
  memo: string;
  photos: string[]; // DataURL or future cloud URL
  voiceMemo?: VoiceMemo;
  updatedAt: number;
}

export interface HabitItem {
  id: string;
  name: string;
  icon: string; // lucide icon key or emoji
  prohibited?: boolean;
}

export interface HabitCategory {
  id: string;
  name: string;
  collapsed: boolean;
  items: HabitItem[];
}

export interface HabitGoal {
  id: string;
  name: string;
  icon: string;
  description: string;
  targetDaysPerWeek: number;
  color: string;
  prohibited?: boolean;
}

export interface AppSettings {
  showLunar: boolean;
  defaultView: CalendarViewMode;
}
