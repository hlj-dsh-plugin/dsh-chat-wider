/**
 * @dsh-external/dsh-chat-wider — host 侧：通用 CSS 变量覆盖插件。
 *
 * 原理：规则表由 dsh settings 管理（namespace `dsh-chat-wider`，
 * schema 为下方 Config，持久化在 ~/.dsh/settings.yaml 对应分节）：
 *   rules: [{ selector, vars: { '--var': 'value' } }]
 * 注册后 settings.yaml 的分节自动成为配置源（schema 校验 + 合并默认值）。
 * host 通过 webServer 前缀路由把当前生效的 rules 暴露给浏览器端 client，
 * client 据此生成 CSS 注入（变量就近覆盖，见 src/client/index.ts）。
 *
 * 默认配置内置聊天加宽规则（与旧版 dsh-chat-wider 行为等价）：
 *   [data-conversation-scroll] { --dsh-chat-content-width: 960px; ... }
 * 用户配置 rules 后完全按配置执行（rules 整体替换）。
 */
import type { Context } from 'cordis'
import z from '@deepseek-ai/schemastery'
import { settingsNamespace } from '@deepseek-ai/dsh-settings'

export const name = '@dsh-external/dsh-chat-wider'

export const inject = ['webServer']

export const Config = z.object({
  rules: z.array(z.object({
    selector: z.string().default('body'),
    vars: z.dict(z.string()),
  })).default([
    {
      selector: '[data-conversation-scroll]',
      vars: {
        '--dsh-chat-content-width': '960px',
        '--dsh-composer-card-max-width': '992px',
      },
    },
  ]),
})

export function apply(ctx: Context): void {
  ctx.inject(['settings'], (sctx) => {
    const scope = sctx.settings.register(settingsNamespace('dsh-chat-wider'), Config)
    ctx.effect(() => ctx.webServer.register({
      kind: 'prefix',
      path: '/@dsh-external/dsh-chat-wider/api',
      handler: async (_req: any, res: any) => {
        const body = JSON.stringify({ rules: scope.get()?.rules })
        res.writeHead(200, {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
        })
        res.end(body)
      },
    }), '@dsh-external/dsh-chat-wider: config api')
  })
}
