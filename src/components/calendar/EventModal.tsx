import React, { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, Repeat, Sparkles, Trash2, X } from 'lucide-react';
import { getLunarInfo } from '../../services/lunarService';
import { CalendarEvent, CalendarType, EventCategory } from '../../types';

interface EventModalProps {
  isOpen: boolean;
  initialDate: string;
  editingEvent: CalendarEvent | null;
  categories: EventCategory[];
  onClose: () => void;
  onSave: (payload: Omit<CalendarEvent, 'id' | 'createdAt'> & { id?: string }) => void;
  onDelete?: (id: string) => void;
}

export const EventModal: React.FC<EventModalProps> = ({
  isOpen,
  initialDate,
  editingEvent,
  categories,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate);
  const [isAllDay, setIsAllDay] = useState(true);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [location, setLocation] = useState('');
  const [memo, setMemo] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'general');
  const [isAnniversary, setIsAnniversary] = useState(false);
  const [calendarType, setCalendarType] = useState<CalendarType>('solar');
  const [isLeapMonth, setIsLeapMonth] = useState(false);
  const [repeatYearly, setRepeatYearly] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEvent) {
      setTitle(editingEvent.title);
      setDate(editingEvent.date);
      setIsAllDay(editingEvent.isAllDay);
      setStartTime(editingEvent.startTime || '09:00');
      setEndTime(editingEvent.endTime || '10:00');
      setLocation(editingEvent.location || '');
      setMemo(editingEvent.memo || '');
      setCategoryId(editingEvent.categoryId);
      setIsAnniversary(editingEvent.isAnniversary);
      setCalendarType(editingEvent.calendarType);
      setIsLeapMonth(Boolean(editingEvent.isLeapMonth));
      setRepeatYearly(editingEvent.repeatYearly);
    } else {
      setTitle('');
      setDate(initialDate);
      setIsAllDay(true);
      setStartTime('09:00');
      setEndTime('10:00');
      setLocation('');
      setMemo('');
      setCategoryId(categories[0]?.id ?? 'general');
      setIsAnniversary(false);
      setCalendarType('solar');
      setIsLeapMonth(false);
      setRepeatYearly(false);
    }
  }, [isOpen, editingEvent, initialDate, categories]);

  if (!isOpen) return null;

  const lunarPreview = date ? getLunarInfo(date) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !date) return;

    const lunar = calendarType === 'lunar' ? getLunarInfo(date) : null;

    onSave({
      id: editingEvent?.id,
      title: trimmed,
      date,
      isAllDay,
      startTime: isAllDay ? undefined : startTime,
      endTime: isAllDay ? undefined : endTime,
      location: location.trim() || undefined,
      memo: memo.trim() || undefined,
      categoryId,
      isAnniversary,
      calendarType,
      isLeapMonth: calendarType === 'lunar' ? isLeapMonth : undefined,
      lunarMonth: lunar?.month,
      lunarDay: lunar?.day,
      repeatYearly: isAnniversary ? repeatYearly : false,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-border-subtle bg-bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-accent-mint" />
            <h2 className="text-base font-semibold text-zinc-100">
              {editingEvent ? '일정 수정' : '새 일정 등록'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-bg-hover hover:text-zinc-100"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* 제목 */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">제목 *</label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="일정 또는 기념일 제목을 입력하세요"
              className="w-full rounded-xl border border-border-subtle bg-bg-base px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-accent-mint focus:outline-none"
            />
          </div>

          {/* 장소 (눈에 잘 띄는 위치, 선택 사항) */}
          <div className="rounded-xl border border-border-strong/80 bg-bg-elevated/70 p-3">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-300">
              <MapPin className="h-3.5 w-3.5 text-accent-mint" />
              장소 / 위치
              <span className="rounded bg-bg-base px-1.5 py-0.5 text-[10px] text-zinc-400">
                선택
              </span>
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="예: 강남역 3번 출구, 회의실 B, 온라인 Zoom (입력하지 않아도 됩니다)"
              className="w-full rounded-lg border border-border-subtle bg-bg-base px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-accent-mint focus:outline-none"
            />
          </div>

          {/* 날짜 및 종일/시간 */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">날짜</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-bg-base px-3 py-2 text-sm text-zinc-100 focus:border-accent-mint focus:outline-none"
              />
              {lunarPreview && (
                <p className="mt-1 text-[11px] text-zinc-400">
                  음력 {lunarPreview.month}월 {lunarPreview.day}일
                  {lunarPreview.isLeap ? ' (윤달)' : ''} · {lunarPreview.ganjiYear}
                </p>
              )}
            </div>

            <div className="flex flex-col justify-between">
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">시간 설정</label>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border-subtle bg-bg-base px-3 py-2 text-sm">
                <span className="flex items-center gap-2 text-zinc-200">
                  <Clock className="h-4 w-4 text-zinc-400" />
                  종일 일정
                </span>
                <input
                  type="checkbox"
                  checked={isAllDay}
                  onChange={(e) => setIsAllDay(e.target.checked)}
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>
            </div>
          </div>

          {!isAllDay && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">시작 시간</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle bg-bg-base px-3 py-2 text-sm text-zinc-100 focus:border-accent-mint focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">종료 시간</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle bg-bg-base px-3 py-2 text-sm text-zinc-100 focus:border-accent-mint focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* 카테고리 / 색상 */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">카테고리</label>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? 'border-white/50 bg-bg-hover text-white'
                        : 'border-border-subtle bg-bg-base text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 기념일 / 양력·음력 / 윤달 / 매년 반복 */}
          <div className="space-y-3 rounded-xl border border-border-subtle bg-bg-base p-3.5">
            <label className="flex cursor-pointer items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium text-zinc-200">
                <Sparkles className="h-4 w-4 text-accent-amber" />
                기념일로 설정
              </span>
              <input
                type="checkbox"
                checked={isAnniversary}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsAnniversary(checked);
                  if (checked) {
                    setRepeatYearly(true);
                    setCategoryId('anniversary');
                  }
                }}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            {isAnniversary && (
              <div className="space-y-2.5 border-t border-border-subtle pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-400">달력 기준</span>
                  <div className="flex rounded-lg border border-border-subtle bg-bg-surface p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarType('solar');
                        setIsLeapMonth(false);
                      }}
                      className={`rounded-md px-3 py-1 font-medium transition ${
                        calendarType === 'solar'
                          ? 'bg-accent-mint text-black'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      양력
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarType('lunar')}
                      className={`rounded-md px-3 py-1 font-medium transition ${
                        calendarType === 'lunar'
                          ? 'bg-accent-mint text-black'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      음력
                    </button>
                  </div>
                </div>

                {calendarType === 'lunar' && (
                  <label className="flex cursor-pointer items-center justify-between text-xs text-zinc-300">
                    <span>윤달 구분 (윤달 기념일인 경우 체크)</span>
                    <input
                      type="checkbox"
                      checked={isLeapMonth}
                      onChange={(e) => setIsLeapMonth(e.target.checked)}
                      className="h-4 w-4 accent-emerald-500"
                    />
                  </label>
                )}

                <label className="flex cursor-pointer items-center justify-between text-xs text-zinc-300">
                  <span className="flex items-center gap-1.5">
                    <Repeat className="h-3.5 w-3.5 text-zinc-400" />
                    매년 반복 표시
                  </span>
                  <input
                    type="checkbox"
                    checked={repeatYearly}
                    onChange={(e) => setRepeatYearly(e.target.checked)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                </label>
              </div>
            )}
          </div>

          {/* 메모 */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">메모 (선택)</label>
            <textarea
              rows={3}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="세부 내용을 기록하세요..."
              className="w-full rounded-xl border border-border-subtle bg-bg-base px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-accent-mint focus:outline-none"
            />
          </div>

          {/* 액션 버튼 */}
          <div className="flex items-center justify-between pt-2">
            {editingEvent && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingEvent.id);
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
              >
                <Trash2 className="h-4 w-4" />
                삭제
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-zinc-300 hover:bg-bg-hover"
              >
                취소
              </button>
              <button
                type="submit"
                className="rounded-xl bg-accent-mint px-5 py-2 text-sm font-semibold text-black hover:bg-emerald-400"
              >
                저장
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
