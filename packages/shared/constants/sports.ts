export const SPORT_EMOJI: Record<string, string> = {
  CRICKET: '🏏',
  FOOTBALL: '⚽',
  BADMINTON: '🏸',
  TABLE_TENNIS: '🏓',
  PICKLEBALL: '🏓',
  TENNIS: '🎾',
  BASKETBALL: '🏀',
  VOLLEYBALL: '🏐',
  SWIMMING: '🏊',
  ATHLETICS: '🏃',
  SQUASH: '🎾',
  CHESS: '♟️',
  CARROM: '🎯',
  OTHER: '🏅',
} as const;

export const FACILITY_EMOJI: Record<string, string> = {
  BADMINTON: '🏸',
  TENNIS: '🎾',
  SWIMMING_POOL: '🏊',
  GYM: '💪',
  CRICKET: '🏏',
  FOOTBALL: '⚽',
  BASKETBALL: '🏀',
  PARTY_HALL: '🎉',
  SQUASH: '🎾',
  TABLE_TENNIS: '🏓',
  CLUBHOUSE: '🏠',
  PICKLEBALL: '🏓',
  COURT: '🏟️',
  TURF: '⚽',
  POOL: '🏊',
} as const;

export function getVenueName(
  venue?: string | { name: string; area?: string; city?: string; address?: string } | null,
): string {
  if (!venue) return '';
  if (typeof venue === 'string') return venue;
  return [venue.name, venue.area].filter(Boolean).join(', ') || venue.address || '';
}

export function getVenueDisplay(
  venue?: string | { name: string; area?: string; city?: string; address?: string } | null,
): string {
  if (!venue) return '';
  if (typeof venue === 'string') return venue;
  return [venue.name, venue.area, venue.city].filter(Boolean).join(', ') || venue.address || '';
}

export const SET_BASED_SPORTS = new Set([
  'BADMINTON',
  'TABLE_TENNIS',
  'VOLLEYBALL',
  'TENNIS',
  'PICKLEBALL',
  'SQUASH',
]);

export const RACE_SPORTS = new Set(['ATHLETICS', 'SWIMMING']);

export function isSetBasedSport(sport?: string | null): boolean {
  if (!sport) return false;
  return SET_BASED_SPORTS.has(String(sport).trim().toUpperCase().replace(/\s+/g, '_'));
}

export function isCricketSport(sport?: string | null, rawSportName?: string | null): boolean {
  return [sport, rawSportName].some((value) =>
    String(value ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').includes('CRICKET'),
  );
}

export function isRaceSport(sport?: string | null): boolean {
  if (!sport) return false;
  return RACE_SPORTS.has(String(sport).trim().toUpperCase().replace(/\s+/g, '_'));
}

export interface UnifiedGenericScoreInput {
  matchId: number;
  teamSide: 'A' | 'B';
  homeTeamId?: number;
  awayTeamId?: number;
  eventType: string;
  points?: number;
  periodNumber?: number;
  minute?: number;
  playerId?: number;
  playerName?: string;
  description?: string;
  expectedVersion?: number;
  fencingToken?: number;
}

/**
 * Builds a unified payload for POST /tournament/match/generic/score so both
 * Quick Sheet (LiveScoringModal) and Fullscreen Scorer send canonical + alias fields.
 */
export function buildUnifiedGenericScorePayload(input: UnifiedGenericScoreInput) {
  const teamId = input.teamSide === 'A' ? input.homeTeamId : input.awayTeamId;
  const pts = input.points ?? 0;
  return {
    matchId: input.matchId,
    ...(teamId != null ? { teamId } : {}),
    teamSide: input.teamSide,
    eventType: input.eventType,
    pointsAwarded: pts,
    points: pts,
    ...(input.periodNumber != null ? { periodNumber: input.periodNumber } : {}),
    ...(input.minute != null ? { matchMinute: input.minute, minute: input.minute } : {}),
    ...(input.playerId != null ? { playerId: input.playerId } : {}),
    ...(input.playerName ? { playerName: input.playerName } : {}),
    ...(input.description ? { description: input.description } : {}),
    ...(input.expectedVersion != null ? { expectedVersion: input.expectedVersion } : {}),
    ...(input.fencingToken != null ? { fencingToken: input.fencingToken } : {}),
  };
}
