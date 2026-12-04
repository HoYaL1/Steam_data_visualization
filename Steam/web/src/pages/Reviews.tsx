import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { useAuthContext } from '../hooks/useAuthContext';
import { searchGames } from '../api/games';
import { createReview, deleteReview, getReviewList } from '../api/reviews';
import type { SearchGame, ReviewWithUser } from '../types';
import { getGameCoverUrl, formatPrice, formatNumber } from '../utils/format';

const DEBOUNCE_DELAY = 400;

export default function Reviews() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthContext();
  const userRole = user?.role || 'player';

  // 搜索相关
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState<SearchGame[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 评论列表
  const [reviews, setReviews] = useState<ReviewWithUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const pageSize = 10;

  // 评论表单
  const [selectedGame, setSelectedGame] = useState<SearchGame | null>(null);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // 加载评论列表
  const loadReviews = useCallback(async (p: number = 1) => {
    setLoading(true);
    try {
      const data = await getReviewList({ page: p, page_size: pageSize });
      setReviews(data.reviews || []);
      setTotal(data.total || 0);
      setPage(p);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }
    loadReviews(1);
  }, [navigate, isAuthenticated, loadReviews]);

  // 搜索游戏
  const handleSearchInput = (value: string) => {
    setSearchKeyword(value);
    if (debounceRef.current) { clearTimeout(debounceRef.current); debounceRef.current = null; }
    if (!value.trim()) { setSearchResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await searchGames(value.trim(), 1, 10);
        setSearchResults(data.list || []);
      } catch (e) { console.error(e); }
      finally { setSearching(false); }
    }, DEBOUNCE_DELAY);
  };

  // 选择游戏
  const handleSelectGame = (game: SearchGame) => {
    setSelectedGame(game);
    setSearchKeyword(game.name);
    setSearchResults([]);
    setRating(0);
    setCommentText('');
  };

  // 提交评论
  const handleSubmitReview = async () => {
    if (!selectedGame) { alert('请先搜索并选择一个游戏'); return; }
    if (rating < 1 || rating > 5) { alert('请选择评分(1-5星)'); return; }
    if (!commentText.trim()) { alert('请输入评论内容'); return; }

    setSubmitting(true);
    try {
      await createReview(selectedGame.id, rating, commentText.trim());
      alert('评论成功！');
      setSelectedGame(null);
      setSearchKeyword('');
      setRating(0);
      setCommentText('');
      loadReviews(1);
    } catch (e: any) { alert(e.message || '评论失败'); }
    finally { setSubmitting(false); }
  };

  // 删除评论
  const handleDeleteReview = async (reviewId: number) => {
    if (!confirm('确定要删除这条评论吗？')) return;
    try {
      await deleteReview(reviewId);
      loadReviews(page);
    } catch (e: any) { alert(e.message || '删除失败'); }
  };

  const totalPages = Math.ceil(total / pageSize);

  // 星星渲染
  const renderStars = (currentRating: number, interactive: boolean = false) => {
    return (
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map(star => (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && setRating(star)}
            onMouseEnter={() => interactive && setHoverRating(star)}
            onMouseLeave={() => interactive && setHoverRating(0)}
            className={`text-xl transition-all ${interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default'} ${
              star <= (interactive ? (hoverRating || rating) : currentRating)
                ? 'text-yellow-400'
                : 'text-gray-600'
            }`}
          >
            ★
          </button>
        ))}
      </div>
    );
  };

  return (
    <Layout>
      <div className="max-w-[1440px] mx-auto px-8 pb-14 animate-fade-in-up">
        {/* 发布评论区 - 所有登录用户均可发表评论 */}
        <div className="bg-white/40 backdrop-blur-xl rounded-2xl p-7 shadow-card border border-white/30 mb-7">
            <div className="text-lg text-steam-text font-bold mb-5 pb-3.5 border-b border-steam-border tracking-wider">✍️ 发表评论</div>

            {/* 游戏搜索 */}
            <div className="mb-5 relative">
              <label className="block text-steam-text-muted text-[13px] mb-2 tracking-[2px] font-medium">搜索游戏</label>
              <input
                type="text"
                value={searchKeyword}
                onChange={e => handleSearchInput(e.target.value)}
                placeholder="输入游戏名称搜索..."
                className="w-full py-3 px-[18px] border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
              />
              {searching && (
                <div className="absolute right-3 top-[38px] flex items-center gap-2 text-steam-blue text-xs pointer-events-none">
                  <div className="w-4 h-4 border-2 border-[rgba(59,130,246,0.2)] border-t-steam-blue rounded-full animate-spin" />
                </div>
              )}
              {searchResults.length > 0 && searchKeyword.trim() && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white/95 backdrop-blur-xl rounded-xl border border-white/40 shadow-lg overflow-hidden z-50 max-h-[300px] overflow-y-auto">
                  {searchResults.map(g => (
                    <div
                      key={g.id}
                      onClick={() => handleSelectGame(g)}
                      className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-all hover:bg-steam-blue-pal border-b border-white/30 last:border-b-0"
                    >
                      <img src={getGameCoverUrl(g.appid)} alt={g.name} className="w-[60px] h-[30px] rounded-md object-cover bg-white/30 flex-shrink-0" onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="30"><rect fill="%23e2e8f0" width="60" height="30"/></svg>'; }} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-steam-text font-semibold truncate">{g.name}</div>
                        <div className="text-xs text-steam-text-muted mt-0.5">{g.release_year || '-'} · <span className={g.is_free ? 'text-steam-green' : 'text-steam-blue'}>{formatPrice(g.is_free, g.price)}</span> · 👍 {formatNumber(g.recommendations)}</div>
                      </div>
                      <span className="text-xs text-steam-blue">选择</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 已选择的游戏 */}
            {selectedGame && (
              <div className="mb-5 p-4 rounded-lg bg-steam-blue-pal border border-steam-blue/20">
                <div className="flex items-center gap-3">
                  <img src={getGameCoverUrl(selectedGame.appid)} alt={selectedGame.name} className="w-[80px] h-[40px] rounded-md object-cover" onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect fill="%23e2e8f0" width="80" height="40"/></svg>'; }} />
                  <div className="flex-1">
                    <div className="text-sm text-steam-text font-semibold">{selectedGame.name}</div>
                    <div className="text-xs text-steam-text-muted mt-0.5">{selectedGame.release_year || '-'} · {formatPrice(selectedGame.is_free, selectedGame.price)}</div>
                  </div>
                  <button onClick={() => { setSelectedGame(null); setSearchKeyword(''); }} className="px-3 py-1 text-xs text-steam-red bg-steam-red/10 border border-steam-red/30 rounded-md hover:bg-steam-red/20">取消选择</button>
                </div>
              </div>
            )}

            {/* 评分 */}
            <div className="mb-5">
              <label className="block text-steam-text-muted text-[13px] mb-2 tracking-[2px] font-medium">评分</label>
              {renderStars(rating, true)}
              {rating > 0 && <span className="text-xs text-steam-text-muted ml-2">{rating} 星</span>}
            </div>

            {/* 评论内容 */}
            <div className="mb-5">
              <label className="block text-steam-text-muted text-[13px] mb-2 tracking-[2px] font-medium">评论内容</label>
              <textarea
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                placeholder="分享你对这款游戏的看法..."
                rows={4}
                className="w-full py-3 px-4 border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all resize-none focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
              />
            </div>

            <button
              onClick={handleSubmitReview}
              disabled={submitting || !selectedGame}
              className="px-8 py-3 bg-gradient-to-br from-steam-blue to-blue-500 text-white border-none rounded-lg text-sm font-semibold cursor-pointer transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0"
            >
              {submitting ? '提交中...' : '发表评论'}
            </button>
          </div>

        {/* 评论列表 */}
        <div className="bg-white/40 backdrop-blur-xl rounded-2xl p-7 shadow-card border border-white/30">
          <div className="text-lg text-steam-text font-bold mb-5 pb-3.5 border-b border-steam-border tracking-wider">💬 游戏评论 <span className="text-sm font-normal text-steam-text-muted ml-2">共 {total} 条</span></div>

          {loading ? (
            <div className="text-center py-12 text-steam-text-muted">
              <div className="w-8 h-8 border-2 border-[rgba(59,130,246,0.2)] border-t-steam-blue rounded-full animate-spin mx-auto mb-3" />
              加载中...
            </div>
          ) : reviews.length === 0 ? (
            <div className="text-center py-[60px] text-steam-text-muted">
              <div className="text-[64px] mb-4 opacity-50">💬</div>
              <div className="text-base">暂无评论，快来发表第一条评论吧！</div>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {reviews.map(review => (
                  <div key={review.id} className="p-5 rounded-xl bg-white/50 backdrop-blur-md border border-white/30 transition-all hover:border-steam-blue/30 hover:shadow-card-hover">
                    <div className="flex items-start gap-4">
                      {/* 用户头像 */}
                      <img
                        src={review.avatar || '/static/img/avatar/default.jpeg'}
                        alt={review.nickname}
                        className="w-10 h-10 rounded-full object-cover border border-white/40 flex-shrink-0"
                        onError={e => { (e.target as HTMLImageElement).src = '/static/img/avatar/default.jpeg'; }}
                      />
                      <div className="flex-1 min-w-0">
                        {/* 用户名和时间 */}
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-sm text-steam-text font-semibold">{review.nickname}</span>
                          {renderStars(review.rating)}
                          <span className="text-xs text-steam-text-muted">{review.created_at}</span>
                        </div>
                        {/* 游戏信息 */}
                        <div className="flex items-center gap-2 mb-3 text-xs text-steam-text-muted">
                          <img src={getGameCoverUrl(review.appid)} alt={review.game_name} className="w-[40px] h-[20px] rounded object-cover" onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect fill="%23e2e8f0" width="40" height="20"/></svg>'; }} />
                          <span className="text-steam-blue font-medium">{review.game_name}</span>
                        </div>
                        {/* 评论内容 */}
                        <div className="text-sm text-steam-text leading-relaxed whitespace-pre-wrap">{review.comment_text}</div>
                        {/* 删除按钮 */}
                        {(user?.id === review.user_id || userRole === 'admin') && (
                          <div className="mt-3 flex justify-end">
                            <button
                              onClick={() => handleDeleteReview(review.id)}
                              className="px-3 py-1 text-xs text-steam-red bg-steam-red/10 border border-steam-red/30 rounded-md hover:bg-steam-red/20 transition-all"
                            >
                              删除评论
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 分页 */}
              {totalPages > 1 && (
                <div className="flex justify-center items-center gap-3 mt-6 pt-4 border-t border-steam-border">
                  <button
                    onClick={() => loadReviews(page - 1)}
                    disabled={page <= 1}
                    className="px-4 py-2 bg-steam-blue-pal text-steam-blue border border-steam-blue/20 rounded-lg text-sm font-semibold transition-all hover:bg-steam-blue/10 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    上一页
                  </button>
                  <span className="text-steam-text-muted text-sm">{page} / {totalPages}</span>
                  <button
                    onClick={() => loadReviews(page + 1)}
                    disabled={page >= totalPages}
                    className="px-4 py-2 bg-steam-blue-pal text-steam-blue border border-steam-blue/20 rounded-lg text-sm font-semibold transition-all hover:bg-steam-blue/10 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    下一页
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
