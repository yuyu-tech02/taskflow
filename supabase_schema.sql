-- TaskFlow Database Schema
-- Supabase管理画面の「SQL Editor」で実行してください

-- tasksテーブル
create table tasks (
  id text primary key,
  user_id uuid references auth.users not null,
  name text not null,
  deadline text,
  milestones jsonb default '[]'::jsonb,
  last_worked_date text,
  retrospective text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- nodesテーブル
create table nodes (
  id text primary key,
  task_id text references tasks(id) on delete cascade not null,
  title text not null,
  memo text,
  estimate integer default 30,
  type text not null,
  completed boolean default false,
  x real not null,
  y real not null,
  actual_time integer,
  started_at text,
  completed_at text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- edgesテーブル
create table edges (
  id text primary key,
  task_id text references tasks(id) on delete cascade not null,
  from_node text not null,
  to_node text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS (Row Level Security) を有効化
alter table tasks enable row level security;
alter table nodes enable row level security;
alter table edges enable row level security;

-- tasksのポリシー
create policy "Users can view their own tasks"
  on tasks for select
  using (auth.uid() = user_id);

create policy "Users can insert their own tasks"
  on tasks for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own tasks"
  on tasks for update
  using (auth.uid() = user_id);

create policy "Users can delete their own tasks"
  on tasks for delete
  using (auth.uid() = user_id);

-- nodesのポリシー
create policy "Users can view nodes of their tasks"
  on nodes for select
  using (exists (
    select 1 from tasks
    where tasks.id = nodes.task_id
    and tasks.user_id = auth.uid()
  ));

create policy "Users can insert nodes to their tasks"
  on nodes for insert
  with check (exists (
    select 1 from tasks
    where tasks.id = nodes.task_id
    and tasks.user_id = auth.uid()
  ));

create policy "Users can update nodes of their tasks"
  on nodes for update
  using (exists (
    select 1 from tasks
    where tasks.id = nodes.task_id
    and tasks.user_id = auth.uid()
  ));

create policy "Users can delete nodes of their tasks"
  on nodes for delete
  using (exists (
    select 1 from tasks
    where tasks.id = nodes.task_id
    and tasks.user_id = auth.uid()
  ));

-- edgesのポリシー
create policy "Users can view edges of their tasks"
  on edges for select
  using (exists (
    select 1 from tasks
    where tasks.id = edges.task_id
    and tasks.user_id = auth.uid()
  ));

create policy "Users can insert edges to their tasks"
  on edges for insert
  with check (exists (
    select 1 from tasks
    where tasks.id = edges.task_id
    and tasks.user_id = auth.uid()
  ));

create policy "Users can update edges of their tasks"
  on edges for update
  using (exists (
    select 1 from tasks
    where tasks.id = edges.task_id
    and tasks.user_id = auth.uid()
  ));

create policy "Users can delete edges of their tasks"
  on edges for delete
  using (exists (
    select 1 from tasks
    where tasks.id = edges.task_id
    and tasks.user_id = auth.uid()
  ));

-- インデックスを作成（パフォーマンス向上）
create index tasks_user_id_idx on tasks(user_id);
create index nodes_task_id_idx on nodes(task_id);
create index edges_task_id_idx on edges(task_id);
