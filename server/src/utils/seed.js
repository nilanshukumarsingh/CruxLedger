import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User, Workspace, Service, Release, ReleaseStep, Evidence, AuditEvent } from '../models/index.js';
import { recomputeAndPersistAnalysis } from '../services/analysisService.js';
import { recordAudit } from '../services/auditService.js';

const DEMO_EMAIL = 'demo@cruxledger.dev';
const DEFAULT_DEV_PASSWORD = 'CruxLedgerDemo2026!';

async function seed() {
  const password = process.env.DEMO_PASSWORD || DEFAULT_DEV_PASSWORD;
  if (!process.env.DEMO_PASSWORD) {
    console.warn(
      `[seed] DEMO_PASSWORD not set — using local development default for ${DEMO_EMAIL}: ${DEFAULT_DEV_PASSWORD}`
    );
  }

  await connectDB(env.mongodbUri);
  console.log(`[seed] Connected to MongoDB: ${env.mongodbUri}`);

  // Clean existing demo user's workspace if re-seeding
  let user = await User.findOne({ email: DEMO_EMAIL });
  if (!user) {
    const passwordHash = await bcrypt.hash(password, 10);
    user = await User.create({
      name: 'Nilanshu Singh',
      email: DEMO_EMAIL,
      passwordHash,
    });
  } else {
    user.passwordHash = await bcrypt.hash(password, 10);
    await user.save();
  }

  let workspace = await Workspace.findOne({ slug: 'northstar-commerce' });
  if (workspace) {
    await Promise.all([
      AuditEvent.deleteMany({ workspaceId: workspace._id }),
      Evidence.deleteMany({ workspaceId: workspace._id }),
      Release.find({ workspaceId: workspace._id })
        .select('_id')
        .then((rels) => ReleaseStep.deleteMany({ releaseId: { $in: rels.map((r) => r._id) } })),
      Release.deleteMany({ workspaceId: workspace._id }),
      Service.deleteMany({ workspaceId: workspace._id }),
    ]);
    workspace.ownerId = user._id;
    workspace.members = [{ userId: user._id, role: 'OWNER' }];
    await workspace.save();
  } else {
    workspace = await Workspace.create({
      name: 'Northstar Commerce',
      slug: 'northstar-commerce',
      ownerId: user._id,
      members: [{ userId: user._id, role: 'OWNER' }],
    });
  }

  // Create services
  const [checkoutApi, identityService, notificationWorker] = await Service.create([
    {
      workspaceId: workspace._id,
      name: 'checkout-api',
      slug: 'checkout-api',
      description: 'Core checkout, pricing snapshot, and order settlement API.',
      owner: 'Payments Platform',
      criticality: 'CRITICAL',
      currentVersion: 'v2.7.4',
      runtime: 'Node.js 20',
      dataStores: ['MongoDB', 'Redis'],
    },
    {
      workspaceId: workspace._id,
      name: 'identity-service',
      slug: 'identity-service',
      description: 'Authentication, OAuth token exchange, and RBAC session store.',
      owner: 'Core Infrastructure',
      criticality: 'HIGH',
      currentVersion: 'v1.14.2',
      runtime: 'Go 1.23',
      dataStores: ['PostgreSQL', 'Redis'],
    },
    {
      workspaceId: workspace._id,
      name: 'notification-worker',
      slug: 'notification-worker',
      description: 'Async queue consumer for transactional email and webhook delivery.',
      owner: 'Messaging Team',
      criticality: 'MEDIUM',
      currentVersion: 'v3.2.0',
      runtime: 'Node.js 20',
      dataStores: ['MongoDB', 'RabbitMQ'],
    },
  ]);

  // ------------------------------------------------------------------
  // Release 1: REL-1042 (HERO DEMO — Frontier between Step 5 and Step 6)
  // ------------------------------------------------------------------
  const rel1042 = await Release.create({
    workspaceId: workspace._id,
    serviceId: checkoutApi._id,
    releaseKey: 'REL-1042',
    title: 'Checkout price snapshot migration',
    description:
      'Decouples order pricing reads from the legacy live lookup table by introducing an immutable price_snapshot field and retiring the old column.',
    fromVersion: 'v2.7.4',
    toVersion: 'v2.8.0',
    environment: 'production',
    status: 'DRAFT',
    createdBy: user._id,
  });

  const s1 = await ReleaseStep.create({
    releaseId: rel1042._id,
    position: 1,
    title: 'Deploy API v2.8.0',
    description: 'Roll out backward-compatible API containers capable of reading both pricing formats.',
    domain: 'APPLICATION',
    effect: 'NO_STATE_CHANGE',
    reversibility: 'REVERSIBLE',
    oldVersionCompatible: true,
    reverseAction: 'Redeploy v2.7.4 container image across checkout-api deployment.',
    estimatedRecoveryMinutes: 4,
    evidenceRequired: true,
    notes: 'Blue/green canary remains warm for 30 minutes.',
  });

  const s2 = await ReleaseStep.create({
    releaseId: rel1042._id,
    position: 2,
    title: 'Add nullable price_snapshot field',
    description: 'Expand orders collection schema with an optional price_snapshot subdocument.',
    domain: 'DATABASE',
    effect: 'CREATES_STATE',
    reversibility: 'REVERSIBLE',
    oldVersionCompatible: true,
    dependsOn: [s1._id],
    reverseAction: 'Ignore or unset nullable price_snapshot field; v2.7.4 ignores unknown fields.',
    estimatedRecoveryMinutes: 5,
    evidenceRequired: true,
    notes: 'Additive schema expansion only; no locks acquired.',
  });

  const s3 = await ReleaseStep.create({
    releaseId: rel1042._id,
    position: 3,
    title: 'Backfill price snapshots',
    description: 'Populate historical price_snapshot values for the last 18 months of settled orders.',
    domain: 'DATA',
    effect: 'MUTATES_EXISTING_STATE',
    reversibility: 'COMPENSATABLE',
    oldVersionCompatible: true,
    dependsOn: [s2._id],
    compensationAction: 'Recompute legacy values from immutable pricing_history ledger and clear mismatched snapshots.',
    estimatedRecoveryMinutes: 25,
    evidenceRequired: true,
    notes: 'Throttled batch job at 2,000 docs/sec to protect replica lag.',
  });

  const s4 = await ReleaseStep.create({
    releaseId: rel1042._id,
    position: 4,
    title: 'Enable dual writes',
    description: 'Write incoming order totals to both legacy pricing fields and price_snapshot.',
    domain: 'APPLICATION',
    effect: 'MUTATES_EXISTING_STATE',
    reversibility: 'REVERSIBLE',
    oldVersionCompatible: true,
    dependsOn: [s3._id],
    reverseAction: 'Disable DUAL_WRITE_PRICE_SNAPSHOT feature flag and verify legacy writes continue cleanly.',
    estimatedRecoveryMinutes: 3,
    evidenceRequired: true,
    notes: 'Shadow parity checker compares both writes on 100% of orders.',
  });

  const s5 = await ReleaseStep.create({
    releaseId: rel1042._id,
    position: 5,
    title: 'Switch reads to price_snapshot',
    description: 'Flip checkout read path to consume price_snapshot while preserving legacy writes.',
    domain: 'CONFIG',
    effect: 'NO_STATE_CHANGE',
    reversibility: 'REVERSIBLE',
    oldVersionCompatible: true,
    dependsOn: [s4._id],
    reverseAction: 'Restore READ_FROM_PRICE_SNAPSHOT=false and redeploy v2.7.4 if elevated latency persists.',
    estimatedRecoveryMinutes: 2,
    evidenceRequired: false,
    notes: 'Last safe point where returning to v2.7.4 requires no data repair.',
  });

  const s6 = await ReleaseStep.create({
    releaseId: rel1042._id,
    position: 6,
    title: 'Remove legacy price representation',
    description: 'Drop legacy pricing column and remove fallback read code paths required by v2.7.4.',
    domain: 'DATABASE',
    effect: 'DESTROYS_STATE',
    reversibility: 'FORWARD_ONLY',
    oldVersionCompatible: false,
    dependsOn: [s5._id],
    compensationAction: 'Restore pre-drop snapshot to a recovery cluster and run forward migration to repopulate schema.',
    estimatedRecoveryMinutes: 90,
    evidenceRequired: true,
    notes: 'Critical crux: destroys the data contract required by checkout-api v2.7.4.',
  });

  const s7 = await ReleaseStep.create({
    releaseId: rel1042._id,
    position: 7,
    title: 'Activate billing webhook v2',
    description: 'Emit settled invoice payloads to downstream partner billing endpoints.',
    domain: 'EXTERNAL_EFFECT',
    effect: 'EXTERNAL_SIDE_EFFECT',
    reversibility: 'IRREVERSIBLE',
    oldVersionCompatible: false,
    dependsOn: [s6._id],
    estimatedRecoveryMinutes: null,
    evidenceRequired: true,
    notes: 'External financial notifications cannot be unsent once delivered.',
  });

  // Attach evidence for Steps 1, 2, 3, 4 (leave 6 & 7 missing to show BLOCKED + unproven claims!)
  const evList = [
    {
      workspaceId: workspace._id,
      releaseId: rel1042._id,
      stepId: s1._id,
      type: 'TEST',
      title: 'Staging canary smoke test passed',
      description: 'Verified v2.8.0 handles v2.7.4 payloads without serialization errors.',
      reference: 'ci://northstar/checkout-api/builds/4821',
      verifiedBy: 'Nilanshu Singh',
    },
    {
      workspaceId: workspace._id,
      releaseId: rel1042._id,
      stepId: s2._id,
      type: 'SIMULATION',
      title: 'Additive schema dry-run on prod clone',
      description: 'Confirmed zero collection locks and backward compatibility with v2.7.4 readers.',
      reference: 'runbook://db/orders-price-snapshot-expand.md',
      verifiedBy: 'Aarav Mehta',
    },
    {
      workspaceId: workspace._id,
      releaseId: rel1042._id,
      stepId: s3._id,
      type: 'COMMAND_OUTPUT',
      title: 'Backfill parity report (0 mismatches)',
      description: 'Compared 1.4M historical records between pricing_history and price_snapshot.',
      reference: 'artifacts/backfill-parity-2026-12-24.txt',
      verifiedBy: 'Priya Nair',
    },
    {
      workspaceId: workspace._id,
      releaseId: rel1042._id,
      stepId: s4._id,
      type: 'REVIEW',
      title: 'Dual-write rollback rehearsal sign-off',
      description: 'Toggled feature flag off in staging under load; checkout recovered in 90s.',
      reference: 'PR #1184 · Approved by SRE on-call',
      verifiedBy: 'Nilanshu Singh',
    },
  ];

  const createdEv = await Evidence.create(evList);
  for (const ev of createdEv) {
    await ReleaseStep.updateOne({ _id: ev.stepId }, { $addToSet: { evidenceIds: ev._id } });
  }

  await recordAudit({
    workspaceId: workspace._id,
    actor: user,
    entityType: 'RELEASE',
    entityId: rel1042._id,
    releaseId: rel1042._id,
    action: 'RELEASE_CREATED',
    summary: 'Created release REL-1042: v2.7.4 → v2.8.0',
  });
  await recomputeAndPersistAnalysis(rel1042._id, user);

  // ------------------------------------------------------------------
  // Release 2: REL-1039 (READY — fully reversible & evidenced)
  // ------------------------------------------------------------------
  const rel1039 = await Release.create({
    workspaceId: workspace._id,
    serviceId: identityService._id,
    releaseKey: 'REL-1039',
    title: 'Rotate JWT signing key metadata',
    description: 'Publish secondary JWKS kid alongside active signing key without revoking existing tokens.',
    fromVersion: 'v1.14.2',
    toVersion: 'v1.14.3',
    environment: 'production',
    status: 'DRAFT',
    createdBy: user._id,
  });

  const i1 = await ReleaseStep.create({
    releaseId: rel1039._id,
    position: 1,
    title: 'Publish secondary public key to JWKS',
    description: 'Serve both primary and secondary public keys for zero-downtime rotation.',
    domain: 'CONFIG',
    effect: 'CREATES_STATE',
    reversibility: 'REVERSIBLE',
    oldVersionCompatible: true,
    reverseAction: 'Remove secondary kid from JWKS endpoint config.',
    estimatedRecoveryMinutes: 2,
    evidenceRequired: true,
  });
  const i2 = await ReleaseStep.create({
    releaseId: rel1039._id,
    position: 2,
    title: 'Deploy identity-service v1.14.3',
    description: 'Enable verification of tokens signed with either active key.',
    domain: 'APPLICATION',
    effect: 'NO_STATE_CHANGE',
    reversibility: 'REVERSIBLE',
    oldVersionCompatible: true,
    dependsOn: [i1._id],
    reverseAction: 'Roll back Kubernetes deployment to v1.14.2.',
    estimatedRecoveryMinutes: 3,
    evidenceRequired: false,
  });
  const iEv = await Evidence.create({
    workspaceId: workspace._id,
    releaseId: rel1039._id,
    stepId: i1._id,
    type: 'TEST',
    title: 'JWKS dual-key verification suite passed',
    reference: 'ci://northstar/identity/builds/912',
    verifiedBy: 'Core Infra Bot',
  });
  await ReleaseStep.updateOne({ _id: i1._id }, { $addToSet: { evidenceIds: iEv._id } });
  await recordAudit({
    workspaceId: workspace._id,
    actor: user,
    entityType: 'RELEASE',
    entityId: rel1039._id,
    releaseId: rel1039._id,
    action: 'RELEASE_CREATED',
    summary: 'Created release REL-1039: v1.14.2 → v1.14.3',
  });
  await recomputeAndPersistAnalysis(rel1039._id, user);

  // ------------------------------------------------------------------
  // Release 3: REL-1034 (BLOCKED — UNKNOWN recoverability step)
  // ------------------------------------------------------------------
  const rel1034 = await Release.create({
    workspaceId: workspace._id,
    serviceId: notificationWorker._id,
    releaseKey: 'REL-1034',
    title: 'Queue payload envelope v2 cutover',
    description: 'Switch RabbitMQ notification envelope format to include tenant routing headers.',
    fromVersion: 'v3.2.0',
    toVersion: 'v3.3.0',
    environment: 'staging',
    status: 'DRAFT',
    createdBy: user._id,
  });

  const n1 = await ReleaseStep.create({
    releaseId: rel1034._id,
    position: 1,
    title: 'Deploy dual-format consumer',
    domain: 'QUEUE',
    effect: 'NO_STATE_CHANGE',
    reversibility: 'REVERSIBLE',
    oldVersionCompatible: true,
    reverseAction: 'Redeploy v3.2.0 consumer.',
    estimatedRecoveryMinutes: 5,
    evidenceRequired: false,
  });
  await ReleaseStep.create({
    releaseId: rel1034._id,
    position: 2,
    title: 'Purge dead-letter queue retry backlog',
    description: 'Legacy retry format handling has not yet been confirmed.',
    domain: 'QUEUE',
    effect: 'DESTROYS_STATE',
    reversibility: 'UNKNOWN',
    oldVersionCompatible: false,
    dependsOn: [n1._id],
    evidenceRequired: true,
    notes: 'Pending review with Messaging Team on DLQ replay semantics.',
  });
  await recordAudit({
    workspaceId: workspace._id,
    actor: user,
    entityType: 'RELEASE',
    entityId: rel1034._id,
    releaseId: rel1034._id,
    action: 'RELEASE_CREATED',
    summary: 'Created release REL-1034: v3.2.0 → v3.3.0',
  });
  await recomputeAndPersistAnalysis(rel1034._id, user);

  console.log('[seed] Seed complete.');
  console.log(`  Demo user: ${DEMO_EMAIL}`);
  console.log(`  Workspace: Northstar Commerce (${workspace._id})`);
  console.log(`  Services:  checkout-api, identity-service, notification-worker`);
  console.log(`  Releases:  REL-1042 (BLOCKED, frontier at Step 5 / crux Step 6), REL-1039 (READY), REL-1034 (BLOCKED, UNKNOWN)`);

  await disconnectDB();
}

seed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
