import {
  AppSettings,
  CalendarEvent,
  DailyLog,
  EventCategory,
  HabitCategory,
  HabitGoal,
  TodoItem,
} from '../../types';

export interface StorageAdapter {
  getEvents(): Promise<CalendarEvent[]>;
  saveEvents(events: CalendarEvent[]): Promise<void>;

  getCategories(): Promise<EventCategory[]>;
  saveCategories(categories: EventCategory[]): Promise<void>;

  getTodos(): Promise<TodoItem[]>;
  saveTodos(todos: TodoItem[]): Promise<void>;

  getDailyLogs(): Promise<Record<string, DailyLog>>;
  saveDailyLogs(logs: Record<string, DailyLog>): Promise<void>;

  getHabitCategories(): Promise<HabitCategory[]>;
  saveHabitCategories(categories: HabitCategory[]): Promise<void>;

  getGoals(): Promise<HabitGoal[]>;
  saveGoals(goals: HabitGoal[]): Promise<void>;

  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;
}
