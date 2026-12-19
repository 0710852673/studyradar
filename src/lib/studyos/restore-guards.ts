export type RestoreQueryResult<T> = { data: T; error: { message: string } | null };

/** Never continue a restore plan when a prerequisite read or verification failed. */
export function requireRestoreQuery<T>(label: string, result: RestoreQueryResult<T>): T {
  if (result.error) throw new Error(`Backup restore ${label} failed: ${result.error.message}`);
  return result.data;
}
