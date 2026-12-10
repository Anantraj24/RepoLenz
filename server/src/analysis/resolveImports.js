import { builtinModules } from 'node:module';
import path from 'node:path';

const BUILTIN_SET = new Set(builtinModules.map((mod) => mod.replace(/^node:/, '')));
const PROBE_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx'];
const SCOPED_PACKAGE_RE = /^(@[a-z0-9._-]+\/[a-z0-9._-]+)(?:\/.*)?$/;
const UNSCOPED_PACKAGE_RE = /^([a-z0-9][a-z0-9._-]*)(?:\/.*)?$/;

function isBuiltinSpecifier(specifier) {
  if (specifier.startsWith('node:')) {
    return BUILTIN_SET.has(specifier.slice(5));
  }
  const root = specifier.split('/')[0];
  return BUILTIN_SET.has(specifier) || BUILTIN_SET.has(root);
}

function normalizeBuiltinName(specifier) {
  return specifier.startsWith('node:') ? specifier.slice(5) : specifier;
}

function isRelativeSpecifier(specifier) {
  return (
    specifier === '.' ||
    specifier === '..' ||
    specifier.startsWith('./') ||
    specifier.startsWith('../')
  );
}

function buildRelativeCandidates(normalizedPath) {
  const candidates = [normalizedPath];
  for (const ext of PROBE_EXTENSIONS) {
    candidates.push(`${normalizedPath}${ext}`);
  }
  for (const ext of PROBE_EXTENSIONS) {
    candidates.push(path.posix.join(normalizedPath, `index${ext}`));
  }
  return candidates;
}

function classifyExternalOrUnknown(specifier, workspacePackageNames) {
  if (
    !specifier ||
    specifier.startsWith('@/') ||
    specifier.startsWith('~/') ||
    specifier.startsWith('#') ||
    specifier.startsWith('/') ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(specifier)
  ) {
    return {
      category: 'unknown',
      reason: 'alias_or_unsupported',
      target: specifier,
    };
  }

  let packageName = null;
  if (specifier.startsWith('@')) {
    const scopedMatch = SCOPED_PACKAGE_RE.exec(specifier);
    if (scopedMatch) {
      packageName = scopedMatch[1];
    }
  } else {
    const unscopedMatch = UNSCOPED_PACKAGE_RE.exec(specifier);
    if (unscopedMatch) {
      packageName = unscopedMatch[1];
    }
  }

  if (!packageName) {
    return {
      category: 'unknown',
      reason: 'alias_or_unsupported',
      target: specifier,
    };
  }

  if (workspacePackageNames.has(packageName)) {
    return {
      category: 'unknown',
      reason: 'workspace_package',
      target: packageName,
    };
  }

  return {
    category: 'external',
    packageName,
    target: packageName,
  };
}

export function resolveImportSpecifier({
  importerPath,
  specifier,
  analyzedPaths,
  knownSourcePaths = new Set(),
  knownBlobPaths = new Set(),
  treeMetadataComplete = true,
  workspacePackageNames = new Set(),
}) {
  if (typeof specifier !== 'string' || !specifier.trim()) {
    return {
      category: 'unknown',
      reason: 'empty_specifier',
      target: specifier ?? '',
    };
  }

  if (isBuiltinSpecifier(specifier)) {
    return {
      category: 'builtin',
      target: normalizeBuiltinName(specifier),
    };
  }

  if (isRelativeSpecifier(specifier)) {
    const importerDir = path.posix.dirname(importerPath);
    const joined = path.posix.join(importerDir, specifier);
    const normalized = path.posix.normalize(joined);

    if (normalized === '..' || normalized.startsWith('../') || normalized.startsWith('/')) {
      return {
        category: 'unresolved_relative',
        reason: 'escapes_root',
        target: specifier,
      };
    }

    const candidates = buildRelativeCandidates(normalized);

    for (const candidate of candidates) {
      if (analyzedPaths.has(candidate)) {
        return {
          category: 'internal',
          resolvedPath: candidate,
          target: candidate,
        };
      }
    }

    for (const candidate of candidates) {
      if (knownSourcePaths.has(candidate)) {
        return {
          category: 'excluded_known_file',
          resolvedPath: candidate,
          target: candidate,
        };
      }
    }

    for (const candidate of candidates) {
      if (knownBlobPaths.has(candidate)) {
        return {
          category: 'non_source_asset',
          resolvedPath: candidate,
          target: candidate,
        };
      }
    }

    if (!treeMetadataComplete) {
      return {
        category: 'unknown_relative',
        reason: 'incomplete_tree_metadata',
        target: specifier,
      };
    }

    return {
      category: 'unresolved_relative',
      reason: 'missing_local_target',
      target: specifier,
    };
  }

  return classifyExternalOrUnknown(specifier, workspacePackageNames);
}
