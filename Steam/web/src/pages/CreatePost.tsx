import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { useAuthContext } from '../hooks/useAuthContext';
import { createPost } from '../api/forum';
import { searchGames } from '../api/games';
import type { SearchGame, PostCategory } from '../types';
import { CategoryLabels, CategoryColors } from '../types';
import { getGameCoverUrl, formatPrice, formatNumber } from '../utils/format';

const DEBOUNCE_DELAY = 400;
const MAX_IMAGES = 9;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB

const categories: PostCategory[] = ['strategy', 'review', 'rant', 'teamup'];

export default function CreatePost() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuthContext();

  // 表单状态
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<PostCategory>('strategy');
  const [tags, setTags] = useState('');
  const [selectedGame, setSelectedGame] = useState<SearchGame | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 图片上传状态
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // 视频上传状态
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string>('');
  const videoInputRef = useRef<HTMLInputElement>(null);

  // 游戏搜索
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState<SearchGame[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 从URL参数获取game_id
  useEffect(() => {
    const gid = searchParams.get('game_id');
    if (gid) {
      // 搜索该游戏并自动选中
      searchGames(gid, 1, 1).then(data => {
        if (data.list && data.list.length > 0) {
          const game = data.list[0];
          setSelectedGame(game);
          setSearchKeyword(game.name);
        }
      }).catch(() => {});
    }
  }, [searchParams]);

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }
  }, [navigate, isAuthenticated]);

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

  const handleSelectGame = (game: SearchGame) => {
    setSelectedGame(game);
    setSearchKeyword(game.name);
    setSearchResults([]);
  };

  // 图片选择处理
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const newFiles: File[] = [];
    const newPreviews: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (imageFiles.length + newFiles.length >= MAX_IMAGES) break;
      if (file.size > MAX_IMAGE_SIZE) {
        alert(`图片 ${file.name} 超过5MB大小限制`);
        continue;
      }
      if (!file.type.startsWith('image/')) {
        alert(`文件 ${file.name} 不是图片格式`);
        continue;
      }
      newFiles.push(file);
      newPreviews.push(URL.createObjectURL(file));
    }
    setImageFiles(prev => [...prev, ...newFiles].slice(0, MAX_IMAGES));
    setImagePreviews(prev => [...prev, ...newPreviews].slice(0, MAX_IMAGES));
    // 重置input以允许重复选择同一文件
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  // 移除已选图片
  const handleRemoveImage = (index: number) => {
    setImageFiles(prev => prev.filter((_, i) => i !== index));
    const removed = imagePreviews[index];
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
    if (removed) URL.revokeObjectURL(removed);
  };

  // 视频选择处理
  const handleVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_VIDEO_SIZE) {
      alert('视频文件不能超过100MB');
      return;
    }
    if (!file.type.startsWith('video/')) {
      alert('请选择视频文件');
      return;
    }
    // 清除旧视频预览
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  // 移除已选视频
  const handleRemoveVideo = () => {
    if (videoPreview) URL.revokeObjectURL(videoPreview);
    setVideoFile(null);
    setVideoPreview('');
  };

  const handleSubmit = async () => {
    if (!title.trim()) { alert('请输入标题'); return; }
    if (!content.trim()) { alert('请输入内容'); return; }
    setSubmitting(true);
    try {
      await createPost({
        title: title.trim(),
        content: content.trim(),
        category,
        game_id: selectedGame?.id,
        tags: tags.trim(),
        imageFiles: imageFiles.length > 0 ? imageFiles : undefined,
        videoFiles: videoFile ? [videoFile] : undefined,
      });
      alert('发帖成功！');
      navigate('/square');
    } catch (e: any) { alert(e.message || '发帖失败'); }
    finally { setSubmitting(false); }
  };

  return (
    <Layout>
      <div className="max-w-[900px] mx-auto px-6 pb-14 animate-fade-in-up">
        <div className="p-7 rounded-2xl bg-white/40 backdrop-blur-xl border border-white/30 shadow-card">
          <h2 className="text-xl text-steam-text font-bold mb-6 pb-4 border-b border-steam-border tracking-wider">✍️ 发布帖子</h2>

          {/* 帖子类型 */}
          <div className="mb-5">
            <label className="block text-steam-text-muted text-[13px] mb-2.5 tracking-[2px] font-medium">帖子类型</label>
            <div className="flex gap-3">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-all border ${
                    category === cat
                      ? `${CategoryColors[cat]} shadow-sm`
                      : 'bg-white/50 text-steam-text-muted border-white/40 hover:text-steam-text hover:border-steam-blue'
                  }`}
                >
                  {CategoryLabels[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* 关联游戏（可选） */}
          <div className="mb-5 relative">
            <label className="block text-steam-text-muted text-[13px] mb-2.5 tracking-[2px] font-medium">关联游戏（可选）</label>
            <input
              type="text"
              value={searchKeyword}
              onChange={e => handleSearchInput(e.target.value)}
              placeholder="搜索并选择关联游戏..."
              className="w-full py-3 px-[18px] border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
            />
            {searching && (
              <div className="absolute right-3 top-[38px] flex items-center gap-2 text-steam-blue text-xs pointer-events-none">
                <div className="w-4 h-4 border-2 border-[rgba(59,130,246,0.2)] border-t-steam-blue rounded-full animate-spin" />
              </div>
            )}
            {searchResults.length > 0 && searchKeyword.trim() && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white/95 backdrop-blur-xl rounded-xl border border-white/40 shadow-lg overflow-hidden z-50 max-h-[250px] overflow-y-auto">
                {searchResults.map(g => (
                  <div key={g.id} onClick={() => handleSelectGame(g)} className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-all hover:bg-steam-blue-pal border-b border-white/30 last:border-b-0">
                    <img src={getGameCoverUrl(g.appid)} alt={g.name} className="w-[60px] h-[30px] rounded-md object-cover bg-white/30 flex-shrink-0" onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="60" height="30"><rect fill="%23e2e8f0" width="60" height="30"/></svg>'; }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-steam-text font-semibold truncate">{g.name}</div>
                      <div className="text-xs text-steam-text-muted mt-0.5">{g.release_year || '-'} · <span className={g.is_free ? 'text-steam-green' : 'text-steam-blue'}>{formatPrice(g.is_free, g.price)}</span> · 👍 {formatNumber(g.recommendations)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 已选游戏 */}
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

          {/* 标题 */}
          <div className="mb-5">
            <label className="block text-steam-text-muted text-[13px] mb-2.5 tracking-[2px] font-medium">帖子标题</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="输入帖子标题..."
              maxLength={200}
              className="w-full py-3 px-[18px] border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
            />
          </div>

          {/* 内容 */}
          <div className="mb-5">
            <label className="block text-steam-text-muted text-[13px] mb-2.5 tracking-[2px] font-medium">帖子内容</label>
            <textarea
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="分享你的游戏心得、攻略、评测..."
              rows={10}
              className="w-full py-3 px-4 border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all resize-none focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
            />
          </div>

          {/* 图片上传 */}
          <div className="mb-5">
            <label className="block text-steam-text-muted text-[13px] mb-2.5 tracking-[2px] font-medium">上传图片（最多{MAX_IMAGES}张，单张不超过5MB）</label>
            <div className="flex flex-wrap gap-3">
              {imagePreviews.map((preview, index) => (
                <div key={index} className="relative w-[100px] h-[100px] rounded-lg overflow-hidden border border-white/40 group">
                  <img src={preview} alt={`预览${index + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(index)}
                    className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center rounded-full bg-black/50 text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:bg-steam-red"
                  >✕</button>
                  <div className="absolute bottom-0 left-0 right-0 px-1 py-0.5 bg-black/40 text-[9px] text-white truncate">{imageFiles[index]?.name}</div>
                </div>
              ))}
              {imageFiles.length < MAX_IMAGES && (
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="w-[100px] h-[100px] rounded-lg border-2 border-dashed border-steam-blue/30 flex flex-col items-center justify-center text-steam-text-muted hover:text-steam-blue hover:border-steam-blue transition-all"
                >
                  <span className="text-2xl leading-none">+</span>
                  <span className="text-[10px] mt-1">添加图片</span>
                </button>
              )}
            </div>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageSelect}
              className="hidden"
            />
          </div>

          {/* 视频上传 */}
          <div className="mb-5">
            <label className="block text-steam-text-muted text-[13px] mb-2.5 tracking-[2px] font-medium">上传视频（最多1个，不超过100MB）</label>
            {videoPreview ? (
              <div className="relative rounded-lg overflow-hidden border border-white/40 w-full max-w-[400px]">
                <video src={videoPreview} controls className="w-full max-h-[240px] object-contain bg-black" />
                <div className="flex items-center justify-between px-3 py-2 bg-white/60">
                  <span className="text-xs text-steam-text-muted truncate max-w-[200px]">{videoFile?.name}</span>
                  <button
                    type="button"
                    onClick={handleRemoveVideo}
                    className="text-xs text-steam-red hover:text-red-500 transition-colors"
                  >移除视频</button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="w-full py-6 rounded-lg border-2 border-dashed border-steam-blue/30 flex flex-col items-center justify-center text-steam-text-muted hover:text-steam-blue hover:border-steam-blue transition-all"
              >
                <span className="text-3xl leading-none mb-1">🎬</span>
                <span className="text-sm">点击上传视频</span>
                <span className="text-[10px] mt-1">支持 MP4、WebM、MOV 格式</span>
              </button>
            )}
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              onChange={handleVideoSelect}
              className="hidden"
            />
          </div>

          {/* 话题标签 */}
          <div className="mb-6">
            <label className="block text-steam-text-muted text-[13px] mb-2.5 tracking-[2px] font-medium">话题标签（逗号分隔）</label>
            <input
              type="text"
              value={tags}
              onChange={e => setTags(e.target.value)}
              placeholder="例如：新手攻略,PVE,多人联机"
              className="w-full py-3 px-[18px] border border-white/40 rounded-[10px] bg-white/50 text-steam-text text-sm outline-none transition-all focus:border-steam-blue focus:bg-white/95 focus:text-steam-text focus:shadow-[0_0_0_3px_rgba(59,130,246,0.12)]"
            />
          </div>

          {/* 操作按钮 */}
          <div className="flex items-center gap-4">
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-8 py-3 bg-gradient-to-br from-steam-blue to-blue-500 text-white rounded-lg text-sm font-semibold transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? '发布中...' : '发布帖子'}
            </button>
            <button
              onClick={() => navigate(-1)}
              className="px-6 py-3 text-steam-text-muted border border-white/40 rounded-lg text-sm font-semibold transition-all hover:text-steam-text hover:border-steam-blue"
            >
              取消
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
