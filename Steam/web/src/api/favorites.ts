import { apiFetch, apiFetchFormData } from './client';
import type {
  FavoriteListResponse,
  FavoriteStatsResponse,
  CheckFavoriteResponse,
  RecommendResponse,
} from '../types';

// 添加收藏 - 使用FormData和game_id
export async function addFavorite(gameId: number) {
  const formData = new FormData();
  formData.append('game_id', String(gameId));
  return apiFetchFormData<{ msg: string }>('/api/user/favorite', formData);
}

// 移除收藏（按收藏ID）
export async function removeFavorite(favoriteId: number) {
  return apiFetch<{ msg: string }>(`/api/user/favorite/${favoriteId}`, {
    method: 'DELETE',
  });
}

// 获取收藏列表
export async function getFavoriteList(): Promise<FavoriteListResponse> {
  return apiFetch<FavoriteListResponse>('/api/user/favorite/list');
}

// 获取收藏统计
export async function getFavoriteStats(): Promise<FavoriteStatsResponse> {
  return apiFetch<FavoriteStatsResponse>('/api/user/favorite/stats');
}

// 检查是否已收藏
export async function checkFavorite(gameId: number): Promise<CheckFavoriteResponse> {
  return apiFetch<CheckFavoriteResponse>(`/api/user/favorite/check/${gameId}`);
}

// 获取推荐游戏
export async function getRecommendations(): Promise<RecommendResponse> {
  return apiFetch<RecommendResponse>('/api/user/favorite/recommend');
}
