// タイプ設定
export const typeConfig = {
  input: { label: 'インプット', color: '#6366F1' },
  practice: { label: '演習', color: '#10B981' },
  review: { label: '復習', color: '#F59E0B' },
  exam: { label: '模試', color: '#8B5CF6' }
};

// 初期データ（LocalStorageフォールバック用、実際にはSupabaseから取得）
export const initialTasks = [];
