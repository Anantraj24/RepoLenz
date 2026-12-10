export function detectUnusedDependencies({
  manifest,
  manifestStatus,
  coverageComplete,
  observedExternalPackages,
}) {
  if (manifestStatus !== 'ok' || !manifest || typeof manifest !== 'object') {
    return {
      available: false,
      unavailableReason: manifestStatus === 'missing' ? 'manifest_missing' : 'manifest_invalid',
      candidates: [],
    };
  }

  if (!coverageComplete) {
    return {
      available: false,
      unavailableReason: 'incomplete_coverage',
      candidates: [],
    };
  }

  const dependencies = manifest.dependencies;
  if (!dependencies || typeof dependencies !== 'object' || Array.isArray(dependencies)) {
    return {
      available: true,
      unavailableReason: null,
      candidates: [],
    };
  }

  const observedSet =
    observedExternalPackages instanceof Set
      ? observedExternalPackages
      : new Set(observedExternalPackages || []);

  const candidates = Object.keys(dependencies)
    .filter((pkgName) => !observedSet.has(pkgName))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  return {
    available: true,
    unavailableReason: null,
    candidates,
  };
}
