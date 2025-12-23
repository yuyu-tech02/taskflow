import React, { useState, useRef, useEffect, useCallback } from 'react';
import './App.css';
import Onboarding from './components/Onboarding';
import SimpleListView from './components/SimpleListView';
import SettingsScreen from './components/SettingsScreen';
import AuthScreen from './components/AuthScreen';
import { supabase } from './lib/supabase';
import { fetchTasks, createTask, updateTask as updateTaskInDB, deleteTask as deleteTaskInDB, createInitialSampleTask } from './lib/database';

// タイプ設定
const typeConfig = {
  input: { label: 'インプット', color: '#6366F1' },
  practice: { label: '演習', color: '#10B981' },
  review: { label: '復習', color: '#F59E0B' },
  exam: { label: '模試', color: '#8B5CF6' }
};

// 初期データ（LocalStorageフォールバック用、実際にはSupabaseから取得）
const initialTasks = [];

const STORAGE_KEY = 'taskflow_tasks_v1';

// ユーティリティ関数
const generateId = () => 'id_' + Math.random().toString(36).substr(2, 9);

const getNodeStatus = (node, nodes, edges) => {
  if (node.completed) return 'done';
  const incomingEdges = edges.filter(e => e.to === node.id);
  const allPrereqsDone = incomingEdges.every(edge => {
    const prereq = nodes.find(n => n.id === edge.from);
    return prereq?.completed === true;
  });
  return allPrereqsDone ? 'ready' : 'blocked';
};

const getPrereqs = (nodeId, nodes, edges) => {
  return edges
    .filter(e => e.to === nodeId)
    .map(edge => nodes.find(n => n.id === edge.from))
    .filter(Boolean);
};

const wouldCreateCycle = (edges, fromId, toId) => {
  const visited = new Set();
  const stack = [toId];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === fromId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    edges.filter(e => e.from === current).forEach(e => stack.push(e.to));
  }
  return false;
};

// クリティカルパス計算 (最長経路)
const getCriticalPath = (nodes, edges) => {
  const nodeDepths = {};
  const criticalNodes = new Set();

  // トポロジカルソートと深さ計算
  const calculateDepth = (nodeId, visited = new Set()) => {
    if (nodeDepths[nodeId] !== undefined) return nodeDepths[nodeId];
    if (visited.has(nodeId)) return 0;
    visited.add(nodeId);

    const incomingEdges = edges.filter(e => e.to === nodeId);
    if (incomingEdges.length === 0) {
      nodeDepths[nodeId] = 0;
      return 0;
    }

    const maxDepth = Math.max(...incomingEdges.map(e => {
      const prereqNode = nodes.find(n => n.id === e.from);
      return calculateDepth(e.from, visited) + (prereqNode?.estimate || 0);
    }));

    nodeDepths[nodeId] = maxDepth;
    return maxDepth;
  };

  nodes.forEach(node => calculateDepth(node.id));

  // 最も深いノードから逆算してクリティカルパスを特定
  const maxDepth = Math.max(...Object.values(nodeDepths));
  const endNodes = nodes.filter(n => {
    const hasOutgoing = edges.some(e => e.from === n.id);
    return !hasOutgoing && nodeDepths[n.id] === maxDepth;
  });

  const markCritical = (nodeId) => {
    criticalNodes.add(nodeId);
    const incomingEdges = edges.filter(e => e.to === nodeId);
    incomingEdges.forEach(e => {
      const prereqNode = nodes.find(n => n.id === e.from);
      if (prereqNode && nodeDepths[e.from] + prereqNode.estimate === nodeDepths[nodeId]) {
        markCritical(e.from);
      }
    });
  };

  endNodes.forEach(node => markCritical(node.id));
  return criticalNodes;
};

// マイルストーン達成チェック
const checkMilestones = (task) => {
  const updatedMilestones = task.milestones?.map(milestone => {
    const allCompleted = milestone.requiredNodeIds.every(nodeId => {
      const node = task.nodes.find(n => n.id === nodeId);
      return node?.completed;
    });
    return { ...milestone, achieved: allCompleted };
  }) || [];

  return { ...task, milestones: updatedMilestones };
};

// 実績時間を記録
const recordActualTime = (node, startTime) => {
  const endTime = new Date();
  const actualTime = Math.round((endTime - startTime) / 60000); // 分単位
  return {
    ...node,
    actualTime,
    completedAt: endTime.toISOString()
  };
};

// アイコンコンポーネント
const ChevronLeft = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M15 18l-6-6 6-6"/>
  </svg>
);

const Check = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20 6L9 17l-5-5"/>
  </svg>
);

const Plus = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 5v14M5 12h14"/>
  </svg>
);

const Minus = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M5 12h14"/>
  </svg>
);

const X = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M18 6L6 18M6 6l12 12"/>
  </svg>
);

const Edit = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
);

const Trash = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
  </svg>
);

const Tree = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 3v18M3 12h18"/>
  </svg>
);

const Award = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="8" r="6"/>
    <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>
  </svg>
);

const Clock = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10"/>
    <path d="M12 6v6l4 2"/>
  </svg>
);

const Zap = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>
  </svg>
);

// ノードフロー画面
const NodeFlowScreen = ({ task, onBack, onUpdateTask, settings }) => {
  const containerRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [draggingNodeId, setDraggingNodeId] = useState(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // 接続状態
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectingFrom, setConnectingFrom] = useState({ nodeId: null, handleType: null });
  const [connectingEnd, setConnectingEnd] = useState({ x: 0, y: 0 });
  const [hoveredHandle, setHoveredHandle] = useState({ nodeId: null, handleType: null });

  // ダイアログ
  const [editingNode, setEditingNode] = useState(null);
  const [showDialog, setShowDialog] = useState(false);

  // クリティカルパス表示（設定から取得）
  const [showCriticalPath, setShowCriticalPath] = useState(settings.showCriticalPath);
  const criticalPath = getCriticalPath(task.nodes, task.edges);

  const NODE_WIDTH = 180;
  const NODE_HEIGHT = 76;
  const clampScale = (value) => Math.min(Math.max(value, 0.25), 2);

  const zoomAtPoint = useCallback((targetScale, anchor) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const anchorX = anchor?.x ?? rect.width / 2;
    const anchorY = anchor?.y ?? rect.height / 2;
    const clamped = clampScale(targetScale);
    const scaleRatio = clamped / scale;
    setOffset(prev => ({
      x: anchorX - (anchorX - prev.x) * scaleRatio,
      y: anchorY - (anchorY - prev.y) * scaleRatio
    }));
    setScale(clamped);
  }, [scale]);

  const handleMouseMove = useCallback((e) => {
    if (draggingNodeId) {
      const newNodes = task.nodes.map(n => {
        if (n.id === draggingNodeId) {
          return {
            ...n,
            x: (e.clientX - dragStart.x) / scale,
            y: (e.clientY - dragStart.y) / scale
          };
        }
        return n;
      });
      onUpdateTask({ ...task, nodes: newNodes });
    }

    if (isConnecting) {
      setConnectingEnd({ x: e.clientX, y: e.clientY });
      
      // ホバー検出
      let foundHover = { nodeId: null, handleType: null };
      task.nodes.forEach(node => {
        if (node.id === connectingFrom.nodeId) return;
        
        const targetType = connectingFrom.handleType === 'source' ? 'target' : 'source';
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        
        let handleX, handleY;
        if (targetType === 'target') {
          handleX = node.x * scale + offset.x + rect.left;
          handleY = (node.y + NODE_HEIGHT / 2) * scale + offset.y + rect.top;
        } else {
          handleX = (node.x + NODE_WIDTH) * scale + offset.x + rect.left;
          handleY = (node.y + NODE_HEIGHT / 2) * scale + offset.y + rect.top;
        }
        
        const distance = Math.sqrt(Math.pow(e.clientX - handleX, 2) + Math.pow(e.clientY - handleY, 2));
        if (distance < 30 * scale) {
          foundHover = { nodeId: node.id, handleType: targetType };
        }
      });
      setHoveredHandle(foundHover);
    }

    if (isPanning) {
      setOffset(prev => ({
        x: prev.x + e.clientX - panStart.x,
        y: prev.y + e.clientY - panStart.y
      }));
      setPanStart({ x: e.clientX, y: e.clientY });
    }
  }, [draggingNodeId, dragStart, scale, isConnecting, connectingFrom, task, offset, isPanning, panStart, onUpdateTask, NODE_HEIGHT, NODE_WIDTH]);

  const handleMouseUp = useCallback(() => {
    if (isConnecting && hoveredHandle.nodeId) {
      const fromId = connectingFrom.handleType === 'source' ? connectingFrom.nodeId : hoveredHandle.nodeId;
      const toId = connectingFrom.handleType === 'source' ? hoveredHandle.nodeId : connectingFrom.nodeId;
      
      if (!wouldCreateCycle(task.edges, fromId, toId)) {
        const exists = task.edges.some(e => e.from === fromId && e.to === toId);
        if (!exists) {
          onUpdateTask({
            ...task,
            edges: [...task.edges, { id: generateId(), from: fromId, to: toId }]
          });
        }
      }
    }
    
    setDraggingNodeId(null);
    setIsConnecting(false);
    setConnectingFrom({ nodeId: null, handleType: null });
    setHoveredHandle({ nodeId: null, handleType: null });
    setIsPanning(false);
  }, [isConnecting, hoveredHandle, connectingFrom, task, onUpdateTask]);

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  // キーボードショートカット
  useEffect(() => {
    // 設定で無効化されている場合はショートカットを登録しない
    if (!settings.enableKeyboardShortcuts) return;

    const handleKeyDown = (e) => {
      // N: 新規ノード作成
      if (e.key === 'n' && !showDialog) {
        e.preventDefault();
        addNode();
      }
      // Delete/Backspace: 選択中のノードを削除
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId && !showDialog) {
        e.preventDefault();
        deleteNode(selectedNodeId);
      }
      // E: 選択中のノードを編集
      if (e.key === 'e' && selectedNodeId && !showDialog) {
        e.preventDefault();
        setEditingNode(task.nodes.find(n => n.id === selectedNodeId));
        setShowDialog(true);
      }
      // Escape: 選択解除/ダイアログを閉じる
      if (e.key === 'Escape') {
        if (showDialog) {
          setShowDialog(false);
          setEditingNode(null);
        } else {
          setSelectedNodeId(null);
        }
      }
      // Space: パンモード切り替え
      if (e.key === ' ' && !showDialog) {
        e.preventDefault();
        setIsPanning(prev => !prev);
      }
      // C: クリティカルパス表示切り替え
      if (e.key === 'c' && !showDialog) {
        e.preventDefault();
        setShowCriticalPath(prev => !prev);
      }
      // +/-: ズーム
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomAtPoint(scale * 1.1);
      }
      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomAtPoint(scale * 0.9);
      }
      // 0: ズームリセット
      if (e.key === '0') {
        e.preventDefault();
        zoomAtPoint(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settings.enableKeyboardShortcuts, selectedNodeId, showDialog, scale, task.nodes, zoomAtPoint]);

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    zoomAtPoint(scale * delta, { x: mouseX, y: mouseY });
  };

  const handleContainerMouseDown = (e) => {
    if (e.target === containerRef.current || e.target.tagName === 'svg') {
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY });
      setSelectedNodeId(null);
    }
  };

  const handleNodeMouseDown = (e, nodeId) => {
    e.stopPropagation();
    const node = task.nodes.find(n => n.id === nodeId);
    if (node) {
      setDraggingNodeId(nodeId);
      setSelectedNodeId(nodeId);
      setDragStart({
        x: e.clientX - node.x * scale,
        y: e.clientY - node.y * scale
      });
    }
  };

  const handleHandleMouseDown = (e, nodeId, handleType) => {
    e.stopPropagation();
    e.preventDefault();
    setIsConnecting(true);
    setConnectingFrom({ nodeId, handleType });
    setConnectingEnd({ x: e.clientX, y: e.clientY });
  };

  const addNode = () => {
    const rect = containerRef.current?.getBoundingClientRect();
    const centerX = rect ? ((rect.width / 2 - offset.x) / scale - NODE_WIDTH / 2) : 100;
    const centerY = rect ? ((rect.height / 2 - offset.y) / scale - NODE_HEIGHT / 2) : 100;
    
    onUpdateTask({
      ...task,
      nodes: [...task.nodes, {
        id: generateId(),
        title: '新しいステップ',
        memo: '',
        estimate: 30,
        type: 'input',
        completed: false,
        x: centerX + Math.random() * 50,
        y: centerY + Math.random() * 50
      }]
    });
  };

  const deleteNode = (nodeId) => {
    onUpdateTask({
      ...task,
      nodes: task.nodes.filter(n => n.id !== nodeId),
      edges: task.edges.filter(e => e.from !== nodeId && e.to !== nodeId)
    });
    setSelectedNodeId(null);
  };

  const deleteEdge = (edgeId) => {
    onUpdateTask({
      ...task,
      edges: task.edges.filter(e => e.id !== edgeId)
    });
  };

  const saveNode = (nodeData) => {
    if (editingNode) {
      onUpdateTask({
        ...task,
        nodes: task.nodes.map(n => n.id === editingNode.id ? { ...n, ...nodeData } : n)
      });
    } else {
      onUpdateTask({
        ...task,
        nodes: [...task.nodes, { ...nodeData, id: generateId(), x: 100 + Math.random() * 100, y: 100 + Math.random() * 100 }]
      });
    }
    setShowDialog(false);
    setEditingNode(null);
  };

  const getBezierPath = (x1, y1, x2, y2) => {
    const controlOffset = Math.min(Math.abs(x2 - x1) * 0.5, 120);
    return `M ${x1} ${y1} C ${x1 + controlOffset} ${y1}, ${x2 - controlOffset} ${y2}, ${x2} ${y2}`;
  };

  const rect = containerRef.current?.getBoundingClientRect();

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#111827' }}>
      {/* ヘッダー */}
      <div style={{ 
        background: '#1F2937', 
        padding: '12px 16px', 
        display: 'flex', 
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid #374151'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={onBack} style={{ 
            background: 'none', border: 'none', color: 'white', cursor: 'pointer', padding: 4 
          }}>
            <ChevronLeft />
          </button>
          <span style={{ fontSize: 18, fontWeight: 600 }}>ノード設計</span>
        </div>
        <span style={{ color: '#9CA3AF', fontSize: 14 }}>{task.name}</span>
      </div>

      {/* キャンバス */}
      <div
        ref={containerRef}
        onMouseDown={handleContainerMouseDown}
        onWheel={handleWheel}
        style={{ 
          flex: 1, 
          background: '#1A1A2E', 
          position: 'relative', 
          overflow: 'hidden',
          cursor: isPanning ? 'grabbing' : 'grab'
        }}
      >
        {/* ズームコントロール */}
        <div style={{ position: 'absolute', top: 16, right: 16, display: 'flex', gap: 8, zIndex: 50 }}>
          <div style={{ display: 'flex', alignItems: 'center', background: '#1F2937', borderRadius: 12, border: '1px solid #374151', overflow: 'hidden' }}>
            <button
              onClick={() => zoomAtPoint(scale * 0.9)}
              style={{ background: 'transparent', border: 'none', color: 'white', padding: '8px 10px', cursor: 'pointer' }}
            >
              <Minus />
            </button>
            <div style={{ padding: '0 10px', fontSize: 14, color: '#E5E7EB', borderLeft: '1px solid #374151', borderRight: '1px solid #374151', minWidth: 58, textAlign: 'center' }}>
              {Math.round(scale * 100)}%
            </div>
            <button
              onClick={() => zoomAtPoint(scale * 1.1)}
              style={{ background: 'transparent', border: 'none', color: 'white', padding: '8px 10px', cursor: 'pointer' }}
            >
              <Plus />
            </button>
          </div>
          <button
            onClick={() => zoomAtPoint(1)}
            style={{ background: '#1F2937', border: '1px solid #374151', color: '#E5E7EB', padding: '8px 12px', borderRadius: 12, cursor: 'pointer' }}
          >
            100%
          </button>
        </div>
        {/* グリッド + エッジ */}
        <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
          <defs>
            <pattern 
              id="grid" 
              width={20 * scale} 
              height={20 * scale} 
              patternUnits="userSpaceOnUse"
              patternTransform={`translate(${offset.x % (20 * scale)} ${offset.y % (20 * scale)})`}
            >
              <circle cx="1" cy="1" r="1.5" fill="#374151"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)"/>
          
          {/* エッジ */}
          {task.edges.map(edge => {
            const fromNode = task.nodes.find(n => n.id === edge.from);
            const toNode = task.nodes.find(n => n.id === edge.to);
            if (!fromNode || !toNode) return null;
            
            const startX = (fromNode.x + NODE_WIDTH) * scale + offset.x;
            const startY = (fromNode.y + NODE_HEIGHT / 2) * scale + offset.y;
            const endX = toNode.x * scale + offset.x;
            const endY = (toNode.y + NODE_HEIGHT / 2) * scale + offset.y;
            
            // ベジェ曲線の中点を計算
            const controlOffset = Math.min(Math.abs(endX - startX) * 0.5, 120);
            const t = 0.5;
            const midX = Math.pow(1-t, 3) * startX + 
                        3 * Math.pow(1-t, 2) * t * (startX + controlOffset) + 
                        3 * (1-t) * Math.pow(t, 2) * (endX - controlOffset) + 
                        Math.pow(t, 3) * endX;
            const midY = Math.pow(1-t, 3) * startY + 
                        3 * Math.pow(1-t, 2) * t * startY + 
                        3 * (1-t) * Math.pow(t, 2) * endY + 
                        Math.pow(t, 3) * endY;
            
            return (
              <g key={edge.id}>
                <path
                  d={getBezierPath(startX, startY, endX, endY)}
                  stroke={typeConfig[fromNode.type]?.color || '#6366F1'}
                  strokeWidth={2 * scale}
                  fill="none"
                />
                {/* 削除ボタン */}
                <g 
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteEdge(edge.id);
                  }}
                >
                  <circle
                    cx={midX}
                    cy={midY}
                    r={12 * scale}
                    fill="#1F2937"
                    stroke="#EF4444"
                    strokeWidth={2 * scale}
                  />
                  <line
                    x1={midX - 5 * scale}
                    y1={midY - 5 * scale}
                    x2={midX + 5 * scale}
                    y2={midY + 5 * scale}
                    stroke="#EF4444"
                    strokeWidth={2 * scale}
                    strokeLinecap="round"
                  />
                  <line
                    x1={midX + 5 * scale}
                    y1={midY - 5 * scale}
                    x2={midX - 5 * scale}
                    y2={midY + 5 * scale}
                    stroke="#EF4444"
                    strokeWidth={2 * scale}
                    strokeLinecap="round"
                  />
                </g>
              </g>
            );
          })}
          
          {/* 接続中の線 */}
          {isConnecting && connectingFrom.nodeId && rect && (() => {
            const fromNode = task.nodes.find(n => n.id === connectingFrom.nodeId);
            if (!fromNode) return null;
            
            let startX, startY;
            if (connectingFrom.handleType === 'source') {
              startX = (fromNode.x + NODE_WIDTH) * scale + offset.x;
              startY = (fromNode.y + NODE_HEIGHT / 2) * scale + offset.y;
            } else {
              startX = fromNode.x * scale + offset.x;
              startY = (fromNode.y + NODE_HEIGHT / 2) * scale + offset.y;
            }
            
            return (
              <path
                d={getBezierPath(startX, startY, connectingEnd.x - rect.left, connectingEnd.y - rect.top)}
                stroke="#60A5FA"
                strokeWidth={3 * scale}
                fill="none"
                strokeDasharray={`${8 * scale},${4 * scale}`}
              />
            );
          })()}
        </svg>

        {/* ノード */}
        <div style={{ 
          position: 'absolute', 
          top: 0, 
          left: 0, 
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
          transformOrigin: '0 0'
        }}>
          {task.nodes.map(node => {
            const typeColor = typeConfig[node.type]?.color || '#6366F1';
            const status = getNodeStatus(node, task.nodes, task.edges);
            const isSelected = selectedNodeId === node.id;
            const isTargetHovered = hoveredHandle.nodeId === node.id && hoveredHandle.handleType === 'target';
            const isSourceHovered = hoveredHandle.nodeId === node.id && hoveredHandle.handleType === 'source';
            const isCritical = showCriticalPath && criticalPath.has(node.id);

            return (
              <div
                key={node.id}
                style={{
                  position: 'absolute',
                  left: node.x,
                  top: node.y,
                  width: NODE_WIDTH,
                  userSelect: 'none'
                }}
              >
                {/* 左ハンドル */}
                <div
                  onMouseDown={(e) => handleHandleMouseDown(e, node.id, 'target')}
                  style={{
                    position: 'absolute',
                    left: -12,
                    top: NODE_HEIGHT / 2 - (isTargetHovered ? 16 : 12),
                    width: isTargetHovered ? 32 : 24,
                    height: isTargetHovered ? 32 : 24,
                    borderRadius: '50%',
                    background: isTargetHovered ? '#3B82F6' : '#374151',
                    border: `2px solid ${isTargetHovered ? '#60A5FA' : typeColor}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'crosshair',
                    transition: 'all 0.15s',
                    zIndex: 10
                  }}
                >
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: typeColor }} />
                </div>

                {/* ノードカード */}
                <div
                  onMouseDown={(e) => handleNodeMouseDown(e, node.id)}
                  onDoubleClick={() => { setEditingNode(node); setShowDialog(true); }}
                  style={{
                    background: '#1F2937',
                    borderRadius: 10,
                    overflow: 'hidden',
                    border: `2px solid ${isCritical ? '#F59E0B' : isSelected ? '#3B82F6' : typeColor}`,
                    cursor: 'move',
                    boxShadow: isCritical ? '0 0 0 2px #F59E0B, 0 8px 24px rgba(245, 158, 11, 0.5)' : isSelected ? '0 0 0 2px #3B82F6, 0 8px 24px rgba(59, 130, 246, 0.3)' : '0 2px 8px rgba(0,0,0,0.3)',
                    opacity: node.completed ? 0.6 : 1
                  }}
                >
                  <div style={{ 
                    padding: '6px 10px', 
                    background: typeColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}>
                    <span style={{ fontSize: 10, fontWeight: 500, color: 'white', textTransform: 'uppercase' }}>
                      {typeConfig[node.type]?.label}
                    </span>
                    {node.completed && <Check size={14} />}
                  </div>
                  <div style={{ padding: 10 }}>
                    <div style={{
                      fontSize: 13,
                      fontWeight: 500,
                      color: 'white',
                      marginBottom: 4,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}>
                      {node.title}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{
                        padding: '2px 6px',
                        borderRadius: 6,
                        fontSize: 9,
                        background: status === 'ready' ? 'rgba(96,165,250,0.2)' :
                                   status === 'blocked' ? 'rgba(251,146,60,0.2)' : 'rgba(52,211,153,0.2)',
                        color: status === 'ready' ? '#60A5FA' :
                               status === 'blocked' ? '#FB923C' : '#34D399'
                      }}>
                        {status}
                      </span>
                      {settings.showCriticalPath && isCritical && (
                        <span style={{
                          padding: '2px 6px',
                          borderRadius: 6,
                          fontSize: 9,
                          background: 'rgba(245,158,11,0.2)',
                          color: '#F59E0B',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 2
                        }}>
                          <Zap /> 重要
                        </span>
                      )}
                      {node.estimate > 0 && (
                        <span style={{ fontSize: 9, color: '#9CA3AF' }}>
                          {node.estimate}分
                          {node.actualTime && ` (実績: ${node.actualTime}分)`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 右ハンドル */}
                <div
                  onMouseDown={(e) => handleHandleMouseDown(e, node.id, 'source')}
                  style={{
                    position: 'absolute',
                    right: -12,
                    top: NODE_HEIGHT / 2 - (isSourceHovered ? 16 : 12),
                    width: isSourceHovered ? 32 : 24,
                    height: isSourceHovered ? 32 : 24,
                    borderRadius: '50%',
                    background: isSourceHovered ? '#10B981' : '#374151',
                    border: `2px solid ${isSourceHovered ? '#34D399' : typeColor}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'crosshair',
                    transition: 'all 0.15s',
                    zIndex: 10
                  }}
                >
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: typeColor }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* 接続ガイド */}
        {isConnecting && (
          <div style={{
            position: 'absolute',
            top: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#3B82F6',
            padding: '8px 16px',
            borderRadius: 8,
            fontSize: 14,
            color: 'white',
            zIndex: 100
          }}>
            {connectingFrom.handleType === 'source' ? '→ 接続先の左○へドラッグ' : '← 接続元の右○へドラッグ'}
          </div>
        )}

        {/* ズームコントロール */}
        <div style={{
          position: 'absolute',
          left: 16,
          bottom: 16,
          background: '#1F2937',
          borderRadius: 8,
          overflow: 'hidden'
        }}>
          <button 
            onClick={() => setScale(s => Math.min(s * 1.2, 2))}
            style={{ 
              width: 40, height: 40, background: 'none', border: 'none', 
              color: 'white', cursor: 'pointer', display: 'flex', 
              alignItems: 'center', justifyContent: 'center' 
            }}
          >
            <Plus />
          </button>
          <div style={{ height: 1, background: '#374151' }} />
          <button 
            onClick={() => setScale(s => Math.max(s * 0.8, 0.25))}
            style={{ 
              width: 40, height: 40, background: 'none', border: 'none', 
              color: 'white', cursor: 'pointer', display: 'flex', 
              alignItems: 'center', justifyContent: 'center' 
            }}
          >
            <Minus />
          </button>
        </div>
        <div style={{ 
          position: 'absolute', left: 16, bottom: 120, 
          fontSize: 12, color: '#9CA3AF' 
        }}>
          {Math.round(scale * 100)}%
        </div>

        {/* 選択アクション */}
        {selectedNodeId && !isConnecting && (
          <div style={{
            position: 'absolute',
            bottom: 80,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#1F2937',
            padding: 8,
            borderRadius: 8,
            display: 'flex',
            gap: 8
          }}>
            <button 
              onClick={() => { 
                setEditingNode(task.nodes.find(n => n.id === selectedNodeId)); 
                setShowDialog(true); 
              }}
              style={{
                padding: '8px 12px',
                background: '#374151',
                border: 'none',
                borderRadius: 4,
                color: 'white',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 14
              }}
            >
              <Edit /> 編集
            </button>
            <button 
              onClick={() => deleteNode(selectedNodeId)}
              style={{
                padding: '8px 12px',
                background: '#DC2626',
                border: 'none',
                borderRadius: 4,
                color: 'white',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 14
              }}
            >
              <Trash /> 削除
            </button>
          </div>
        )}

        {/* クリティカルパス切り替えボタン（設定で有効な場合のみ表示） */}
        {settings.showCriticalPath && (
          <button
            onClick={() => setShowCriticalPath(prev => !prev)}
            style={{
              position: 'absolute',
              left: 16,
              top: 80,
              padding: '8px 12px',
              background: showCriticalPath ? '#F59E0B' : '#374151',
              border: 'none',
              borderRadius: 8,
              color: 'white',
              cursor: 'pointer',
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              zIndex: 50
            }}
          >
            <Zap /> クリティカルパス {showCriticalPath ? 'ON' : 'OFF'}
          </button>
        )}

        {/* ヘルプテキスト（キーボードショートカットが有効な場合のみ表示） */}
        {settings.enableKeyboardShortcuts && (
          <div style={{
            position: 'absolute',
            right: 16,
            bottom: 80,
            background: 'rgba(31,41,55,0.9)',
            padding: '8px 12px',
            borderRadius: 8,
            fontSize: 10,
            color: '#E5E7EB',
            maxWidth: 300,
            lineHeight: 1.6
          }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>キーボードショートカット</div>
            <div>N: 新規ノード | E: 編集 | Del: 削除</div>
            {settings.showCriticalPath && <div>C: クリティカルパス切替 | Space: パン</div>}
            {!settings.showCriticalPath && <div>Space: パン</div>}
            <div>+/-: ズーム | 0: リセット | Esc: 選択解除</div>
          </div>
        )}
      </div>

      {/* FAB */}
      <button
        onClick={addNode}
        style={{
          position: 'absolute',
          bottom: 24,
          right: 24,
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: '#3B82F6',
          border: 'none',
          color: 'white',
          fontSize: 28,
          cursor: 'pointer',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100
        }}
      >
        +
      </button>

      {/* 編集ダイアログ */}
      {showDialog && (
        <NodeEditDialog
          node={editingNode}
          onSave={saveNode}
          onDelete={editingNode ? () => { deleteNode(editingNode.id); setShowDialog(false); setEditingNode(null); } : null}
          onClose={() => { setShowDialog(false); setEditingNode(null); }}
        />
      )}
    </div>
  );
};

// ノード編集ダイアログ
const NodeEditDialog = ({ node, onSave, onDelete, onClose }) => {
  const [title, setTitle] = useState(node?.title || '');
  const [memo, setMemo] = useState(node?.memo || '');
  const [estimate, setEstimate] = useState(node?.estimate || 30);
  const [type, setType] = useState(node?.type || 'input');

  const handleSave = () => {
    if (!title.trim()) return;
    onSave({
      title: title.trim(),
      memo,
      estimate: parseInt(estimate) || 30,
      type,
      completed: node?.completed || false
    });
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.6)',
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'center',
      zIndex: 200
    }}>
      <div style={{
        background: '#1F2937',
        borderRadius: '24px 24px 0 0',
        padding: 24,
        width: '100%',
        maxWidth: 500
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <span style={{ fontSize: 18, fontWeight: 600, color: 'white' }}>
            {node ? 'ステップを編集' : 'ステップを追加'}
          </span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}>
            <X />
          </button>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 14, color: '#9CA3AF', marginBottom: 4 }}>タイトル *</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="ステップ名を入力"
            style={{
              width: '100%',
              padding: 12,
              background: '#374151',
              border: '1px solid #4B5563',
              borderRadius: 12,
              color: 'white',
              fontSize: 16,
              outline: 'none'
            }}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', fontSize: 14, color: '#9CA3AF', marginBottom: 4 }}>メモ</label>
          <textarea
            value={memo}
            onChange={e => setMemo(e.target.value)}
            placeholder="補足情報を入力"
            style={{
              width: '100%',
              padding: 12,
              background: '#374151',
              border: '1px solid #4B5563',
              borderRadius: 12,
              color: 'white',
              fontSize: 16,
              outline: 'none',
              resize: 'none',
              minHeight: 60
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: 14, color: '#9CA3AF', marginBottom: 4 }}>見積もり時間 (分)</label>
            <input
              type="number"
              value={estimate}
              onChange={e => setEstimate(e.target.value)}
              style={{
                width: '100%',
                padding: 12,
                background: '#374151',
                border: '1px solid #4B5563',
                borderRadius: 12,
                color: 'white',
                fontSize: 16,
                outline: 'none'
              }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: 14, color: '#9CA3AF', marginBottom: 4 }}>タイプ</label>
            <select
              value={type}
              onChange={e => setType(e.target.value)}
              style={{
                width: '100%',
                padding: 12,
                background: '#374151',
                border: '1px solid #4B5563',
                borderRadius: 12,
                color: 'white',
                fontSize: 16,
                outline: 'none'
              }}
            >
              <option value="input">インプット</option>
              <option value="practice">演習</option>
              <option value="review">復習</option>
              <option value="exam">模試</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          {onDelete && (
            <button
              onClick={onDelete}
              style={{
                width: 48,
                height: 48,
                background: '#DC2626',
                border: 'none',
                borderRadius: 12,
                color: 'white',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Trash />
            </button>
          )}
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: 12,
              background: '#374151',
              border: 'none',
              borderRadius: 12,
              color: 'white',
              fontSize: 16,
              cursor: 'pointer'
            }}
          >
            キャンセル
          </button>
          <button
            onClick={handleSave}
            disabled={!title.trim()}
            style={{
              flex: 1,
              padding: 12,
              background: title.trim() ? '#3B82F6' : '#374151',
              border: 'none',
              borderRadius: 12,
              color: 'white',
              fontSize: 16,
              cursor: title.trim() ? 'pointer' : 'not-allowed',
              opacity: title.trim() ? 1 : 0.5
            }}
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
};

// ステップ一覧画面
const StepListScreen = ({ task, onBack, onOpenDesign, onUpdateTask }) => {
  const [editingNode, setEditingNode] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [nodeStartTimes, setNodeStartTimes] = useState({});

  const toggleComplete = (nodeId) => {
    const node = task.nodes.find(n => n.id === nodeId);
    if (!node) return;

    let updatedNode;
    if (!node.completed) {
      // 完了にする
      const startTime = nodeStartTimes[nodeId] || new Date();
      updatedNode = {
        ...node,
        completed: true,
        startedAt: startTime.toISOString(),
        completedAt: new Date().toISOString(),
        actualTime: Math.round((new Date() - startTime) / 60000)
      };
      // 開始時刻をクリア
      setNodeStartTimes(prev => {
        const newTimes = { ...prev };
        delete newTimes[nodeId];
        return newTimes;
      });
    } else {
      // 未完了に戻す
      updatedNode = {
        ...node,
        completed: false
      };
    }

    let updatedTask = {
      ...task,
      nodes: task.nodes.map(n => n.id === nodeId ? updatedNode : n)
    };

    // マイルストーンチェック
    updatedTask = checkMilestones(updatedTask);

    onUpdateTask(updatedTask);
  };

  const startNode = (nodeId) => {
    setNodeStartTimes(prev => ({
      ...prev,
      [nodeId]: new Date()
    }));
  };

  const saveNode = (nodeData) => {
    if (editingNode) {
      onUpdateTask({
        ...task,
        nodes: task.nodes.map(n => n.id === editingNode.id ? { ...n, ...nodeData } : n)
      });
    } else {
      onUpdateTask({
        ...task,
        nodes: [...task.nodes, { ...nodeData, id: generateId(), x: 100, y: 100 }]
      });
    }
    setShowDialog(false);
    setEditingNode(null);
  };

  const deleteNode = (nodeId) => {
    onUpdateTask({
      ...task,
      nodes: task.nodes.filter(n => n.id !== nodeId),
      edges: task.edges.filter(e => e.from !== nodeId && e.to !== nodeId)
    });
    setShowDialog(false);
    setEditingNode(null);
  };

  const readyNodes = task.nodes.filter(n => getNodeStatus(n, task.nodes, task.edges) === 'ready');
  const blockedNodes = task.nodes.filter(n => getNodeStatus(n, task.nodes, task.edges) === 'blocked');
  const doneNodes = task.nodes.filter(n => getNodeStatus(n, task.nodes, task.edges) === 'done');

  const renderSection = (title, nodes, color, status) => {
    if (nodes.length === 0) return null;
    return (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, marginTop: 16 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
          <span style={{ fontSize: 14, fontWeight: 500, color }}>{title} ({nodes.length})</span>
        </div>
        {nodes.map(node => {
          const typeColor = typeConfig[node.type]?.color || '#6366F1';
          const prereqs = getPrereqs(node.id, task.nodes, task.edges).filter(p => !p.completed);
          
          return (
            <div
              key={node.id}
              onClick={() => { setEditingNode(node); setShowDialog(true); }}
              style={{
                background: '#1F2937',
                borderRadius: 12,
                padding: 12,
                marginBottom: 8,
                display: 'flex',
                gap: 12,
                cursor: 'pointer',
                opacity: status === 'blocked' ? 0.6 : status === 'done' ? 0.5 : 1
              }}
            >
              <div
                onClick={(e) => { e.stopPropagation(); toggleComplete(node.id); }}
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
              <div style={{ flex: 1, minWidth: 0 }}>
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
                    textDecoration: node.completed ? 'line-through' : 'none'
                  }}>
                    {node.title}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 12, fontSize: 12, color: '#6B7280' }}>
                  {node.estimate > 0 && <span>{node.estimate}分</span>}
                  {node.memo && <span>{node.memo}</span>}
                </div>
                {status === 'blocked' && prereqs.length > 0 && (
                  <div style={{ marginTop: 8, fontSize: 12, color: '#FB923C' }}>
                    前提: {prereqs.map(p => p.title).join(', ')}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </>
    );
  };

  const achievedMilestones = task.milestones?.filter(m => m.achieved) || [];
  const totalMilestones = task.milestones?.length || 0;

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#111827' }}>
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
            onClick={onOpenDesign}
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
            <Tree /> 設計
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
              <Award /> マイルストーン {achievedMilestones.length}/{totalMilestones}
            </div>
          </div>
        )}
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 16, paddingBottom: 100 }}>
        {renderSection('Ready', readyNodes, '#60A5FA', 'ready')}
        {renderSection('Blocked', blockedNodes, '#FB923C', 'blocked')}
        {renderSection('Done', doneNodes, '#34D399', 'done')}
      </div>

      <button
        onClick={() => { setEditingNode(null); setShowDialog(true); }}
        style={{
          position: 'absolute',
          bottom: 24,
          right: 24,
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: '#3B82F6',
          border: 'none',
          color: 'white',
          fontSize: 28,
          cursor: 'pointer',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
        }}
      >
        +
      </button>

      {showDialog && (
        <NodeEditDialog
          node={editingNode}
          onSave={saveNode}
          onDelete={editingNode ? () => deleteNode(editingNode.id) : null}
          onClose={() => { setShowDialog(false); setEditingNode(null); }}
        />
      )}
    </div>
  );
};

// タスク一覧画面
const TaskListScreen = ({ tasks, onSelectTask, onAddTask, onUpdateTask, onDeleteTask, onOpenSettings }) => {
  const [showDialog, setShowDialog] = useState(false);
  const [newTaskName, setNewTaskName] = useState('');
  const [editingTask, setEditingTask] = useState(null);
  const [showEditDialog, setShowEditDialog] = useState(false);

  const handleAdd = () => {
    if (newTaskName.trim()) {
      onAddTask(newTaskName.trim());
      setNewTaskName('');
      setShowDialog(false);
    }
  };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#111827' }}>
      <div style={{
        background: '#1F2937',
        padding: '12px 16px',
        borderBottom: '1px solid #374151',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <span style={{ fontSize: 18, fontWeight: 600, color: 'white' }}>タスク一覧</span>
        <button
          onClick={onOpenSettings}
          style={{
            background: 'none',
            border: 'none',
            color: '#9CA3AF',
            cursor: 'pointer',
            padding: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          aria-label="設定"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3"/>
            <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24l4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24l4.24-4.24"/>
          </svg>
        </button>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 16, paddingBottom: 100 }}>
        {tasks.map(task => {
          const completedCount = task.nodes.filter(n => n.completed).length;
          const totalCount = task.nodes.length;
          const progress = totalCount > 0 ? (completedCount / totalCount * 100) : 0;
          const readyNodes = task.nodes.filter(n => getNodeStatus(n, task.nodes, task.edges) === 'ready');
          const nextStep = readyNodes[0];
          const achievedMilestones = task.milestones?.filter(m => m.achieved).length || 0;
          const totalMilestones = task.milestones?.length || 0;

          return (
            <div
              key={task.id}
              style={{
                background: '#1F2937',
                borderRadius: 16,
                padding: 16,
                marginBottom: 12,
                border: '1px solid #374151',
                position: 'relative'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <div
                  onClick={() => onSelectTask(task.id)}
                  style={{ flex: 1, cursor: 'pointer' }}
                >
                  <span style={{ fontSize: 18, fontWeight: 600, color: 'white' }}>{task.name}</span>
                  {task.deadline && <span style={{ fontSize: 14, color: '#9CA3AF', marginLeft: 8 }}>〆 {task.deadline}</span>}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingTask(task);
                      setShowEditDialog(true);
                    }}
                    style={{
                      background: '#374151',
                      border: 'none',
                      borderRadius: 8,
                      padding: '6px 10px',
                      color: '#9CA3AF',
                      cursor: 'pointer',
                      fontSize: 12,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <Edit /> 編集
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTask(task.id);
                    }}
                    style={{
                      background: '#DC2626',
                      border: 'none',
                      borderRadius: 8,
                      padding: '6px 10px',
                      color: 'white',
                      cursor: 'pointer',
                      fontSize: 12,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4
                    }}
                  >
                    <Trash /> 削除
                  </button>
                </div>
              </div>
              {/* マイルストーン */}
              {totalMilestones > 0 && (
                <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                  <div style={{
                    background: 'rgba(245, 158, 11, 0.2)',
                    padding: '4px 8px',
                    borderRadius: 6,
                    color: '#FBBF24',
                    fontSize: 11,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4
                  }}>
                    <Award /> {achievedMilestones}/{totalMilestones}
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#9CA3AF', marginBottom: 4 }}>
                <span>進捗</span>
                <span>{completedCount} / {totalCount} ({Math.round(progress)}%)</span>
              </div>
              <div style={{ height: 8, background: '#374151', borderRadius: 4, overflow: 'hidden', marginBottom: 12 }}>
                <div style={{ height: '100%', width: `${progress}%`, background: '#3B82F6', transition: 'width 0.3s' }} />
              </div>
              {nextStep ? (
                <div style={{ fontSize: 14, display: 'flex', gap: 8 }}>
                  <span style={{ color: '#6B7280' }}>次:</span>
                  <span style={{ color: '#60A5FA' }}>{nextStep.title}</span>
                </div>
              ) : completedCount === totalCount && totalCount > 0 ? (
                <div style={{ fontSize: 14, color: '#34D399', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Check size={16} /> 完了!
                </div>
              ) : null}
            </div>
          );
        })}

        {tasks.length === 0 && (
          <div style={{
            textAlign: 'center',
            padding: '60px 20px',
            color: '#9CA3AF'
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📋</div>
            <div style={{ fontSize: 16, marginBottom: 8 }}>タスクがありません</div>
            <div style={{ fontSize: 14 }}>右下の「+」ボタンから新しいタスクを作成しましょう</div>
          </div>
        )}
      </div>

      <button
        onClick={() => setShowDialog(true)}
        style={{
          position: 'absolute',
          bottom: 24,
          right: 24,
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: '#3B82F6',
          border: 'none',
          color: 'white',
          fontSize: 28,
          cursor: 'pointer',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
        }}
      >
        +
      </button>

      {showDialog && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 200
        }}>
          <div style={{
            background: '#1F2937',
            borderRadius: 16,
            padding: 24,
            width: '90%',
            maxWidth: 400
          }}>
            <div style={{ marginBottom: 16, fontSize: 18, fontWeight: 600, color: 'white' }}>タスクを追加</div>
            <input
              type="text"
              value={newTaskName}
              onChange={e => setNewTaskName(e.target.value)}
              placeholder="タスク名を入力"
              style={{
                width: '100%',
                padding: 12,
                background: '#374151',
                border: '1px solid #4B5563',
                borderRadius: 12,
                color: 'white',
                fontSize: 16,
                marginBottom: 16,
                outline: 'none'
              }}
            />
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => setShowDialog(false)}
                style={{ flex: 1, padding: 12, background: '#374151', border: 'none', borderRadius: 12, color: 'white', cursor: 'pointer' }}
              >
                キャンセル
              </button>
              <button
                onClick={handleAdd}
                style={{ flex: 1, padding: 12, background: '#3B82F6', border: 'none', borderRadius: 12, color: 'white', cursor: 'pointer' }}
              >
                追加
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditDialog && editingTask && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 200
        }}>
          <div style={{
            background: '#1F2937',
            borderRadius: 16,
            padding: 24,
            width: '90%',
            maxWidth: 500
          }}>
            <div style={{ marginBottom: 16, fontSize: 18, fontWeight: 600, color: 'white' }}>タスクを編集</div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 14, color: '#9CA3AF', marginBottom: 4 }}>タスク名</label>
              <input
                type="text"
                value={editingTask.name}
                onChange={e => setEditingTask({ ...editingTask, name: e.target.value })}
                placeholder="タスク名を入力"
                style={{
                  width: '100%',
                  padding: 12,
                  background: '#374151',
                  border: '1px solid #4B5563',
                  borderRadius: 12,
                  color: 'white',
                  fontSize: 16,
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 14, color: '#9CA3AF', marginBottom: 4 }}>期限</label>
              <input
                type="date"
                value={editingTask.deadline || ''}
                onChange={e => setEditingTask({ ...editingTask, deadline: e.target.value })}
                style={{
                  width: '100%',
                  padding: 12,
                  background: '#374151',
                  border: '1px solid #4B5563',
                  borderRadius: 12,
                  color: 'white',
                  fontSize: 16,
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 14, color: '#9CA3AF', marginBottom: 4 }}>振り返り</label>
              <textarea
                value={editingTask.retrospective || ''}
                onChange={e => setEditingTask({ ...editingTask, retrospective: e.target.value })}
                placeholder="タスクの振り返りを入力"
                style={{
                  width: '100%',
                  padding: 12,
                  background: '#374151',
                  border: '1px solid #4B5563',
                  borderRadius: 12,
                  color: 'white',
                  fontSize: 16,
                  outline: 'none',
                  resize: 'vertical',
                  minHeight: 80
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => {
                  setShowEditDialog(false);
                  setEditingTask(null);
                }}
                style={{ flex: 1, padding: 12, background: '#374151', border: 'none', borderRadius: 12, color: 'white', cursor: 'pointer' }}
              >
                キャンセル
              </button>
              <button
                onClick={() => {
                  onUpdateTask(editingTask);
                  setShowEditDialog(false);
                  setEditingTask(null);
                }}
                style={{ flex: 1, padding: 12, background: '#3B82F6', border: 'none', borderRadius: 12, color: 'white', cursor: 'pointer' }}
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// デフォルト設定
const defaultSettings = {
  showCriticalPath: false,        // デフォルトでOFF
  enableKeyboardShortcuts: false  // デフォルトでOFF
};

// 設定をLocalStorageから読み込む
const loadSettings = () => {
  const saved = localStorage.getItem('taskflow_settings');
  if (saved) {
    try {
      return { ...defaultSettings, ...JSON.parse(saved) };
    } catch (e) {
      return defaultSettings;
    }
  }
  return defaultSettings;
};

// メインアプリ
export default function App() {
  const [tasks, setTasks] = useState([]);
  const [screen, setScreen] = useState('taskList');
  const [currentTaskId, setCurrentTaskId] = useState(null);
  const [showOnboarding, setShowOnboarding] = useState(
    !localStorage.getItem('taskflow_onboarding_completed')
  );
  const [settings, setSettings] = useState(loadSettings);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tasksLoading, setTasksLoading] = useState(false);

  const currentTask = tasks.find(t => t.id === currentTaskId);

  // 認証状態を取得
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let isMounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (isMounted) {
        setSession(data?.session ?? null);
        setAuthLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession);
      setAuthLoading(false);
    });

    return () => {
      isMounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // ログイン後にタスクを読み込む
  useEffect(() => {
    if (!session?.user) return;

    const loadTasks = async () => {
      setTasksLoading(true);
      const loadedTasks = await fetchTasks();

      // タスクが0件の場合はサンプルタスクを作成
      if (loadedTasks.length === 0) {
        const sampleTask = await createInitialSampleTask(session.user.id);
        if (sampleTask) {
          setTasks([sampleTask]);
        }
      } else {
        setTasks(loadedTasks);
      }

      setTasksLoading(false);
    };

    loadTasks();
  }, [session]);

  // 設定を更新してLocalStorageに保存
  const updateSettings = (newSettings) => {
    setSettings(newSettings);
    localStorage.setItem('taskflow_settings', JSON.stringify(newSettings));
  };

  const updateTask = async (updatedTask) => {
    // ローカルステートを即座に更新
    setTasks(tasks.map(t => t.id === updatedTask.id ? updatedTask : t));

    // Supabaseに保存
    await updateTaskInDB(updatedTask);
  };

  const addTask = async (name) => {
    const newTask = {
      id: generateId(),
      name,
      deadline: null,
      nodes: [],
      edges: [],
      milestones: [],
      lastWorkedDate: null,
      retrospective: null
    };

    // ローカルステートを即座に更新
    setTasks([...tasks, newTask]);

    // Supabaseに保存
    if (session?.user) {
      await createTask(newTask, session.user.id);
    }
  };

  const deleteTask = async (taskId) => {
    if (!confirm('このタスクを削除しますか？すべてのステップとデータが削除されます。')) {
      return;
    }

    // ローカルステートを即座に更新
    setTasks(tasks.filter(t => t.id !== taskId));

    // Supabaseから削除
    await deleteTaskInDB(taskId);
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.error('ログアウトに失敗しました', e);
      alert('ログアウトに失敗しました');
    }
  };

  if (authLoading || tasksLoading) {
    return (
      <div style={{ minHeight: '100vh', background: '#111827', color: '#E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        読み込み中...
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  // オンボーディング表示
  if (showOnboarding) {
    return <Onboarding onComplete={() => setShowOnboarding(false)} />;
  }

  if (screen === 'nodeFlow' && currentTask) {
    return (
      <NodeFlowScreen
        task={currentTask}
        onBack={() => setScreen('simpleList')}
        onUpdateTask={updateTask}
        settings={settings}
      />
    );
  }

  // 簡易リストビュー（新規追加）
  if (screen === 'simpleList' && currentTask) {
    return (
      <SimpleListView
        task={currentTask}
        onBack={() => setScreen('taskList')}
        onOpenGraphView={() => setScreen('nodeFlow')}
        onUpdateTask={updateTask}
      />
    );
  }

  // 従来のステップ一覧（詳細ビュー）
  if (screen === 'stepList' && currentTask) {
    return (
      <StepListScreen
        task={currentTask}
        onBack={() => setScreen('taskList')}
        onOpenDesign={() => setScreen('nodeFlow')}
        onUpdateTask={updateTask}
      />
    );
  }

  // 設定画面
  if (screen === 'settings') {
    return (
      <SettingsScreen
        settings={settings}
        onUpdateSettings={updateSettings}
        onBack={() => setScreen('taskList')}
        user={session?.user}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <TaskListScreen
      tasks={tasks}
      onSelectTask={(id) => { setCurrentTaskId(id); setScreen('simpleList'); }}
      onAddTask={addTask}
      onUpdateTask={updateTask}
      onDeleteTask={deleteTask}
      onOpenSettings={() => setScreen('settings')}
    />
  );
}
