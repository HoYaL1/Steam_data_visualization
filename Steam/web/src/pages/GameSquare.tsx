import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { useAuthContext } from '../hooks/useAuthContext';
import { getPostList, toggleInteraction, getHotGames, getActiveUsers, getRecentComments } from '../api/forum';
import type { PostWithUser, PostCategory, HotGame as HotGameType, ActiveUser as ActiveUserType, CommentWithUser } from '../types';
import { CategoryLabels, CategoryColors } from '../types';
import { getGameCoverUrl, formatPrice, formatNumber } from '../utils/format';

const PAGE_SIZE = 10;

const categoryTabs: { key: PostCategory | ''; label: string }[] = [
  { key: '', label: '全部' },
  { key: 'strategy', label: '游戏攻略' },
  { key: 'review', label: '游戏评测' },
  { key: 'rant', label: '游戏吐槽' },
  { key: 'teamup', label: '游戏组队' },
];

const sortOptions = [
  { key: 'latest', label: '最新发布' },
  { key: 'hot', label: '热门程度' },
  { key: 'likes', label: '点赞数量' },
];

export default function GameSquare() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthContext();
  const userRole = user?.role || 'player';

  const [posts, setPosts] = useState<PostWithUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState<PostCategory | ''>('');
  const [sort, setSort] = useState('latest');

  const [hotGames, setHotGames] = useState<HotGameType[]>([]);
  const [activeUsers, setActiveUsers] = useState<ActiveUserType[]>([]);
  const [recentComments, setRecentComments] = useState<CommentWithUser[]>([]);

  const loadPosts = useCallback(async (p: number = 1) => {
    setLoading(true);
    try {
      const data = await getPostList({
        category: category || undefined,
        sort,
        page: p,
        page_size: PAGE_SIZE,
      });
      setPosts(data.posts || []);
      setTotal(data.total || 0);
      setPage(p);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [category, sort]);

  const loadSidebar = useCallback(async () => {
    try {
      const [gamesData, usersData, commentsData] = await Promise.all([
        getHotGames(8),
        getActiveUsers(5),
        getRecentComments(5),
      ]);
      setHotGames(gamesData.games || []);
      setActiveUsers(usersData.users || []);
      setRecentComments(commentsData.comments || []);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }
    loadPosts(1);
    loadSidebar();
  }, [navigate, isAuthenticated, loadPosts, loadSidebar]);

  const handleToggleInteraction = async (targetType: string, targetId: number, action: 'like' | 'dislike') => {
    try {
      await toggleInteraction({ target_type: targetType, target_id: targetId, action });
      loadPosts(page);
    } catch (e: any) { console.error(e); }
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const formatTime = (timeStr: string) => {
    if (!timeStr) return '';
    const d = new Date(timeStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
    return d.toLocaleDateString('zh-CN');
  };

  return (
    <Layout>
      <div className="max-w-[1800px] mx-auto px-6 pb-16 pt-8 animate-fade-in-up">
        <div className="mb-7 rounded-2xl overflow-hidden bg-gradient-to-r from-steam-blue-pale to-blue-50 backdrop-blur-xl border border-white/30 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl text-steam-text font-bold tracking-wider">🔥 游戏广场</h2>
            <button
              onClick={() => navigate('/create-post')}
              className="px-5 py-2.5 bg-gradient-to-br from-steam-blue to-blue-500 text-white rounded-xl text-sm font-semibold transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-0.5"
            >
              ✍️ 发布帖子
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {hotGames.slice(0, 4).map(game => (
              <div
                key={game.id}
                onClick={() => navigate(`/game/${game.id}`)}
                className="cursor-pointer group rounded-xl overflow-hidden bg-white/50 backdrop-blur-md border border-white/30 transition-all duration-300 hover:border-steam-blue hover:shadow-card-hover hover:-translate-y-1"
              >
                <div className="relative">
                  <img src={getGameCoverUrl(game.appid)} alt={game.name} className="w-full h-[140px] sm:h-[130px] lg:h-[140px] object-cover" onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="140"><rect fill="%23e2e8f0" width="300" height="140"/></svg>'; }} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="p-3.5">
                  <div className="text-sm text-steam-text font-semibold truncate group-hover:text-steam-blue transition-colors">{game.name}</div>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-xs text-steam-text-muted">👍 {formatNumber(game.recommendations)}</span>
                    <span className="text-xs text-steam-blue font-medium">{game.avg_rating > 0 ? `★ ${game.avg_rating.toFixed(1)}` : '暂无评分'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-5">
              <div className="flex gap-2">
                {categoryTabs.map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => { setCategory(tab.key); setPage(1); }}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-300 border ${
                      category === tab.key
                        ? 'bg-steam-blue text-white border-transparent shadow-sm'
                        : 'bg-white/30 text-steam-text-secondary border-white/30 hover:text-steam-text hover:border-steam-blue hover:bg-white/50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                {sortOptions.map(opt => (
                  <button
                    key={opt.key}
                    onClick={() => { setSort(opt.key); setPage(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      sort === opt.key
                        ? 'text-steam-blue bg-blue-50 border border-blue-200'
                        : 'text-steam-text-muted hover:text-steam-text-secondary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="text-center py-16 text-steam-text-muted">
                <div className="w-8 h-8 border-2 border-steam-blue/20 border-t-steam-blue rounded-full animate-spin mx-auto mb-3" />
                加载中...
              </div>
            ) : posts.length === 0 ? (
              <div className="text-center py-[80px] text-steam-text-muted bg-white/40 backdrop-blur-md rounded-2xl border border-white/30">
                <div className="text-[56px] mb-4 opacity-50">🎮</div>
                <div className="text-base mb-3 text-steam-text-secondary">还没有帖子，快来发布第一条吧！</div>
                <button
                  onClick={() => navigate('/create-post')}
                  className="px-6 py-2.5 bg-steam-blue text-white rounded-xl text-sm font-semibold transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
                >
                  发布帖子
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {posts.map(post => (
                  <div
                    key={post.id}
                    className="group p-5 rounded-xl bg-white/40 backdrop-blur-md border border-white/30 transition-all duration-300 hover:border-steam-blue/40 hover:shadow-card-hover cursor-pointer"
                    onClick={() => navigate(`/post/${post.id}`)}
                  >
                    <div className="flex gap-4">
                      <img
                        src={post.avatar || '/static/img/avatar/default.jpeg'}
                        alt={post.nickname}
                        className="w-11 h-11 rounded-full object-cover border border-white/30 flex-shrink-0"
                        onError={e => { (e.target as HTMLImageElement).src = '/static/img/avatar/default.jpeg'; }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 mb-2">
                          {post.is_pinned && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200">置顶</span>}
                          {post.is_hot && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-500 border border-red-200">热门</span>}
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${CategoryColors[post.category] || ''}`}>
                            {CategoryLabels[post.category] || post.category}
                          </span>
                          <span className="text-[15px] text-steam-text font-semibold truncate group-hover:text-steam-blue transition-colors">
                            {post.title}
                          </span>
                        </div>
                        <div className="text-sm text-steam-text-secondary line-clamp-2 mb-2.5 leading-relaxed">{post.content}</div>
                        {(post.images || post.videos) && (
                          <div className="flex gap-2 mb-2.5">
                            {post.images && post.images.split(',').filter(Boolean).slice(0, 3).map((src, i) => (
                              <img key={i} src={src} alt="" className="w-[60px] h-[45px] rounded-md object-cover border border-white/30" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                            ))}
                            {post.videos && post.videos.split(',').filter(Boolean).length > 0 && (
                              <div className="w-[60px] h-[45px] rounded-md bg-white/50 border border-white/30 flex items-center justify-center">
                                <span className="text-lg">🎬</span>
                              </div>
                            )}
                            {post.images && post.images.split(',').filter(Boolean).length > 3 && (
                              <div className="w-[60px] h-[45px] rounded-md bg-white/50 border border-white/30 flex items-center justify-center text-xs text-steam-text-muted">
                                +{post.images.split(',').filter(Boolean).length - 3}
                              </div>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-4 text-xs text-steam-text-muted">
                          {post.game_name && (
                            <span className="flex items-center gap-1.5 text-steam-blue font-medium">
                              <img src={getGameCoverUrl(post.appid)} alt="" className="w-[24px] h-[12px] rounded object-cover" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                              {post.game_name}
                            </span>
                          )}
                          <span>{post.nickname}</span>
                          <span>{formatTime(post.created_at)}</span>
                        </div>
                        <div className="flex items-center gap-5 mt-2.5 text-xs">
                          <button
                            onClick={e => { e.stopPropagation(); handleToggleInteraction('post', post.id, 'like'); }}
                            className={`flex items-center gap-1 transition-all ${post.user_liked ? 'text-steam-blue font-semibold' : 'text-steam-text-muted hover:text-steam-blue'}`}
                          >
                            👍 {post.like_count}
                          </button>
                          <button
                            onClick={e => { e.stopPropagation(); handleToggleInteraction('post', post.id, 'dislike'); }}
                            className={`flex items-center gap-1 transition-all ${post.user_disliked ? 'text-red-500 font-semibold' : 'text-steam-text-muted hover:text-red-500'}`}
                          >
                            👎 {post.dislike_count}
                          </button>
                          <span className="text-steam-text-muted">💬 {post.comment_count}</span>
                          <span className="text-steam-text-muted">👁 {post.view_count}</span>
                          {(user?.id === post.user_id || userRole === 'admin') && (
                            <button
                              onClick={async e => {
                                e.stopPropagation();
                                if (!confirm('确定要删除此帖子吗？')) return;
                                try {
                                  const { deletePost } = await import('../api/forum');
                                  await deletePost(post.id);
                                  loadPosts(page);
                                } catch (err: any) { alert(err.message || '删除失败'); }
                              }}
                              className="ml-auto text-red-500 hover:text-red-600 transition-colors"
                            >
                              删除
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {totalPages > 1 && (
                  <div className="flex justify-center items-center gap-3 mt-6 pt-4 border-t border-black/5">
                    <button
                      onClick={() => loadPosts(page - 1)}
                      disabled={page <= 1}
                      className="px-4 py-2 bg-blue-50 text-steam-blue border border-blue-200 rounded-xl text-sm font-semibold transition-all hover:bg-blue-100 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      上一页
                    </button>
                    <span className="text-steam-text-muted text-sm">{page} / {totalPages}</span>
                    <button
                      onClick={() => loadPosts(page + 1)}
                      disabled={page >= totalPages}
                      className="px-4 py-2 bg-blue-50 text-steam-blue border border-blue-200 rounded-xl text-sm font-semibold transition-all hover:bg-blue-100 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      下一页
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="w-[320px] flex-shrink-0 space-y-5">
            <div className="bg-white/40 backdrop-blur-md rounded-2xl p-5 border border-white/30 shadow-card">
              <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wider">🏆 热门游戏</div>
              <div className="space-y-2.5">
                {hotGames.map((game, idx) => (
                  <div
                    key={game.id}
                    onClick={() => navigate(`/game/${game.id}`)}
                    className="flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all hover:bg-steam-blue-pale/50"
                  >
                    <span className={`w-5 h-5 flex items-center justify-center rounded text-[11px] font-bold ${idx < 3 ? 'bg-steam-blue text-white' : 'bg-steam-blue-pale text-steam-text-muted'}`}>
                      {idx + 1}
                    </span>
                    <img src={getGameCoverUrl(game.appid)} alt={game.name} className="w-[48px] h-[24px] rounded object-cover flex-shrink-0" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-steam-text truncate">{game.name}</div>
                      <div className="text-[11px] text-steam-text-muted">👍 {formatNumber(game.recommendations)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white/40 backdrop-blur-md rounded-2xl p-5 border border-white/30 shadow-card">
              <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wider">⭐ 活跃用户</div>
              <div className="space-y-3">
                {activeUsers.map(u => (
                  <div key={u.id} className="flex items-center gap-3">
                    <img src={u.avatar || '/static/img/avatar/default.jpeg'} alt={u.nickname} className="w-9 h-9 rounded-full object-cover border border-white/30" onError={e => { (e.target as HTMLImageElement).src = '/static/img/avatar/default.jpeg'; }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-steam-text truncate">{u.nickname}</div>
                      <div className="text-[11px] text-steam-text-muted">📝 {u.post_count}帖 · 💬 {u.comment_count}评</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white/40 backdrop-blur-md rounded-2xl p-5 border border-white/30 shadow-card">
              <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wider">💬 最新动态</div>
              <div className="space-y-3">
                {recentComments.map(c => (
                  <div key={c.id} className="pb-3 border-b border-black/5 last:border-b-0">
                    <div className="flex items-center gap-2 mb-1">
                      <img src={c.avatar || '/static/img/avatar/default.jpeg'} alt="" className="w-5 h-5 rounded-full object-cover" onError={e => { (e.target as HTMLImageElement).src = '/static/img/avatar/default.jpeg'; }} />
                      <span className="text-xs text-steam-text-secondary font-medium">{c.nickname}</span>
                      <span className="text-[10px] text-steam-text-muted">{formatTime(c.created_at)}</span>
                    </div>
                    <div className="text-xs text-steam-text-secondary line-clamp-2 pl-7">{c.content}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}