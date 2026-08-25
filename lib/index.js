/**
 * @dsh-external/dsh-chat-wider — host half: 通用 CSS 变量覆盖。
 *
 * 规则表由 dsh settings 管理（namespace `dsh-chat-wider`，schema 为 Config，
 * 持久化在 ~/.dsh/settings.yaml 对应分节）：注册后 settings.yaml 的分节
 * 自动成为配置源（schema 校验 + 合并默认值）。webServer 前缀路由把当前
 * 生效的 rules 暴露给浏览器端 client（/plugins/.../client.js 消费）。
 *
 * NOTE: hand-assembled to match the tsc output shape, because no dsh source
 * checkout is available on this machine. Keep in sync with src/index.ts.
 */
import z from '@deepseek-ai/schemastery';
import { settingsNamespace } from '@deepseek-ai/dsh-settings';

export const name = '@dsh-external/dsh-chat-wider';

export const inject = ['webServer'];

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
});

export function apply(ctx) {
	ctx.inject(['settings'], (sctx) => {
		const scope = sctx.settings.register(settingsNamespace('dsh-chat-wider'), Config);
		ctx.effect(() => ctx.webServer.register({
			kind: 'prefix',
			path: '/@dsh-external/dsh-chat-wider/api',
			handler: async (_req, res) => {
				const body = JSON.stringify({ rules: scope.get() && scope.get().rules });
				res.writeHead(200, {
					'content-type': 'application/json; charset=utf-8',
					'cache-control': 'no-store',
				});
				res.end(body);
			},
		}), '@dsh-external/dsh-chat-wider: config api');
	});
}
