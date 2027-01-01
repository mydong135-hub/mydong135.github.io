import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  FileDown,
  Flame,
  Mic,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { computeGoalStats, MOOD_META } from '../../services/analyticsService';
import { DailyLog, HabitCategory, HabitGoal, HabitItem, MoodLevel } from '../../types';
import { getNowTimeString, parseDateKey } from '../../utils/dateUtils';
import { HabitIcon } from '../common/HabitIcon';

const MAX_PHOTOS_PER_DAY = 10;

async function compressImageToDataUrl(file: File, maxDim = 1000, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read error'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface DailyLogScreenProps {
  dateKey: string;
  existingLog?: DailyLog;
  allLogs: Record<string, DailyLog>;
  habitCategories: HabitCategory[];
  goals: HabitGoal[];
  onChangeDate: (newDate: string) => void;
  onSave: (log: DailyLog) => void;
  onClose?: () => void;
  onOpenPdf?: () => void;
  onOpenGoalManager?: () => void;
  onToggleCategoryCollapse: (categoryId: string) => void;
  onAddHabitItem: (categoryId: string, item: Omit<HabitItem, 'id'>) => void;
  onDeleteHabitItem: (categoryId: string, itemId: string) => void;
}

const MOOD_LEVELS: MoodLevel[] = [5, 4, 3, 2, 1];

export const DailyLogScreen: React.FC<DailyLogScreenProps> = ({
  dateKey,
  existingLog,
  allLogs,
  habitCategories,
  goals,
  onChangeDate,
  onSave,
  onClose,
  onOpenPdf,
  onOpenGoalManager,
  onToggleCategoryCollapse,
  onAddHabitItem,
  onDeleteHabitItem,
}) => {
  const [time, setTime] = useState(existingLog?.time || getNowTimeString());
  const [mood, setMood] = useState<MoodLevel>(existingLog?.mood || 3);
  const [activityIds, setActivityIds] = useState<string[]>(existingLog?.activityIds || []);
  const [stress, setStress] = useState<number>(existingLog?.metrics?.stress ?? 3);
  const [sleepQuality, setSleepQuality] = useState<number>(existingLog?.metrics?.sleepQuality ?? 3);
  const [foodHealth, setFoodHealth] = useState<number>(existingLog?.metrics?.foodHealth ?? 3);
  const [completedGoalIds, setCompletedGoalIds] = useState<string[]>(
    existingLog?.completedGoalIds || []
  );
  const [memo, setMemo] = useState(existingLog?.memo || '');
  const [photos, setPhotos] = useState<string[]>(existingLog?.photos || []);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceDuration, setVoiceDuration] = useState<number>(
    existingLog?.voiceMemo?.durationSec || 0
  );
  const [savedFeedback, setSavedFeedback] = useState(false);

  // 커스텀 항목 추가 입력 상태
  const [addingCatId, setAddingCatId] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [newItemIcon, setNewItemIcon] = useState('✨');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTime(existingLog?.time || getNowTimeString());
    setMood(existingLog?.mood || 3);
    setActivityIds(existingLog?.activityIds || []);
    setStress(existingLog?.metrics?.stress ?? 3);
    setSleepQuality(existingLog?.metrics?.sleepQuality ?? 3);
    setFoodHealth(existingLog?.metrics?.foodHealth ?? 3);
    setCompletedGoalIds(existingLog?.completedGoalIds || []);
    setMemo(existingLog?.memo || '');
    setPhotos(existingLog?.photos || []);
    setVoiceDuration(existingLog?.voiceMemo?.durationSec || 0);
  }, [dateKey, existingLog]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setVoiceDuration((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const parsedDate = parseDateKey(dateKey);
  const goalStatsMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of goals) {
      map.set(
        g.id,
        computeGoalStats(g.id, allLogs, parsedDate.getFullYear(), parsedDate.getMonth()).currentStreak
      );
    }
    return map;
  }, [goals, allLogs, parsedDate]);

  const toggleActivity = (id: string) => {
    setActivityIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleGoal = (goalId: string) => {
    setCompletedGoalIds((prev) =>
      prev.includes(goalId) ? prev.filter((id) => id !== goalId) : [...prev, goalId]
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, MAX_PHOTOS_PER_DAY - photos.length);
    e.target.value = '';
    if (files.length === 0) return;
    const compressed = await Promise.all(files.map((file) => compressImageToDataUrl(file)));
    setPhotos((prev) => [...prev, ...compressed].slice(0, MAX_PHOTOS_PER_DAY));
  };

  const handleAddCustomHabit = (categoryId: string) => {
    const trimmed = newItemName.trim();
    if (!trimmed) return;
    onAddHabitItem(categoryId, {
      name: trimmed,
      icon: newItemIcon.trim() || '✨',
    });
    setNewItemName('');
    setNewItemIcon('✨');
    setAddingCatId(null);
  };

  const handleSave = () => {
    onSave({
      date: dateKey,
      time,
      mood,
      activityIds,
      metrics: { stress, sleepQuality, foodHealth },
      completedGoalIds,
      memo: memo.trim(),
      photos,
      voiceMemo:
        voiceDuration > 0
          ? { id: existingLog?.voiceMemo?.id || 'voice_1', durationSec: voiceDuration, createdAt: Date.now() }
          : undefined,
      updatedAt: Date.now(),
    });
    setSavedFeedback(true);
    window.setTimeout(() => {
      setSavedFeedback(false);
      onClose?.();
    }, 550);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-10">
      {/* 상단 바: 닫기 + mydong_diary + 날짜/시간 선택기 + PDF/저장 */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-bg-surface/95 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-zinc-400 hover:bg-bg-hover hover:text-zinc-100"
              aria-label="닫기"
            >
              <X className="h-5 w-5" />
            </button>
          )}
          <span className="text-xs font-bold text-accent-mint">mydong_diary</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <input
            type="date"
            value={dateKey}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
            className="rounded-xl border border-border-subtle bg-bg-base px-2.5 py-1.5 text-xs font-medium text-accent-mint focus:border-accent-mint focus:outline-none"
          />
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="rounded-xl border border-border-subtle bg-bg-base px-2.5 py-1.5 text-xs font-medium text-zinc-200 focus:border-accent-mint focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenPdf && (
            <button
              type="button"
              onClick={onOpenPdf}
              className="flex items-center gap-1 rounded-full border border-border-subtle bg-bg-base px-3 py-2 text-xs font-medium text-zinc-200 hover:border-accent-mint hover:text-accent-mint"
              title="일기 PDF로 저장"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1 rounded-full bg-accent-mint px-4 py-2 text-xs font-bold text-black transition hover:bg-emerald-400"
          >
            <Check className="h-4 w-4" />
            {savedFeedback ? '저장됨!' : '저장'}
          </button>
        </div>
      </div>

      {/* 1. 5단계 기분 선택 (Daylio 스타일) */}
      <section className="rounded-2xl border border-border-subtle bg-bg-surface p-5 text-center">
        <h2 className="mb-4 text-sm font-semibold text-zinc-200">오늘 기분은 어땠나요?</h2>
        <div className="grid grid-cols-5 gap-2">
          {MOOD_LEVELS.map((lvl) => {
            const meta = MOOD_META[lvl];
            const active = mood === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setMood(lvl)}
                className="flex flex-col items-center gap-1.5 rounded-xl p-2 transition"
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-full text-2xl transition sm:h-14 sm:w-14 ${
                    active ? 'scale-110 ring-2 ring-white/80' : 'bg-bg-elevated opacity-60 hover:opacity-90'
                  }`}
                  style={active ? { backgroundColor: meta.color } : undefined}
                >
                  {meta.emoji}
                </div>
                <span
                  className="text-[11px] font-medium"
                  style={{ color: active ? meta.color : '#a1a1aa' }}
                >
                  {meta.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. 카테고리별 생활습관·활동 아이콘 그리드 */}
      <section className="space-y-3">
        {habitCategories.map((cat) => {
          const selectedCount = cat.items.filter((it) => activityIds.includes(it.id)).length;
          return (
            <div
              key={cat.id}
              className="rounded-2xl border border-border-subtle bg-bg-surface p-4"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onToggleCategoryCollapse(cat.id)}
                  className="flex items-center gap-2 text-left"
                >
                  <span className="text-sm font-semibold text-zinc-100">{cat.name}</span>
                  {selectedCount > 0 && (
                    <span className="rounded-full bg-accent-mintSoft px-2 py-0.5 text-[10px] font-semibold text-accent-mint">
                      {selectedCount}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAddingCatId(addingCatId === cat.id ? null : cat.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-bg-hover hover:text-accent-mint"
                    title="항목 추가"
                    aria-label={`${cat.name} 항목 추가`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCategoryCollapse(cat.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-bg-hover hover:text-zinc-100"
                    aria-label={cat.collapsed ? '펼치기' : '접기'}
                  >
                    {cat.collapsed ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronUp className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {addingCatId === cat.id && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-border-subtle bg-bg-base p-2">
                  <input
                    type="text"
                    value={newItemIcon}
                    onChange={(e) => setNewItemIcon(e.target.value)}
                    maxLength={4}
                    className="w-12 rounded-lg border border-border-subtle bg-bg-surface py-1.5 text-center text-sm focus:border-accent-mint focus:outline-none"
                    aria-label="아이콘 이모지"
                  />
                  <input
                    type="text"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="새 활동 이름..."
                    className="flex-1 rounded-lg border border-border-subtle bg-bg-surface px-2.5 py-1.5 text-xs text-zinc-100 focus:border-accent-mint focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCustomHabit(cat.id)}
                    className="rounded-lg bg-accent-mint px-3 py-1.5 text-xs font-semibold text-black"
                  >
                    추가
                  </button>
                </div>
              )}

              {!cat.collapsed && (
                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {cat.items.map((item) => {
                    const selected = activityIds.includes(item.id);
                    return (
                      <div key={item.id} className="group relative flex flex-col items-center">
                        <button
                          type="button"
                          onClick={() => toggleActivity(item.id)}
                          className="flex w-full flex-col items-center gap-1.5 rounded-xl p-1.5 transition hover:bg-bg-hover/60"
                        >
                          <div
                            className={`flex h-11 w-11 items-center justify-center rounded-full border text-lg transition ${
                              selected
                                ? 'border-accent-mint bg-accent-mint text-black shadow-md shadow-emerald-500/20'
                                : 'border-border-subtle bg-bg-base text-zinc-200'
                            }`}
                          >
                            <HabitIcon
                              id={item.id}
                              icon={item.icon}
                              prohibited={item.prohibited}
                              className="h-9 w-9"
                            />
                          </div>
                          <span
                            className={`line-clamp-1 text-[11px] ${
                              selected ? 'font-semibold text-accent-mint' : 'text-zinc-400'
                            }`}
                          >
                            {item.name}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHabitItem(cat.id, item.id)}
                          className="absolute right-0.5 top-0.5 hidden rounded-full bg-bg-base p-0.5 text-zinc-500 hover:text-rose-400 group-hover:block"
                          title="항목 삭제"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* 3. 수치 슬라이더 (스트레스, 수면 품질, 식품 건강도) */}
      <section className="space-y-3">
        {[
          {
            label: '스트레스',
            value: stress,
            setter: setStress,
            color: '#F59E0B',
            hints: ['매우 낮음', '낮음', '보통', '높음', '매우 높음'],
          },
          {
            label: '수면 품질',
            value: sleepQuality,
            setter: setSleepQuality,
            color: '#A78BFA',
            hints: ['매우 나쁨', '나쁨', '보통', '좋음', '최상'],
          },
          {
            label: '식품 건강도',
            value: foodHealth,
            setter: setFoodHealth,
            color: '#84CC16',
            hints: ['매우 불량', '아쉬움', '보통', '건강함', '매우 건강'],
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-border-subtle bg-bg-surface p-4"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-zinc-100">{metric.label}</span>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                style={{ backgroundColor: `${metric.color}22`, color: metric.color }}
              >
                {metric.value}/5 · {metric.hints[metric.value - 1]}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={metric.value}
              onChange={(e) => metric.setter(Number(e.target.value))}
              className="metric-slider w-full"
            />
            <div className="mt-1 flex justify-between text-[10px] text-zinc-500">
              <span>1</span>
              <span>2</span>
              <span>3</span>
              <span>4</span>
              <span>5</span>
            </div>
          </div>
        ))}
      </section>

      {/* 4. 목표 연속 달성(스트릭) 체크리스트 */}
      <section className="rounded-2xl border border-border-subtle bg-bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-100">목표 체크리스트</h3>
          {onOpenGoalManager && (
            <button
              type="button"
              onClick={onOpenGoalManager}
              className="flex items-center gap-1 rounded-lg border border-border-subtle bg-bg-base px-2.5 py-1 text-xs font-medium text-zinc-300 hover:border-accent-mint hover:text-accent-mint"
            >
              <Plus className="h-3.5 w-3.5" />
              목표 설정
            </button>
          )}
        </div>
        <div className="space-y-2">
          {goals.map((goal) => {
            const done = completedGoalIds.includes(goal.id);
            const streak = goalStatsMap.get(goal.id) || 0;
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => toggleGoal(goal.id)}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                  done
                    ? 'border-accent-mint/60 bg-accent-mintSoft/60'
                    : 'border-border-subtle bg-bg-base hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                      done
                        ? 'border-accent-mint bg-accent-mint text-black'
                        : 'border-zinc-600 text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </div>
                  <HabitIcon
                    id={goal.id}
                    icon={goal.icon}
                    prohibited={goal.prohibited}
                    className="h-7 w-7 text-lg"
                  />
                  <div>
                    <p className="text-sm font-semibold text-zinc-100">{goal.name}</p>
                    <p className="text-[11px] text-zinc-400">{goal.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-full bg-bg-surface px-2.5 py-1 text-xs font-semibold text-amber-400">
                  <Flame className="h-3.5 w-3.5" />
                  {streak}일
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. 퀵 메모, 사진 첨부, 음성 메모 */}
      <section className="space-y-3 rounded-2xl border border-border-subtle bg-bg-surface p-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-400">퀵 메모</label>
          <textarea
            rows={3}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="오늘 기억하고 싶은 짧은 메모를 남겨보세요..."
            className="w-full rounded-xl border border-border-subtle bg-bg-base px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-accent-mint focus:outline-none"
          />
        </div>

        {/* 사진 첨부 */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">
              사진 ({photos.length}/{MAX_PHOTOS_PER_DAY})
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={photos.length >= MAX_PHOTOS_PER_DAY}
              className="flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-base px-3 py-1.5 text-xs text-zinc-200 hover:border-accent-mint disabled:opacity-40"
            >
              <Camera className="h-3.5 w-3.5 text-accent-mint" />
              사진 추가
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </div>
          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {photos.map((src, idx) => (
                <div key={idx} className="group relative aspect-square overflow-hidden rounded-xl border border-border-subtle">
                  <img src={src} alt={`첨부 사진 ${idx + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white opacity-0 transition group-hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 음성 메모 UI (확장 구조) */}
        <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-base px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-zinc-300">
            <Mic className={`h-4 w-4 ${isRecording ? 'animate-pulse text-rose-400' : 'text-accent-mint'}`} />
            <span>
              {isRecording
                ? `녹음 중... (${voiceDuration}초)`
                : voiceDuration > 0
                  ? `음성 메모 저장됨 (${voiceDuration}초)`
                  : '음성 메모 (선택)'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {voiceDuration > 0 && !isRecording && (
              <button
                type="button"
                onClick={() => setVoiceDuration(0)}
                className="text-xs text-zinc-500 hover:text-rose-400"
              >
                삭제
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsRecording((prev) => !prev)}
              className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium ${
                isRecording
                  ? 'bg-rose-500 text-white'
                  : 'bg-accent-mintSoft text-accent-mint hover:bg-accent-mint/25'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="h-3 w-3" /> 중지
                </>
              ) : (
                <>
                  <Mic className="h-3 w-3" /> 녹음
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
