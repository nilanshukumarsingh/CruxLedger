import React from 'react';
import {
  RotateCcw,
  RefreshCw,
  ArrowRight,
  XCircle,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';

export function VerdictBadge({ verdict, size = 'sm' }) {
  const isReady = verdict === 'READY';
  const cls =
    size === 'lg'
      ? 'px-3.5 py-1.5 text-sm font-semibold tracking-wider'
      : 'px-2.5 py-0.5 text-[11px] font-semibold tracking-wider';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[2px] border font-mono uppercase ${cls} ${
        isReady
          ? 'bg-lime/10 text-lime border-lime/40'
          : verdict === 'BLOCKED'
            ? 'bg-vermilion/10 text-vermilion border-vermilion/40'
            : 'bg-steel/10 text-steel border-border'
      }`}
    >
      {isReady ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
      {verdict || 'DRAFT'}
    </span>
  );
}

const REV_CONFIG = {
  REVERSIBLE: {
    label: 'Reversible',
    icon: RotateCcw,
    cls: 'bg-lime/10 text-lime border-lime/25',
  },
  COMPENSATABLE: {
    label: 'Compensatable',
    icon: RefreshCw,
    cls: 'bg-amber/10 text-amber border-amber/25',
  },
  FORWARD_ONLY: {
    label: 'Forward only',
    icon: ArrowRight,
    cls: 'bg-amber/15 text-amber border-amber/35',
  },
  IRREVERSIBLE: {
    label: 'Irreversible',
    icon: XCircle,
    cls: 'bg-vermilion/10 text-vermilion border-vermilion/30',
  },
  UNKNOWN: {
    label: 'Unknown',
    icon: HelpCircle,
    cls: 'bg-vermilion/15 text-vermilion border-vermilion/40',
  },
};

export function ReversibilityBadge({ value }) {
  const cfg = REV_CONFIG[value] || REV_CONFIG.UNKNOWN;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] border text-[10px] font-mono uppercase tracking-[0.08em] ${cfg.cls}`}>
      <Icon className="w-3 h-3 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function CompatibilityBadge({ compatible }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border text-[10px] font-mono uppercase tracking-[0.06em] ${
        compatible
          ? 'bg-surface text-bone/85 border-border'
          : 'bg-vermilion/10 text-vermilion border-vermilion/35'
      }`}
    >
      {compatible ? (
        <>
          <CheckCircle2 className="w-3 h-3 text-lime" />
          <span>Old-ver OK</span>
        </>
      ) : (
        <>
          <AlertTriangle className="w-3 h-3 text-vermilion" />
          <span>Breaks old ver</span>
        </>
      )}
    </span>
  );
}

export function CriticalityBadge({ value }) {
  const styles = {
    CRITICAL: 'bg-vermilion/10 text-vermilion border-vermilion/30',
    HIGH: 'bg-amber/10 text-amber border-amber/30',
    MEDIUM: 'bg-surface text-bone/80 border-border',
    LOW: 'bg-surface text-steel border-border',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-[2px] border text-[10px] font-mono uppercase tracking-[0.1em] ${styles[value] || styles.MEDIUM}`}>
      {value}
    </span>
  );
}

export function RecoveryModeBadge({ mode }) {
  const map = {
    ROLLBACK: 'bg-lime/10 text-lime border-lime/25',
    COMPENSATE: 'bg-amber/10 text-amber border-amber/30',
    FIX_FORWARD: 'bg-vermilion/10 text-vermilion border-vermilion/30',
    UNKNOWN: 'bg-vermilion/15 text-vermilion border-vermilion/40',
    NONE: 'bg-surface text-steel border-border',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-[2px] border text-[10px] font-mono uppercase tracking-[0.08em] font-semibold ${map[mode] || map.UNKNOWN}`}>
      {(mode || 'UNKNOWN').replace('_', ' ')}
    </span>
  );
}
