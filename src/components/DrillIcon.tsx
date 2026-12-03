import React from 'react';
import {
  Anchor,
  ArrowUpDown,
  Crosshair,
  Lasso,
  MousePointerClick,
  SlidersHorizontal,
  Spline,
  Target,
} from 'lucide-react';
import type { DrillId } from '../types/ergo';

export const DRILL_ICONS: Record<DrillId, React.FC<{ className?: string }>> = {
  path: Spline,
  pursuit: Crosshair,
  dexterity: Target,
  double_tap: MousePointerClick,
  stability: Anchor,
  micro_slot: SlidersHorizontal,
  drag_lasso: Lasso,
  scroll_thumb: ArrowUpDown,
};

interface DrillIconProps {
  drillId: DrillId;
  className?: string;
}

export const DrillIcon: React.FC<DrillIconProps> = ({
  drillId,
  className = 'w-4 h-4 shrink-0',
}) => {
  const Icon = DRILL_ICONS[drillId] ?? Target;
  return <Icon className={className} aria-hidden="true" />;
};
