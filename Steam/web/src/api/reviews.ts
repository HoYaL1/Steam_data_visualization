import { apiFetch, apiFetchFormData } from './client';
import type { ReviewListResponse, GameReviewStatsResponse, CreateReviewResponse } from '../types';

// 创建或更新评论
export async function createReview(gameId: number, rating: number, commentText: string): Promise<CreateReviewResponse> {
  const formData = new FormData();
  formData.append('game_id', String(gameId));
  formData.append('rating', String(rating));
  formData.append('comment_text', commentText);
  return apiFetchFormData<CreateReviewResponse>('/api/reviews', formData);
}

// 删除评论
export async function deleteReview(reviewId: number) {
  return apiFetch<{ msg: string }>(`/api/reviews/${reviewId}`, {
    method: 'DELETE',
  });
}

// 获取评论列表（支持按游戏筛选和分页）
export async function getReviewList(params?: {
  game_id?: number;
  page?: number;
  page_size?: number;
}): Promise<ReviewListResponse> {
  const searchParams = new URLSearchParams();
  if (params?.game_id) searchParams.set('game_id', String(params.game_id));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.page_size) searchParams.set('page_size', String(params.page_size));
  const query = searchParams.toString();
  return apiFetch<ReviewListResponse>(`/api/reviews${query ? '?' + query : ''}`);
}

// 获取游戏评论统计
export async function getGameReviewStats(gameId: number): Promise<GameReviewStatsResponse> {
  return apiFetch<GameReviewStatsResponse>(`/api/reviews/game/${gameId}/stats`);
}

// 获取当前用户对某游戏的评论
export async function getUserReviewForGame(gameId: number) {
  return apiFetch<{ review: any | null }>(`/api/reviews/game/${gameId}/my`);
}
