import React, { useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const AuthScreen = () => {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!email.trim() || !password) {
      setError('メールアドレスとパスワードを入力してください。');
      return;
    }

    if (!supabase) {
      setError('Supabaseの設定が未完了です。');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });
        if (signInError) {
          setError(signInError.message);
        }
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password
        });
        if (signUpError) {
          setError(signUpError.message);
        } else if (!data.session) {
          setMessage('確認メールを送信しました。受信トレイをご確認ください。');
        }
      }
    } catch (err) {
      setError('認証に失敗しました。時間をおいて再度お試しください。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#111827', color: '#E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{
        width: '100%',
        maxWidth: 420,
        background: '#1F2937',
        borderRadius: 16,
        padding: 24,
        border: '1px solid #374151',
        boxShadow: '0 10px 30px rgba(0,0,0,0.3)'
      }}>
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: 'white', marginBottom: 6 }}>TaskFlow</div>
          <div style={{ fontSize: 14, color: '#9CA3AF' }}>
            {mode === 'login' ? 'ログインして続行' : '新規登録して開始'}
          </div>
        </div>

        {!isSupabaseConfigured && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            color: '#FCA5A5',
            padding: 12,
            borderRadius: 10,
            fontSize: 13,
            marginBottom: 16
          }}>
            Supabaseが未設定です。.env に VITE_SUPABASE_URL と VITE_SUPABASE_ANON_KEY を設定してください。
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 13, color: '#9CA3AF', marginBottom: 6 }}>メールアドレス</label>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={{
                width: '100%',
                padding: 12,
                background: '#374151',
                border: '1px solid #4B5563',
                borderRadius: 10,
                color: 'white',
                fontSize: 14,
                outline: 'none'
              }}
              disabled={!isSupabaseConfigured || loading}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, color: '#9CA3AF', marginBottom: 6 }}>パスワード</label>
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="6文字以上"
              style={{
                width: '100%',
                padding: 12,
                background: '#374151',
                border: '1px solid #4B5563',
                borderRadius: 10,
                color: 'white',
                fontSize: 14,
                outline: 'none'
              }}
              disabled={!isSupabaseConfigured || loading}
            />
          </div>

          {error && (
            <div style={{ color: '#F87171', fontSize: 13, marginBottom: 12 }}>
              {error}
            </div>
          )}

          {message && (
            <div style={{ color: '#34D399', fontSize: 13, marginBottom: 12 }}>
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={!isSupabaseConfigured || loading}
            style={{
              width: '100%',
              padding: 12,
              background: '#3B82F6',
              border: 'none',
              borderRadius: 10,
              color: 'white',
              fontSize: 15,
              cursor: !isSupabaseConfigured || loading ? 'not-allowed' : 'pointer',
              opacity: !isSupabaseConfigured || loading ? 0.6 : 1
            }}
          >
            {loading ? '処理中...' : mode === 'login' ? 'ログイン' : '新規登録'}
          </button>
        </form>

        <div style={{ marginTop: 16, fontSize: 13, color: '#9CA3AF', textAlign: 'center' }}>
          {mode === 'login' ? 'アカウントがありませんか？' : 'すでにアカウントがありますか？'}
          <button
            type="button"
            onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setMessage(''); }}
            style={{
              marginLeft: 6,
              background: 'none',
              border: 'none',
              color: '#60A5FA',
              cursor: 'pointer',
              fontSize: 13
            }}
            disabled={loading}
          >
            {mode === 'login' ? '新規登録' : 'ログイン'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuthScreen;
