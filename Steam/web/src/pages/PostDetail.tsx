import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { useAuthContext } from '../hooks/useAuthContext';
import { getPostDetail, deletePost, toggleInteraction, getCommentList, createComment, deleteComment } from '../api/forum';
import type { PostWithUser, CommentWithUser } from '../types';
import { CategoryLabels, CategoryColors } from '../types';
import { getGameCoverUrl, formatNumber } from '../utils/format';

export default function PostDetail() {
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthContext();
  const userRole = user?.role || 'player';
  const pid = Number(postId);

  const [post, setPost] = useState<PostWithUser | null>(null);
  const [loading, setLoading] = useState(true);

  // 评论
  const [comments, setComments] = useState<CommentWithUser[]>([]);
  const [commentTotal, setCommentTotal] = useState(0);
  const [commentPage, setCommentPage] = useState(1);
  const [commentSort, setCommentSort] = useState('latest');
  const [newComment, setNewComment] = useState('');
  const [replyTo, setReplyTo] = useState<CommentWithUser | null>(null);

  const loadPost = useCallback(async () => {
    try {
      const data = await getPostDetail(pid);
      setPost(data.post);
    } catch (e) { console.error(e); }
  }, [pid]);

  const loadComments = useCallback(async (p: number = 1) => {
    try {
      const data = await getCommentList({
        target_type: 'post',
        target_id: pid,
        sort: commentSort,
        page: p,
        page_size: 20,
      });
      setComments(data.comments || []);
      setCommentTotal(data.total || 0);
      setCommentPage(p);
    } catch (e) { console.error(e); }
  }, [pid, commentSort]);

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }
    setLoading(true);
    Promise.all([loadPost(), loadComments(1)]).finally(() => setLoading(false));
  }, [navigate, isAuthenticated, loadPost, loadComments]);

  // 点赞/踩
  const handleInteraction = async (targetType: string, targetId: number, action: 'like' | 'dislike') => {
    try {
      await toggleInteraction({ target_type: targetType, target_id: targetId, action });
      loadPost();
      loadComments(commentPage);
    } catch (e: any) { console.error(e); }
  };

  // 发表评论
  const handleSubmitComment = async () => {
    if (!newComment.trim()) return;
    try {
      await createComment({
        target_type: 'post',
        target_id: pid,
        content: newComment.trim(),
        parent_id: replyTo?.id || 0,
      });
      setNewComment('');
      setReplyTo(null);
      loadComments(1);
      loadPost(); // 刷新评论计数
    } catch (e: any) { alert(e.message || '评论失败'); }
  };

  // 删除帖子
  const handleDeletePost = async () => {
    if (!confirm('确定要删除此帖子吗？')) return;
    try {
      await deletePost(pid);
      navigate('/square');
    } catch (e: any) { alert(e.message || '删除失败'); }
  };

  // 删除评论
  const handleDeleteComment = async (commentId: number) => {
    if (!confirm('确定要删除此评论吗？')) return;
    try {
      await deleteComment(commentId);
      loadComments(commentPage);
      loadPost();
    } catch (e: any) { alert(e.message || '删除失败'); }
  };

  // 时间格式化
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

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-10 h-10 border-2 border-[rgba(59,130,246,0.2)] border-t-steam-blue rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  if (!post) {
    return (
      <Layout>
        <div className="text-center py-20 text-steam-text-muted">帖子不存在</div>
      </Layout>
    );
  }

  // 构建评论树
  const topLevelComments = comments.filter(c => c.parent_id === 0);
  const getReplies = (parentId: number) => comments.filter(c => c.parent_id === parentId);

  return (
    <Layout>
      <div className="max-w-[1100px] mx-auto px-6 pb-14 animate-fade-in-up">
        {/* 帖子详情 */}
        <div className="p-7 rounded-2xl bg-white/40 backdrop-blur-xl border border-white/30 shadow-card mb-6">
          {/* 标题区 */}
          <div className="flex items-center gap-2.5 mb-4">
            {post.is_pinned && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-200">置顶</span>}
            {post.is_hot && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-500 border border-red-200">热门</span>}
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${CategoryColors[post.category] || ''}`}>
              {CategoryLabels[post.category] || post.category}
            </span>
            <h1 className="text-xl text-steam-text font-bold">{post.title}</h1>
          </div>

          {/* 作者信息 */}
          <div className="flex items-center gap-3 mb-5 pb-4 border-b border-steam-border">
            <img src={post.avatar || '/static/img/avatar/default.jpeg'} alt={post.nickname} className="w-10 h-10 rounded-full object-cover border border-white/40" onError={e => { (e.target as HTMLImageElement).src = '/static/img/avatar/default.jpeg'; }} />
            <div>
              <div className="text-sm text-steam-text font-semibold">{post.nickname}</div>
              <div className="text-xs text-steam-text-muted">{formatTime(post.created_at)}</div>
            </div>
            {post.game_name && (
              <button
                onClick={() => navigate(`/game/${post.game_id}`)}
                className="ml-auto flex items-center gap-2 px-3 py-1.5 rounded-lg bg-steam-blue-pal border border-steam-blue/20 text-steam-blue text-xs font-medium hover:bg-steam-blue/10 transition-all"
              >
                <img src={getGameCoverUrl(post.appid)} alt="" className="w-[24px] h-[12px] rounded object-cover" onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                {post.game_name}
              </button>
            )}
          </div>

          {/* 内容 */}
          <div className="text-sm text-steam-text leading-relaxed whitespace-pre-wrap mb-5">{post.content}</div>

          {/* 图片展示 */}
          {post.images && (() => {
            const imgs = post.images.split(',').filter(Boolean);
            if (imgs.length === 0) return null;
            return (
              <div className="mb-5">
                <div className={`grid gap-2 ${imgs.length === 1 ? 'grid-cols-1 max-w-[500px]' : imgs.length <= 4 ? 'grid-cols-2 max-w-[600px]' : 'grid-cols-3 max-w-[700px]'}`}>
                  {imgs.map((src, i) => (
                    <a key={i} href={src} target="_blank" rel="noopener noreferrer" className="block rounded-lg overflow-hidden border border-white/30 hover:border-steam-blue transition-all group">
                      <img
                        src={src}
                        alt={`图片${i + 1}`}
                        className="w-full object-cover group-hover:scale-105 transition-transform duration-200"
                        style={{ maxHeight: imgs.length === 1 ? '400px' : '250px' }}
                        onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    </a>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* 视频展示 */}
          {post.videos && (() => {
            const vids = post.videos.split(',').filter(Boolean);
            if (vids.length === 0) return null;
            return (
              <div className="mb-5 space-y-3">
                {vids.map((src, i) => (
                  <div key={i} className="rounded-lg overflow-hidden border border-white/30 max-w-[700px]">
                    <video
                      src={src}
                      controls
                      preload="metadata"
                      className="w-full max-h-[450px] object-contain bg-black"
                    />
                  </div>
                ))}
              </div>
            );
          })()}

          {/* 标签 */}
          {post.tags && (
            <div className="flex gap-2 mb-4">
              {post.tags.split(',').filter(Boolean).map((tag, i) => (
                <span key={i} className="px-2.5 py-1 rounded-md text-xs bg-purple-50 text-purple-600 border border-purple-200">#{tag.trim()}</span>
              ))}
            </div>
          )}

          {/* 互动栏 */}
          <div className="flex items-center gap-5 pt-4 border-t border-steam-border">
            <button
              onClick={() => handleInteraction('post', post.id, 'like')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all ${
                post.user_liked
                  ? 'text-steam-blue bg-steam-blue-pal border border-steam-blue/30'
                  : 'text-steam-text-muted hover:text-steam-blue hover:bg-steam-blue-pal'
              }`}
            >
              👍 {post.like_count}
            </button>
            <button
              onClick={() => handleInteraction('post', post.id, 'dislike')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all ${
                post.user_disliked
                  ? 'text-steam-red bg-steam-red/10 border border-steam-red/30'
                  : 'text-steam-text-muted hover:text-steam-red hover:bg-steam-red/5'
              }`}
            >
              👎 {post.dislike_count}
            </button>
            <span className="text-steam-text-muted text-sm">💬 {post.comment_count}</span>
            <span className="text-steam-text-muted text-sm">👁 {post.view_count}</span>
            {(user?.id === post.user_id || userRole === 'admin') && (
              <button onClick={handleDeletePost} className="ml-auto text-sm text-steam-red hover:text-red-500 transition-colors">删除帖子</button>
            )}
          </div>
        </div>

        {/* 评论区 */}
        <div className="p-7 rounded-2xl bg-white/40 backdrop-blur-xl border border-white/30 shadow-card">
          <div className="flex items-center justify-between mb-5 pb-3 border-b border-steam-border">
            <div className="text-lg text-steam-text font-bold tracking-wider">💬 评论 <span className="text-sm font-normal text-steam-text-muted ml-2">共 {commentTotal} 条</span></div>
            <div className="flex gap-2">
              {['latest', 'likes'].map(s => (
                <button
                  key={s}
                  onClick={() => { setCommentSort(s); }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    commentSort === s ? 'text-steam-blue bg-steam-blue-pal border border-steam-blue/30' : 'text-steam-text-muted hover:text-steam-text'
                  }`}
                >
                  {s === 'latest' ? '最新' : '点赞'}
                </button>
              ))}
            </div>
          </div>

          {/* 发表评论 */}
          <div className="mb-6 pb-5 border-b border-steam-border">
            {replyTo && (
              <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-lg bg-steam-blue-pal border border-steam-blue/20">
                <span className="text-xs text-steam-text-muted">回复 @{replyTo.nickname}：</span>
                <button onClick={() => setReplyTo(null)} className="text-xs text-steam-red hover:text-red-500 ml-auto">取消</button>
              </div>
            )}
            <div className="flex gap-3">
              <textarea
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                placeholder={replyTo ? `回复 @${replyTo.nickname}...` : '发表你的看法...'}
                rows={3}
                className="flex-1 py-3 px-4 border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all resize-none focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
              />
              <button
                onClick={handleSubmitComment}
                disabled={!newComment.trim()}
                className="px-6 py-3 bg-gradient-to-br from-steam-blue to-blue-500 text-white rounded-lg text-sm font-semibold transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed self-end"
              >
                发送
              </button>
            </div>
          </div>

          {/* 评论列表 */}
          {comments.length === 0 ? (
            <div className="text-center py-10 text-steam-text-muted">暂无评论，快来发表第一条评论吧！</div>
          ) : (
            <div className="space-y-4">
              {topLevelComments.map(comment => (
                <div key={comment.id}>
                  <CommentItem
                    comment={comment}
                    userId={user?.id || 0}
                    userRole={userRole}
                    onLike={handleInteraction}
                    onReply={setReplyTo}
                    onDelete={handleDeleteComment}
                    formatTime={formatTime}
                  />
                  {/* 子评论 */}
                  {getReplies(comment.id).map(reply => (
                    <div key={reply.id} className="ml-12 mt-3">
                      <CommentItem
                        comment={reply}
                        userId={user?.id || 0}
                        userRole={userRole}
                        onLike={handleInteraction}
                        onReply={setReplyTo}
                        onDelete={handleDeleteComment}
                        formatTime={formatTime}
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

// 评论组件
function CommentItem({ comment, userId, userRole, onLike, onReply, onDelete, formatTime }: {
  comment: CommentWithUser;
  userId: number;
  userRole: string;
  onLike: (targetType: string, targetId: number, action: 'like' | 'dislike') => void;
  onReply: (comment: CommentWithUser) => void;
  onDelete: (id: number) => void;
  formatTime: (time: string) => string;
}) {
  return (
    <div className="p-4 rounded-xl bg-white/30 border border-white/30">
      <div className="flex items-start gap-3">
        <img src={comment.avatar || '/static/img/avatar/default.jpeg'} alt={comment.nickname} className="w-9 h-9 rounded-full object-cover border border-white/40" onError={e => { (e.target as HTMLImageElement).src = '/static/img/avatar/default.jpeg'; }} />
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm text-steam-text font-semibold">{comment.nickname}</span>
            <span className="text-xs text-steam-text-muted">{formatTime(comment.created_at)}</span>
          </div>
          <div className="text-sm text-steam-text leading-relaxed">{comment.content}</div>
          <div className="flex items-center gap-4 mt-2">
            <button
              onClick={() => onLike('comment', comment.id, 'like')}
              className={`text-xs transition-all ${comment.user_liked ? 'text-steam-blue font-semibold' : 'text-steam-text-muted hover:text-steam-blue'}`}
            >👍 {comment.like_count}</button>
            <button
              onClick={() => onLike('comment', comment.id, 'dislike')}
              className={`text-xs transition-all ${comment.user_disliked ? 'text-steam-red font-semibold' : 'text-steam-text-muted hover:text-steam-red'}`}
            >👎 {comment.dislike_count}</button>
            <button
              onClick={() => onReply(comment)}
              className="text-xs text-steam-text-muted hover:text-steam-blue transition-all"
            >回复</button>
            {(userId === comment.user_id || userRole === 'admin') && (
              <button onClick={() => onDelete(comment.id)} className="text-xs text-steam-red hover:text-red-500 transition-all">删除</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
