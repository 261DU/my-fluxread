"use client";

import React, { useState } from "react";
import { KeyRound, User, Server, Loader2, AlertCircle } from "lucide-react";
import { authApi, type AuthStatus } from "@/lib/api";

interface LoginScreenProps {
  configuredUrls?: string[];
  initialError?: string;
  onSuccess: (status: AuthStatus) => void;
}

export function LoginScreen({
  configuredUrls = [],
  initialError,
  onSuccess,
}: LoginScreenProps) {
  const [authType, setAuthType] = useState<"token" | "basic">("token");
  const [enteredUrl, setEnteredUrl] = useState<string>();
  const url = enteredUrl ?? configuredUrls[0] ?? "";
  const [token, setToken] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError || "");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await authApi.login({
        url,
        authType,
        token: authType === "token" ? token : undefined,
        username: authType === "basic" ? username : undefined,
        password: authType === "basic" ? password : undefined,
      });
      onSuccess(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "连接失败，请检查配置");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center bg-bg-secondary p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl tactile-surface p-7 sm:p-8 animate-pop-in">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-16 h-16 rounded-2xl overflow-hidden tactile-surface p-1 mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="my-fluxread"
              className="w-full h-full object-cover rounded-xl"
            />
          </div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-text-primary">
            my-fluxread
          </h1>
          <p className="text-sm text-text-muted mt-1">
            连接你的 Miniflux 实例，开始清爽阅读
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl tactile-inset mb-5">
          <button
            type="button"
            onClick={() => setAuthType("token")}
            className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-all ${
              authType === "token"
                ? "tactile-pill-active text-text-primary"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            API Token (推荐)
          </button>
          <button
            type="button"
            onClick={() => setAuthType("basic")}
            className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-all ${
              authType === "basic"
                ? "tactile-pill-active text-text-primary"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            <User className="w-3.5 h-3.5" />
            用户名 / 密码
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="miniflux-server" className="block text-xs font-medium text-text-secondary mb-1.5">
              Miniflux 服务器地址
            </label>
            <div className="relative">
              <Server className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="miniflux-server"
                type="url"
                required
                value={url}
                onChange={(e) => setEnteredUrl(e.target.value)}
                list={configuredUrls.length ? "miniflux-servers" : undefined}
                placeholder="https://miniflux.example.com"
                className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm rounded-xl border border-border-subtle bg-bg-primary text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
              {configuredUrls.length > 0 && (
                <datalist id="miniflux-servers">
                  {configuredUrls.map((address) => <option key={address} value={address} />)}
                </datalist>
              )}
            </div>
          </div>

          {authType === "token" ? (
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1.5">
                API Token
              </label>
              <input
                type="password"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="在 Miniflux 设置 → API Keys 中创建"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-border-subtle bg-bg-primary text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1.5">
                  用户名
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-border-subtle bg-bg-primary text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1.5">
                  密码
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-border-subtle bg-bg-primary text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </div>
            </>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !url}
            className="w-full py-2.5 px-4 rounded-xl tactile-btn-primary text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? "正在连接..." : "连接并登录"}
          </button>
        </form>

        <p className="text-[11px] text-text-muted text-center mt-5 leading-relaxed">
          登录凭证保存在服务端。浏览器通过 HttpOnly Cookie 保持会话。
        </p>
      </div>
    </div>
  );
}
