import type { LinkCardMeta, MentionItem } from 'rich-editor';

export const MOCK_USERS: MentionItem[] = [
  { id: 'u1', label: '张三', description: '产品经理' },
  { id: 'u2', label: '张小雨', description: '交互设计师' },
  { id: 'u3', label: '李四', description: '前端工程师' },
  { id: 'u4', label: '王五', description: '后端工程师' },
  { id: 'u5', label: 'Alice Chen', description: '算法工程师' },
  { id: 'u6', label: 'Bob Li', description: '测试工程师' },
];

/** 模拟外部异步搜索用户接口（业务可换成 fetch 请求内部通讯录/外部工具 API） */
export function searchUsersAsync(query: string): Promise<MentionItem[]> {
  const q = query.toLowerCase();
  const list = MOCK_USERS.filter((u) => !q || u.label.toLowerCase().includes(q) || (u.description || '').toLowerCase().includes(q));
  return new Promise((resolve) => setTimeout(() => resolve(list), 80));
}

function makeThumbDataUri(host: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#1677ff"/><text x="60" y="68" text-anchor="middle" fill="#ffffff" font-size="20" font-family="sans-serif">${host.slice(0, 5)}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/** 模拟外部链接元数据服务（生产环境可换业务后端 unfurl 接口） */
export function fetchLinkMetaMock(url: string): Promise<Partial<LinkCardMeta>> {
  const host = (() => {
    try { return new URL(url).hostname; } catch { return url; }
  })();
  return new Promise((resolve) => setTimeout(() => resolve({
    title: `${host} · 外部工具抓取的文章标题`,
    description: `这是通过注入的 fetchLinkMeta 异步返回的站点摘要，来源地址为 ${url}。支持将外部元数据服务接入链接卡片插件。`,
    siteName: host,
    image: makeThumbDataUri(host),
  }), 120));
}
