"use client";

/**
 * All connected accounts side by side. Nothing refreshes by itself: each load
 * wakes the database, and conversations and reach are only fetched on request.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/provider";
import type { AccountsResponse, AccountSummary } from "@/app/api/accounts/route";
import type { ConversationListItem } from "@/app/api/instagram/conversations/route";
import type { AccountStatus } from "@/lib/accounts/status";

const STATUS = {
  answering: { label: "Answering", tone: "text-success" },
  paused: { label: "Paused", tone: "text-muted" },
  disconnected: { label: "Reconnect needed", tone: "text-error" },
  "no-campaign": { label: "No active campaign", tone: "text-muted" },
  failing: { label: "Sends failing", tone: "text-error" },
} as const satisfies Record<AccountStatus, { label: string; tone: string }>;

async function getData<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json();
  if (!body.success) throw new Error(body.error);
  return body.data as T;
}

export default function AccountsPage() {
  const { t } = useI18n();
  const [data, setData] = useState<AccountsResponse | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    try {
      setData(await getData<AccountsResponse>(`/api/accounts?since=${today.toISOString()}`));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-lg font-semibold text-foreground">{t("Accounts")}</h1>
        <button type="button" onClick={() => void load()} className="text-sm text-accent hover:underline">
          {t("Refresh")}
        </button>
      </div>
      {failed && <p className="text-sm text-error">{t("Could not load the accounts")}</p>}
      {data?.accounts.length === 0 && (
        <p className="text-sm text-muted">
          {t("No Instagram account connected yet.")}{" "}
          <Link href="/settings" className="text-accent hover:underline">
            {t("Connect Instagram")}
          </Link>
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {data?.accounts.map((account) => (
          <AccountCard key={account.id} account={account} canManage={data.canManage} onChange={load} />
        ))}
      </div>
    </div>
  );
}

function AccountCard({
  account,
  canManage,
  onChange,
}: {
  account: AccountSummary;
  canManage: boolean;
  onChange: () => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationListItem[] | null>(null);
  const [reach, setReach] = useState<number | null | undefined>(undefined);
  const paused = account.status === "paused";
  const status = STATUS[account.status];
  const number = (n: number | null) => (n === null ? "—" : n.toLocaleString(locale));

  async function togglePause() {
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/accounts/${account.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paused: !paused }),
    }).catch(() => null);
    if (res?.ok) await onChange();
    else setError(t("Could not save"));
    setSaving(false);
  }

  async function show(kind: "conversations" | "reach") {
    setError(null);
    const query = `instagramAccountId=${account.id}`;
    try {
      if (kind === "conversations") {
        const data = await getData<{ conversations: ConversationListItem[] }>(`/api/instagram/conversations?${query}`);
        setConversations(data.conversations.slice(0, 5));
      } else {
        const data = await getData<{ totals: { reach: number | null } }>(`/api/instagram/overview?${query}&count=25`);
        setReach(data.totals.reach);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Could not load the accounts"));
    }
  }

  return (
    <div className="panel rounded p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-foreground">@{account.username}</h2>
          <p className={`text-sm ${status.tone}`}>● {t(status.label)}</p>
        </div>
        {canManage && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void togglePause()}
            className="shrink-0 rounded border border-border px-3 py-1.5 text-sm text-foreground hover:bg-surface-hover disabled:opacity-50"
          >
            {t(paused ? "Resume" : "Pause")}
          </button>
        )}
      </div>

      {paused && (
        <p className="text-sm text-muted">
          {t("Nothing is answered while paused. On resume, keyword comments from the last 3 days may still be answered.")}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {[
          ["Sent today", number(account.sentToday)],
          ["Failed today", number(account.failedToday)],
          ["Followers", number(account.followers)],
          ["Active campaigns", number(account.activeCampaigns)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-zinc-500">{t(label as "Followers")}</dt>
            <dd className="text-base font-semibold text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      {account.lastError && <p className="text-sm text-error break-words">{account.lastError}</p>}
      {error && <p className="text-sm text-error break-words">{error}</p>}

      <div className="flex flex-wrap gap-4 text-sm">
        <button type="button" onClick={() => void show("conversations")} className="text-accent hover:underline">
          {t("Latest conversations")}
        </button>
        {reach === undefined ? (
          <button type="button" onClick={() => void show("reach")} className="text-accent hover:underline">
            {t("See reach")}
          </button>
        ) : (
          <span className="text-muted">
            {t("Reach of the last 25 posts")}: {number(reach)}
          </span>
        )}
      </div>

      {conversations &&
        (conversations.length === 0 ? (
          <p className="text-sm text-muted">{t("No conversations yet")}</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {conversations.map((c) => (
              <li key={c.id} className="truncate text-muted">
                <span className="text-foreground">@{c.contact.username ?? "?"}</span>{" "}
                {c.lastMessage?.text ?? ""}
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
