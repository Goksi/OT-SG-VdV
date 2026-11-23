// Imported by vite.config.ts under Node: keep it free of browser and import.meta.env references.

/** Version reported when CI/CD did not set BUILD_NUMBER (or left it empty). */
export const DEFAULT_APP_VERSION = 'develop'

/** Resolves the app version from the BUILD_NUMBER env var, used verbatim when non-empty. */
export function resolveAppVersion(buildNumber: string | undefined): string {
  return buildNumber ? buildNumber : DEFAULT_APP_VERSION
}
