# TaskFlow バックエンド概要

## 現在の構成

### フロントエンド（現状）
- **技術スタック**: React 18 + Vite + JavaScript
- **状態管理**: React Hooks (useState, useEffect, useCallback)
- **データ永続化**: LocalStorage（設定・オンボーディング状態のみ）
- **スタイリング**: インラインスタイル
- **制限**: タスクデータはメモリのみ（リロードで消失）

### バックエンド（未実装）
現時点では**完全にフロントエンドのみ**で動作するアプリケーション。

---

## バックエンドの必要性

### 現状の課題

❌ **データ永続化の欠如**
- タスクデータがブラウザリロードで消失
- LocalStorageにタスクを保存していない

❌ **複数デバイス同期不可**
- PC、スマホ、タブレット間でデータ共有できない

❌ **バックアップなし**
- データ損失のリスク

❌ **コラボレーション不可**
- 他ユーザーとのタスク共有・共同編集ができない

❌ **高度な分析機能なし**
- 統計情報の蓄積・分析ができない

---

## バックエンド実装内容

### 1. データ永続化・管理

#### データベース設計

```sql
-- Users テーブル
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255),
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tasks テーブル
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  deadline DATE,
  streak INTEGER DEFAULT 0,
  last_worked_date DATE,
  retrospective TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Nodes テーブル（ステップ）
CREATE TABLE nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  memo TEXT,
  estimate INTEGER DEFAULT 0,
  type VARCHAR(50) NOT NULL, -- 'input', 'practice', 'review', 'exam'
  completed BOOLEAN DEFAULT FALSE,
  x INTEGER NOT NULL,
  y INTEGER NOT NULL,
  actual_time INTEGER,
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Edges テーブル（依存関係）
CREATE TABLE edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  from_node_id UUID NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
  to_node_id UUID NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(task_id, from_node_id, to_node_id)
);

-- Milestones テーブル
CREATE TABLE milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  required_node_ids UUID[] NOT NULL,
  achieved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Settings テーブル（ユーザー設定）
CREATE TABLE settings (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  show_critical_path BOOLEAN DEFAULT FALSE,
  enable_keyboard_shortcuts BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### REST API エンドポイント

```
■ 認証
POST   /api/auth/register          # 新規登録
POST   /api/auth/login             # ログイン
POST   /api/auth/logout            # ログアウト
POST   /api/auth/refresh           # トークン更新
GET    /api/auth/me                # 現在のユーザー情報

■ タスク管理
GET    /api/tasks                  # タスク一覧取得
POST   /api/tasks                  # タスク作成
GET    /api/tasks/:id              # タスク詳細取得
PUT    /api/tasks/:id              # タスク更新
DELETE /api/tasks/:id              # タスク削除

■ ノード管理
GET    /api/tasks/:id/nodes        # ノード一覧
POST   /api/tasks/:id/nodes        # ノード作成
PUT    /api/nodes/:id              # ノード更新
DELETE /api/nodes/:id              # ノード削除

■ エッジ管理
POST   /api/tasks/:id/edges        # エッジ作成
DELETE /api/edges/:id              # エッジ削除

■ マイルストーン管理
GET    /api/tasks/:id/milestones   # マイルストーン一覧
POST   /api/tasks/:id/milestones   # マイルストーン作成
PUT    /api/milestones/:id         # マイルストーン更新
DELETE /api/milestones/:id         # マイルストーン削除

■ 設定
GET    /api/settings               # 設定取得
PUT    /api/settings               # 設定更新

■ データ管理
GET    /api/tasks/:id/export       # JSON エクスポート
POST   /api/tasks/import           # JSON インポート
GET    /api/tasks/:id/report       # CSV レポート生成

■ 分析・統計
GET    /api/analytics/streak-history      # ストリーク履歴
GET    /api/analytics/completion-rate     # 完了率推移
GET    /api/analytics/time-accuracy       # 時間見積もり精度

■ テンプレート
GET    /api/templates              # テンプレート一覧
POST   /api/templates              # テンプレート保存
GET    /api/templates/:id          # テンプレート取得
DELETE /api/templates/:id          # テンプレート削除
```

---

### 2. 認証・認可

#### 機能
- ユーザー登録・ログイン
- JWT トークン発行・検証
- パスワードハッシュ化（bcrypt）
- セッション管理
- ソーシャルログイン（Google/GitHub OAuth）

#### セキュリティ対策
- HTTPS通信必須
- CORS設定
- Rate Limiting（API制限）
- SQL Injection対策（ORMプリペアドステートメント）
- XSS対策
- CSRF トークン
- データ暗号化（at rest / in transit）

---

### 3. リアルタイム同期

#### WebSocket / Server-Sent Events

**機能:**
- 複数デバイス間でのデータ同期
- タスク更新の即座反映
- 共同編集機能（将来拡張）

**実装例（Socket.io）:**
```javascript
// サーバー側
io.on('connection', (socket) => {
  // ユーザーの部屋に参加
  socket.on('join:task', (taskId) => {
    socket.join(`task:${taskId}`);
  });

  // タスク更新をブロードキャスト
  socket.on('task:update', (data) => {
    // DBに保存
    await saveTask(data);
    // 同じタスクを見ている他のクライアントに通知
    socket.to(`task:${data.taskId}`).emit('task:updated', data);
  });
});

// クライアント側
socket.on('task:updated', (data) => {
  // UIを更新
  updateTaskInState(data);
});
```

---

### 4. 分析・統計機能

#### バックエンドで計算・保存

**機能:**
- タスク完了率の推移グラフ
- 平均作業時間の分析
- ストリーク統計（最長記録など）
- クリティカルパス分析の履歴
- 見積もり精度分析（estimate vs actual）

**レスポンス例:**
```json
GET /api/analytics/streak-history
{
  "userId": "user123",
  "streakHistory": [
    { "date": "2025-01-15", "streak": 1 },
    { "date": "2025-01-16", "streak": 2 },
    { "date": "2025-01-17", "streak": 3 }
  ],
  "longestStreak": 15,
  "currentStreak": 3
}
```

---

### 5. 通知機能

#### バックエンドから送信

**通知タイプ:**
- 締め切りリマインダー（メール/プッシュ通知）
- ストリーク維持の通知
- マイルストーン達成通知
- 週次レポート（進捗サマリー）

**実装技術:**
- メール: SendGrid / AWS SES
- プッシュ通知: Firebase Cloud Messaging (FCM)
- スケジューラ: node-cron / Bull Queue

**実装例:**
```javascript
// 毎日9時に締め切り通知
cron.schedule('0 9 * * *', async () => {
  const upcomingTasks = await getTasksDueSoon();
  upcomingTasks.forEach(task => {
    sendEmail({
      to: task.user.email,
      subject: `${task.name}の締め切りが近づいています`,
      body: `締め切り: ${task.deadline}`
    });
  });
});
```

---

### 6. データエクスポート/インポート

#### 機能
- JSON形式でのエクスポート
- CSV形式でのレポート出力
- 他ユーザーとのタスク共有
- テンプレート機能（タスクの再利用）

**エクスポート形式例:**
```json
{
  "task": {
    "name": "英語テスト100点",
    "deadline": "2025-02-15",
    "nodes": [...],
    "edges": [...],
    "milestones": [...]
  },
  "exportedAt": "2025-01-23T12:00:00Z",
  "version": "1.0"
}
```

---

### 7. バックアップ・復元

#### 機能
- 自動バックアップ（日次/週次）
- ポイントインタイム復元
- データバージョニング（履歴管理）
- 誤削除からの復旧

---

### 8. パフォーマンス最適化

#### キャッシング（Redis）
- セッション管理
- クリティカルパス計算結果のキャッシュ
- よく使うクエリの結果キャッシュ

#### データベース最適化
- インデックス設計
  ```sql
  CREATE INDEX idx_tasks_user_id ON tasks(user_id);
  CREATE INDEX idx_nodes_task_id ON nodes(task_id);
  CREATE INDEX idx_edges_task_id ON edges(task_id);
  ```
- クエリ最適化
- コネクションプーリング

---

## 推奨技術スタック

### パターン1: Node.js フルスタック

```yaml
バックエンド: Express.js / Fastify
データベース: PostgreSQL
ORM: Prisma / TypeORM
認証: Passport.js / JWT
リアルタイム: Socket.io
キャッシュ: Redis
ストレージ: AWS S3 / Cloudinary
ホスティング: Vercel / Railway / Render / AWS
```

**メリット:**
- JavaScriptでフロント・バック統一
- 豊富なライブラリ
- スケーラブル

**デメリット:**
- インフラ管理が必要
- セキュリティ対策を自前実装

---

### パターン2: Firebase/Supabase（BaaS）

```yaml
バックエンド: Supabase（PostgreSQL + REST API）
認証: Supabase Auth
リアルタイム: Supabase Realtime（WebSocket）
ストレージ: Supabase Storage
サーバーレス関数: Edge Functions
ホスティング: Vercel + Supabase
```

**メリット:**
- 開発速度が非常に速い
- インフラ管理不要
- リアルタイム同期が簡単
- 無料枠が充実

**デメリット:**
- ベンダーロックイン
- カスタマイズ性が低い

---

### パターン3: GraphQL

```yaml
バックエンド: Apollo Server
データベース: PostgreSQL
ORM: TypeORM / Prisma
認証: Auth0
リアルタイム: GraphQL Subscriptions
キャッシュ: Apollo Client Cache
ホスティング: AWS / Heroku
```

**メリット:**
- 柔軟なデータ取得
- 型安全性（TypeScript連携）
- リアルタイム対応

**デメリット:**
- 学習コストが高い
- 複雑性が増す

---

## 実装優先順位

### Phase 1: MVP（最小限の機能）

✅ **必須機能**
1. ユーザー認証（登録・ログイン）
2. タスクCRUD API
3. ノード/エッジCRUD API
4. データ永続化（PostgreSQL）

**実装期間:** 2-3週間

---

### Phase 2: 機能拡張

✅ **追加機能**
5. リアルタイム同期（WebSocket）
6. 設定の保存・取得
7. エクスポート/インポート
8. 基本的な分析機能

**実装期間:** 2-3週間

---

### Phase 3: 高度な機能

✅ **拡張機能**
9. 通知機能（メール/プッシュ）
10. テンプレート機能
11. 共同編集
12. 詳細な統計・分析

**実装期間:** 3-4週間

---

## API レスポンス例

### GET /api/tasks/:id

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "英語テスト100点",
  "deadline": "2025-02-15",
  "streak": 2,
  "lastWorkedDate": "2025-01-16",
  "nodes": [
    {
      "id": "n1",
      "title": "文法Unit1を勉強",
      "memo": "現在進行形",
      "type": "input",
      "estimate": 30,
      "actualTime": 35,
      "completed": true,
      "x": 80,
      "y": 80,
      "startedAt": "2025-01-15T10:00:00Z",
      "completedAt": "2025-01-15T10:35:00Z"
    }
  ],
  "edges": [
    {
      "id": "e1",
      "from": "n1",
      "to": "n3"
    }
  ],
  "milestones": [
    {
      "id": "m1",
      "name": "文法学習完了",
      "requiredNodeIds": ["n1", "n2"],
      "achieved": true
    }
  ],
  "createdAt": "2025-01-10T08:00:00Z",
  "updatedAt": "2025-01-16T14:28:00Z"
}
```

---

## まとめ

### バックエンドの主な役割

| 役割 | 内容 |
|------|------|
| **データ永続化** | PostgreSQLでタスク・ノード・エッジを保存 |
| **認証・認可** | JWT/OAuth でユーザー管理 |
| **リアルタイム同期** | WebSocketで複数デバイス同期 |
| **分析・統計** | 進捗データの蓄積・可視化 |
| **通知** | 締め切りリマインダー・達成通知 |
| **セキュリティ** | データ暗号化・アクセス制御 |

### 推奨アプローチ

**初期開発（MVP）:**
- **Supabase** を使用して高速開発
- フロントエンドは現状のReactをそのまま活用
- 認証・DB・リアルタイム同期が簡単に実装可能

**スケール後:**
- 必要に応じてカスタムバックエンド（Node.js + PostgreSQL）に移行
- より細かいカスタマイズとパフォーマンス最適化

---

**作成日:** 2025-12-23
**バージョン:** 1.0
**対象:** TaskFlow Phase 2以降のバックエンド実装
