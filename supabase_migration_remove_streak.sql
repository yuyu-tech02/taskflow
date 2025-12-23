-- 既存のテーブルからstreak列を削除するマイグレーション
-- Supabase管理画面の「SQL Editor」で実行してください

ALTER TABLE tasks DROP COLUMN IF EXISTS streak;
