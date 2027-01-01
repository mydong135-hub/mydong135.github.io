import {
  AppSettings,
  CalendarEvent,
  DailyLog,
  EventCategory,
  HabitCategory,
  HabitGoal,
  TodoItem,
} from '../../types';
import { defaultCategories } from '../../data/defaultCategories';
import { defaultGoals, defaultHabitCategories } from '../../data/defaultHabits';
import { StorageAdapter } from './StorageAdapter';

const KEYS = {
  EVENTS: 'dayplan_events_v1',
  CATEGORIES: 'dayplan_categories_v1',
  TODOS: 'dayplan_todos_v1',
  DAILY_LOGS: 'dayplan_daily_logs_v1',
  HABIT_CATEGORIES: 'dayplan_habit_categories_v1',
  GOALS: 'dayplan_goals_v1',
  SETTINGS: 'dayplan_settings_v1',
} as const;

const DEFAULT_SETTINGS: AppSettings = {
  showLunar: true,
  defaultView: 'month',
};

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`[LocalStorageAdapter] Failed to write ${key}:`, err);
  }
}

export class LocalStorageAdapter implements StorageAdapter {
  async getEvents(): Promise<CalendarEvent[]> {
    return readJSON<CalendarEvent[]>(KEYS.EVENTS, []);
  }

  async saveEvents(events: CalendarEvent[]): Promise<void> {
    writeJSON(KEYS.EVENTS, events);
  }

  async getCategories(): Promise<EventCategory[]> {
    return readJSON<EventCategory[]>(KEYS.CATEGORIES, defaultCategories);
  }

  async saveCategories(categories: EventCategory[]): Promise<void> {
    writeJSON(KEYS.CATEGORIES, categories);
  }

  async getTodos(): Promise<TodoItem[]> {
    return readJSON<TodoItem[]>(KEYS.TODOS, []);
  }

  async saveTodos(todos: TodoItem[]): Promise<void> {
    writeJSON(KEYS.TODOS, todos);
  }

  async getDailyLogs(): Promise<Record<string, DailyLog>> {
    return readJSON<Record<string, DailyLog>>(KEYS.DAILY_LOGS, {});
  }

  async saveDailyLogs(logs: Record<string, DailyLog>): Promise<void> {
    writeJSON(KEYS.DAILY_LOGS, logs);
  }

  async getHabitCategories(): Promise<HabitCategory[]> {
    return readJSON<HabitCategory[]>(KEYS.HABIT_CATEGORIES, defaultHabitCategories);
  }

  async saveHabitCategories(categories: HabitCategory[]): Promise<void> {
    writeJSON(KEYS.HABIT_CATEGORIES, categories);
  }

  async getGoals(): Promise<HabitGoal[]> {
    return readJSON<HabitGoal[]>(KEYS.GOALS, defaultGoals);
  }

  async saveGoals(goals: HabitGoal[]): Promise<void> {
    writeJSON(KEYS.GOALS, goals);
  }

  async getSettings(): Promise<AppSettings> {
    return readJSON<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS);
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    writeJSON(KEYS.SETTINGS, settings);
  }
}
