// タスク関連のユーティリティ関数

// マイルストーン達成チェック
export const checkMilestones = (task) => {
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
export const recordActualTime = (node, startTime) => {
  const endTime = new Date();
  const actualTime = Math.round((endTime - startTime) / 60000); // 分単位
  return {
    ...node,
    actualTime,
    completedAt: endTime.toISOString()
  };
};
