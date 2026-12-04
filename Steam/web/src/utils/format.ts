// 获取Steam游戏封面URL
export function getGameCoverUrl(appid: number): string {
  return `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`;
}

// 获取默认头像
export function getDefaultAvatar(): string {
  return '/static/img/avatar/default.jpeg';
}

// HTML转义
export function escapeHtml(str: string | null | undefined): string {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, (m) => {
    const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[m] ?? m;
  });
}

// 格式化价格
export function formatPrice(isFree: number, price: number): string {
  return isFree === 1 ? '免费' : `$${price.toFixed(2)}`;
}

// 格式化数字（千分位）
export function formatNumber(num: number | null | undefined): string {
  if (num == null) return '0';
  return num.toLocaleString();
}
