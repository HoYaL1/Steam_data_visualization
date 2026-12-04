import { apiFetch, apiFetchFormData } from './client';
import type { SearchResponse } from '../types';

// 搜索游戏
export async function searchGames(
  name: string,
  page: number = 1,
  pageSize: number = 10
): Promise<SearchResponse> {
  return apiFetch<SearchResponse>(
    `/api/games/search?name=${encodeURIComponent(name)}&page=${page}&page_size=${pageSize}`
  );
}
