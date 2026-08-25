/**
 * @dsh-external/dsh-chat-wider — client：通用 CSS 变量覆盖。
 *
 * 流程：apply 时 fetch host 配置（/@dsh-external/dsh-chat-wider/api，
 * host 侧 Config 由 ~/.dsh/settings.yaml 持久化）→ 校验 → 拼 CSS 注入。
 * fetch 失败回退内置默认规则（聊天加宽 960px，与旧版行为等价）。
 *
 * 规则语义（CSS 变量就近覆盖）：selector 选目标变量的**消费元素的近祖**，
 * 例如聊天宽度变量定义在 .wSkVaW_root 上，就要选它的子孙
 * [data-conversation-scroll]（消息列与输入框的共同祖先）才能覆盖。
 *
 * 安全：变量名必须 -- 开头；值禁止 ; { } < >（单个声明值）；selector
 * 禁止 < { } ;（允许 > 子选择器）。
 */

/** 内置默认规则：fetch 失败或未配置时的回退。 */
const DEFAULT_RULES: Array<{ selector: string; vars: Record<string, string> }> = [
  {
    selector: '[data-conversation-scroll]',
    vars: {
      '--dsh-chat-content-width': '960px',
      '--dsh-composer-card-max-width': '992px',
    },
  },
]

const API_URL = '/@dsh-external/dsh-chat-wider/api'
const STYLE_TAG_ID = 'dsh-chat-wider-style-tag'

function sanitizeVarName(name: unknown): name is string {
  return typeof name === 'string' && /^--[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(name)
}

function sanitizeVarValue(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const v = value.trim()
  if (v.length === 0 || v.length > 200) return null
  if (/[;{}<>]/.test(v)) return null
  return v
}

function sanitizeSelector(sel: unknown): string | null {
  if (typeof sel !== 'string') return null
  const s = sel.trim()
  if (s.length === 0 || s.length > 200) return null
  if (/[<{};]/.test(s)) return null
  return s
}

/** 规则表 → CSS 文本（逐条过滤非法项）。 */
function buildCss(rules: unknown): string {
  if (!Array.isArray(rules)) return ''
  const blocks: string[] = []
  for (const rule of rules) {
    if (typeof rule !== 'object' || rule === null) continue
    const selector = sanitizeSelector((rule as { selector?: unknown }).selector)
    if (selector === null) continue
    const vars = (rule as { vars?: unknown }).vars
    if (typeof vars !== 'object' || vars === null) continue
    const decls: string[] = []
    for (const [k, v] of Object.entries(vars as Record<string, unknown>)) {
      if (!sanitizeVarName(k)) continue
      const safe = sanitizeVarValue(v)
      if (safe === null) continue
      decls.push(`${k}: ${safe};`)
    }
    if (decls.length === 0) continue
    blocks.push(`${selector} { ${decls.join(' ')} }`)
  }
  return blocks.join('\n')
}

/** 挂载样式标签，返回卸载函数（插件 dispose/HMR 时移除）。 */
function mountStyle(css: string): () => void {
  if (typeof document === 'undefined') return () => {}
  let tag = document.getElementById(STYLE_TAG_ID) as HTMLStyleElement | null
  if (tag === null) {
    tag = document.createElement('style')
    tag.id = STYLE_TAG_ID
    tag.dataset.plugin = '@dsh-external/dsh-chat-wider'
    tag.dataset.pluginCss = 'dsh-chat-wider-style'
    document.head.appendChild(tag)
  }
  tag.textContent = css
  return () => {
    tag?.remove()
  }
}

/** 服务注入声明：apply 使用 ctx.effect（骨架校验通过的形状，保持不动）。 */
export const inject = ['slots']

export function apply(ctx: {
  effect(fn: () => (() => void) | void, label?: string): unknown
  slots: {
    inject(key: string, register: () => unknown): unknown
    register(options: { name: string; id: string; label: () => string; component: () => unknown }): unknown
  }
}): void {
  ctx.effect(() => {
    let unmount = () => {}
    const applyRules = (rules: unknown) => {
      unmount = mountStyle(buildCss(rules))
    }
    fetch(API_URL, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`http ${res.status}`)
        return res.json() as Promise<{ rules?: unknown }>
      })
      .then((data) => applyRules(data?.rules))
      .catch(() => applyRules(DEFAULT_RULES))
    return () => unmount()
  }, '@dsh-external/dsh-chat-wider: css rewrite')

  // 惰性 slot 注册：满足注入器预检（client 必须注册至少一个已知 slot）。
  // 渲染 display:none 的空元素，不产生任何 UI 变化。
  ctx.effect(() => ctx.slots.inject('conversation.session.header.utilities', () =>
    ctx.slots.register({
      name: 'conversation.session.header.utilities',
      id: '@dsh-external/dsh-chat-wider-inert',
      label: () => '@dsh-external/dsh-chat-wider',
      component: () => ({
        render() {
          const el = document.createElement('div')
          el.style.display = 'none'
          return el
        },
      }),
    }),
  ), '@dsh-external/dsh-chat-wider: inert slot')
}
