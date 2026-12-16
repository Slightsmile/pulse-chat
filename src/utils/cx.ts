/** Joins truthy class names (handy with CSS Modules, which may type lookups as string | undefined). */
export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}
