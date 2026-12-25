interface EventAuth {
  hasRole: (...roles: string[]) => boolean;
  hasAnyPermission: (...permissions: string[]) => boolean;
}

/** Matches who the server lets run an event's live stream. */
export const canManageEventStream = (auth: EventAuth): boolean =>
  auth.hasRole('ADMIN', 'COMMUNITY_ADMIN', 'EVENT_ADMIN', 'EVENTS_ADMIN', 'SUPER_ADMIN')
  || auth.hasAnyPermission('Create Event', 'Create/Edit Event Schedule', 'Manage Event Dashboard');
