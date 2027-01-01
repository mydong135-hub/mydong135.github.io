import React from 'react';

const BUILTIN_PROHIBITED_IDS = new Set([
  'food_nosugar',
  'food_nosoda',
  'food_noalcohol',
  'food_noramen',
  'goal_sobriety',
]);

export function isProhibitedItem(id?: string, prohibited?: boolean): boolean {
  if (prohibited) return true;
  return id ? BUILTIN_PROHIBITED_IDS.has(id) : false;
}

interface HabitIconProps {
  id?: string;
  icon: string;
  prohibited?: boolean;
  className?: string;
}

export const HabitIcon: React.FC<HabitIconProps> = ({
  id,
  icon,
  prohibited,
  className = '',
}) => {
  const showBan = isProhibitedItem(id, prohibited);

  return (
    <span className={`relative inline-flex items-center justify-center ${className}`}>
      <span className="leading-none">{icon}</span>
      {showBan && (
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle
            cx="12"
            cy="12"
            r="9.5"
            fill="none"
            stroke="#EF4444"
            strokeWidth="2.1"
            opacity="0.92"
          />
          <line
            x1="5.5"
            y1="5.5"
            x2="18.5"
            y2="18.5"
            stroke="#EF4444"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.92"
          />
        </svg>
      )}
    </span>
  );
};
