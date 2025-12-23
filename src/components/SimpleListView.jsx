import React, { useState } from 'react';
import { Check, ChevronLeft, Tree, Award } from './icons';
import { typeConfig } from '../constants';
import { getNodeStatus, getPrereqs } from '../utils/graph';
import { checkMilestones } from '../utils/task';

const SimpleListView = ({ task, onBack, onOpenGraphView, onUpdateTask }) => {
  const [nodeStartTimes, setNodeStartTimes] = useState({});

  const toggleComplete = (nodeId) => {
    const node = task.nodes.find(n => n.id === nodeId);
    if (!node) return;

    let updatedNode;
    if (!node.completed) {
      const startTime = nodeStartTimes[nodeId] || new Date();
      updatedNode = {
        ...node,
        completed: true,
        startedAt: startTime.toISOString(),
        completedAt: new Date().toISOString(),
        actualTime: Math.round((new Date() - startTime) / 60000)
      };
      setNodeStartTimes(prev => {
        const newTimes = { ...prev };
        delete newTimes[nodeId];
        return newTimes;
      });
    } else {
      updatedNode = {
        ...node,
        completed: false
      };
    }

    let updatedTask = {
      ...task,
      nodes: task.nodes.map(n => n.id === nodeId ? updatedNode : n)
    };

    updatedTask = checkMilestones(updatedTask);
    onUpdateTask(updatedTask);
  };

  // ノードを依存関係の深さでソート
  const sortedNodes = [...task.nodes].sort((a, b) => {
    const statusOrder = { ready: 0, blocked: 1, done: 2 };
    const statusA = getNodeStatus(a, task.nodes, task.edges);
    const statusB = getNodeStatus(b, task.nodes, task.edges);

    if (statusOrder[statusA] !== statusOrder[statusB]) {
      return statusOrder[statusA] - statusOrder[statusB];
    }

    // 同じステータスなら、依存の深さでソート
    const depthA = getPrereqs(a.id, task.nodes, task.edges).length;
    const depthB = getPrereqs(b.id, task.nodes, task.edges).length;
    return depthA - depthB;
  });

  const achievedMilestones = task.milestones?.filter(m => m.achieved) || [];
  const totalMilestones = task.milestones?.length || 0;

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#111827' }}>
      {/* ヘッダー */}
      <div style={{
        background: '#1F2937',
        padding: '12px 16px',
        borderBottom: '1px solid #374151'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={onBack} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', padding: 4 }}>
              <ChevronLeft />
            </button>
            <span style={{ fontSize: 18, fontWeight: 600 }}>{task.name}</span>
          </div>
          <button
            onClick={onOpenGraphView}
            style={{
              background: '#374151',
              border: 'none',
              color: 'white',
              padding: '8px 12px',
              borderRadius: 8,
              cursor: 'pointer',
              fontSize: 14,
              display: 'flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            <Tree /> グラフ設計
          </button>
        </div>

        {/* マイルストーン */}
        {totalMilestones > 0 && (
          <div style={{ display: 'flex', gap: 12, fontSize: 12 }}>
            <div style={{
              background: 'rgba(245, 158, 11, 0.2)',
              padding: '4px 8px',
              borderRadius: 6,
              color: '#FBBF24',
              display: 'flex',
              alignItems: 'center',
              gap: 4
            }}>
              <Award /> {achievedMilestones.length}/{totalMilestones}
            </div>
          </div>
        )}
      </div>

      {/* ヒントカード */}
      <div style={{
        background: '#1F2937',
        margin: '16px 16px 0 16px',
        padding: 16,
        borderRadius: 12,
        border: '1px solid #374151'
      }}>
        <div style={{ display: 'flex', alignItems: 'start', gap: 12 }}>
          <div style={{
            width: 32,
            height: 32,
            borderRadius: '50%',
            background: '#3B82F6',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            fontSize: 18
          }}>
            💡
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'white', marginBottom: 4 }}>
              リスト表示モード
            </div>
            <div style={{ fontSize: 12, color: '#9CA3AF', lineHeight: 1.5 }}>
              ステップが依存関係の順に並んでいます。右上の「グラフ設計」ボタンから、ステップのつながりを視覚的に編集できます。
            </div>
          </div>
        </div>
      </div>

      {/* ステップリスト */}
      <div style={{ flex: 1, overflow: 'auto', padding: 16, paddingBottom: 100 }}>
        {sortedNodes.map((node, index) => {
          const typeColor = typeConfig[node.type]?.color || '#6366F1';
          const status = getNodeStatus(node, task.nodes, task.edges);
          const prereqs = getPrereqs(node.id, task.nodes, task.edges).filter(p => !p.completed);

          return (
            <div
              key={node.id}
              style={{
                background: '#1F2937',
                borderRadius: 12,
                padding: 12,
                marginBottom: 8,
                display: 'flex',
                gap: 12,
                opacity: status === 'done' ? 0.5 : 1,
                borderLeft: `4px solid ${typeColor}`
              }}
            >
              {/* チェックボックス */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  toggleComplete(node.id);
                }}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: `2px solid ${node.completed ? '#10B981' : '#6B7280'}`,
                  background: node.completed ? '#10B981' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                {node.completed && <Check size={14} />}
              </div>

              {/* コンテンツ */}
              <div style={{ flex: 1, minWidth: 0 }}>
                {/* タイトルとタイプ */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <div style={{
                    width: 20,
                    height: 20,
                    borderRadius: 4,
                    background: typeColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 10,
                    fontWeight: 'bold',
                    color: 'white'
                  }}>
                    {typeConfig[node.type]?.label[0]}
                  </div>
                  <span style={{
                    fontSize: 16,
                    color: node.completed ? '#6B7280' : 'white',
                    textDecoration: node.completed ? 'line-through' : 'none',
                    fontWeight: 500
                  }}>
                    {node.title}
                  </span>
                </div>

                {/* メタ情報 */}
                <div style={{ display: 'flex', gap: 12, fontSize: 12, color: '#6B7280', flexWrap: 'wrap' }}>
                  {node.estimate > 0 && (
                    <span>⏱️ {node.estimate}分{node.actualTime && ` (実績: ${node.actualTime}分)`}</span>
                  )}
                  {node.memo && <span>📝 {node.memo}</span>}
                  <span style={{
                    padding: '2px 6px',
                    borderRadius: 4,
                    fontSize: 10,
                    background: status === 'ready' ? 'rgba(96,165,250,0.2)' :
                               status === 'blocked' ? 'rgba(251,146,60,0.2)' : 'rgba(52,211,153,0.2)',
                    color: status === 'ready' ? '#60A5FA' :
                           status === 'blocked' ? '#FB923C' : '#34D399'
                  }}>
                    {status === 'ready' ? '✅ 実行可能' : status === 'blocked' ? '🔒 ブロック中' : '✔️ 完了'}
                  </span>
                </div>

                {/* ブロック理由 */}
                {status === 'blocked' && prereqs.length > 0 && (
                  <div style={{ marginTop: 8, fontSize: 12, color: '#FB923C', background: 'rgba(251,146,60,0.1)', padding: '6px 8px', borderRadius: 6 }}>
                    🔒 前提: {prereqs.map(p => p.title).join(', ')}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SimpleListView;
