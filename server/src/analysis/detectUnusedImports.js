import traverseModule from '@babel/traverse';

const traverse = traverseModule.default ?? traverseModule;

function extractRootIdentifier(node) {
  let current = node;
  while (current) {
    if (current.type === 'Identifier') {
      return current.name;
    }
    if (current.type === 'TSQualifiedName') {
      current = current.left;
      continue;
    }
    if (current.type === 'MemberExpression' || current.type === 'JSXMemberExpression') {
      current = current.object;
      continue;
    }
    if (current.type === 'JSXIdentifier') {
      return current.name;
    }
    return null;
  }
  return null;
}

export function detectUnusedImportsFromAst(ast) {
  let programPath = null;
  let hasJsx = false;
  let hasAmbiguousScope = false;
  const extraReferencedNames = new Set();
  const declarations = [];

  traverse(ast, {
    Program(nodePath) {
      programPath = nodePath;
    },

    JSXElement() {
      hasJsx = true;
    },

    JSXFragment() {
      hasJsx = true;
    },

    JSXOpeningElement(nodePath) {
      hasJsx = true;
      const rootName = extractRootIdentifier(nodePath.node.name);
      if (rootName && /^[A-Z_$]/.test(rootName)) {
        extraReferencedNames.add(rootName);
      }
    },

    WithStatement() {
      hasAmbiguousScope = true;
    },

    CallExpression(nodePath) {
      if (nodePath.node.callee?.type === 'Identifier' && nodePath.node.callee.name === 'eval') {
        hasAmbiguousScope = true;
      }
    },

    TSTypeReference(nodePath) {
      const rootName = extractRootIdentifier(nodePath.node.typeName);
      if (rootName) {
        extraReferencedNames.add(rootName);
      }
    },

    TSExpressionWithTypeArguments(nodePath) {
      const rootName = extractRootIdentifier(nodePath.node.expression);
      if (rootName) {
        extraReferencedNames.add(rootName);
      }
    },

    TSTypeQuery(nodePath) {
      const rootName = extractRootIdentifier(nodePath.node.exprName);
      if (rootName) {
        extraReferencedNames.add(rootName);
      }
    },

    ExportSpecifier(nodePath) {
      if (nodePath.node.local?.type === 'Identifier') {
        extraReferencedNames.add(nodePath.node.local.name);
      }
    },

    ImportDeclaration(nodePath) {
      const { node } = nodePath;
      if (
        node.specifiers.length === 0 ||
        node.importKind === 'type' ||
        node.importKind === 'typeof'
      ) {
        return;
      }

      const line = node.loc?.start?.line ?? null;
      const source = node.source.value;

      for (const spec of node.specifiers) {
        if (spec.type === 'ImportSpecifier') {
          if (spec.importKind === 'type' || spec.importKind === 'typeof') {
            continue;
          }
        }
        declarations.push({
          localName: spec.local.name,
          source,
          line,
        });
      }
    },
  });

  if (!programPath || hasAmbiguousScope) {
    return [];
  }

  const unusedImports = [];

  for (const item of declarations) {
    if (hasJsx && item.localName === 'React') {
      continue;
    }
    if (extraReferencedNames.has(item.localName)) {
      continue;
    }

    const binding = programPath.scope.getBinding(item.localName);
    if (!binding) {
      continue;
    }

    if (!binding.referenced) {
      unusedImports.push(item);
    }
  }

  return unusedImports;
}
