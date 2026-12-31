import { hasAccess, AccessModule } from '@/lib/access';
import { useAuthStore } from '@/store/auth-store';

/** Forms can use a minimal related-record lookup without permission to open
 * that record's full section or financial details. */
export function collectionPath(section: AccessModule): string {
  return hasAccess(useAuthStore.getState().user, section) ? `/${section}` : `/lookups/${section}`;
}
