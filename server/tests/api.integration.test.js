import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';

const TEST_DB_URI = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/cruxledger_test';
let app;

let userAToken;
let userAWorkspaceId;
let userBToken;
let serviceAId;
let releaseAId;
let step1Id;
let step2Id;
let step3Id;
let evidenceId;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  await mongoose.connect(TEST_DB_URI);
  await mongoose.connection.dropDatabase();
  app = createApp();
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

describe('CruxLedger API integration tests', () => {
  describe('Authentication', () => {
    it('registers user A and creates a workspace', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Owner',
        email: 'alice@test.dev',
        password: 'Password123!',
        workspaceName: 'Alice Workspace',
      });
      expect(res.status).toBe(201);
      expect(res.body.user.email).toBe('alice@test.dev');
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.workspaces).toHaveLength(1);
      userAToken = res.body.token;
      userAWorkspaceId = res.body.workspaces[0].id;
    });

    it('rejects duplicate email registration', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Clone',
        email: 'alice@test.dev',
        password: 'Password123!',
      });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_IN_USE');
    });

    it('rejects invalid login credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'alice@test.dev',
        password: 'WrongPassword!',
      });
      expect(res.status).toBe(401);
    });

    it('rejects unauthenticated access to protected routes', async () => {
      const res = await request(app).get(`/api/workspaces/${userAWorkspaceId}/dashboard`);
      expect(res.status).toBe(401);
    });

    it('registers user B in a separate workspace', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Bob Outsider',
        email: 'bob@test.dev',
        password: 'Password123!',
        workspaceName: 'Bob Workspace',
      });
      expect(res.status).toBe(201);
      userBToken = res.body.token;
    });
  });

  describe('Workspace Authorization & CRUD', () => {
    it('allows member to create a service and release in own workspace', async () => {
      const svcRes = await request(app)
        .post(`/api/workspaces/${userAWorkspaceId}/services`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          name: 'checkout-api',
          currentVersion: 'v2.7.4',
          criticality: 'HIGH',
          runtime: 'Node.js',
          dataStores: ['MongoDB'],
        });
      expect(svcRes.status).toBe(201);
      serviceAId = svcRes.body.service._id;

      const relRes = await request(app)
        .post(`/api/services/${serviceAId}/releases`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          releaseKey: 'REL-100',
          title: 'Schema migration test',
          fromVersion: 'v2.7.4',
          toVersion: 'v2.8.0',
          environment: 'production',
        });
      expect(relRes.status).toBe(201);
      releaseAId = relRes.body.release._id;
    });

    it('blocks user B from accessing user A workspace, service, or release', async () => {
      const wsRes = await request(app)
        .get(`/api/workspaces/${userAWorkspaceId}/dashboard`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(wsRes.status).toBe(403);

      const relRes = await request(app)
        .get(`/api/releases/${releaseAId}`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(relRes.status).toBe(403);
    });
  });

  describe('Steps, DAG Validation, Analysis & Evidence', () => {
    it('creates steps and computes READY for reversible chain', async () => {
      const r1 = await request(app)
        .post(`/api/releases/${releaseAId}/steps`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          title: 'Deploy v2.8.0',
          domain: 'APPLICATION',
          effect: 'NO_STATE_CHANGE',
          reversibility: 'REVERSIBLE',
          oldVersionCompatible: true,
          reverseAction: 'Redeploy v2.7.4',
          evidenceRequired: true,
        });
      expect(r1.status).toBe(201);
      step1Id = r1.body.step._id;
      expect(r1.body.analysis.verdict).toBe('BLOCKED'); // missing required evidence

      const r2 = await request(app)
        .post(`/api/releases/${releaseAId}/steps`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          title: 'Add nullable field',
          domain: 'DATABASE',
          effect: 'CREATES_STATE',
          reversibility: 'REVERSIBLE',
          oldVersionCompatible: true,
          dependsOn: [step1Id],
        });
      expect(r2.status).toBe(201);
      step2Id = r2.body.step._id;
    });

    it('attaches evidence, recalculates READY, and recalculates BLOCKED on delete', async () => {
      const addEv = await request(app)
        .post(`/api/steps/${step1Id}/evidence`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          type: 'TEST',
          title: 'Smoke test green',
          reference: 'ci://build/123',
        });
      expect(addEv.status).toBe(201);
      evidenceId = addEv.body.evidence._id;
      expect(addEv.body.analysis.verdict).toBe('READY');
      expect(addEv.body.analysis.evidenceCoverage).toBe(100);

      // Cross-workspace evidence delete must fail with 403
      const forbiddenDel = await request(app)
        .delete(`/api/evidence/${evidenceId}`)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(forbiddenDel.status).toBe(403);

      // Owner deletes evidence -> BLOCKED again
      const delEv = await request(app)
        .delete(`/api/evidence/${evidenceId}`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(delEv.status).toBe(200);
      expect(delEv.body.analysis.verdict).toBe('BLOCKED');
      expect(delEv.body.analysis.evidenceCoverage).toBe(0);
    });

    it('rejects self-dependency and cycles', async () => {
      const selfRes = await request(app)
        .patch(`/api/steps/${step1Id}`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ dependsOn: [step1Id] });
      expect(selfRes.status).toBe(400);
      expect(selfRes.body.error.code).toBe('SELF_DEPENDENCY');

      const cycleRes = await request(app)
        .patch(`/api/steps/${step1Id}`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ dependsOn: [step2Id] });
      expect(cycleRes.status).toBe(400);
      expect(cycleRes.body.error.code).toBe('DEPENDENCY_CYCLE');
    });

    it('establishes frontier and FIX_FORWARD on incompatible irreversible step', async () => {
      const r3 = await request(app)
        .post(`/api/releases/${releaseAId}/steps`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({
          title: 'Drop legacy column',
          domain: 'DATABASE',
          effect: 'DESTROYS_STATE',
          reversibility: 'IRREVERSIBLE',
          oldVersionCompatible: false,
          dependsOn: [step2Id],
        });
      expect(r3.status).toBe(201);
      step3Id = r3.body.step._id;
      expect(r3.body.analysis.rollbackFrontierStepId).toBe(step2Id);
      expect(r3.body.analysis.criticalCruxStepId).toBe(step3Id);
      expect(r3.body.analysis.recoveryMode).toBe('FIX_FORWARD');
    });

    it('reorders steps cleanly and generates deterministic recovery plan', async () => {
      const reorderRes = await request(app)
        .post(`/api/releases/${releaseAId}/steps/reorder`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ orderedStepIds: [step1Id, step2Id, step3Id] });
      expect(reorderRes.status).toBe(200);
      expect(reorderRes.body.steps.map((s) => s.position)).toEqual([1, 2, 3]);

      const planRes = await request(app)
        .get(`/api/releases/${releaseAId}/recovery-plan`)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(planRes.status).toBe(200);
      expect(planRes.body.plan.afterFrontier.mode).toBe('FIX_FORWARD');
    });

    it('handles malformed ObjectId (400), nonexistent release (404), and invalid enum (400)', async () => {
      const badId = await request(app)
        .get('/api/releases/not-an-id')
        .set('Authorization', `Bearer ${userAToken}`);
      expect(badId.status).toBe(400);

      const missing = await request(app)
        .get('/api/releases/507f1f77bcf86cd799439011')
        .set('Authorization', `Bearer ${userAToken}`);
      expect(missing.status).toBe(404);

      const badEnum = await request(app)
        .post(`/api/releases/${releaseAId}/steps`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ title: 'Bad step', reversibility: 'MAGICAL_UNDO' });
      expect(badEnum.status).toBe(400);
    });
  });
});
