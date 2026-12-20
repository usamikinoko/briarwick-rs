/**
 * 围栏代码块的语法高亮。
 *
 * 项目里没有引入 @codemirror/lang-* 那套语言包（每个语言都是一个独立的 lezer
 * 语法，翻倍的是包体积），这里用一个很轻的词法扫描：按语言给一组有序的
 * 粘性正则，从前往后逐段吃掉文本，命中的片段标一个 token 类名。
 *
 * 只关心「看起来对不对」：注释、字符串、数字、关键字、函数名、类型名这几种
 * 就足以把一个代码块读得有条理。配色在 styles/code-theme.scss 里，用 Atom
 * One Light 的取色。
 *
 * token 的 from/to 是相对整块代码的偏移（含换行），由调用方拆到每一行上——
 * CodeMirror 的 mark 装饰不能跨行。
 */

export type CodeToken = { readonly from: number; readonly to: number; readonly cls: string }

type Rule = { readonly re: RegExp; readonly cls: string | ((match: RegExpExecArray) => string | null) }

/** 逐个位置试探规则表：命中就整段跳过，没命中就往前挪一个字符。 */
function scan(text: string, rules: readonly Rule[]): CodeToken[] {
  const out: CodeToken[] = []
  let at = 0

  while (at < text.length) {
    let step = 0

    for (const rule of rules) {
      rule.re.lastIndex = at
      const match = rule.re.exec(text)
      if (!match || match.index !== at || match[0].length === 0) continue

      const value = typeof rule.cls === 'string' ? rule.cls : rule.cls(match)
      if (value) out.push({ from: at, to: at + match[0].length, cls: value })
      step = match[0].length
      break
    }

    at += step || 1
  }

  return out
}

/** 关键字表：前后都要求词边界，`myconst` 里的 `const` 不算。 */
function words(source: string, cls: string, flags = ''): Rule {
  return { re: new RegExp(`(?<![\\w$])(?:${source})\\b`, `y${flags}`), cls }
}

/** 十进制、浮点、十六进制、二进制，带下划线分隔与 BigInt 后缀。 */
function numberRule(): Rule {
  return {
    re: /(?<![\w$.])(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)n?/y,
    cls: 'number'
  }
}

const BLOCK_COMMENT: Rule = { re: /\/\*[\s\S]*?(?:\*\/|$)/y, cls: 'comment' }
const LINE_COMMENT: Rule = { re: /\/\/[^\n]*/y, cls: 'comment' }
const HASH_COMMENT: Rule = { re: /#[^\n]*/y, cls: 'comment' }
const DOUBLE_QUOTED: Rule = { re: /"(?:[^"\\\n]|\\.)*"?/y, cls: 'string' }
const SINGLE_QUOTED: Rule = { re: /'(?:[^'\\\n]|\\.)*'?/y, cls: 'string' }
/** 反引号可以是多行的，所以这里不排除换行。 */
const BACKTICK_QUOTED: Rule = { re: /`(?:[^`\\]|\\.)*`?/y, cls: 'string' }

const JS_KEYWORDS =
  'as|async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|enum|export|extends|finally|for|from|function|if|implements|import|in|instanceof|interface|let|new|of|return|satisfies|static|switch|throw|try|typeof|var|void|while|with|yield|type|declare|namespace|readonly|public|private|protected|abstract|override|keyof|infer'

function jsRules(): Rule[] {
  return [
    BLOCK_COMMENT,
    LINE_COMMENT,
    BACKTICK_QUOTED,
    DOUBLE_QUOTED,
    SINGLE_QUOTED,
    numberRule(),
    words(JS_KEYWORDS, 'keyword'),
    words('true|false|null|undefined|NaN|Infinity', 'literal'),
    words('this|super', 'literal'),
    // 大写开头当类型/类名，这是 TS/JS 里最稳的一条视觉线索
    { re: /(?<![\w$])[A-Z][\w$]*/y, cls: 'type' },
    { re: /(?<![\w$])[A-Za-z_$][\w$]*(?=\s*\()/y, cls: 'fn' },
    { re: /(?<=\.)[A-Za-z_$][\w$]*/y, cls: 'property' },
    { re: /[+\-*/%=<>!&|^~?:]+/y, cls: 'operator' }
  ]
}

function jsonRules(): Rule[] {
  return [
    // 键名：字符串后面紧跟冒号
    { re: /"(?:[^"\\\n]|\\.)*"(?=\s*:)/y, cls: 'property' },
    DOUBLE_QUOTED,
    LINE_COMMENT,
    BLOCK_COMMENT,
    numberRule(),
    words('true|false|null', 'literal')
  ]
}

function cssRules(): Rule[] {
  return [
    BLOCK_COMMENT,
    LINE_COMMENT,
    DOUBLE_QUOTED,
    SINGLE_QUOTED,
    { re: /@[\w-]+/y, cls: 'keyword' },
    { re: /#[0-9a-fA-F]{3,8}(?![\w-])/y, cls: 'number' },
    { re: /(?<![\w.#-])[a-zA-Z-]+(?=\s*:)/y, cls: 'property' },
    { re: /[.#][\w-]+/y, cls: 'type' },
    { re: /(?<![\w-])[\w-]+(?=\()/y, cls: 'fn' },
    { re: /(?<![\w.-])\d+(?:\.\d+)?(?:[a-zA-Z%]+)?/y, cls: 'number' },
    { re: /[=+>*~|^$]+/y, cls: 'operator' }
  ]
}

function htmlRules(): Rule[] {
  return [
    { re: /<!--[\s\S]*?(?:-->|$)/y, cls: 'comment' },
    { re: /<![^>]*>/y, cls: 'meta' },
    { re: /<\/?[\w:-]*/y, cls: 'tag' },
    { re: /[\w:-]+(?==)/y, cls: 'attr' },
    DOUBLE_QUOTED,
    { re: /'(?:[^'\n]|\\.)*'?/y, cls: 'string' },
    { re: /&[\w#]+;/y, cls: 'number' },
    { re: /[=/>]+/y, cls: 'operator' }
  ]
}

function pythonRules(): Rule[] {
  return [
    HASH_COMMENT,
    { re: /"""[\s\S]*?(?:"""|$)/y, cls: 'string' },
    { re: /'''[\s\S]*?(?:'''|$)/y, cls: 'string' },
    // f"" / rb'' 这类前缀一起吃掉，免得颜色从引号才开始
    { re: /[rbfuRBFU]{0,2}"(?:[^"\\\n]|\\.)*"?/y, cls: 'string' },
    { re: /[rbfuRBFU]{0,2}'(?:[^'\\\n]|\\.)*'?/y, cls: 'string' },
    numberRule(),
    words(
      'and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|match|case',
      'keyword'
    ),
    words('True|False|None', 'literal'),
    words('self|cls', 'literal'),
    { re: /@[\w.]+/y, cls: 'meta' },
    { re: /(?<![\w])[A-Z][\w]*/y, cls: 'type' },
    { re: /(?<![\w])[A-Za-z_]\w*(?=\s*\()/y, cls: 'fn' },
    { re: /[+\-*/%=<>!&|^~@]+/y, cls: 'operator' }
  ]
}

function shellRules(): Rule[] {
  return [
    HASH_COMMENT,
    { re: /'[^']*'?/y, cls: 'string' },
    { re: /"(?:[^"\\]|\\.)*"?/y, cls: 'string' },
    { re: /\$\{[^}]*\}|\$[\w@#?*!$-]+/y, cls: 'variable' },
    words(
      'if|then|else|elif|fi|for|while|until|do|done|case|esac|in|function|return|local|export|source|echo|cd|set|unset|shift|exit|test|read|trap|printf',
      'keyword'
    ),
    { re: /(?<![\w-])--?[\w-]+/y, cls: 'attr' },
    { re: /(?<![\w.])\d+/y, cls: 'number' },
    { re: /[|&;()<>]+/y, cls: 'operator' }
  ]
}

function sqlRules(): Rule[] {
  return [
    { re: /--[^\n]*/y, cls: 'comment' },
    BLOCK_COMMENT,
    { re: /'(?:[^'\\]|\\.|'')*'?/y, cls: 'string' },
    { re: /"(?:[^"]|"")*"?/y, cls: 'string' },
    numberRule(),
    words(
      'select|from|where|insert|into|values|update|set|delete|create|table|index|view|drop|alter|add|join|left|right|inner|outer|on|group|order|by|having|limit|offset|as|and|or|not|null|is|in|like|between|distinct|union|all|case|when|then|else|end|primary|key|foreign|references|default|unique|count|sum|avg|max|min',
      'keyword',
      'i'
    ),
    { re: /(?<![\w])[A-Za-z_]\w*(?=\s*\()/y, cls: 'fn' },
    { re: /[=<>!]+|[+*/-]/y, cls: 'operator' }
  ]
}

function yamlRules(): Rule[] {
  return [
    HASH_COMMENT,
    DOUBLE_QUOTED,
    { re: /'[^']*'?/y, cls: 'string' },
    { re: /(?<![\w.$/-])[\w.$/-]+(?=\s*:(?:\s|$))/y, cls: 'property' },
    words('true|false|null|yes|no|on|off', 'literal', 'i'),
    { re: /(?<![\w.$-])-?\d+(?:\.\d+)?/y, cls: 'number' },
    { re: /[&*][\w-]+/y, cls: 'variable' },
    { re: /[-:?!]+/y, cls: 'operator' }
  ]
}

function markdownRules(): Rule[] {
  return [
    { re: /#{1,6}(?=\s)/y, cls: 'keyword' },
    { re: /\*\*[^*\n]+\*\*/y, cls: 'type' },
    { re: /`[^`\n]+`/y, cls: 'string' },
    { re: /\[[^\]\n]*\]\([^)\n]*\)/y, cls: 'fn' },
    { re: /<\/?[\w-]+/y, cls: 'tag' }
  ]
}

/** 认不出的语言：至少让注释、字符串、数字有颜色，比整片灰字好看。 */
function plainRules(): Rule[] {
  return [BLOCK_COMMENT, LINE_COMMENT, HASH_COMMENT, DOUBLE_QUOTED, SINGLE_QUOTED, numberRule()]
}

const LANGUAGES: Record<string, readonly string[]> = {
  js: ['js', 'jsx', 'mjs', 'cjs', 'javascript', 'ts', 'tsx', 'typescript', 'node'],
  json: ['json', 'jsonc', 'json5', 'geojson'],
  css: ['css', 'scss', 'sass', 'less', 'styl'],
  html: ['html', 'htm', 'xml', 'svg', 'vue', 'svelte', 'xhtml'],
  python: ['py', 'python', 'py3'],
  shell: ['sh', 'bash', 'zsh', 'shell', 'console', 'shell-session', 'powershell', 'ps1', 'bat', 'cmd'],
  sql: ['sql', 'mysql', 'postgres', 'postgresql', 'sqlite', 'plsql'],
  yaml: ['yaml', 'yml', 'toml', 'ini', 'conf', 'env', 'properties'],
  markdown: ['md', 'markdown', 'mdx']
}

const RULES: Record<string, () => Rule[]> = {
  js: jsRules,
  json: jsonRules,
  css: cssRules,
  html: htmlRules,
  python: pythonRules,
  shell: shellRules,
  sql: sqlRules,
  yaml: yamlRules,
  markdown: markdownRules
}

/** 围栏上的语言标记 → 规则集；`ts {1,3}` 这种带附加信息的写法取第一段。 */
function rulesFor(info: string): readonly Rule[] {
  const name = info.trim().toLowerCase().split(/[\s,{[(]/)[0]
  for (const [key, aliases] of Object.entries(LANGUAGES)) {
    if (aliases.includes(name)) return RULES[key]()
  }
  return plainRules()
}

/**
 * 上一次扫的结果。
 *
 * 装饰层在每次选区变化时都要整块重算，而代码文本没变，扫一遍是白扫；
 * 按「语言 + 正文」记一份就够，条目多了整张丢掉，不会一直吃内存。
 */
const cache = new Map<string, CodeToken[]>()

export function highlightCode(code: string, info: string): CodeToken[] {
  if (code.length === 0) return []

  const key = `${info}\u0000${code}`
  const cached = cache.get(key)
  if (cached) return cached

  const tokens = scan(code, rulesFor(info))
  if (cache.size >= 128) cache.clear()
  cache.set(key, tokens)
  return tokens
}
