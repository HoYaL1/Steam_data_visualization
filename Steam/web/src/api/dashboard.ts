import { apiFetch } from './client';
import type {
  TopGame,
  AnnualTrend,
  MonthlyStat,
  GenreCluster,
  GenreOverview,
  GenreAnnualTrend,
  GenreStats,
  GenreCombination,
  ApiResponse,
} from '../types';

// Top 10 推荐游戏
export async function getTop10Games(): Promise<TopGame[]> {
  const data = await apiFetch<ApiResponse<TopGame>>('/api/dashboard/top10');
  return data.list || [];
}

// 市场年度趋势
export async function getMarketTrends(): Promise<AnnualTrend[]> {
  const data = await apiFetch<ApiResponse<AnnualTrend>>('/api/dashboard/market-trends');
  return data.list || [];
}

// 月度统计
export async function getMonthlyStats(): Promise<MonthlyStat[]> {
  const data = await apiFetch<ApiResponse<MonthlyStat>>('/api/dashboard/monthly-stats');
  return data.list || [];
}

// 游戏类型聚类
export async function getGenreCluster(): Promise<GenreCluster[]> {
  const data = await apiFetch<ApiResponse<GenreCluster>>('/api/dashboard/genre-cluster');
  return data.list || [];
}

// 游戏类型概览
export async function getGenreOverview(): Promise<GenreOverview[]> {
  const data = await apiFetch<ApiResponse<GenreOverview>>('/api/dashboard/genre-overview');
  return data.list || [];
}

// 类型年度趋势
export async function getGenreAnnualTrends(): Promise<GenreAnnualTrend[]> {
  const data = await apiFetch<ApiResponse<GenreAnnualTrend>>('/api/dashboard/genre-annual-trends');
  return data.list || [];
}

// 类型统计数据
export async function getGenreStats(): Promise<GenreStats[]> {
  const data = await apiFetch<ApiResponse<GenreStats>>('/api/dashboard/genre-stats');
  return data.list || [];
}

// 类型组合
export async function getGenreCombinations(): Promise<GenreCombination[]> {
  const data = await apiFetch<ApiResponse<GenreCombination>>('/api/dashboard/genre-combinations');
  return data.list || [];
}
