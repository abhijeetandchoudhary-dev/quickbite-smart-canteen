import React from 'react';
import { UtensilsCrossed } from 'lucide-react';

export function QuickBiteLogo({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-sm shadow-orange-500/30">
        <UtensilsCrossed className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-lg font-extrabold tracking-tight text-[#1F242B]">
            Quick<span className="text-orange-600">Bite</span>
          </div>
          <div className="text-[11px] font-medium text-slate-500">Smart Canteen Rush Control</div>
        </div>
      )}
    </div>
  );
}

export function CrowdBadge({ level, color, size = 'md' }) {
  const styles = {
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot:bg-emerald-500',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
  };
  const dotColors = {
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
  };
  const pad = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${pad} ${
        styles[color] || styles.green
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${dotColors[color] || dotColors.green}`} />
      Crowd: {level}
    </span>
  );
}

export function FoodVisual({ item, size = 'md' }) {
  const boxSize = size === 'sm' ? 'h-14 w-14 text-2xl rounded-xl' : 'h-24 w-24 text-4xl rounded-2xl';
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center bg-gradient-to-br ${item.accent} shadow-inner ${boxSize} select-none overflow-hidden`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.4),transparent_60%)]" />
      <span className="relative drop-shadow-sm">{item.emoji}</span>
      <span
        title="Vegetarian"
        className="absolute bottom-1.5 left-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-sm border border-emerald-700 bg-white/95"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
      </span>
    </div>
  );
}
