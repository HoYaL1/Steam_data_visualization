import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { useAuthContext } from '../hooks/useAuthContext';
import { modifyPassword, uploadAvatar } from '../api/auth';
import { getFavoriteList, getFavoriteStats, addFavorite, removeFavorite, getRecommendations } from '../api/favorites';
import { searchGames } from '../api/games';
import type { Favorite, FavoriteStats, RecommendedGame, SearchGame } from '../types';
import { formatPrice, formatNumber, getGameCoverUrl } from '../utils/format';

type TabName = 'profile' | 'favorites' | 'recommend';

export default function Profile() {
  const navigate = useNavigate();
  // 修改密码
  const { user, updateUser, logout, isAuthenticated } = useAuthContext();
  const userRole = user?.role || 'player';
  const [activeTab, setActiveTab] = useState<TabName>('profile');
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);

  // 认证检查
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
    }
  }, [isAuthenticated, navigate]);

  // 密码修改
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  // 收藏相关
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [stats, setStats] = useState<FavoriteStats | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<SearchGame[]>([]);
  const [searching, setSearching] = useState(false);
  const [favSet, setFavSet] = useState<Set<number>>(new Set());
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchVersionRef = useRef(0);

  // 推荐相关
  const [recommendations, setRecommendations] = useState<RecommendedGame[]>([]);
  const [recLoading, setRecLoading] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);

  const showMsg = (text: string, type: 'error' | 'success') => {
    setMsg({ text, type });
    setTimeout(() => setMsg(null), 3000);
  };

  // 修改密码
  const handleModifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) { showMsg('两次输入的密码不一致', 'error'); return; }
    if (newPass.length < 6) { showMsg('密码长度不能少于6位', 'error'); return; }
    try {
      await modifyPassword(currentPass, newPass);
      showMsg('密码修改成功，即将跳转到登录页面...', 'success');
      setTimeout(() => {
        logout();
        navigate('/login');
      }, 2000);
    } catch (err: any) { showMsg(err.message || '修改失败', 'error'); }
  };

  // 上传头像
  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await uploadAvatar(file);
      updateUser({ avatar: data.avatar });
      showMsg('头像更新成功', 'success');
    } catch (err: any) { showMsg(err.message || '上传失败', 'error'); }
  };

  // 切换Tab时加载收藏
  const handleTabChange = (tab: TabName) => {
    setActiveTab(tab);
    if (tab === 'favorites') {
      loadFavorites();
      loadFavStats();
    }
  };

  const loadFavorites = async () => {
    try {
      const data = await getFavoriteList();
      setFavorites(data.favorites || []);
    } catch (e) { console.error(e); }
  };

  const loadFavStats = async () => {
    try {
      const data = await getFavoriteStats();
      if (data.stats && data.stats.total_count > 0) setStats(data.stats);
      else setStats(null);
    } catch (e) { console.error(e); }
  };

  const handleSearch = async () => {
    if (!searchInput.trim()) return;
    setSearching(true);
    try {
      const data = await searchGames(searchInput, 1, 10);
      setSearchResults(data.list || []);
    } catch (e) { console.error(e); }
    finally { setSearching(false); }
  };

  // 核心搜索函数（不用useCallback，避免闭包陷阱）
  const doSearch = async (keyword: string, page: number = 1) => {
    const trimmed = keyword.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }
    const currentVersion = ++searchVersionRef.current;
    setSearching(true);
    try {
      const data = await searchGames(trimmed, page, 10);
      if (currentVersion !== searchVersionRef.current) return;
      setSearchResults(data.list || []);
      const favIds: number[] = [];
      for (const g of data.list || []) {
        try {
          const check = await fetch(`/api/user/favorite/check/${g.id}`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
          }).then(r => r.json());
          if (check.is_favorited) favIds.push(g.id);
        } catch { /* ignore */ }
      }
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

  const doSearchRef = useRef(doSearch);
  doSearchRef.current = doSearch;

  // 输入时：防抖搜索（保留旧结果直到新结果返回）
  const handleSearchInput = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (!value.trim()) {
      setSearchResults([]);
      return;
    }
    debounceRef.current = setTimeout(() => {
      doSearchRef.current(value, 1);
    }, 400);
  };

  const handleAddFav = async (gameId: number) => {
    try {
      await addFavorite(gameId);
      setFavSet(prev => new Set(prev).add(gameId));
      showMsg('添加成功', 'success');
      loadFavorites();
      loadFavStats();
    } catch (e: any) { showMsg(e.message || '添加失败', 'error'); }
  };

  const handleRemoveFav = async (favId: number) => {
    if (!confirm('确定要移除这个收藏吗？')) return;
    try {
      await removeFavorite(favId);
      showMsg('已移除', 'success');
      loadFavorites();
      loadFavStats();
    } catch (e: any) { showMsg(e.message || '移除失败', 'error'); }
  };

  const handleLoadRecommendations = async () => {
    setRecLoading(true);
    try {
      const data = await getRecommendations();
      setRecommendations(data.recommendations || []);
    } catch (e) { console.error(e); }
    finally { setRecLoading(false); }
  };

  const tabs: { key: TabName; label: string }[] = [
    { key: 'profile', label: '个人信息' },
    // 游戏开发者无收藏权限，隐藏收藏和推荐Tab
    ...(userRole !== 'developer' ? [
      { key: 'favorites' as TabName, label: '我的收藏' },
      { key: 'recommend' as TabName, label: '🎯 游戏推荐' },
    ] : []),
  ];

  return (
    <Layout>
      <div className="max-w-[1200px] mx-auto px-8 py-10 grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-8 animate-fade-in-up">
        {/* 左侧个人信息 */}
        <div className="bg-white/40 backdrop-blur-xl rounded-2xl p-7 shadow-card border border-white/30">
          <div className="text-center mb-6">
            <img src={user?.avatar || '/static/img/avatar/default.jpeg'} alt="头像" className="w-[120px] h-[120px] rounded-full object-cover border-[3px] border-steam-blue/30 mx-auto mb-4 shadow-[0_0_30px_rgba(59,130,246,0.15)]" />
            <div className="text-2xl text-steam-text font-bold">{user?.nickname || '用户'}</div>
          </div>
          <div className="space-y-4">
            <div className="flex items-center gap-3 py-3 border-b border-steam-border">
              <span className="w-20 text-steam-text-muted text-sm">用户名</span>
              <span className="text-steam-text font-semibold text-sm">{user?.name || '-'}</span>
            </div>
            <div className="flex items-center gap-3 py-3 border-b border-steam-border">
              <span className="w-20 text-steam-text-muted text-sm">注册时间</span>
              <span className="text-steam-text font-semibold text-sm">{user?.created_at || '-'}</span>
            </div>
          </div>
          <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleUploadAvatar} className="hidden" />
          <button onClick={() => avatarInputRef.current?.click()} className="w-full py-3 mt-5 bg-gradient-to-br from-steam-blue to-blue-500 text-white border-none rounded-[10px] text-sm font-semibold cursor-pointer transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5">更换头像</button>
        </div>

        {/* 右侧内容区 */}
        <div className="bg-white/40 backdrop-blur-xl rounded-2xl p-7 shadow-card border border-white/30">
          {/* Tab按钮 */}
          <div className="flex gap-2 mb-6">
            {tabs.map(tab => (
              <button key={tab.key} onClick={() => handleTabChange(tab.key)} className={`px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer transition-all ${activeTab === tab.key ? 'bg-gradient-to-br from-steam-blue to-blue-500 text-white border-transparent shadow-sm' : 'bg-white/50 text-steam-text-muted border border-white/40 hover:text-steam-text hover:border-steam-blue'}`}>
                {tab.label}
              </button>
            ))}
          </div>

          {msg && (
            <div className={`px-3.5 py-2.5 rounded-lg mb-4 text-[13px] tracking-wider ${msg.type === 'error' ? 'bg-red-50 text-red-500 border border-red-200' : 'bg-emerald-50 text-emerald-600 border border-emerald-200'}`}>{msg.text}</div>
          )}

          {/* 个人信息Tab */}
          {activeTab === 'profile' && (
            <form onSubmit={handleModifyPassword}>
              <div className="text-lg text-steam-text font-bold mb-5 pb-3.5 border-b border-steam-border tracking-wider">修改密码</div>
              <div className="mb-5">
                <label className="block text-steam-text-muted text-sm mb-2 font-semibold">当前密码</label>
                <input type="password" value={currentPass} onChange={e => setCurrentPass(e.target.value)} placeholder="输入当前密码" required className="w-full py-3 px-4 border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]" />
              </div>
              <div className="mb-5">
                <label className="block text-steam-text-muted text-sm mb-2 font-semibold">新密码</label>
                <input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} placeholder="输入新密码" required className="w-full py-3 px-4 border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]" />
              </div>
              <div className="mb-5">
                <label className="block text-steam-text-muted text-sm mb-2 font-semibold">确认新密码</label>
                <input type="password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} placeholder="再次输入新密码" required className="w-full py-3 px-4 border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]" />
              </div>
              <button type="submit" className="py-3 px-8 bg-gradient-to-br from-steam-blue to-blue-500 text-white border-none rounded-[10px] text-[15px] font-semibold cursor-pointer transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5">修改密码</button>
            </form>
          )}

          {/* 收藏Tab */}
          {activeTab === 'favorites' && (
            <div>
              <div className="text-lg text-steam-text font-bold mb-5 pb-3.5 border-b border-steam-border tracking-wider">🎮 我的收藏</div>

              {stats && (
                <div className="grid grid-cols-3 gap-4 mb-5">
                  {[
                    { label: '平均价格', value: stats.avg_price != null ? `$${Number(stats.avg_price).toFixed(2)}` : '-' },
                    { label: '平均推荐数', value: stats.avg_recommendations ? Number(stats.avg_recommendations).toFixed(2) : '-' },
                    { label: '免费游戏占比', value: stats.free_ratio != null ? `${Number(stats.free_ratio).toFixed(2)}%` : '-' },
                  ].map(s => (
                    <div key={s.label} className="bg-white/50 rounded-xl p-4 border border-white/30 text-center">
                      <div className="text-2xl font-bold text-steam-blue mb-1.5">{s.value}</div>
                      <div className="text-[13px] text-steam-text-muted">{s.label}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* 搜索 */}
              <div className="flex gap-3 mb-5 relative">
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={searchInput}
                    onChange={e => handleSearchInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleSearch();
                      if (e.key === 'Escape') {
                        setSearchInput('');
                        setSearchResults([]);
                      }
                    }}
                    placeholder="搜索游戏名称..."
                    className="w-full py-3 px-[18px] border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
                  />
                  {searchInput.trim() && searchResults.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-white/95 backdrop-blur-xl rounded-xl border border-white/40 shadow-lg overflow-hidden z-50 max-h-[400px] overflow-y-auto">
                      {searchResults.map((g) => (
                        <div
                          key={g.id}
                          onClick={() => handleAddFav(g.id)}
                          className="flex items-center gap-3.5 px-4 py-3 cursor-pointer transition-all hover:bg-steam-blue-pal border-b border-white/30 last:border-b-0"
                        >
                          <img src={getGameCoverUrl(g.appid)} alt={g.name} className="w-[60px] h-[30px] rounded-md object-cover bg-white/30 flex-shrink-0 shadow-sm" onError={e => { (e.target as HTMLImageElement).src = '/static/img/genreCluster/black.jpg'; }} />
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
                <button onClick={handleSearch} disabled={searching || !searchInput.trim()} className="py-3 px-7 bg-gradient-to-br from-steam-blue to-blue-500 text-white border-none rounded-[10px] text-sm font-semibold cursor-pointer transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed">{searching ? '搜索中...' : '搜索'}</button>
              </div>

              {searchInput.trim() && searchResults.length === 0 && !searching && (
                <div className="text-center py-4 text-steam-text-muted text-sm mb-4">未找到相关游戏</div>
              )}

              {/* 收藏列表 */}
              {favorites.length === 0 ? (
                <div className="text-center py-[50px] text-steam-text-muted">
                  <div className="text-[56px] mb-3.5 opacity-50">🎮</div>
                  <div className="text-[15px]">暂无收藏游戏</div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {favorites.map(f => (
                    <div key={f.fav_id} className="bg-white/50 backdrop-blur-md rounded-[14px] overflow-hidden border border-white/30 transition-all hover:border-steam-blue/40 hover:-translate-y-[3px] hover:shadow-card-hover">
                      <img src={getGameCoverUrl(f.appid)} alt={f.game_name} className="w-full h-[140px] object-cover" onError={e => { (e.target as HTMLImageElement).src = '/static/img/genreCluster/black.jpg'; }} />
                      <div className="p-3.5">
                        <div className="text-sm text-steam-text font-bold mb-1.5 truncate">{f.game_name}</div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-xs text-steam-text-muted">{f.release_year || '未知'}</span>
                          <span className={`text-[13px] font-semibold ${f.is_free ? 'text-steam-green' : 'text-steam-blue'}`}>{formatPrice(f.is_free, f.price)}</span>
                        </div>
                        <div className="text-[11px] text-steam-text-muted mb-2.5">👍 {f.recommendations} 推荐</div>
                        <button onClick={() => handleRemoveFav(f.fav_id)} className="w-full py-[7px] bg-steam-red/10 text-steam-red border border-steam-red/30 rounded-lg text-xs font-semibold cursor-pointer hover:bg-steam-red/20">移除收藏</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 推荐Tab */}
          {activeTab === 'recommend' && (
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="text-lg text-steam-text font-bold tracking-wider" style={{ borderBottom: 'none' }}>🎯 为你推荐</div>
                <button onClick={handleLoadRecommendations} disabled={recLoading} className="py-2.5 px-6 bg-gradient-to-br from-steam-blue to-blue-500 text-white border-none rounded-[10px] text-[13px] font-semibold cursor-pointer transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 disabled:opacity-60">
                  {recLoading ? '🔄 推荐生成中...' : '🔄 更新推荐'}
                </button>
              </div>

              {recommendations.length === 0 ? (
                <div className="text-center py-[50px] text-steam-text-muted">
                  <div className="text-[56px] mb-3.5 opacity-50">🎲</div>
                  <div className="text-[15px]">点击右上角「🔄 更新推荐」按钮，根据你的收藏生成专属推荐！</div>
                </div>
              ) : (
                <div className="space-y-4">
                  {recommendations.map(rec => (
                    <div key={rec.id} className="bg-white/50 backdrop-blur-md rounded-[14px] overflow-hidden border border-steam-blue/20 flex transition-all hover:border-steam-blue/40 hover:-translate-y-[3px] hover:shadow-card-hover">
                      <img src={getGameCoverUrl(rec.appid)} alt={rec.name} className="w-[200px] h-[140px] object-cover flex-shrink-0" onError={e => { (e.target as HTMLImageElement).src = '/static/img/genreCluster/black.jpg'; }} />
                      <div className="p-3.5 px-4 flex-1 flex flex-col justify-center">
                        <div className="text-[15px] text-steam-text font-bold mb-2">{rec.name}</div>
                        <div className="text-xs text-steam-text-muted mb-2.5">{rec.release_year || '未知'} | {formatPrice(rec.is_free, rec.price)} | 👍 {rec.recommendations} 推荐</div>
                        <div className="text-[13px] text-steam-blue leading-relaxed italic py-2 px-3 bg-steam-blue-pal rounded-lg border-l-[3px] border-steam-blue/40 mb-2.5">💡 {rec.reason}</div>
                        <button onClick={() => handleAddFav(rec.id)} className="py-[7px] px-[18px] self-start bg-emerald-50 text-steam-green border border-emerald-200 rounded-lg text-xs font-semibold cursor-pointer hover:bg-emerald-100">添加到收藏</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
