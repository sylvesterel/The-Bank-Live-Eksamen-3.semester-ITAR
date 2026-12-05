import { addWorkdays, REVIEW_WORKDAYS } from '../config/tasks.js';
import * as showChanges from '../repositories/showChanges.js';

// Tasks are derived from the data on every read, so they can never drift from it (research.md §7).
// Who answers for a task is decided in tasks.service.

export async function review(client) {
  const { changes, oldestImportAt } = await showChanges.awaitingCoordinator(client);
  if (!changes) return [];
  return [{ type: 'review', dueAt: addWorkdays(oldestImportAt, REVIEW_WORKDAYS), counts: { changes } }];
}
