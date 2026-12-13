import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'
import prettierConfig from 'eslint-config-prettier'
import globals from 'globals'

/**
 * Selectors for a `.name` (or `.name.toLowerCase()`, or an optional-chained
 * `?.name`) compared with ===, !==, == or != to a string literal, on either side.
 */
function nameComparisonSelectors() {
  const comparison =
    "BinaryExpression:matches([operator='==='], [operator='!=='], [operator='=='], [operator='!='])"
  const name = "MemberExpression[property.name='name']"
  return ['left', 'right'].flatMap((side) => {
    const other = side === 'left' ? 'right' : 'left'
    return [
      `${comparison}[${other}.type=/^(Literal|TemplateLiteral)$/] > ${name}.${side}`,
      `${comparison}[${other}.type=/^(Literal|TemplateLiteral)$/] > ChainExpression.${side}[expression.property.name='name']`,
      `${comparison}[${other}.type=/^(Literal|TemplateLiteral)$/] > CallExpression.${side}[callee.property.name='toLowerCase'] > MemberExpression.callee > ${name}`,
    ]
  })
}

/**
 * Selectors for a string or template literal (either branch of a conditional
 * included) passed as the flag name to setStoryFlag or getStoryFlag.
 */
function storyFlagLiteralSelectors() {
  const call = 'CallExpression[callee.property.name=/^(set|get)StoryFlag$/] >'
  const literal = ':matches(Literal, TemplateLiteral)'
  return [
    `${call} ${literal}.arguments:first-child`,
    `${call} ConditionalExpression.arguments:first-child > ${literal}.consequent`,
    `${call} ConditionalExpression.arguments:first-child > ${literal}.alternate`,
  ]
}

/**
 * Selectors for a string or template literal passed as the name to a quest,
 * character or room lookup, searched for in `visitedRooms`, or compared with a
 * room key (an identifier or member named `key`, `roomKey`, `destinationKey`
 * or `targetKey`).
 */
function typedNameLookupSelectors() {
  const lookup =
    'CallExpression[callee.property.name=/^(getQuest|isQuestCompleted|isQuestActivated|getCharacterByName|getRoom)$/] >'
  const comparison =
    "BinaryExpression:matches([operator='==='], [operator='!=='], [operator='=='], [operator='!='])"
  const literal = ':matches(Literal, TemplateLiteral)'
  const visited =
    "CallExpression[callee.property.name='includes']:matches([callee.object.name='visitedRooms'], [callee.object.property.name='visitedRooms']) >"
  return [
    `${lookup} ${literal}.arguments:first-child`,
    `${visited} ${literal}.arguments:first-child`,
    ...['left', 'right'].flatMap((side) => {
      const other = side === 'left' ? 'right' : 'left'
      return [
        `${comparison}[${other}.name=/^(key|(room|destination|target)Key)$/] > :matches(Literal, TemplateLiteral).${side}`,
        `${comparison}[${other}.property.name=/^(room|destination|target)Key$/] > :matches(Literal, TemplateLiteral).${side}`,
      ]
    }),
  ]
}

/** Whether `node` reads `.name`, optionally chained or lower-cased. */
function isNameRead(node) {
  if (node.type === 'ChainExpression') return isNameRead(node.expression)
  if (node.type === 'MemberExpression') {
    return !node.computed && node.property.name === 'name'
  }
  return isLowerCasing(node) && isNameRead(node.callee.object)
}

/** Whether `node` is a `.toLowerCase()` call. */
function isLowerCasing(node) {
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    node.callee.property.name === 'toLowerCase'
  )
}

/**
 * Flags a name compared to or searched for a literal by way of a local variable
 * (or searched directly), which the `.name` comparison selectors cannot see.
 */
const noNameAlias = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      alias:
        'Tell a room or character by instanceof and an item state by a declared field; never match its name against a literal.',
    },
  },
  create(context) {
    const unwrapped = (node) => {
      if (node.type === 'ChainExpression') return unwrapped(node.expression)
      return isLowerCasing(node) ? unwrapped(node.callee.object) : node
    }
    /** Whether `node` is a local variable initialised from a `.name` read. */
    const isAlias = (node) => {
      const target = unwrapped(node)
      if (target.type !== 'Identifier') return false
      let scope = context.sourceCode.getScope(target)
      while (scope && !scope.set.has(target.name)) scope = scope.upper
      const def = scope?.set.get(target.name).defs[0]
      if (def?.type !== 'Variable') return false
      const { id, init } = def.node
      if (id === def.name) return init !== null && isNameRead(init)
      return (
        id.type === 'ObjectPattern' &&
        id.properties.some(
          (p) => p.key?.name === 'name' && p.value === def.name,
        )
      )
    }
    const isText = (node) =>
      node.type === 'TemplateLiteral' ||
      (node.type === 'Literal' && typeof node.value === 'string')
    const report = (node) => context.report({ node, messageId: 'alias' })
    return {
      'BinaryExpression[operator=/^[!=]==?$/]'(node) {
        const { left, right } = node
        if (
          (isText(left) && isAlias(right)) ||
          (isText(right) && isAlias(left))
        )
          report(node)
      },
      'CallExpression[callee.property.name=/^(includes|startsWith|endsWith)$/]'(
        node,
      ) {
        const searched = node.callee.object
        if (isNameRead(unwrapped(searched)) || isAlias(searched)) report(node)
      },
      SwitchStatement(node) {
        const cases = node.cases.some((c) => c.test && isText(c.test))
        const { discriminant } = node
        if (cases && (isNameRead(discriminant) || isAlias(discriminant)))
          report(node)
      },
    }
  },
}

/** The restrictions on content under src/act* and src/lantern. */
const contentRestrictions = [
  ...nameComparisonSelectors().map((selector) => ({
    selector,
    message:
      'Tell a room or character by instanceof and an item state by a declared field; never compare .name to a literal.',
  })),
  ...storyFlagLiteralSelectors().map((selector) => ({
    selector,
    message:
      'Name a story flag by its constant in the act StoryFlags file; never type its string.',
  })),
]

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'dist-desktop/**',
      'node_modules/**',
      'js/**',
      'css/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    // The desktop shell runs in Electron's main process, which is Node.
    files: ['src/desktop/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    // Unused parameters are kept for overriding methods; name them with a leading _.
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Content tells rooms and characters by instanceof and an item's state by a
    // declared field, never by comparing a display name to a literal, and names
    // a story flag by its constant.
    files: ['src/act*/**/*.ts', 'src/lantern/**/*.ts'],
    ignores: ['**/*.test.ts'],
    plugins: { content: { rules: { 'no-name-alias': noNameAlias } } },
    rules: {
      'content/no-name-alias': 'error',
      'no-restricted-syntax': ['error', ...contentRestrictions],
    },
  },
  {
    // The acts also find a quest or character by its class or its exported
    // name constant and a room by its class, never a typed name, and tell a
    // room by instanceof, never by a typed room key.
    files: ['src/act*/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...contentRestrictions,
        ...typedNameLookupSelectors().map((selector) => ({
          selector,
          message:
            'Find a quest or character by its class or its exported name constant, and find or tell a room by its class; never type its name or room key.',
        })),
      ],
    },
  },
  {
    // Only useBridge loads the acts, through dynamic import() calls so each act
    // is its own chunk; nothing else outside the acts imports one.
    files: ['src/**/*.{ts,vue}'],
    ignores: ['src/act*/**', '**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^@/act\\d|(^|/)act\\d(/|$))',
              message:
                'Only useBridge loads the acts, with a dynamic import(); never import act code statically.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      globals: { ...globals.browser, __APP_VERSION__: 'readonly' },
      parserOptions: {
        parser: tseslint.parser,
      },
    },
  },
  prettierConfig,
)
