import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Sports Live Scorer & Race Scoring Mobile Parity Spec', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. Verifies dedicated match scorer screen exists and exports component', () => {
    const matchScorePath = path.join(rootDir, 'app', 'sports', 'match', 'score', '[id].tsx');
    assert.ok(fs.existsSync(matchScorePath), 'app/sports/match/score/[id].tsx must exist');
    const content = fs.readFileSync(matchScorePath, 'utf8');
    assert.match(content, /export default function MatchLiveScoringScreen/, 'Must export default MatchLiveScoringScreen');
    assert.match(content, /sportsService\.recordCricketBall/, 'Must support cricket ball-by-ball recording');
    assert.match(content, /sportsService\.recordGenericScore/, 'Must support generic set/goal score recording');
    assert.match(content, /sportsService\.undoCricketBall/, 'Must support cricket undo delivery');
    assert.match(content, /sportsService\.undoGenericScore/, 'Must support generic undo event');
    assert.match(content, /SUNLIGHT_HIGH_CONTRAST_PALETTE/, 'Must integrate sunlight high-contrast palette');
    assert.match(content, /MIN_TOUCH_TARGET_DP/, 'Must enforce 48dp minimum touch target');
  });

  await t.test('2. Verifies route alias app/sports/match/[id]/score.tsx delegates cleanly', () => {
    const aliasPath = path.join(rootDir, 'app', 'sports', 'match', '[id]', 'score.tsx');
    assert.ok(fs.existsSync(aliasPath), 'app/sports/match/[id]/score.tsx must exist');
    const content = fs.readFileSync(aliasPath, 'utf8');
    assert.match(content, /export\s+\{\s*default\s*\}\s+from/, 'Must re-export default from score/[id]');
  });

  await t.test('3. Verifies dedicated race scorer screen exists and exports component', () => {
    const raceScorePath = path.join(rootDir, 'app', 'sports', 'race', 'score', '[id].tsx');
    assert.ok(fs.existsSync(raceScorePath), 'app/sports/race/score/[id].tsx must exist');
    const content = fs.readFileSync(raceScorePath, 'utf8');
    assert.match(content, /export default function RaceScoringScreen/, 'Must export default RaceScoringScreen');
    assert.match(content, /sportsService\.recordRaceResult/, 'Must invoke sportsService.recordRaceResult');
    assert.match(content, /sportsService\.recalculateRaceRanks/, 'Must invoke sportsService.recalculateRaceRanks');
    assert.match(content, /formatTimer/, 'Must have timer formatting utility');
    assert.match(content, /OFFICIAL HEAT STOPWATCH/, 'Must have official stopwatch UI');
    assert.match(content, /MIN_TOUCH_TARGET_DP/, 'Must enforce 48dp minimum touch target');
  });

  await t.test('4. Verifies route alias app/sports/race/[id]/score.tsx delegates cleanly', () => {
    const aliasPath = path.join(rootDir, 'app', 'sports', 'race', '[id]', 'score.tsx');
    assert.ok(fs.existsSync(aliasPath), 'app/sports/race/[id]/score.tsx must exist');
    const content = fs.readFileSync(aliasPath, 'utf8');
    assert.match(content, /export\s+\{\s*default\s*\}\s+from/, 'Must re-export default from score/[id]');
  });

  await t.test('5. Verifies sportsService API methods for race scoring and rank recalculation', () => {
    const servicePath = path.join(rootDir, 'services', 'sportsService.ts');
    const content = fs.readFileSync(servicePath, 'utf8');
    assert.match(content, /recordRaceResult\(req:\s*RaceResultRequest\)/, 'sportsService must have recordRaceResult method');
    assert.match(content, /\/api\/tournament\/match\/race\/result/, 'Must call backend race result endpoint');
    assert.match(content, /recalculateRaceRanks\(matchId:\s*number\)/, 'sportsService must have recalculateRaceRanks method');
    assert.match(content, /\/api\/tournament\/match\/race\/\$\{matchId\}\/recalculate-ranks/, 'Must call backend recalculate ranks endpoint');
  });

  await t.test('6. Verifies type definitions in types/api.ts for RaceResultRequest', () => {
    const typesPath = path.join(rootDir, 'types', 'api.ts');
    const content = fs.readFileSync(typesPath, 'utf8');
    assert.match(content, /export interface RaceResultRequest/, 'Must export RaceResultRequest interface');
    assert.match(content, /raceStatus:\s*'FINISHED'\s*\|\s*'DNF'\s*\|\s*'DNS'\s*\|\s*'DQ'/, 'Must define valid raceStatus enum');
  });

  await t.test('7. Verifies match and race result screens link to live scorer screens', () => {
    const matchPath = path.join(rootDir, 'app', 'sports', 'match', '[id].tsx');
    const matchContent = fs.readFileSync(matchPath, 'utf8');
    assert.match(matchContent, /\/sports\/match\/score\/\$\{id\}/, 'Match screen must have fullscreen scorer navigation button');

    const racePath = path.join(rootDir, 'app', 'sports', 'match', 'race-results.tsx');
    const raceContent = fs.readFileSync(racePath, 'utf8');
    assert.match(raceContent, /\/sports\/race\/score\/\$\{matchId\}/, 'Race results screen must have live scorer navigation button');
    assert.match(raceContent, /matchId:\s*matchIdParam/, 'Race results screen must support both id and matchId query params');
  });

  await t.test('8. Enforces strict sports scoring RBAC without leaking to unrelated admin roles', async () => {
    const { canScoreSportsMatch, canAccessSportsPortal } = await import('../utils/sportsPermissions.ts');
    for (const role of ['SUPER_ADMIN', 'ADMIN', 'COMMUNITY_ADMIN', 'SPORTS_ADMIN', 'SPORTS_REFEREE']) {
      assert.equal(
        canScoreSportsMatch({ user: { role, roles: [role] }, roles: [role] }),
        true,
        `${role} must be allowed to score`,
      );
    }

    for (const role of [
      'FINANCE_ADMIN', 'FOOD_ADMIN', 'READONLY_ADMIN', 'EVENT_ADMIN',
      'HELPDESK_ADMIN', 'MODERATOR', 'SPORTS_TRAINER', 'RESIDENT', 'MEMBER', 'USER', 'GUARD', 'VENDOR',
    ]) {
      assert.equal(
        canScoreSportsMatch({ user: { role, roles: [role] }, roles: [role] }),
        false,
        `${role} must NOT be allowed to score`,
      );
    }

    assert.equal(canScoreSportsMatch({ user: null }), false, 'Unauthenticated user cannot score');
    assert.equal(
      canScoreSportsMatch({ user: { role: 'CUSTOM_SCORER', permissions: ['Manage Live Scoring'] } }),
      true,
      'Custom role with Manage Live Scoring permission can score',
    );
    assert.equal(
      canAccessSportsPortal({ user: { role: 'SPORTS_TRAINER', roles: ['SPORTS_TRAINER'] } }),
      true,
      'SPORTS_TRAINER can access sports admin portal even though they cannot score matches',
    );
  });

  await t.test('9. Classifies set-based/race sports uniformly and builds unified generic score payloads', async () => {
    const { isSetBasedSport, isRaceSport, buildUnifiedGenericScorePayload } = await import('../constants/sports.ts');
    for (const sport of ['BADMINTON', 'TABLE_TENNIS', 'VOLLEYBALL', 'TENNIS', 'PICKLEBALL', 'SQUASH']) {
      assert.equal(isSetBasedSport(sport), true, `${sport} must be classified as set-based`);
    }
    assert.equal(isSetBasedSport('CRICKET'), false);
    assert.equal(isRaceSport('ATHLETICS'), true);
    assert.equal(isRaceSport('SWIMMING'), true);
    assert.equal(isRaceSport('FOOTBALL'), false);

    const payload = buildUnifiedGenericScorePayload({
      matchId: 42,
      teamSide: 'A',
      homeTeamId: 101,
      awayTeamId: 202,
      eventType: 'GOAL',
      points: 1,
      periodNumber: 2,
      minute: 55,
      playerName: 'Aarav',
      description: 'Header goal',
      expectedVersion: 7,
      fencingToken: 99,
    });

    assert.deepEqual(payload, {
      matchId: 42,
      teamId: 101,
      teamSide: 'A',
      eventType: 'GOAL',
      pointsAwarded: 1,
      points: 1,
      periodNumber: 2,
      matchMinute: 55,
      minute: 55,
      playerName: 'Aarav',
      description: 'Header goal',
      expectedVersion: 7,
      fencingToken: 99,
    });
  });

  await t.test('10. Verifies scorer lease, lifecycle controls, and permission guards across scoring screens', () => {
    const modalContent = fs.readFileSync(path.join(rootDir, 'components', 'sports', 'LiveScoringModal.tsx'), 'utf8');
    assert.match(modalContent, /canScoreSportsMatch/, 'LiveScoringModal must check canScoreSportsMatch');
    assert.match(modalContent, /useScorerLease/, 'LiveScoringModal must integrate useScorerLease');
    assert.match(modalContent, /buildUnifiedGenericScorePayload/, 'LiveScoringModal must use unified generic score payload');
    assert.match(modalContent, /updateMatchStatus\(match\.id,\s*'LIVE'\)/, 'LiveScoringModal must support starting match');

    const fullScoreContent = fs.readFileSync(path.join(rootDir, 'app', 'sports', 'match', 'score', '[id].tsx'), 'utf8');
    assert.match(fullScoreContent, /canScoreSportsMatch/, 'MatchLiveScoringScreen must use canScoreSportsMatch');
    assert.match(fullScoreContent, /useScorerLease/, 'MatchLiveScoringScreen must integrate useScorerLease');
    assert.match(fullScoreContent, /updateMatchStatus\(matchId,\s*'COMPLETED'\)/, 'MatchLiveScoringScreen must support completing match');
    assert.match(fullScoreContent, /completeGenericPeriod/, 'MatchLiveScoringScreen must support completing period/set');
    assert.match(fullScoreContent, /recordPeriodScore/, 'MatchLiveScoringScreen must support direct period score entry');

    const scorecardEntryContent = fs.readFileSync(path.join(rootDir, 'app', 'sports', 'scorecard', 'entry', '[id].tsx'), 'utf8');
    assert.match(scorecardEntryContent, /canScoreSportsMatch/, 'ScorecardEntryScreen must guard with canScoreSportsMatch');

    const streamManageContent = fs.readFileSync(path.join(rootDir, 'app', 'sports', 'stream', 'manage', '[id].tsx'), 'utf8');
    assert.match(streamManageContent, /canScoreSportsMatch/, 'StreamManageScreen must guard with canScoreSportsMatch');
  });

  await t.test('11. Verifies getMatchEvents calls backend /tournament/match/{id}/events instead of nonexistent /sports/matches/{id}/events', () => {
    const sportsServiceContent = fs.readFileSync(path.join(rootDir, 'services', 'sportsService.ts'), 'utf8');
    assert.doesNotMatch(sportsServiceContent, /\/sports\/matches\/\$\{matchId\}\/events/, 'sportsService must not call nonexistent /sports/matches/{id}/events');
    assert.match(sportsServiceContent, /\/tournament\/match\/\$\{matchId\}\/events/, 'sportsService.getMatchEvents must fall back to /tournament/match/{id}/events');
  });

  await t.test('12. Verifies useScorerLease syncs matchVersion, sends heartbeat, and fails closed without compatibility fallback', () => {
    const leaseContent = fs.readFileSync(path.join(rootDir, 'hooks', 'useScorerLease.ts'), 'utf8');
    assert.match(leaseContent, /matchVersion/, 'useScorerLease must track matchVersion');
    assert.match(leaseContent, /heartbeatScorerLease/, 'useScorerLease must send periodic lease heartbeat');
    assert.match(leaseContent, /releaseScorerLease/, 'useScorerLease must release active lease on unmount');
    assert.doesNotMatch(leaseContent, /do not block scoring/i, 'useScorerLease must not permit unleased compatibility fallback');
  });

  await t.test('13. Verifies useLiveScore WebSocket delta parsing and sportsService generic/race endpoints', () => {
    const liveScoreContent = fs.readFileSync(path.join(rootDir, 'hooks', 'useLiveScore.ts'), 'utf8');
    assert.match(liveScoreContent, /\/generic-state/, 'useLiveScore must subscribe to generic-state topic');
    assert.match(liveScoreContent, /scoreTeamA/, 'useLiveScore must map SportsGenericMatchStateResponse scoreTeamA');
    assert.match(liveScoreContent, /periodsWonA/, 'useLiveScore must map SportsGenericMatchStateResponse periodsWonA');
    assert.match(liveScoreContent, /liveMeta/, 'useLiveScore must expose cricket liveMeta context');

    const sportsServiceContent = fs.readFileSync(path.join(rootDir, 'services', 'sportsService.ts'), 'utf8');
    assert.match(sportsServiceContent, /async getGenericMatchState\(/, 'sportsService must expose getGenericMatchState');
    assert.match(sportsServiceContent, /async getMatchParticipants\(/, 'sportsService must expose getMatchParticipants');
    assert.match(sportsServiceContent, /async completeRace\(/, 'sportsService must expose completeRace');
    assert.match(sportsServiceContent, /api\.put<any>\(`\/sports\/matches\/\$\{matchId\}\/status`/, 'updateMatchStatus must use PUT /sports/matches/{id}/status');
    assert.doesNotMatch(sportsServiceContent, /api\.patch<MatchDto>\(`\/sports\/matches\/\$\{matchId\}`/, 'updateMatchStatus must not fall back to a PATCH the server does not have');
  });

  await t.test('14. Verifies isCricketSport variant handling and lease-conflict UI lock across scoring screens', async () => {
    const { isCricketSport } = await import('../constants/sports.ts');
    assert.equal(isCricketSport('CRICKET'), true);
    assert.equal(isCricketSport('BOX_CRICKET'), true);
    assert.equal(isCricketSport('GULLY_CRICKET'), true);
    assert.equal(isCricketSport('FOOTBALL', 'Box Cricket League'), true);
    assert.equal(isCricketSport('FOOTBALL'), false);

    for (const relPath of [
      ['components', 'sports', 'LiveScoringModal.tsx'],
      ['app', 'sports', 'match', 'score', '[id].tsx'],
      ['app', 'sports', 'match', '[id].tsx'],
    ]) {
      const content = fs.readFileSync(path.join(rootDir, ...relPath), 'utf8');
      assert.match(content, /isCricketSport\(/, `${relPath.join('/')} must use isCricketSport()`);
    }

    for (const relPath of [
      ['components', 'sports', 'LiveScoringModal.tsx'],
      ['app', 'sports', 'match', 'score', '[id].tsx'],
    ]) {
      const content = fs.readFileSync(path.join(rootDir, ...relPath), 'utf8');
      assert.match(content, /scoringLocked\s*=.*leaseStatus !== 'active'.*fencingToken == null/, `${relPath.join('/')} must fail closed and require an active scorer lease + fencing token`);
      assert.match(content, /KeyboardAvoidingView/, `${relPath.join('/')} must wrap inputs in KeyboardAvoidingView`);
    }
  });

  await t.test('15. Verifies ScorecardEntryScreen hoisted InningsSection and RaceScoringScreen completeRace + participant picker', () => {
    const scorecardEntryContent = fs.readFileSync(path.join(rootDir, 'app', 'sports', 'scorecard', 'entry', '[id].tsx'), 'utf8');
    const inningsIdx = scorecardEntryContent.indexOf('function InningsSection');
    const screenIdx = scorecardEntryContent.indexOf('export default function ScorecardEntryScreen');
    assert.ok(inningsIdx > 0 && screenIdx > inningsIdx, 'InningsSection must be defined outside ScorecardEntryScreen');

    const raceScoreContent = fs.readFileSync(path.join(rootDir, 'app', 'sports', 'race', 'score', '[id].tsx'), 'utf8');
    assert.match(raceScoreContent, /sportsService\.completeRace\(matchId\)/, 'RaceScoringScreen must call completeRace(matchId)');
    assert.match(raceScoreContent, /sportsService\.getMatchParticipants\(matchId\)/, 'RaceScoringScreen must load match participants for runner picker');
    assert.doesNotMatch(raceScoreContent, /useState\('1'\);[\s\S]*?const \[heatNumber/, 'RaceScoringScreen should not hardcode initial playerId to 1');
  });
});
