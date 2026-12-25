import { describe, it, expect } from 'vitest';
import {
  analyzeRelease,
  validateStepGraph,
  generateRecoveryPlan,
} from '../src/services/reversibilityEngine.js';

const mkStep = (overrides = {}) => ({
  _id: overrides._id || `step-${overrides.position ?? 1}`,
  position: 1,
  title: 'Default step',
  domain: 'APPLICATION',
  effect: 'NO_STATE_CHANGE',
  reversibility: 'REVERSIBLE',
  oldVersionCompatible: true,
  dependsOn: [],
  reverseAction: 'Redeploy previous version',
  compensationAction: '',
  estimatedRecoveryMinutes: 5,
  evidenceRequired: false,
  evidenceIds: [],
  ...overrides,
});

describe('reversibilityEngine (deterministic unit tests)', () => {
  it('returns READY and ROLLBACK mode for a fully reversible chain', () => {
    const steps = [
      mkStep({ _id: 's1', position: 1, title: 'Deploy v2.8' }),
      mkStep({ _id: 's2', position: 2, title: 'Add nullable column', dependsOn: ['s1'] }),
      mkStep({ _id: 's3', position: 3, title: 'Flip read flag', dependsOn: ['s2'] }),
    ];

    const analysis = analyzeRelease(steps, []);
    expect(analysis.verdict).toBe('READY');
    expect(analysis.recoveryMode).toBe('ROLLBACK');
    expect(analysis.rollbackFrontierStepId).toBe('s3');
    expect(analysis.criticalCruxStepId).toBeNull();
    expect(analysis.evidenceCoverage).toBe(100);
    expect(analysis.hasIrreversibleSteps).toBe(false);
  });

  it('blocks release when any step has UNKNOWN reversibility', () => {
    const steps = [
      mkStep({ _id: 's1', position: 1, title: 'Safe deploy' }),
      mkStep({ _id: 's2', position: 2, title: 'Mystery migration', reversibility: 'UNKNOWN', dependsOn: ['s1'] }),
    ];

    const analysis = analyzeRelease(steps, []);
    expect(analysis.verdict).toBe('BLOCKED');
    expect(analysis.recoveryMode).toBe('UNKNOWN');
    expect(analysis.criticalCruxStepId).toBe('s2');
    expect(analysis.rollbackFrontierStepId).toBe('s1');
    expect(analysis.warnings.some((w) => w.code === 'UNKNOWN_REVERSIBILITY')).toBe(true);
  });

  it('blocks release when required evidence is missing and flips to READY when added', () => {
    const steps = [
      mkStep({ _id: 's1', position: 1, title: 'Expand schema', evidenceRequired: true }),
      mkStep({ _id: 's2', position: 2, title: 'Enable dual writes', evidenceRequired: true, dependsOn: ['s1'] }),
    ];

    const blocked = analyzeRelease(steps, [{ stepId: 's1', title: 'Dry run passed' }]);
    expect(blocked.verdict).toBe('BLOCKED');
    expect(blocked.evidenceCoverage).toBe(50);
    expect(blocked.unprovenClaimsCount).toBe(1);

    const ready = analyzeRelease(steps, [
      { stepId: 's1', title: 'Dry run passed' },
      { stepId: 's2', title: 'Load test passed' },
    ]);
    expect(ready.verdict).toBe('READY');
    expect(ready.evidenceCoverage).toBe(100);
    expect(ready.unprovenClaimsCount).toBe(0);
  });

  it('computes rollback frontier between step 5 and step 6 for REL-1042 scenario', () => {
    const steps = [
      mkStep({ _id: 's1', position: 1, title: 'Deploy API v2.8.0' }),
      mkStep({ _id: 's2', position: 2, title: 'Add nullable price_snapshot', dependsOn: ['s1'] }),
      mkStep({ _id: 's3', position: 3, title: 'Backfill snapshots', reversibility: 'COMPENSATABLE', dependsOn: ['s2'] }),
      mkStep({ _id: 's4', position: 4, title: 'Enable dual writes', dependsOn: ['s3'] }),
      mkStep({ _id: 's5', position: 5, title: 'Switch reads', dependsOn: ['s4'] }),
      mkStep({
        _id: 's6',
        position: 6,
        title: 'Drop legacy column',
        reversibility: 'FORWARD_ONLY',
        oldVersionCompatible: false,
        dependsOn: ['s5'],
      }),
      mkStep({
        _id: 's7',
        position: 7,
        title: 'Activate billing webhook',
        reversibility: 'IRREVERSIBLE',
        oldVersionCompatible: false,
        dependsOn: ['s6'],
      }),
    ];

    const analysis = analyzeRelease(steps, []);
    expect(analysis.rollbackFrontierStepId).toBe('s5');
    expect(analysis.criticalCruxStepId).toBe('s6');
    expect(analysis.recoveryMode).toBe('FIX_FORWARD');
    expect(analysis.hasIrreversibleSteps).toBe(true);
    expect(analysis.safeStepsCount).toBe(5);

    const plan = generateRecoveryPlan(
      { _id: 'rel-1', releaseKey: 'REL-1042', title: 'Price snapshot', fromVersion: 'v2.7.4', toVersion: 'v2.8.0' },
      steps,
      [],
      analysis
    );
    expect(plan.beforeFrontier.steps.map((s) => s.position)).toEqual([5, 4, 3, 2, 1]);
    expect(plan.afterFrontier.steps.map((s) => s.position)).toEqual([6, 7]);
    expect(plan.afterFrontier.mode).toBe('FIX_FORWARD');
  });

  it('selects COMPENSATE recovery mode when critical crux is COMPENSATABLE and incompatible', () => {
    const steps = [
      mkStep({ _id: 's1', position: 1, title: 'Deploy API' }),
      mkStep({
        _id: 's2',
        position: 2,
        title: 'Rewrite billing rows',
        reversibility: 'COMPENSATABLE',
        oldVersionCompatible: false,
        compensationAction: 'Run inverse billing ledger adjustment',
        dependsOn: ['s1'],
      }),
    ];

    const analysis = analyzeRelease(steps, []);
    expect(analysis.rollbackFrontierStepId).toBe('s1');
    expect(analysis.criticalCruxStepId).toBe('s2');
    expect(analysis.recoveryMode).toBe('COMPENSATE');
  });

  it('rejects self-dependency and dependency cycles', () => {
    const selfDep = [mkStep({ _id: 's1', position: 1, dependsOn: ['s1'] })];
    expect(validateStepGraph(selfDep).valid).toBe(false);
    expect(validateStepGraph(selfDep).errorCode).toBe('SELF_DEPENDENCY');

    const cycle = [
      mkStep({ _id: 's1', position: 1, dependsOn: ['s3'] }),
      mkStep({ _id: 's2', position: 2, dependsOn: ['s1'] }),
      mkStep({ _id: 's3', position: 3, dependsOn: ['s2'] }),
    ];
    const result = validateStepGraph(cycle);
    expect(result.valid).toBe(false);
    expect(result.errorCode).toBe('DEPENDENCY_CYCLE');

    const analysis = analyzeRelease(cycle, []);
    expect(analysis.verdict).toBe('BLOCKED');
    expect(analysis.recoveryMode).toBe('UNKNOWN');
  });
});
