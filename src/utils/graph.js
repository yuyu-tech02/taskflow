// グラフ関連のユーティリティ関数

export const generateId = () => 'id_' + Math.random().toString(36).substr(2, 9);

export const getNodeStatus = (node, nodes, edges) => {
  if (node.completed) return 'done';
  const incomingEdges = edges.filter(e => e.to === node.id);
  const allPrereqsDone = incomingEdges.every(edge => {
    const prereq = nodes.find(n => n.id === edge.from);
    return prereq?.completed === true;
  });
  return allPrereqsDone ? 'ready' : 'blocked';
};

export const getPrereqs = (nodeId, nodes, edges) => {
  return edges
    .filter(e => e.to === nodeId)
    .map(edge => nodes.find(n => n.id === edge.from))
    .filter(Boolean);
};

export const wouldCreateCycle = (edges, fromId, toId) => {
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
export const getCriticalPath = (nodes, edges) => {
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
