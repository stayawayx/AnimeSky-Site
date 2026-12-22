// Client-side storage schema migration hook.
// Runs once at boot (src/main.tsx) before any provider reads localStorage.
export function migrateLegacyStorage(): void {
  // No legacy migrations required for fresh Anime Sky storage schema.
}
