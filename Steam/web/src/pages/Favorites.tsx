import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { searchGames } from '../api/games';
import { getFavoriteList, getFavoriteStats, addFavorite, removeFavorite, checkFavorite, getRecommendations } from '../api/favorites';
import type { Favorite, FavoriteStats, SearchGame, RecommendedGame } from '../types';
import { formatPrice, formatNumber, getGameCoverUrl } from '../utils/format';
import { useAuthContext } from '../hooks/useAuthContext';

const DEBOUNCE_DELAY = 400;

export default function Favorites() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthContext();
  const userRole = user?.role || 'player';
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [stats, setStats] = useState<FavoriteStats | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendedGame[]>([]);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState<SearchGame[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchPage, setSearchPage] = useState(1);
  const [searching, setSearching] = useState(false);
  const [favSet, setFavSet] = useState<Set<number>>(new Set());
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchVersionRef = useRef(0); // 竞态保护：搜索版本号

  // 加载收藏列表
  const loadFavorites = useCallback(async () => {
    try {
      const data = await getFavoriteList();
      setFavorites(data.favorites || []);
    } catch (e) { console.error(e); }
  }, []);

  // 加载统计
  const loadStats = useCallback(async () => {
    try {
      const data = await getFavoriteStats();
      if (data.stats && data.stats.total_count > 0) {
        setStats(data.stats);
      } else {
        setStats(null);
      }
    } catch (e) { console.error(e); }
  }, []);

  // 加载推荐
  const loadRecommendations = useCallback(async () => {
    try {
      const data = await getRecommendations();
      setRecommendations(data.recommendations || []);
    } catch (e) { console.error(e); }
  }, []);

  // 刷新所有
  const refreshAll = useCallback(() => {
    loadFavorites();
    loadStats();
    loadRecommendations();
  }, [loadFavorites, loadStats, loadRecommendations]);

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }
    // 所有角色均重定向到 Profile 页面访问收藏功能（developer 无权限则由 Profile 控制）
    navigate('/profile', { replace: true });
  }, [navigate, isAuthenticated]);

  // 空值时重置
  useEffect(() => {
    if (!searchKeyword.trim()) {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchPage(1);
    }
  }, [searchKeyword]);

  // 点击外部关闭搜索建议列表
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.search-suggestions') && !target.closest('input[type="text"]')) {
        // 点击外部，不做处理，因为搜索结果已经通过 searchKeyword 控制显示了
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // 核心搜索函数（不用useCallback，避免闭包陷阱）
  const doSearch = async (keyword: string, page: number = 1) => {
    const trimmed = keyword.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchPage(1);
      return;
    }
    // 递增版本号，用于竞态保护
    const currentVersion = ++searchVersionRef.current;
    setSearching(true);
    try {
      const data = await searchGames(trimmed, page, 10);
      // 竞态保护：如果已有更新的搜索请求，丢弃本次结果
      if (currentVersion !== searchVersionRef.current) return;
      setSearchResults(data.list || []);
      setSearchTotal(data.total || 0);
      // 检查收藏状态（使用函数式更新避免闭包陈旧值）
      const favIds: number[] = [];
      for (const g of data.list || []) {
        try {
          const check = await checkFavorite(g.id);
          if (check.is_favorited) favIds.push(g.id);
        } catch { /* ignore */ }
      }
      // 再次检查竞态
      if (currentVersion !== searchVersionRef.current) return;
      if (favIds.length > 0) {
        setFavSet(prev => {
          const newSet = new Set(prev);
          for (const id of favIds) newSet.add(id);
          return newSet;
        });
      }
    } catch (e) {
      if (currentVersion === searchVersionRef.current) console.error(e);
    } finally {
      if (currentVersion === searchVersionRef.current) setSearching(false);
    }
  };

  // 用ref保存最新的doSearch引用，确保setTimeout始终调用最新版本
  const doSearchRef = useRef(doSearch);
  doSearchRef.current = doSearch;

  // 输入时：防抖搜索（保留旧结果直到新结果返回）
  const handleSearchInput = (value: string) => {
    setSearchKeyword(value);
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (!value.trim()) {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchPage(1);
      return;
    }
    debounceRef.current = setTimeout(() => {
      doSearchRef.current(value, 1);
    }, DEBOUNCE_DELAY);
  };

  // 手动搜索（按钮/回车）：取消防抖，立即执行
  const handleSearch = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    doSearchRef.current(searchKeyword, searchPage);
  };

  // 翻页
  const handlePageChange = (delta: number) => {
    const newPage = searchPage + delta;
    setSearchPage(newPage);
    doSearchRef.current(searchKeyword, newPage);
  };

  // 卸载清理
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // 添加收藏
  const handleAddFavorite = async (gameId: number) => {
    try {
      await addFavorite(gameId);
      setFavSet(prev => new Set(prev).add(gameId));
      refreshAll();
    } catch (e: any) { alert(e.message || '添加失败'); }
  };

  // 移除收藏
  const handleRemoveFavorite = async (favId: number) => {
    if (!confirm('确定要移除这个收藏吗？')) return;
    try {
      await removeFavorite(favId);
      refreshAll();
    } catch (e: any) { alert(e.message || '移除失败'); }
  };

  const totalPages = Math.ceil(searchTotal / 10);

  return (
    <Layout>
      <div className="max-w-[1440px] mx-auto px-8 pb-14 animate-fade-in-up">
        {/* 统计卡片 */}
        {stats && (
          <div className="grid grid-cols-3 gap-5 mb-7">
            {[
              { label: '平均价格', value: stats.avg_price != null ? `$${Number(stats.avg_price).toFixed(2)}` : '-', color: 'text-steam-blue' },
              { label: '平均推荐指数', value: stats.avg_recommendations != null ? Number(stats.avg_recommendations).toFixed(2) : '-', color: 'text-amber-500' },
              { label: '免费游戏占比', value: stats.free_ratio != null ? `${Number(stats.free_ratio).toFixed(2)}%` : '-', color: 'text-steam-green' },
            ].map(item => (
              <div key={item.label} className="bg-white/40 backdrop-blur-md rounded-[14px] py-6 px-6 text-center border border-white/30 transition-all hover:border-steam-blue/40 hover:-translate-y-0.5 hover:shadow-card-hover">
                <div className="text-[13px] text-steam-text-muted mb-2 tracking-wider">{item.label}</div>
                <div className={`text-[28px] font-bold ${item.color}`}>{item.value}</div>
              </div>
            ))}
          </div>
        )}

        {/* 推荐区域 */}
        {recommendations.length > 0 && (
          <div className="bg-white/40 backdrop-blur-xl rounded-2xl p-7 shadow-card border border-white/30 mb-7">
            <div className="text-lg text-steam-text font-bold mb-5 pb-3.5 border-b border-steam-border tracking-wider">💡 为你推荐</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {recommendations.map(r => (
                <div key={r.id} className="bg-white/50 backdrop-blur-md rounded-[14px] overflow-hidden border border-purple-200 transition-all hover:border-purple-400 hover:-translate-y-[3px] hover:shadow-card-hover">
                  <img src={getGameCoverUrl(r.appid)} alt={r.name} className="w-full h-[140px] object-cover bg-white/30 border-b border-purple-100" onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="150"><rect fill="%23e2e8f0" width="400" height="150"/><text x="50%" y="50%" fill="%23999" text-anchor="middle" dominant-baseline="middle" font-size="16">暂无封面</text></svg>'; }} />
                  <div className="p-3.5 px-4">
                    <div className="text-[15px] text-steam-text font-bold mb-1.5 truncate">{r.name}</div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-steam-text-muted">{r.release_year || '-'}</span>
                      <span className={`text-[13px] font-semibold ${r.is_free === 1 ? 'text-steam-green' : 'text-steam-blue'}`}>{formatPrice(r.is_free, r.price)}</span>
                    </div>
                    <div className="text-xs text-steam-text-muted mb-2.5">👍 {formatNumber(r.recommendations)} 推荐</div>
                    <div className="text-xs text-purple-600 leading-relaxed py-2 px-2.5 rounded-lg bg-purple-50 border-l-[3px] border-purple-300 mb-2.5">{r.reason}</div>
                    <button onClick={() => handleAddFavorite(r.id)} disabled={favSet.has(r.id)} className={`w-full py-[7px] rounded-lg text-[13px] font-semibold cursor-pointer transition-all ${favSet.has(r.id) ? 'bg-white/50 text-steam-text-muted border border-white/40 cursor-not-allowed' : 'bg-emerald-50 text-steam-green border border-emerald-200 hover:bg-emerald-100 hover:border-steam-green'}`}>
                      {favSet.has(r.id) ? '已收藏' : '添加收藏'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 搜索区域 */}
        <div className="bg-white/40 backdrop-blur-xl rounded-2xl p-7 shadow-card border border-white/30 mb-7">
          <div className="text-lg text-steam-text font-bold mb-5 pb-3.5 border-b border-steam-border tracking-wider">🔍 搜索游戏</div>
          <div className="flex gap-3 mb-5 relative">
            <div className="flex-1 relative">
              <input
                type="text"
                value={searchKeyword}
                onChange={e => handleSearchInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleSearch();
                  if (e.key === 'Escape') {
                    setSearchKeyword('');
                    setSearchResults([]);
                    setSearchTotal(0);
                  }
                }}
                placeholder="输入游戏名称搜索..."
                className="w-full py-3 px-[18px] border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
              />
              {searchKeyword.trim() && searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white/95 backdrop-blur-xl rounded-xl border border-white/40 shadow-lg overflow-hidden z-50 max-h-[400px] overflow-y-auto">
                  {searchResults.map((g) => (
                    <div
                      key={g.id}
                      onClick={() => handleAddFavorite(g.id)}
                      className="flex items-center gap-3.5 px-4 py-3 cursor-pointer transition-all hover:bg-steam-blue-pal border-b border-white/30 last:border-b-0"
                    >
                      <img src={getGameCoverUrl(g.appid)} alt={g.name} className="w-[60px] h-[30px] rounded-md object-cover bg-white/30 flex-shrink-0 shadow-sm" onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="30"><rect fill="%23e2e8f0" width="60" height="30"/><text x="50%" y="50%" fill="%23999" text-anchor="middle" dominant-baseline="middle" font-size="8">无图</text></svg>'; }} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-steam-text font-semibold truncate">{g.name}</div>
                        <div className="text-xs text-steam-text-muted mt-0.5">{g.release_year || '-'} · <span className={g.is_free ? 'text-steam-green' : 'text-steam-blue'}>{formatPrice(g.is_free, g.price)}</span> · 👍 {formatNumber(g.recommendations)}</div>
                      </div>
                      <div className={`px-3 py-1 rounded-md text-xs font-semibold ${favSet.has(g.id) ? 'bg-white/50 text-steam-text-muted' : 'bg-emerald-50 text-steam-green border border-emerald-200'}`}>
                        {favSet.has(g.id) ? '已收藏' : '添加'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {searching && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2 text-steam-blue text-xs pointer-events-none">
                  <div className="w-4 h-4 border-2 border-[rgba(59,130,246,0.2)] border-t-steam-blue rounded-full animate-spin" />
                </div>
              )}
            </div>
            <button onClick={handleSearch} disabled={searching || !searchKeyword.trim()} className="py-3 px-7 bg-gradient-to-br from-steam-blue to-blue-500 text-white border-none rounded-[10px] text-sm font-semibold cursor-pointer transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:translate-y-0">
              搜索
            </button>
          </div>

          {/* 搜索无结果提示 */}
          {searchKeyword.trim() && searchResults.length === 0 && !searching && (
            <div className="text-center py-8 text-steam-text-muted text-sm">未找到相关游戏</div>
          )}
        </div>

        {/* 我的收藏 */}
        <div className="bg-white/40 backdrop-blur-xl rounded-2xl p-7 shadow-card border border-white/30">
          <div className="text-lg text-steam-text font-bold mb-5 pb-3.5 border-b border-steam-border tracking-wider">🎮 我的收藏</div>
          {favorites.length === 0 ? (
            <div className="text-center py-[60px] text-steam-text-muted">
              <div className="text-[64px] mb-4 opacity-50">🎮</div>
              <div className="text-base">暂无收藏，快去探索游戏吧！</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {favorites.map(f => (
                <div key={f.fav_id} className="bg-white/50 backdrop-blur-md rounded-[14px] overflow-hidden border border-white/30 transition-all hover:border-steam-blue/40 hover:-translate-y-[3px] hover:shadow-card-hover">
                  <img src={getGameCoverUrl(f.appid)} alt={f.game_name} className="w-full h-[150px] object-cover bg-white/30 border-b border-white/30" onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect fill="%23e2e8f0" width="400" height="200"/><text x="50%" y="50%" fill="%23999" text-anchor="middle" dominant-baseline="middle" font-size="16">暂无封面</text></svg>'; }} />
                  <div className="p-4">
                    <div className="text-base text-steam-text font-bold mb-2 truncate">{f.game_name}</div>
                    <div className="flex justify-between items-center mb-2.5">
                      <span className="text-[13px] text-steam-text-muted">{f.release_year || '-'}</span>
                      <span className={`text-sm font-semibold ${f.is_free === 1 ? 'text-steam-green' : 'text-steam-blue'}`}>{formatPrice(f.is_free, f.price)}</span>
                    </div>
                    <div className="text-xs text-steam-text-muted mb-3">👍 {formatNumber(f.recommendations)} 推荐</div>
                    <button onClick={() => handleRemoveFavorite(f.fav_id)} className="w-full py-2 bg-steam-red/10 text-steam-red border border-steam-red/30 rounded-lg text-[13px] font-semibold cursor-pointer transition-all hover:bg-steam-red/20 hover:border-steam-red">移除收藏</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
