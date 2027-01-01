import React, { useState } from 'react';
import { BarChart3, BookHeart, CalendarDays, CheckSquare, Plus } from 'lucide-react';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { CalendarView } from './components/calendar/CalendarView';
import { EventModal } from './components/calendar/EventModal';
import { DailyLogScreen } from './components/daily-log/DailyLogScreen';
import { DiaryPdfModal } from './components/daily-log/DiaryPdfModal';
import { GoalManagerModal } from './components/daily-log/GoalManagerModal';
import { TodoView } from './components/todos/TodoView';
import { useAppStore } from './hooks/useAppStore';
import { CalendarEvent, MainTab } from './types';
import { getTodayKey } from './utils/dateUtils';

export function App() {
  const store = useAppStore();
  const [activeTab, setActiveTab] = useState<MainTab>('calendar');
  const [logDateKey, setLogDateKey] = useState<string>(getTodayKey());

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventModalDate, setEventModalDate] = useState<string>(getTodayKey());
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);

  if (!store.loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-base text-sm text-zinc-400">
        데이터를 불러오는 중...
      </div>
    );
  }

  const openNewEvent = (dateKey: string) => {
    setEditingEvent(null);
    setEventModalDate(dateKey);
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setEventModalDate(ev.date);
    setEventModalOpen(true);
  };

  const openDailyLogForDate = (dateKey: string) => {
    setLogDateKey(dateKey);
    setActiveTab('daily_log');
  };

  const navItems: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: 'calendar', label: '캘린더', icon: <CalendarDays className="h-5 w-5" /> },
    { id: 'todos', label: '할 일', icon: <CheckSquare className="h-5 w-5" /> },
    { id: 'daily_log', label: 'mydong_diary', icon: <BookHeart className="h-5 w-5" /> },
    { id: 'analytics', label: '통계·집계', icon: <BarChart3 className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-bg-base pb-24 text-zinc-100 md:pb-10">
      {/* 상단 헤더 (데스크톱 내비게이션 포함) */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-mint text-sm font-black text-black">
              M
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-zinc-100">
                mydong_schedule
              </span>
              <span className="ml-2 hidden text-[11px] text-zinc-400 sm:inline">
                일정 · 습관 · 기분 올인원
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex" aria-label="주 메뉴">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-accent-mintSoft text-accent-mint'
                      : 'text-zinc-400 hover:bg-bg-hover hover:text-zinc-100'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => openNewEvent(getTodayKey())}
            className="flex items-center gap-1.5 rounded-xl bg-accent-mint px-3.5 py-2 text-xs font-bold text-black transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            새 일정
          </button>
        </div>
      </header>

      {/* 메인 콘텐츠 */}
      <main className="mx-auto max-w-6xl px-3 pt-4 sm:px-4">
        {activeTab === 'calendar' && (
          <CalendarView
            events={store.events}
            categories={store.categories}
            todos={store.todos}
            dailyLogs={store.dailyLogs}
            habitCategories={store.habitCategories}
            goals={store.goals}
            showLunar={store.settings.showLunar}
            onToggleLunar={() => store.updateSettings({ showLunar: !store.settings.showLunar })}
            onToggleCategory={store.toggleCategoryVisibility}
            onOpenNewEvent={openNewEvent}
            onOpenEditEvent={openEditEvent}
            onOpenDailyLog={openDailyLogForDate}
            onToggleTodo={store.toggleTodo}
          />
        )}

        {activeTab === 'todos' && (
          <TodoView
            todos={store.todos}
            categories={store.categories}
            onAddTodo={store.addTodo}
            onToggleTodo={store.toggleTodo}
            onDeleteTodo={store.deleteTodo}
          />
        )}

        {activeTab === 'daily_log' && (
          <DailyLogScreen
            dateKey={logDateKey}
            existingLog={store.dailyLogs[logDateKey]}
            allLogs={store.dailyLogs}
            habitCategories={store.habitCategories}
            goals={store.goals}
            onChangeDate={setLogDateKey}
            onSave={store.saveDailyLog}
            onClose={() => setActiveTab('calendar')}
            onOpenPdf={() => setPdfModalOpen(true)}
            onOpenGoalManager={() => setGoalModalOpen(true)}
            onToggleCategoryCollapse={store.toggleHabitCategoryCollapse}
            onAddHabitItem={store.addHabitItem}
            onDeleteHabitItem={store.deleteHabitItem}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            dailyLogs={store.dailyLogs}
            habitCategories={store.habitCategories}
            goals={store.goals}
            onAddGoal={store.addGoal}
            onOpenDailyLog={openDailyLogForDate}
            onOpenPdf={() => setPdfModalOpen(true)}
            onOpenGoalManager={() => setGoalModalOpen(true)}
          />
        )}
      </main>

      {/* 모바일 하단 내비게이션 바 (Daylio 스타일 중앙 + 버튼 포함) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-border-subtle bg-bg-surface/95 px-2 py-1.5 backdrop-blur-md md:hidden"
        aria-label="모바일 하단 메뉴"
      >
        <div className="mx-auto flex max-w-md items-center justify-around">
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium ${
              activeTab === 'calendar' ? 'text-accent-mint' : 'text-zinc-400'
            }`}
          >
            <CalendarDays className="h-5 w-5" />
            캘린더
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('todos')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium ${
              activeTab === 'todos' ? 'text-accent-mint' : 'text-zinc-400'
            }`}
          >
            <CheckSquare className="h-5 w-5" />
            할 일
          </button>

          <button
            type="button"
            onClick={() => openDailyLogForDate(getTodayKey())}
            className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-accent-mint text-black shadow-lg shadow-emerald-500/30"
            aria-label="mydong_diary 작성"
          >
            <Plus className="h-6 w-6" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('daily_log')}
            className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
              activeTab === 'daily_log' ? 'text-accent-mint' : 'text-zinc-400'
            }`}
          >
            <BookHeart className="h-5 w-5" />
            mydong_diary
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-medium ${
              activeTab === 'analytics' ? 'text-accent-mint' : 'text-zinc-400'
            }`}
          >
            <BarChart3 className="h-5 w-5" />
            통계
          </button>
        </div>
      </nav>

      {/* 일정 등록/수정 모달 */}
      <EventModal
        isOpen={eventModalOpen}
        initialDate={eventModalDate}
        editingEvent={editingEvent}
        categories={store.categories}
        onClose={() => setEventModalOpen(false)}
        onSave={store.upsertEvent}
        onDelete={store.deleteEvent}
      />

      {/* 일기 PDF 내보내기 모달 */}
      <DiaryPdfModal
        isOpen={pdfModalOpen}
        initialDate={logDateKey}
        dailyLogs={store.dailyLogs}
        habitCategories={store.habitCategories}
        goals={store.goals}
        onClose={() => setPdfModalOpen(false)}
      />

      {/* 목표 설정 모달 */}
      <GoalManagerModal
        isOpen={goalModalOpen}
        goals={store.goals}
        onClose={() => setGoalModalOpen(false)}
        onAddGoal={store.addGoal}
        onUpdateGoal={store.updateGoal}
        onDeleteGoal={store.deleteGoal}
      />
    </div>
  );
}

export default App;
