import { useCallback, useEffect, useState } from 'react';
import { defaultCategories } from '../data/defaultCategories';
import { defaultGoals, defaultHabitCategories } from '../data/defaultHabits';
import { storage } from '../services/storage';
import {
  AppSettings,
  CalendarEvent,
  DailyLog,
  EventCategory,
  HabitCategory,
  HabitGoal,
  HabitItem,
  TodoItem,
} from '../types';
import { generateId } from '../utils/dateUtils';

export function useAppStore() {
  const [loaded, setLoaded] = useState(false);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [categories, setCategories] = useState<EventCategory[]>(defaultCategories);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLog>>({});
  const [habitCategories, setHabitCategories] = useState<HabitCategory[]>(defaultHabitCategories);
  const [goals, setGoals] = useState<HabitGoal[]>(defaultGoals);
  const [settings, setSettings] = useState<AppSettings>({
    showLunar: true,
    defaultView: 'month',
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      storage.getEvents(),
      storage.getCategories(),
      storage.getTodos(),
      storage.getDailyLogs(),
      storage.getHabitCategories(),
      storage.getGoals(),
      storage.getSettings(),
    ]).then(([ev, cat, td, logs, hCat, gl, st]) => {
      if (!active) return;
      setEvents(ev);
      setCategories(cat);
      setTodos(td);
      setDailyLogs(logs);
      setHabitCategories(hCat);
      setGoals(gl);
      setSettings(st);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const upsertEvent = useCallback(
    (payload: Omit<CalendarEvent, 'id' | 'createdAt'> & { id?: string }) => {
      setEvents((prev) => {
        const next = payload.id
          ? prev.map((e) => (e.id === payload.id ? { ...e, ...payload, id: e.id } : e))
          : [...prev, { ...payload, id: generateId(), createdAt: Date.now() }];
        void storage.saveEvents(next);
        return next;
      });
    },
    []
  );

  const deleteEvent = useCallback((id: string) => {
    setEvents((prev) => {
      const next = prev.filter((e) => e.id !== id);
      void storage.saveEvents(next);
      return next;
    });
  }, []);

  const toggleCategoryVisibility = useCallback((categoryId: string) => {
    setCategories((prev) => {
      const next = prev.map((c) => (c.id === categoryId ? { ...c, visible: !c.visible } : c));
      void storage.saveCategories(next);
      return next;
    });
  }, []);

  const addTodo = useCallback(
    (payload: Omit<TodoItem, 'id' | 'completed' | 'createdAt'>) => {
      setTodos((prev) => {
        const next: TodoItem[] = [
          {
            ...payload,
            id: generateId(),
            completed: false,
            createdAt: Date.now(),
          },
          ...prev,
        ];
        void storage.saveTodos(next);
        return next;
      });
    },
    []
  );

  const toggleTodo = useCallback((id: string) => {
    setTodos((prev) => {
      const next = prev.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? Date.now() : undefined,
            }
          : t
      );
      void storage.saveTodos(next);
      return next;
    });
  }, []);

  const deleteTodo = useCallback((id: string) => {
    setTodos((prev) => {
      const next = prev.filter((t) => t.id !== id);
      void storage.saveTodos(next);
      return next;
    });
  }, []);

  const saveDailyLog = useCallback((log: DailyLog) => {
    setDailyLogs((prev) => {
      const next = { ...prev, [log.date]: { ...log, updatedAt: Date.now() } };
      void storage.saveDailyLogs(next);
      return next;
    });
  }, []);

  const deleteDailyLog = useCallback((date: string) => {
    setDailyLogs((prev) => {
      const next = { ...prev };
      delete next[date];
      void storage.saveDailyLogs(next);
      return next;
    });
  }, []);

  const toggleHabitCategoryCollapse = useCallback((categoryId: string) => {
    setHabitCategories((prev) => {
      const next = prev.map((cat) =>
        cat.id === categoryId ? { ...cat, collapsed: !cat.collapsed } : cat
      );
      void storage.saveHabitCategories(next);
      return next;
    });
  }, []);

  const addHabitItem = useCallback((categoryId: string, item: Omit<HabitItem, 'id'>) => {
    setHabitCategories((prev) => {
      const next = prev.map((cat) =>
        cat.id === categoryId
          ? { ...cat, collapsed: false, items: [...cat.items, { ...item, id: generateId() }] }
          : cat
      );
      void storage.saveHabitCategories(next);
      return next;
    });
  }, []);

  const updateHabitItem = useCallback(
    (categoryId: string, itemId: string, patch: Partial<Omit<HabitItem, 'id'>>) => {
      setHabitCategories((prev) => {
        const next = prev.map((cat) =>
          cat.id === categoryId
            ? {
                ...cat,
                items: cat.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
              }
            : cat
        );
        void storage.saveHabitCategories(next);
        return next;
      });
    },
    []
  );

  const deleteHabitItem = useCallback((categoryId: string, itemId: string) => {
    setHabitCategories((prev) => {
      const next = prev.map((cat) =>
        cat.id === categoryId
          ? { ...cat, items: cat.items.filter((it) => it.id !== itemId) }
          : cat
      );
      void storage.saveHabitCategories(next);
      return next;
    });
  }, []);

  const addGoal = useCallback((goal: Omit<HabitGoal, 'id'>) => {
    setGoals((prev) => {
      const next = [...prev, { ...goal, id: generateId() }];
      void storage.saveGoals(next);
      return next;
    });
  }, []);

  const updateGoal = useCallback((id: string, patch: Partial<Omit<HabitGoal, 'id'>>) => {
    setGoals((prev) => {
      const next = prev.map((g) => (g.id === id ? { ...g, ...patch } : g));
      void storage.saveGoals(next);
      return next;
    });
  }, []);

  const deleteGoal = useCallback((id: string) => {
    setGoals((prev) => {
      const next = prev.filter((g) => g.id !== id);
      void storage.saveGoals(next);
      return next;
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void storage.saveSettings(next);
      return next;
    });
  }, []);

  return {
    loaded,
    events,
    categories,
    todos,
    dailyLogs,
    habitCategories,
    goals,
    settings,
    upsertEvent,
    deleteEvent,
    toggleCategoryVisibility,
    addTodo,
    toggleTodo,
    deleteTodo,
    saveDailyLog,
    deleteDailyLog,
    toggleHabitCategoryCollapse,
    addHabitItem,
    updateHabitItem,
    deleteHabitItem,
    addGoal,
    updateGoal,
    deleteGoal,
    updateSettings,
  };
}
