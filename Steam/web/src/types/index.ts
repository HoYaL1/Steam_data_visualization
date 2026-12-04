// ===== 用户相关类型 =====
export type UserRole = 'player' | 'developer' | 'admin';

export interface User {
  id: number;
  name: string;
  nickname: string;
  avatar: string;
  role: UserRole;
  created_at: string;
}

export interface LoginRequest {
  name: string;
  pass: string;
}

export interface LoginResponse {
  msg: string;
  token: string;
  user: User;
}

export interface RegisterRequest {
  name: string;
  pass: string;
  nickname: string;
  role?: UserRole;
  avatar_file?: File;
}

export interface RegisterResponse {
  msg: string;
  user_id: number;
  avatar: string;
}

export interface ModifyPasswordRequest {
  currentPass: string;
  newPass: string;
}

// ===== 游戏相关类型 =====
export interface Game {
  id: number;
  appid: number;
  name: string;
  price: number;
  is_free: number;
  recommendations: number;
  release_year: number;
  cover_url: string;
}

export interface TopGame extends Game {}

export interface SearchGame {
  id: number;
  appid: number;
  name: string;
  price: number;
  is_free: number;
  recommendations: number;
  release_year: number;
}

export interface SearchResponse {
  list: SearchGame[];
  total: number;
  page: number;
  page_size: number;
}

// ===== 收藏相关类型 =====
export interface Favorite {
  fav_id: number;
  game_id: number;
  game_name: string;
  appid: number;
  price: number;
  is_free: number;
  recommendations: number;
  release_year: number;
}

export interface FavoriteStats {
  total_count: number;
  avg_price: number;
  avg_recommendations: number;
  free_ratio: number;
}

export interface CheckFavoriteResponse {
  is_favorited: boolean;
}

export interface RecommendedGame {
  id: number;
  appid: number;
  name: string;
  price: number;
  is_free: number;
  recommendations: number;
  release_year: number;
  reason: string;
}

// ===== 仪表板/可视化相关类型 =====
export interface AnnualTrend {
  year: number;
  total_games: number;
  avg_recommendations: number;
  free_games: number;
  paid_games: number;
  avg_price: number;
}

export interface MonthlyStat {
  year: number;
  month: number;
  count: number;
}

export interface GenreCluster {
  cluster_name: string;
  representative_game: string;
  img_path: string;
  top1_genre: string;
  top1_ratio: number;
  top2_genre: string;
  top2_ratio: number;
  top3_genre: string;
  top3_ratio: number;
}

export interface GenreOverview {
  genre: string;
  genre_count: number;
}

export interface GenreAnnualTrend {
  genre: string;
  year: number;
  game_count: number;
}

export interface GenreStats {
  genre: string;
  avg_recommendations: number;
  avg_price: number;
}

export interface GenreCombination {
  source: string;
  target: string;
  value: number;
}

// ===== 趋势预测相关类型 =====
export interface PredictionResult {
  id: number;
  model_name: string;
  target_metric: string;
  genre: string | null;
  predict_year: number;
  predicted_value: number;
  lower_bound: number | null;
  upper_bound: number | null;
  confidence: number | null;
  is_history: number;
}

export interface PredictionModelMetric {
  id: number;
  model_name: string;
  target_metric: string;
  genre: string | null;
  mape: number | null;
  rmse: number | null;
  mae: number | null;
  r2_score: number | null;
  train_range: string | null;
  test_range: string | null;
}

export interface MarketInsight {
  metric: string;
  genre: string;
  description: string;
  trend: 'up' | 'down' | 'stable';
  confidence: number;
  current_val: number;
  predicted_val: number;
  change_pct: number;
}

// ===== API通用响应类型 =====
export interface ApiResponse<T> {
  list?: T[];
  error?: string;
  msg?: string;
}

export interface FavoriteListResponse {
  favorites: Favorite[];
  total?: number;
}

export interface FavoriteStatsResponse {
  stats: FavoriteStats;
}

export interface RecommendResponse {
  recommendations: RecommendedGame[];
  message?: string;
}

// ===== AI游戏开发顾问类型 =====
export interface AdvisorRequest {
  game_name?: string;
  primary_genre: string;
  sub_genres?: string;
  target_price?: number;
  is_free?: number;
  plan_year: number;
  plan_month?: number;
  dev_scale?: string;
}

export interface AdvisorReport {
  primary_genre: string;
  sub_genres: string;
  target_price: number;
  is_free: number;
  plan_year: number;
  plan_month: number;
  dev_scale: string;
  success_score: number;
  success_level: string;
  matched_cluster: string;
  success_detail: string;
  price_advice: PriceAdvice;
  genre_advice: GenreAdvice;
  timing_advice: TimingAdvice;
  competitor_advice: CompetitorAdvice;
  risk_advice: RiskAdvice;
  roi_advice: RoiAdvice;
  summary: string;
}

export interface PriceAdvice {
  recommended_min: number;
  recommended_max: number;
  optimal_price: number;
  same_genre_avg: number;
  same_genre_median: number;
  price_heatmap: PriceHeatmapItem[];
  detail: string;
}

export interface PriceHeatmapItem {
  price_bucket: string;
  avg_rec: number;
  game_count: number;
}

export interface GenreComboItem {
  combo: string;
  avg_rec: number;
  game_count: number;
  recent_count: number;
  is_blue_ocean: boolean;
  saturation: number;
}

export interface GenreAdvice {
  top_combos: GenreComboItem[];
  blue_ocean: GenreComboItem[];
  red_ocean: GenreComboItem[];
  detail: string;
}

export interface MonthScore {
  month: number;
  game_count: number;
  same_genre_count: number;
  avg_rec: number;
  competition_idx: number;
  score: number;
}

export interface TimingAdvice {
  best_months: MonthScore[];
  all_months: MonthScore[];
  detail: string;
}

export interface CompetitorGame {
  appid: number;
  name: string;
  price: number;
  recommendations: number;
  release_year: number;
  cluster_id: number;
  distance: number;
}

export interface CompetitorAdvice {
  top_competitors: CompetitorGame[];
  market_density: number;
  market_position: string;
  detail: string;
}

export interface RiskItem {
  name: string;
  score: number;
  level: string;
  description: string;
}

export interface RiskAdvice {
  items: RiskItem[];
  total_risk: number;
  risk_level: string;
  detail: string;
}

export interface RoiAdvice {
  conservative_rec: number;
  base_rec: number;
  optimistic_rec: number;
  conservative_rev: number;
  base_rev: number;
  optimistic_rev: number;
  payback_months: number;
  detail: string;
}

export interface AdvisorGenreOption {
  id: number;
  name: string;
}

export interface AdvisorAnalyzeResponse {
  report: AdvisorReport;
}

// ===== 论坛评论相关类型 =====
export interface ReviewWithUser {
  id: number;
  game_id: number;
  user_id: number;
  rating: number;
  comment_text: string;
  created_at: string;
  updated_at: string;
  nickname: string;
  avatar: string;
  game_name: string;
  appid: number;
}

export interface GameReviewStats {
  game_id: number;
  game_name: string;
  appid: number;
  review_count: number;
  avg_rating: number;
}

export interface ReviewListResponse {
  reviews: ReviewWithUser[];
  total: number;
  page: number;
  page_size: number;
}

export interface GameReviewStatsResponse {
  stats: GameReviewStats;
}

export interface CreateReviewResponse {
  msg: string;
  review: {
    id: number;
    game_id: number;
    user_id: number;
    rating: number;
    comment_text: string;
    created_at: string;
    updated_at: string;
  };
}

// ===== 管理员相关类型 =====
export interface AdminUserInfo {
  id: number;
  name: string;
  nickname: string;
  avatar: string;
  role: UserRole;
  created_at: string;
}

export interface AdminUserListResponse {
  users: AdminUserInfo[];
}

export interface AdminUpdateRoleResponse {
  msg: string;
}

// ===== 论坛帖子相关类型 =====
export type PostCategory = 'strategy' | 'review' | 'rant' | 'teamup';

export const CategoryLabels: Record<PostCategory, string> = {
  strategy: '游戏攻略',
  review: '游戏评测',
  rant: '游戏吐槽',
  teamup: '游戏组队',
};

export const CategoryColors: Record<PostCategory, string> = {
  strategy: 'bg-blue-50 text-blue-600 border-blue-200',
  review: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  rant: 'bg-red-50 text-red-500 border-red-200',
  teamup: 'bg-purple-50 text-purple-600 border-purple-200',
};

export interface PostWithUser {
  id: number;
  game_id: number | null;
  user_id: number;
  title: string;
  content: string;
  category: PostCategory;
  tags: string;
  images: string;
  videos: string;
  view_count: number;
  like_count: number;
  dislike_count: number;
  comment_count: number;
  is_pinned: boolean;
  is_hot: boolean;
  created_at: string;
  updated_at: string;
  nickname: string;
  avatar: string;
  game_name: string;
  appid: number;
  user_liked: boolean;
  user_disliked: boolean;
}

export interface PostListResponse {
  posts: PostWithUser[];
  total: number;
  page: number;
  page_size: number;
}

export interface PostDetailResponse {
  post: PostWithUser;
}

// ===== 论坛评论相关类型 =====
export interface CommentWithUser {
  id: number;
  target_type: 'post' | 'review';
  target_id: number;
  user_id: number;
  content: string;
  parent_id: number;
  like_count: number;
  dislike_count: number;
  report_count: number;
  created_at: string;
  nickname: string;
  avatar: string;
  user_liked: boolean;
  user_disliked: boolean;
}

export interface CommentListResponse {
  comments: CommentWithUser[];
  total: number;
  page: number;
  page_size: number;
}

// ===== 游戏多维评分相关类型 =====
export interface GameRating {
  id: number;
  game_id: number;
  user_id: number;
  story_rating: number;
  graphics_rating: number;
  gameplay_rating: number;
  optimization_rating: number;
  created_at: string;
  updated_at: string;
}

export interface GameRatingStats {
  game_id: number;
  total_ratings: number;
  avg_story: number;
  avg_graphics: number;
  avg_gameplay: number;
  avg_optimization: number;
  avg_overall: number;
  story_distribution: string;
  graphics_distribution: string;
  gameplay_distribution: string;
  optimization_distribution: string;
}

export interface GameRatingStatsResponse {
  stats: GameRatingStats;
}

export interface UserRatingResponse {
  rating: GameRating | null;
}

// ===== 互动相关类型 =====
export interface InteractionResponse {
  msg: string;
  result: 'created' | 'cancelled';
}

// ===== 侧边栏相关类型 =====
export interface HotGame {
  id: number;
  appid: number;
  name: string;
  price: number;
  is_free: number;
  recommendations: number;
  release_year: number;
  review_count: number;
  avg_rating: number;
}

export interface ActiveUser {
  id: number;
  nickname: string;
  avatar: string;
  post_count: number;
  comment_count: number;
}

// ===== 游戏详情页类型 =====
export interface GameDetailInfo {
  id: number;
  appid: number;
  name: string;
  release_year: number;
  release_date: string;
  price: number;
  recommendations: number;
  is_free: number;
  review_count: number;
  avg_rating: number;
  rating_stats?: GameRatingStats;
}

export interface GameDetailResponse {
  detail: GameDetailInfo;
}
