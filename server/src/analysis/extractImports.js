import traverseModule from '@babel/traverse';

const traverse = traverseModule.default ?? traverseModule;

function extractStaticString(node) {
  if (!node) {
    return null;
  }
  if (node.type === 'StringLiteral') {
    return node.value;
  }
  if (
    node.type === 'TemplateLiteral' &&
    node.expressions.length === 0 &&
    node.quasis.length === 1
  ) {
    return node.quasis[0].value.cooked ?? node.quasis[0].value.raw ?? null;
  }
  return null;
}

function getImportedName(specifier) {
  if (specifier.imported.type === 'Identifier') {
    return specifier.imported.name;
  }
  if (specifier.imported.type === 'StringLiteral') {
    return specifier.imported.value;
  }
  return null;
}

export function extractImportsFromAst(ast) {
  const imports = [];
  const unsupportedImports = [];

  traverse(ast, {
    ImportDeclaration(nodePath) {
      const { node } = nodePath;
      const line = node.loc?.start?.line ?? null;
      const importKind =
        node.importKind === 'type' || node.importKind === 'typeof' ? 'type' : 'value';
      const specifiers = node.specifiers.map((spec) => {
        if (spec.type === 'ImportDefaultSpecifier') {
          return {
            kind: 'default',
            localName: spec.local.name,
            importedName: 'default',
            specifierKind: importKind,
          };
        }
        if (spec.type === 'ImportNamespaceSpecifier') {
          return {
            kind: 'namespace',
            localName: spec.local.name,
            importedName: '*',
            specifierKind: importKind,
          };
        }
        return {
          kind: 'named',
          localName: spec.local.name,
          importedName: getImportedName(spec),
          specifierKind:
            spec.importKind === 'type' || spec.importKind === 'typeof' ? 'type' : importKind,
        };
      });

      imports.push({
        kind: 'esm',
        source: node.source.value,
        importKind,
        isSideEffect: specifiers.length === 0,
        specifiers,
        line,
      });
    },

    ExportNamedDeclaration(nodePath) {
      const { node } = nodePath;
      if (!node.source) {
        return;
      }
      imports.push({
        kind: 'reexport',
        source: node.source.value,
        importKind: node.exportKind === 'type' ? 'type' : 'value',
        isSideEffect: false,
        specifiers: [],
        line: node.loc?.start?.line ?? null,
      });
    },

    ExportAllDeclaration(nodePath) {
      const { node } = nodePath;
      imports.push({
        kind: 'reexport',
        source: node.source.value,
        importKind: node.exportKind === 'type' ? 'type' : 'value',
        isSideEffect: false,
        specifiers: [],
        line: node.loc?.start?.line ?? null,
      });
    },

    ImportExpression(nodePath) {
      const { node } = nodePath;
      const line = node.loc?.start?.line ?? null;
      const literalSource = extractStaticString(node.source);
      if (literalSource !== null) {
        imports.push({
          kind: 'dynamic_import',
          source: literalSource,
          importKind: 'value',
          isSideEffect: false,
          specifiers: [],
          line,
        });
      } else {
        unsupportedImports.push({
          kind: 'non_literal_dynamic_import',
          line,
        });
      }
    },

    CallExpression(nodePath) {
      const { node } = nodePath;
      const line = node.loc?.start?.line ?? null;

      if (node.callee.type === 'Import') {
        const literalSource = extractStaticString(node.arguments[0]);
        if (literalSource !== null) {
          imports.push({
            kind: 'dynamic_import',
            source: literalSource,
            importKind: 'value',
            isSideEffect: false,
            specifiers: [],
            line,
          });
        } else {
          unsupportedImports.push({
            kind: 'non_literal_dynamic_import',
            line,
          });
        }
        return;
      }

      if (
        node.callee.type === 'Identifier' &&
        node.callee.name === 'require' &&
        !nodePath.scope.hasBinding('require')
      ) {
        const literalSource = extractStaticString(node.arguments[0]);
        if (literalSource !== null) {
          imports.push({
            kind: 'require',
            source: literalSource,
            importKind: 'value',
            isSideEffect: false,
            specifiers: [],
            line,
          });
        } else {
          unsupportedImports.push({
            kind: 'non_literal_require',
            line,
          });
        }
      }
    },
  });

  return {
    imports,
    unsupportedImports,
  };
}
