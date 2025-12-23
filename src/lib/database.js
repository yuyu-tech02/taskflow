import { supabase } from './supabase';

// タスク一覧を取得
export async function fetchTasks() {
  if (!supabase) return [];

  const { data: tasksData, error: tasksError } = await supabase
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });

  if (tasksError) {
    console.error('タスク取得エラー:', tasksError);
    return [];
  }

  // 各タスクのノードとエッジを取得
  const tasks = await Promise.all(
    tasksData.map(async (task) => {
      const { data: nodes, error: nodesError } = await supabase
        .from('nodes')
        .select('*')
        .eq('task_id', task.id);

      const { data: edges, error: edgesError } = await supabase
        .from('edges')
        .select('*')
        .eq('task_id', task.id);

      if (nodesError) console.error('ノード取得エラー:', nodesError);
      if (edgesError) console.error('エッジ取得エラー:', edgesError);

      return {
        id: task.id,
        name: task.name,
        deadline: task.deadline,
        nodes: nodes?.map(n => ({
          id: n.id,
          title: n.title,
          memo: n.memo,
          estimate: n.estimate,
          type: n.type,
          completed: n.completed,
          x: n.x,
          y: n.y,
          actualTime: n.actual_time,
          startedAt: n.started_at,
          completedAt: n.completed_at
        })) || [],
        edges: edges?.map(e => ({
          id: e.id,
          from: e.from_node,
          to: e.to_node
        })) || [],
        milestones: task.milestones || [],
        lastWorkedDate: task.last_worked_date,
        retrospective: task.retrospective
      };
    })
  );

  return tasks;
}

// タスクを作成
export async function createTask(task, userId) {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('tasks')
    .insert({
      id: task.id,
      user_id: userId,
      name: task.name,
      deadline: task.deadline,
      milestones: task.milestones || [],
      last_worked_date: task.lastWorkedDate,
      retrospective: task.retrospective
    })
    .select()
    .single();

  if (error) {
    console.error('タスク作成エラー:', error);
    return null;
  }

  return data;
}

// タスクを更新
export async function updateTask(task) {
  if (!supabase) return null;

  // タスク本体を更新
  const { error: taskError } = await supabase
    .from('tasks')
    .update({
      name: task.name,
      deadline: task.deadline,
      milestones: task.milestones,
      last_worked_date: task.lastWorkedDate,
      retrospective: task.retrospective,
      updated_at: new Date().toISOString()
    })
    .eq('id', task.id);

  if (taskError) {
    console.error('タスク更新エラー:', taskError);
    return null;
  }

  // ノードを更新（既存を削除して再作成）
  await supabase.from('nodes').delete().eq('task_id', task.id);

  if (task.nodes?.length > 0) {
    const { error: nodesError } = await supabase.from('nodes').insert(
      task.nodes.map(node => ({
        id: node.id,
        task_id: task.id,
        title: node.title,
        memo: node.memo,
        estimate: node.estimate,
        type: node.type,
        completed: node.completed,
        x: node.x,
        y: node.y,
        actual_time: node.actualTime,
        started_at: node.startedAt,
        completed_at: node.completedAt
      }))
    );

    if (nodesError) {
      console.error('ノード更新エラー:', nodesError);
    }
  }

  // エッジを更新（既存を削除して再作成）
  await supabase.from('edges').delete().eq('task_id', task.id);

  if (task.edges?.length > 0) {
    const { error: edgesError } = await supabase.from('edges').insert(
      task.edges.map(edge => ({
        id: edge.id,
        task_id: task.id,
        from_node: edge.from,
        to_node: edge.to
      }))
    );

    if (edgesError) {
      console.error('エッジ更新エラー:', edgesError);
    }
  }

  return task;
}

// タスクを削除
export async function deleteTask(taskId) {
  if (!supabase) return false;

  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId);

  if (error) {
    console.error('タスク削除エラー:', error);
    return false;
  }

  return true;
}

// 初期サンプルタスクを作成
export async function createInitialSampleTask(userId) {
  if (!supabase) return null;

  const sampleTask = {
    id: 'sample_' + Math.random().toString(36).substr(2, 9),
    name: 'サンプルタスク',
    deadline: '2025-12-31',
    nodes: [
      { id: 'n1', title: '基礎学習', memo: 'まずは基礎から', estimate: 30, type: 'input', completed: false, x: 80, y: 120 },
      { id: 'n2', title: '演習問題', memo: '学んだことを実践', estimate: 45, type: 'practice', completed: false, x: 320, y: 120 },
      { id: 'n3', title: '総合テスト', memo: '最終確認', estimate: 60, type: 'exam', completed: false, x: 560, y: 120 },
    ],
    edges: [
      { id: 'e1', from: 'n1', to: 'n2' },
      { id: 'e2', from: 'n2', to: 'n3' },
    ],
    milestones: [],
    lastWorkedDate: null,
    retrospective: null
  };

  await createTask(sampleTask, userId);

  // ノードとエッジも保存
  if (sampleTask.nodes?.length > 0) {
    await supabase.from('nodes').insert(
      sampleTask.nodes.map(node => ({
        id: node.id,
        task_id: sampleTask.id,
        title: node.title,
        memo: node.memo,
        estimate: node.estimate,
        type: node.type,
        completed: node.completed,
        x: node.x,
        y: node.y
      }))
    );
  }

  if (sampleTask.edges?.length > 0) {
    await supabase.from('edges').insert(
      sampleTask.edges.map(edge => ({
        id: edge.id,
        task_id: sampleTask.id,
        from_node: edge.from,
        to_node: edge.to
      }))
    );
  }

  return sampleTask;
}
