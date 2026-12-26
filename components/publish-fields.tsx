"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/provider";

export type PublishDraft = {
  format: "feed" | "story";
  mediaUrl: string;
  caption: string;
  // datetime-local value in the viewer's own time zone; empty means now.
  scheduledAt: string;
};

export const EMPTY_PUBLISH_DRAFT: PublishDraft = { format: "feed", mediaUrl: "", caption: "", scheduledAt: "" };

const inputClass =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-zinc-500 focus:border-accent/40 focus:outline-none";

export default function PublishFields({ draft, onChange }: { draft: PublishDraft; onChange: (draft: PublishDraft) => void }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "failed">("idle");
  const set = (patch: Partial<PublishDraft>) => onChange({ ...draft, ...patch });

  async function upload(file: File) {
    setStatus("uploading");
    set({ mediaUrl: "" });
    try {
      const res = await fetch("/api/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: file.name, contentType: file.type }),
      });
      const payload = await res.json();
      if (!payload.success) throw new Error(payload.error);
      // Straight to storage: our own server limits request size.
      const put = await fetch(payload.data.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) throw new Error("upload failed");
      set({ mediaUrl: payload.data.publicUrl });
      setStatus("done");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <select value={draft.format} onChange={(e) => set({ format: e.target.value as PublishDraft["format"] })} className={inputClass}>
        <option value="feed">{t("Post or reel")}</option>
        <option value="story">{t("Story")}</option>
      </select>
      <label className="block space-y-1 text-sm text-foreground">
        {t("Photo or video (JPG, PNG, MP4, MOV)")}
        <input
          type="file"
          accept="image/jpeg,image/png,video/mp4,video/quicktime"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
          className="block w-full text-sm text-muted"
        />
      </label>
      {status !== "idle" && (
        <p className={`text-xs ${status === "failed" ? "text-error" : "text-muted"}`}>
          {status === "uploading" ? t("Uploading…") : status === "done" ? t("File ready.") : t("The upload failed. Try again.")}
        </p>
      )}
      {draft.format === "feed" ? (
        <textarea
          value={draft.caption}
          onChange={(e) => set({ caption: e.target.value })}
          placeholder={t("Caption")}
          rows={4}
          maxLength={2200}
          className={`${inputClass} resize-none`}
        />
      ) : (
        <p className="text-xs text-muted">{t("Stories show no caption. The campaign answers replies to any of your stories.")}</p>
      )}
      <label className="block space-y-1 text-sm text-foreground">
        {t("When (leave empty to publish now)")}
        <input type="datetime-local" value={draft.scheduledAt} onChange={(e) => set({ scheduledAt: e.target.value })} className={inputClass} />
      </label>
    </div>
  );
}
