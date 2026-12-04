import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { useAuthContext } from '../hooks/useAuthContext';
import { getGameDetail, getGameRatingStats, getUserRatingForGame, createRating, getPostList, getCommentList, toggleInteraction } from '../api/forum';
import { getReviewList, createReview, deleteReview } from '../api/reviews';
import { getGameCoverUrl, formatPrice, formatNumber } from '../utils/format';
import type { GameDetailInfo, GameRatingStats, PostWithUser, ReviewWithUser } from '../types';
import { CategoryLabels, CategoryColors } from '../types';
import type { PostCategory } from '../types';

// 星星渲染
const renderStars = (rating: number, interactive: boolean = false, onChange?: (r: number) => void) => (
  <div className="flex gap-0.5">
    {[1, 2, 3, 4, 5].map(star => (
      <button
        key={star}
        type="button"
        disabled={!interactive}
        onClick={() => interactive && onChange?.(star)}
        className={`text-lg transition-all ${interactive ? 'cursor-pointer hover:scale-110' : 'cursor-default'} ${
          star <= rating ? 'text-yellow-400' : 'text-gray-600'
        }`}
      >
        ★
      </button>
    ))}
  </div>
);

export default function GameDetail() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthContext();
  const userRole = user?.role || 'player';
  const gid = Number(gameId);

  // 游戏信息
  const [detail, setDetail] = useState<GameDetailInfo | null>(null);
  const [ratingStats, setRatingStats] = useState<GameRatingStats | null>(null);
  const [loading, setLoading] = useState(true);

  // 多维评分表单
  const [myRating, setMyRating] = useState<{ story: number; graphics: number; gameplay: number; optimization: number }>({
    story: 0, graphics: 0, gameplay: 0, optimization: 0,
  });
  const [submittingRating, setSubmittingRating] = useState(false);

  // 评论区
  const [reviews, setReviews] = useState<ReviewWithUser[]>([]);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewSort, setReviewSort] = useState('latest');
  const [commentText, setCommentText] = useState('');
  const [commentRating, setCommentRating] = useState(0);

  // 游戏讨论区
  const [posts, setPosts] = useState<PostWithUser[]>([]);
  const [postTotal, setPostTotal] = useState(0);
  const [postPage, setPostPage] = useState(1);
  const [postCategory, setPostCategory] = useState<PostCategory | ''>('');

  // Tab 切换
  const [activeTab, setActiveTab] = useState<'comments' | 'posts'>('comments');

  // 加载游戏详情
  const loadDetail = useCallback(async () => {
    try {
      const data = await getGameDetail(gid);
      setDetail(data.detail);
    } catch (e) { console.error(e); }
  }, [gid]);

  // 加载评分统计
  const loadRatingStats = useCallback(async () => {
    try {
      const data = await getGameRatingStats(gid);
      setRatingStats(data.stats);
    } catch (e) { console.error(e); }
  }, [gid]);

  // 加载当前用户评分
  const loadMyRating = useCallback(async () => {
    try {
      const data = await getUserRatingForGame(gid);
      if (data.rating) {
        setMyRating({
          story: data.rating.story_rating,
          graphics: data.rating.graphics_rating,
          gameplay: data.rating.gameplay_rating,
          optimization: data.rating.optimization_rating,
        });
      }
    } catch (e) { console.error(e); }
  }, [gid]);

  // 加载评论
  const loadReviews = useCallback(async (p: number = 1) => {
    try {
      const data = await getReviewList({ game_id: gid, page: p, page_size: 10 });
      setReviews(data.reviews || []);
      setReviewTotal(data.total || 0);
      setReviewPage(p);
    } catch (e) { console.error(e); }
  }, [gid]);

  // 加载帖子
  const loadPosts = useCallback(async (p: number = 1) => {
    try {
      const data = await getPostList({
        game_id: gid,
        category: postCategory || undefined,
        sort: 'latest',
        page: p,
        page_size: 10,
      });
      setPosts(data.posts || []);
      setPostTotal(data.total || 0);
      setPostPage(p);
    } catch (e) { console.error(e); }
  }, [gid, postCategory]);

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }
    setLoading(true);
    Promise.all([loadDetail(), loadRatingStats(), loadMyRating(), loadReviews(1), loadPosts(1)])
      .finally(() => setLoading(false));
  }, [navigate, isAuthenticated, loadDetail, loadRatingStats, loadMyRating, loadReviews, loadPosts]);

  // 提交多维评分
  const handleSubmitRating = async () => {
    if (myRating.story < 1 || myRating.graphics < 1 || myRating.gameplay < 1 || myRating.optimization < 1) {
      alert('请为所有维度评分（1-5星）');
      return;
    }
    setSubmittingRating(true);
    try {
      await createRating({
        game_id: gid,
        story_rating: myRating.story,
        graphics_rating: myRating.graphics,
        gameplay_rating: myRating.gameplay,
        optimization_rating: myRating.optimization,
      });
      alert('评分成功！');
      loadRatingStats();
    } catch (e: any) { alert(e.message || '评分失败'); }
    finally { setSubmittingRating(false); }
  };

  // 提交评论
  const handleSubmitReview = async () => {
    if (!commentText.trim()) { alert('请输入评论内容'); return; }
    try {
      await createReview(gid, commentRating || 3, commentText.trim());
      alert('评论成功！');
      setCommentText('');
      setCommentRating(0);
      loadReviews(1);
      loadDetail();
    } catch (e: any) { alert(e.message || '评论失败'); }
  };

  // 删除评论
  const handleDeleteReview = async (reviewId: number) => {
    if (!confirm('确定要删除这条评论吗？')) return;
    try {
      await deleteReview(reviewId);
      loadReviews(reviewPage);
      loadDetail();
    } catch (e: any) { alert(e.message || '删除失败'); }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-10 h-10 border-2 border-[rgba(59,130,246,0.2)] border-t-steam-blue rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  if (!detail) {
    return (
      <Layout>
        <div className="text-center py-20 text-steam-text-muted">游戏不存在</div>
      </Layout>
    );
  }

  const avgOverall = ratingStats && ratingStats.total_ratings > 0 ? ratingStats.avg_overall : detail.avg_rating;

  return (
    <Layout>
      <div className="max-w-[1800px] mx-auto px-6 pb-16 pt-8 animate-fade-in-up">
        {/* 游戏信息卡片 */}
        <div className="mb-7 p-6 rounded-2xl bg-white/40 backdrop-blur-xl border border-white/30 shadow-card">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* 封面 */}
            <div className="lg:w-[380px] flex-shrink-0">
              <img src={getGameCoverUrl(detail.appid)} alt={detail.name} className="w-full h-[190px] lg:h-[180px] rounded-xl object-cover border border-white/30" onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="380" height="190"><rect fill="%23e2e8f0" width="380" height="190"/></svg>'; }} />
            </div>
            {/* 信息 */}
            <div className="flex-1">
              <h1 className="text-2xl text-steam-text font-bold mb-3">{detail.name}</h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 text-sm">
                <div className="text-steam-text-muted">发行年份: <span className="text-steam-text font-medium">{detail.release_year || '-'}</span></div>
                <div className="text-steam-text-muted">当前价格: <span className={detail.is_free ? 'text-emerald-500 font-semibold' : 'text-steam-blue font-semibold'}>{formatPrice(detail.is_free, detail.price)}</span></div>
                <div className="text-steam-text-muted">推荐人数: <span className="text-steam-text font-medium">👍 {formatNumber(detail.recommendations)}</span></div>
                <div className="text-steam-text-muted">评论数: <span className="text-steam-text font-medium">{detail.review_count}</span></div>
              </div>
              {/* 评分概览 */}
              <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center gap-6 p-4 rounded-xl bg-white/30 border border-white/20">
                <div className="text-center">
                  <div className="text-4xl text-yellow-500 font-bold">{avgOverall > 0 ? avgOverall.toFixed(1) : '-'}</div>
                  <div className="text-xs text-steam-text-muted mt-1">综合评分</div>
                  {renderStars(Math.round(avgOverall))}
                </div>
                {ratingStats && ratingStats.total_ratings > 0 && (
                  <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    {[
                      { label: '剧情', value: ratingStats.avg_story },
                      { label: '画面', value: ratingStats.avg_graphics },
                      { label: '玩法', value: ratingStats.avg_gameplay },
                      { label: '优化', value: ratingStats.avg_optimization },
                    ].map(dim => (
                      <div key={dim.label} className="p-3 rounded-xl bg-white/40 border border-white/20">
                        <div className="text-lg text-steam-text font-semibold">{dim.value.toFixed(1)}</div>
                        <div className="text-[10px] text-steam-text-muted">{dim.label}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 两栏布局 */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* 左侧主内容 */}
          <div className="flex-1 min-w-0 space-y-6">
            {/* 玩家评分区 */}
            <div className="p-6 rounded-2xl bg-white/40 backdrop-blur-xl border border-white/30 shadow-card">
              <div className="text-lg text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wider">⭐ 玩家评分</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: '剧情', key: 'story' as const, value: myRating.story },
                  { label: '画面', key: 'graphics' as const, value: myRating.graphics },
                  { label: '玩法', key: 'gameplay' as const, value: myRating.gameplay },
                  { label: '优化', key: 'optimization' as const, value: myRating.optimization },
                ].map(dim => (
                  <div key={dim.key} className="text-center p-4 rounded-xl bg-white/30 border border-white/20">
                    <div className="text-xs text-steam-text-muted mb-2">{dim.label}</div>
                    {renderStars(dim.value, true, (r) => setMyRating(prev => ({ ...prev, [dim.key]: r })))}
                    <div className="text-xs text-steam-text-secondary mt-1">{dim.value > 0 ? `${dim.value} 星` : '未评分'}</div>
                  </div>
                ))}
              </div>
              <button
                onClick={handleSubmitRating}
                disabled={submittingRating}
                className="mt-4 px-6 py-2.5 bg-gradient-to-br from-steam-blue to-blue-600 text-white rounded-xl text-sm font-semibold transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 disabled:opacity-50"
              >
                {submittingRating ? '提交中...' : '提交评分'}
              </button>
            </div>

            {/* Tab切换：评论区 / 讨论区 */}
            <div className="flex flex-wrap gap-3 mb-2">
              <button
                onClick={() => setActiveTab('comments')}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all border ${
                  activeTab === 'comments'
                    ? 'bg-gradient-to-br from-steam-blue to-blue-600 text-white border-transparent shadow-sm'
                    : 'bg-white/30 text-steam-text-secondary border-white/20 hover:text-steam-text hover:border-steam-blue/50'
                }`}
              >
                💬 游戏评论 ({reviewTotal})
              </button>
              <button
                onClick={() => setActiveTab('posts')}
                className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all border ${
                  activeTab === 'posts'
                    ? 'bg-gradient-to-br from-steam-blue to-blue-600 text-white border-transparent shadow-sm'
                    : 'bg-white/30 text-steam-text-secondary border-white/20 hover:text-steam-text hover:border-steam-blue/50'
                }`}
              >
                📝 游戏讨论 ({postTotal})
              </button>
            </div>

            {/* 评论/讨论区内容 */}
            {activeTab === 'comments' ? (
              <div className="p-6 rounded-2xl bg-white/40 backdrop-blur-xl border border-white/30 shadow-card">
                {/* 发表评论 */}
                <div className="mb-5 pb-5 border-b border-black/5">
                  <textarea
                    value={commentText}
                    onChange={e => setCommentText(e.target.value)}
                    placeholder="分享你对这款游戏的看法..."
                    rows={3}
                    className="w-full py-3 px-4 mb-3 border border-white/30 rounded-xl bg-white/30 backdrop-blur-md text-steam-text text-sm outline-none transition-all resize-none focus:border-steam-blue focus:bg-white/50"
                  />
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-steam-text-muted">评分：</span>
                      {renderStars(commentRating, true, setCommentRating)}
                    </div>
                    <button
                      onClick={handleSubmitReview}
                      className="px-5 py-2 bg-gradient-to-br from-steam-blue to-blue-600 text-white rounded-xl text-sm font-semibold transition-all hover:-translate-y-0.5 hover:shadow-sm"
                    >
                      发表评论
                    </button>
                  </div>
                </div>

                {/* 评论列表 */}
                {reviews.length === 0 ? (
                  <div className="text-center py-10 text-steam-text-muted">暂无评论，快来发表第一条评论吧！</div>
                ) : (
                  <div className="space-y-4">
                    {reviews.map(review => (
                      <div key={review.id} className="p-4 rounded-xl bg-white/30 border border-white/20">
                        <div className="flex items-start gap-3">
                          <img src={review.avatar || '/static/img/avatar/default.jpeg'} alt={review.nickname} className="w-9 h-9 rounded-full object-cover border border-white/20" onError={e => { (e.target as HTMLImageElement).src = '/static/img/avatar/default.jpeg'; }} />
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-sm text-steam-text font-semibold">{review.nickname}</span>
                              {renderStars(review.rating)}
                              <span className="text-xs text-steam-text-muted">{review.created_at}</span>
                            </div>
                            <div className="text-sm text-steam-text-secondary leading-relaxed">{review.comment_text}</div>
                            {(user?.id === review.user_id || userRole === 'admin') && (
                              <button onClick={() => handleDeleteReview(review.id)} className="mt-2 text-xs text-red-500 hover:text-red-600">删除</button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-white/40 backdrop-blur-xl border border-white/30 shadow-card">
                {/* 类型筛选 */}
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <button
                    onClick={() => { setPostCategory(''); loadPosts(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${postCategory === '' ? 'text-steam-blue bg-blue-50 border border-blue-200' : 'text-steam-text-muted hover:text-steam-text'}`}
                  >全部</button>
                  {(['strategy', 'review', 'rant', 'teamup'] as PostCategory[]).map(cat => (
                    <button
                      key={cat}
                      onClick={() => { setPostCategory(cat); loadPosts(1); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${postCategory === cat ? 'text-steam-blue bg-blue-50 border border-blue-200' : 'text-steam-text-muted hover:text-steam-text'}`}
                    >{CategoryLabels[cat]}</button>
                  ))}
                  <button
                    onClick={() => navigate(`/create-post?game_id=${gid}`)}
                    className="ml-auto px-4 py-1.5 bg-gradient-to-br from-steam-blue to-blue-600 text-white rounded-lg text-xs font-semibold transition-all hover:-translate-y-0.5"
                  >发帖</button>
                </div>

                {/* 帖子列表 */}
                {posts.length === 0 ? (
                  <div className="text-center py-10 text-steam-text-muted">暂无讨论，快来发布第一条帖子吧！</div>
                ) : (
                  <div className="space-y-3">
                    {posts.map(post => (
                      <div
                        key={post.id}
                        onClick={() => navigate(`/post/${post.id}`)}
                        className="p-4 rounded-xl bg-white/30 border border-white/20 cursor-pointer transition-all hover:border-steam-blue/30 hover:bg-white/40"
                      >
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${CategoryColors[post.category]}`}>{CategoryLabels[post.category]}</span>
                          <span className="text-sm text-steam-text font-semibold">{post.title}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-steam-text-muted">
                          <span>{post.nickname}</span>
                          <span>👍 {post.like_count}</span>
                          <span>💬 {post.comment_count}</span>
                          <span>👁 {post.view_count}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 右侧：评分分布 */}
          <div className="w-full lg:w-[320px] flex-shrink-0">
            {ratingStats && ratingStats.total_ratings > 0 && (
              <div className="p-5 rounded-2xl bg-white/40 backdrop-blur-xl border border-white/30 shadow-card">
                <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wider">📊 评分分布</div>
                {[
                  { label: '剧情', dist: ratingStats.story_distribution },
                  { label: '画面', dist: ratingStats.graphics_distribution },
                  { label: '玩法', dist: ratingStats.gameplay_distribution },
                  { label: '优化', dist: ratingStats.optimization_distribution },
                ].map(dim => {
                  let dist: Record<string, number> = {};
                  try { dist = JSON.parse(dim.dist || '{}'); } catch {}
                  const total = Object.values(dist).reduce((a, b) => a + b, 0);
                  return (
                    <div key={dim.label} className="mb-4">
                      <div className="text-xs text-steam-text-secondary mb-1.5">{dim.label}</div>
                      {[5, 4, 3, 2, 1].map(star => {
                        const count = dist[String(star)] || 0;
                        const pct = total > 0 ? (count / total * 100) : 0;
                        return (
                          <div key={star} className="flex items-center gap-2 mb-1">
                            <span className="text-[11px] text-steam-text-muted w-6 text-right">{star}★</span>
                            <div className="flex-1 h-2 bg-white/20 rounded-full overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-yellow-400 to-yellow-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-[10px] text-steam-text-muted w-8">{count}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
                <div className="text-xs text-steam-text-muted text-center mt-3">共 {ratingStats.total_ratings} 人评分</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
