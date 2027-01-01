import { EventCategory } from '../types';

export const defaultCategories: EventCategory[] = [
  { id: 'general', name: '일반 일정', color: '#10B981', visible: true },
  { id: 'personal', name: '개인 / 약속', color: '#38BDF8', visible: true },
  { id: 'work', name: '업무 / 집중', color: '#A78BFA', visible: true },
  { id: 'anniversary', name: '기념일', color: '#F59E0B', visible: true },
  { id: 'holiday', name: '공휴일', color: '#22C55E', visible: true },
];
