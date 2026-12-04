import { apiFetch, apiFetchFormData } from './client';
import type {
  PostListResponse, PostDetailResponse, CommentListResponse,
  GameRatingStatsResponse, UserRatingResponse, InteractionResponse,
} from '../types';

// ===== 帖子 =====

// 创建帖子
export async function createPost(params: {
  title: string;
  content: string;
  category: string;
  game_id?: number;
  tags?: string;
  imageFiles?: File[];
  videoFiles?: File[];
}): Promise<{ msg: string; post: any }> {
  const formData = new FormData();
  formData.append('title', params.title);
  formData.append('content', params.content);
  formData.append('category', params.category);
  if (params.game_id) formData.append('game_id', String(params.game_id));
  if (params.tags) formData.append('tags', params.tags);
  // 追加图片文件
  if (params.imageFiles) {
    params.imageFiles.forEach(file => {
      formData.append('images', file);
    });
  }
  // 追加视频文件
  if (params.videoFiles) {
    params.videoFiles.forEach(file => {
      formData.append('videos', file);
    });
  }
  return apiFetchFormData('/api/forum/posts', formData);
}

// 更新帖子
export async function updatePost(postId: number, params: {
  title?: string;
  content?: string;
  category?: string;
  tags?: string;
  imageFiles?: File[];
  videoFiles?: File[];
  existing_images?: string;
  existing_videos?: string;
}): Promise<{ msg: string }> {
  const formData = new FormData();
  if (params.title) formData.append('title', params.title);
  if (params.content) formData.append('content', params.content);
  if (params.category) formData.append('category', params.category);
  if (params.tags) formData.append('tags', params.tags);
  // 追加新图片文件
  if (params.imageFiles) {
    params.imageFiles.forEach(file => {
      formData.append('images', file);
    });
  }
  // 追加新视频文件
  if (params.videoFiles) {
    params.videoFiles.forEach(file => {
      formData.append('videos', file);
    });
  }
  // 保留已有媒体URL
  if (params.existing_images) formData.append('existing_images', params.existing_images);
  if (params.existing_videos) formData.append('existing_videos', params.existing_videos);
  return apiFetchFormData(`/api/forum/posts/${postId}`, formData, 'PUT');
}

// 删除帖子
export async function deletePost(postId: number) {
  return apiFetch<{ msg: string }>(`/api/forum/posts/${postId}`, { method: 'DELETE' });
}

// 获取帖子列表
export async function getPostList(params?: {
  game_id?: number;
  category?: string;
  sort?: string;
  page?: number;
  page_size?: number;
}): Promise<PostListResponse> {
  const searchParams = new URLSearchParams();
  if (params?.game_id) searchParams.set('game_id', String(params.game_id));
  if (params?.category) searchParams.set('category', params.category);
  if (params?.sort) searchParams.set('sort', params.sort);
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.page_size) searchParams.set('page_size', String(params.page_size));
  const query = searchParams.toString();
  return apiFetch<PostListResponse>(`/api/forum/posts${query ? '?' + query : ''}`);
}

// 获取帖子详情
export async function getPostDetail(postId: number): Promise<PostDetailResponse> {
  return apiFetch<PostDetailResponse>(`/api/forum/posts/${postId}`);
}

// ===== 评论 =====

// 创建评论
export async function createComment(params: {
  target_type: string;
  target_id: number;
  content: string;
  parent_id?: number;
}): Promise<{ msg: string; comment: any }> {
  const formData = new FormData();
  formData.append('target_type', params.target_type);
  formData.append('target_id', String(params.target_id));
  formData.append('content', params.content);
  if (params.parent_id) formData.append('parent_id', String(params.parent_id));
  return apiFetchFormData('/api/forum/comments', formData);
}

// 删除评论
export async function deleteComment(commentId: number) {
  return apiFetch<{ msg: string }>(`/api/forum/comments/${commentId}`, { method: 'DELETE' });
}

// 获取评论列表
export async function getCommentList(params: {
  target_type: string;
  target_id: number;
  sort?: string;
  page?: number;
  page_size?: number;
}): Promise<CommentListResponse> {
  const searchParams = new URLSearchParams();
  searchParams.set('target_type', params.target_type);
  searchParams.set('target_id', String(params.target_id));
  if (params.sort) searchParams.set('sort', params.sort);
  if (params.page) searchParams.set('page', String(params.page));
  if (params.page_size) searchParams.set('page_size', String(params.page_size));
  return apiFetch<CommentListResponse>(`/api/forum/comments?${searchParams.toString()}`);
}

// ===== 多维评分 =====

// 创建/更新多维评分
export async function createRating(params: {
  game_id: number;
  story_rating: number;
  graphics_rating: number;
  gameplay_rating: number;
  optimization_rating: number;
}): Promise<{ msg: string; rating: any }> {
  const formData = new FormData();
  formData.append('game_id', String(params.game_id));
  formData.append('story_rating', String(params.story_rating));
  formData.append('graphics_rating', String(params.graphics_rating));
  formData.append('gameplay_rating', String(params.gameplay_rating));
  formData.append('optimization_rating', String(params.optimization_rating));
  return apiFetchFormData('/api/forum/ratings', formData);
}

// 获取游戏多维评分统计
export async function getGameRatingStats(gameId: number): Promise<GameRatingStatsResponse> {
  return apiFetch<GameRatingStatsResponse>(`/api/forum/ratings/game/${gameId}/stats`);
}

// 获取当前用户对某游戏的评分
export async function getUserRatingForGame(gameId: number): Promise<UserRatingResponse> {
  return apiFetch<UserRatingResponse>(`/api/forum/ratings/game/${gameId}/my`);
}

// ===== 互动 =====

// 切换互动（点赞/踩/举报）
export async function toggleInteraction(params: {
  target_type: string;
  target_id: number;
  action: 'like' | 'dislike' | 'report';
}): Promise<InteractionResponse> {
  const formData = new FormData();
  formData.append('target_type', params.target_type);
  formData.append('target_id', String(params.target_id));
  formData.append('action', params.action);
  return apiFetchFormData('/api/forum/interactions', formData);
}

// ===== 侧边栏 =====

// 获取热门游戏榜单
export async function getHotGames(limit: number = 10): Promise<{ games: any[] }> {
  return apiFetch<{ games: any[] }>(`/api/forum/hot-games?limit=${limit}`);
}

// 获取活跃用户排行
export async function getActiveUsers(limit: number = 10): Promise<{ users: any[] }> {
  return apiFetch<{ users: any[] }>(`/api/forum/active-users?limit=${limit}`);
}

// 获取最新评论动态
export async function getRecentComments(limit: number = 10): Promise<{ comments: any[] }> {
  return apiFetch<{ comments: any[] }>(`/api/forum/recent-comments?limit=${limit}`);
}

// ===== 游戏详情 =====

// 获取游戏详情页完整信息
export async function getGameDetail(gameId: number): Promise<{ detail: any }> {
  return apiFetch<{ detail: any }>(`/api/forum/game/${gameId}/detail`);
}
