import React from 'react';
import { ChevronLeft, ToggleLeft, ToggleRight, Zap, X as CloseIcon } from './icons';

const SettingsScreen = ({ settings, onUpdateSettings, onBack, user, onSignOut }) => {
  const toggleSetting = (key) => {
    onUpdateSettings({
      ...settings,
      [key]: !settings[key]
    });
  };

  const resetOnboarding = () => {
    if (confirm('オンボーディングをリセットしますか？次回起動時に再度表示されます。')) {
      localStorage.removeItem('taskflow_onboarding_completed');
      alert('オンボーディングをリセットしました。ページをリロードすると再度表示されます。');
    }
  };

  const SettingItem = ({ title, description, enabled, onToggle, icon }) => (
    <div style={{
      background: '#1F2937',
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      border: '1px solid #374151'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 8 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            {icon}
            <span style={{ fontSize: 16, fontWeight: 500, color: 'white' }}>{title}</span>
          </div>
          <p style={{ fontSize: 14, color: '#9CA3AF', margin: 0, lineHeight: 1.5 }}>
            {description}
          </p>
        </div>
        <button
          onClick={onToggle}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 4,
            marginLeft: 12,
            color: enabled ? '#10B981' : '#6B7280',
            transition: 'color 0.2s'
          }}
          aria-label={enabled ? 'オフにする' : 'オンにする'}
        >
          {enabled ? <ToggleRight /> : <ToggleLeft />}
        </button>
      </div>
      <div style={{
        fontSize: 12,
        color: enabled ? '#10B981' : '#6B7280',
        fontWeight: 500
      }}>
        {enabled ? '✓ 有効' : '無効'}
      </div>
    </div>
  );

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#111827' }}>
      {/* ヘッダー */}
      <div style={{
        background: '#1F2937',
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        borderBottom: '1px solid #374151'
      }}>
        <button
          onClick={onBack}
          style={{
            background: 'none',
            border: 'none',
            color: 'white',
            cursor: 'pointer',
            padding: 4
          }}
        >
          <ChevronLeft />
        </button>
        <span style={{ fontSize: 18, fontWeight: 600, color: 'white' }}>設定</span>
      </div>

      {/* コンテンツ */}
      <div style={{ flex: 1, overflow: 'auto', padding: 16, paddingBottom: 100 }}>
        {/* セクション: 機能設定 */}
        <div style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, color: '#9CA3AF', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            機能設定
          </h2>

          <SettingItem
            title="クリティカルパス表示"
            description="ノードフロー画面で、ゴール達成の最短ルート（クリティカルパス）をオレンジ色で強調表示します。重要なステップが一目でわかります。"
            enabled={settings.showCriticalPath}
            onToggle={() => toggleSetting('showCriticalPath')}
            icon={<Zap />}
          />

          <SettingItem
            title="キーボードショートカット"
            description="N（新規作成）、E（編集）、Del（削除）、C（クリティカルパス切替）などのキーボード操作を有効にします。効率的な作業が可能になります。"
            enabled={settings.enableKeyboardShortcuts}
            onToggle={() => toggleSetting('enableKeyboardShortcuts')}
            icon={
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="4" width="20" height="16" rx="2"/>
                <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>
              </svg>
            }
          />
        </div>

        {/* セクション: データ管理 */}
        <div style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, color: '#9CA3AF', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            データ管理
          </h2>

          <div style={{
            background: '#1F2937',
            borderRadius: 12,
            padding: 16,
            border: '1px solid #374151'
          }}>
            <div style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 16, fontWeight: 500, color: 'white', display: 'block', marginBottom: 4 }}>
                オンボーディング
              </span>
              <p style={{ fontSize: 14, color: '#9CA3AF', margin: 0, marginBottom: 12, lineHeight: 1.5 }}>
                初回チュートリアルをもう一度見たい場合は、リセットしてページを再読み込みしてください。
              </p>
            </div>
            <button
              onClick={resetOnboarding}
              style={{
                padding: '8px 16px',
                background: '#374151',
                border: '1px solid #4B5563',
                borderRadius: 8,
                color: 'white',
                fontSize: 14,
                cursor: 'pointer',
                fontWeight: 500
              }}
            >
              オンボーディングをリセット
            </button>
          </div>
        </div>

        {/* セクション: アカウント */}
        <div style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, color: '#9CA3AF', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            アカウント
          </h2>

          <div style={{
            background: '#1F2937',
            borderRadius: 12,
            padding: 16,
            border: '1px solid #374151',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap'
          }}>
            <div>
              <div style={{ fontSize: 14, color: '#9CA3AF', marginBottom: 4 }}>ログイン中</div>
              <div style={{ fontSize: 16, fontWeight: 500, color: 'white' }}>
                {user?.email || '不明なユーザー'}
              </div>
            </div>
            <button
              onClick={onSignOut}
              style={{
                padding: '8px 16px',
                background: '#374151',
                border: '1px solid #4B5563',
                borderRadius: 8,
                color: 'white',
                fontSize: 14,
                cursor: 'pointer',
                fontWeight: 500
              }}
            >
              ログアウト
            </button>
          </div>
        </div>

        {/* セクション: アプリ情報 */}
        <div>
          <h2 style={{ fontSize: 14, fontWeight: 600, color: '#9CA3AF', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            アプリ情報
          </h2>

          <div style={{
            background: '#1F2937',
            borderRadius: 12,
            padding: 16,
            border: '1px solid #374151'
          }}>
            <div style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 14, color: '#9CA3AF' }}>アプリ名</span>
              <p style={{ fontSize: 16, fontWeight: 500, color: 'white', margin: '4px 0 0 0' }}>TaskFlow</p>
            </div>
            <div style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 14, color: '#9CA3AF' }}>バージョン</span>
              <p style={{ fontSize: 16, fontWeight: 500, color: 'white', margin: '4px 0 0 0' }}>1.0.0 (Phase 1)</p>
            </div>
            <div>
              <span style={{ fontSize: 14, color: '#9CA3AF' }}>説明</span>
              <p style={{ fontSize: 14, color: '#E5E7EB', margin: '4px 0 0 0', lineHeight: 1.5 }}>
                ゴールから逆算してタスクを設計・管理するアプリ。依存関係を視覚化して、効率的なタスク管理を実現します。
              </p>
            </div>
          </div>
        </div>

        {/* ヒント */}
        <div style={{
          background: 'rgba(59, 130, 246, 0.1)',
          border: '1px solid rgba(59, 130, 246, 0.3)',
          borderRadius: 12,
          padding: 16,
          marginTop: 24
        }}>
          <div style={{ display: 'flex', alignItems: 'start', gap: 12 }}>
            <span style={{ fontSize: 20 }}>💡</span>
            <div>
              <p style={{ fontSize: 14, color: '#E5E7EB', margin: 0, lineHeight: 1.5 }}>
                <strong style={{ color: 'white' }}>ヒント:</strong> 設定は自動的に保存されます。初めての方は、まずはシンプルに使い始めて、慣れてきたら高度な機能を有効にすることをお勧めします。
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsScreen;
