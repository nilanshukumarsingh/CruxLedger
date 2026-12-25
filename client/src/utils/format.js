export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMinutes(mins) {
  if (mins == null || Number.isNaN(Number(mins))) return 'Unestimated';
  const n = Number(mins);
  if (n < 60) return `${n}m`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export const STEP_DOMAINS = [
  'APPLICATION',
  'DATABASE',
  'DATA',
  'CONFIG',
  'QUEUE',
  'CACHE',
  'FEATURE_FLAG',
  'EXTERNAL_EFFECT',
  'INFRASTRUCTURE',
  'OTHER',
];

export const STEP_EFFECTS = [
  'NO_STATE_CHANGE',
  'CREATES_STATE',
  'MUTATES_EXISTING_STATE',
  'DESTROYS_STATE',
  'EXTERNAL_SIDE_EFFECT',
];

export const REVERSIBILITY_CLASSES = [
  'REVERSIBLE',
  'COMPENSATABLE',
  'FORWARD_ONLY',
  'IRREVERSIBLE',
  'UNKNOWN',
];

export const EVIDENCE_TYPES = [
  'TEST',
  'RUNBOOK',
  'SCREENSHOT',
  'COMMAND_OUTPUT',
  'REVIEW',
  'SIMULATION',
  'BACKUP',
  'OTHER',
];
