import traverseModule from '@babel/traverse';

const traverse = traverseModule.default ?? traverseModule;

const COMPLEXITY_THRESHOLD = 10;
const LOGICAL_OPERATORS = new Set(['&&', '||', '??']);

function resolveFunctionName(nodePath) {
  const { node, parent } = nodePath;

  if (node.id?.name) {
    return node.id.name;
  }

  if (
    node.type === 'ObjectMethod' ||
    node.type === 'ClassMethod' ||
    node.type === 'ClassPrivateMethod'
  ) {
    if (node.key?.type === 'Identifier') {
      return node.key.name;
    }
    if (node.key?.type === 'PrivateName' && node.key.id?.name) {
      return `#${node.key.id.name}`;
    }
    if (node.key?.type === 'StringLiteral') {
      return node.key.value;
    }
    return '<computed>';
  }

  if (parent?.type === 'VariableDeclarator' && parent.id?.type === 'Identifier') {
    return parent.id.name;
  }

  if (parent?.type === 'ObjectProperty' && parent.key?.type === 'Identifier') {
    return parent.key.name;
  }

  if (parent?.type === 'ClassProperty' && parent.key?.type === 'Identifier') {
    return parent.key.name;
  }

  if (parent?.type === 'AssignmentExpression') {
    if (parent.left?.type === 'Identifier') {
      return parent.left.name;
    }
    if (
      parent.left?.type === 'MemberExpression' &&
      !parent.left.computed &&
      parent.left.property?.type === 'Identifier'
    ) {
      return parent.left.property.name;
    }
  }

  if (parent?.type === 'ExportDefaultDeclaration') {
    return 'default';
  }

  return '<anonymous>';
}

export function calculateComplexityFromAst(ast) {
  const functionStack = [];
  const functions = [];

  function enterFunction(nodePath) {
    functionStack.push({
      name: resolveFunctionName(nodePath),
      line: nodePath.node.loc?.start?.line ?? null,
      complexity: 1,
    });
  }

  function exitFunction() {
    const completed = functionStack.pop();
    if (completed) {
      functions.push(completed);
    }
  }

  function incrementActiveFunction() {
    if (functionStack.length > 0) {
      functionStack[functionStack.length - 1].complexity += 1;
    }
  }

  const functionVisitor = {
    enter: enterFunction,
    exit: exitFunction,
  };

  traverse(ast, {
    FunctionDeclaration: functionVisitor,
    FunctionExpression: functionVisitor,
    ArrowFunctionExpression: functionVisitor,
    ObjectMethod: functionVisitor,
    ClassMethod: functionVisitor,
    ClassPrivateMethod: functionVisitor,

    IfStatement: incrementActiveFunction,
    ForStatement: incrementActiveFunction,
    ForInStatement: incrementActiveFunction,
    ForOfStatement: incrementActiveFunction,
    WhileStatement: incrementActiveFunction,
    DoWhileStatement: incrementActiveFunction,
    CatchClause: incrementActiveFunction,
    ConditionalExpression: incrementActiveFunction,

    SwitchCase(nodePath) {
      if (nodePath.node.test !== null) {
        incrementActiveFunction();
      }
    },

    LogicalExpression(nodePath) {
      if (LOGICAL_OPERATORS.has(nodePath.node.operator)) {
        incrementActiveFunction();
      }
    },
  });

  functions.sort((a, b) => {
    const lineDiff = (a.line ?? 0) - (b.line ?? 0);
    if (lineDiff !== 0) return lineDiff;
    if (a.name < b.name) return -1;
    if (a.name > b.name) return 1;
    return 0;
  });

  const functionCount = functions.length;
  if (functionCount === 0) {
    return {
      functions,
      functionCount: 0,
      maxComplexity: null,
      averageComplexity: null,
      highComplexityFunctions: [],
    };
  }

  let total = 0;
  let maxComplexity = 0;
  const highComplexityFunctions = [];

  for (const fn of functions) {
    total += fn.complexity;
    if (fn.complexity > maxComplexity) {
      maxComplexity = fn.complexity;
    }
    if (fn.complexity > COMPLEXITY_THRESHOLD) {
      highComplexityFunctions.push(fn);
    }
  }

  const averageComplexity = Math.round((total / functionCount) * 100) / 100;

  return {
    functions,
    functionCount,
    maxComplexity,
    averageComplexity,
    highComplexityFunctions,
  };
}
