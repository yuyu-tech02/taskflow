import React, { useState } from 'react';
import { X, Check } from './icons';

const Onboarding = ({ onComplete }) => {
  const [currentStep, setCurrentStep] = useState(0);

  const steps = [
    {
      title: 'TaskFlowへようこそ！',
      description: 'ゴールから逆算してタスクを設計・管理できるアプリです。',
      image: '🎯',
      details: [
        '大きな目標を小さなステップに分解',
        '依存関係を可視化して効率的に進める',
        'やるべきことが自動で明確になる'
      ]
    },
    {
      title: 'タスク一覧',
      description: '達成したい目標（タスク）を管理します。',
      image: '📋',
      details: [
        '各タスクの進捗が一目でわかる',
        '次に取り組むステップが自動表示',
        'マイルストーンで目標達成を管理'
      ]
    },
    {
      title: 'ステップ一覧',
      description: '今すぐ取り組めるステップがわかります。',
      image: '✅',
      details: [
        'Ready: 今すぐ始められるステップ',
        'Blocked: 前提が未完了のステップ',
        'Done: 完了したステップ'
      ]
    },
    {
      title: 'ステップ設計',
      description: 'ステップ間の依存関係を視覚的に設計できます。',
      image: '🔗',
      details: [
        '右の○をドラッグして次のステップにつなげる',
        '依存関係に基づいて自動的にステータス更新',
        'クリティカルパスで最優先ルートを表示'
      ]
    },
    {
      title: 'キーボードショートカット',
      description: '効率的な操作で生産性アップ！',
      image: '⌨️',
      details: [
        'N: 新規ノード作成',
        'E: 編集 | Del: 削除',
        'C: クリティカルパス切替',
        '+/-: ズーム | 0: リセット'
      ]
    }
  ];

  const currentStepData = steps[currentStep];
  const isLast = currentStep === steps.length - 1;

  const handleNext = () => {
    if (isLast) {
      localStorage.setItem('taskflow_onboarding_completed', 'true');
      onComplete();
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem('taskflow_onboarding_completed', 'true');
    onComplete();
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.8)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        background: '#1F2937',
        borderRadius: 24,
        padding: 32,
        maxWidth: 500,
        width: '90%',
        color: 'white',
        position: 'relative'
      }}>
        {/* スキップボタン */}
        <button
          onClick={handleSkip}
          style={{
            position: 'absolute',
            top: 16,
            right: 16,
            background: 'none',
            border: 'none',
            color: '#9CA3AF',
            cursor: 'pointer',
            padding: 8
          }}
        >
          <X />
        </button>

        {/* メインコンテンツ */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>
            {currentStepData.image}
          </div>
          <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 8, color: 'white' }}>
            {currentStepData.title}
          </h2>
          <p style={{ fontSize: 16, color: '#9CA3AF', marginBottom: 24 }}>
            {currentStepData.description}
          </p>
        </div>

        {/* 詳細リスト */}
        <div style={{
          background: '#111827',
          borderRadius: 12,
          padding: 16,
          marginBottom: 24
        }}>
          {currentStepData.details.map((detail, index) => (
            <div key={index} style={{
              display: 'flex',
              alignItems: 'start',
              gap: 12,
              marginBottom: index < currentStepData.details.length - 1 ? 12 : 0
            }}>
              <div style={{
                minWidth: 20,
                height: 20,
                borderRadius: '50%',
                background: '#3B82F6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 2
              }}>
                <Check size={12} />
              </div>
              <span style={{ fontSize: 14, color: '#E5E7EB', lineHeight: 1.6 }}>
                {detail}
              </span>
            </div>
          ))}
        </div>

        {/* プログレスインジケーター */}
        <div style={{
          display: 'flex',
          gap: 8,
          justifyContent: 'center',
          marginBottom: 24
        }}>
          {steps.map((_, index) => (
            <div
              key={index}
              style={{
                width: index === currentStep ? 24 : 8,
                height: 8,
                borderRadius: 4,
                background: index === currentStep ? '#3B82F6' : '#374151',
                transition: 'all 0.3s'
              }}
            />
          ))}
        </div>

        {/* ナビゲーションボタン */}
        <div style={{ display: 'flex', gap: 12 }}>
          {currentStep > 0 && (
            <button
              onClick={() => setCurrentStep(currentStep - 1)}
              style={{
                flex: 1,
                padding: '12px 24px',
                background: '#374151',
                border: 'none',
                borderRadius: 12,
                color: 'white',
                fontSize: 16,
                cursor: 'pointer',
                fontWeight: 500
              }}
            >
              戻る
            </button>
          )}
          <button
            onClick={handleNext}
            style={{
              flex: 1,
              padding: '12px 24px',
              background: '#3B82F6',
              border: 'none',
              borderRadius: 12,
              color: 'white',
              fontSize: 16,
              cursor: 'pointer',
              fontWeight: 500
            }}
          >
            {isLast ? '始める' : '次へ'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
