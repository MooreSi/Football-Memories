import { type FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { useLabAdmin } from "../../api/labAdmin";
import { Button } from "../ui/Button";
import { Spinner } from "../ui/Spinner";

type KeyStatus = { available: boolean; saved: boolean };
const URL = "/_admin/api/commentary-key";
const KEY = ["commentary-key"];

/** Spec 1580. Mounted only after AdvancedSettings verifies full admin access. Reference 01 panels.
 *  The gateway keeps the key and only ever says whether one is saved. */
export function CommentaryKeySettings({ admin }: { admin: ReturnType<typeof useLabAdmin> }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState("");
  const [removing, setRemoving] = useState(false);
  const status = useQuery<KeyStatus>({ queryKey: KEY, retry: false, queryFn: async () => {
    const r = await fetch(URL, { credentials: "same-origin", cache: "no-store" });
    if (r.status === 404) return { available: false, saved: false }; // a gateway from before spec 1580
    if (!r.ok) throw new Error("The Claude API key setting could not be loaded.");
    return r.json() as Promise<KeyStatus>;
  } });
  // gcTime 0: the pasted key is not kept in memory once it is saved.
  const change = useMutation({ gcTime: 0, mutationFn: async (key: string | null) => {
    const me = await admin.refetch();
    if (!me.data?.admin || !me.data.csrf) throw new Error("Please sign in again.");
    const r = await fetch(URL, key === null
      ? { method: "DELETE", credentials: "same-origin", headers: { "X-CSRF-Token": me.data.csrf } }
      : { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": me.data.csrf }, body: JSON.stringify({ key }) });
    const answer = await r.json().catch(() => null) as (KeyStatus & { detail?: unknown }) | null;
    if (!r.ok || !answer) throw new Error(typeof answer?.detail === "string" ? answer.detail : "The key could not be changed. Try again.");
    return { available: answer.available, saved: answer.saved };
  }, onSuccess: data => {
    client.setQueryData(KEY, data);
    void client.invalidateQueries({ queryKey: ["commentary"] });
    setDraft(""); setRemoving(false);
  } });
  if (status.data && !status.data.available) return null;
  const saved = status.data?.saved;
  function submit(event: FormEvent) { event.preventDefault(); if (draft.trim()) change.mutate(draft.trim(), { onSuccess: () => change.reset() }); }
  return <div className="space-y-3 border-t border-line pt-4">
    <h3 className="font-semibold">AI Commentary</h3>
    {status.isPending ? <Spinner label="Checking the Claude API key" /> : status.isError ? <p role="alert" className="text-sm text-danger">{status.error.message}</p> : <>
      <p className="text-sm text-fg-muted">Match commentaries are written by Claude with your API key, up to 30 a day across all families. Create a key in the <a className="underline" href="https://platform.claude.com" target="_blank" rel="noreferrer">Claude Console</a>, and make sure the account has credit.</p>
      <p role="status" className={`text-sm ${saved ? "text-ok" : "text-fg-muted"}`}>{saved ? "Key saved. AI Commentary is on." : "No key saved. AI Commentary is off."}</p>
      <form onSubmit={submit} className="space-y-3">
        <label className="block max-w-xl space-y-1 text-sm"><span>Claude API key</span>
          <input type="password" autoComplete="off" spellCheck={false} className="field" value={draft} disabled={change.isPending}
            onChange={e => { setDraft(e.target.value); change.reset(); }} placeholder={saved ? "Paste a new key to replace the saved one" : "sk-ant-..."} /></label>
        <p className="text-xs text-fg-subtle">Kept in a private file on the Mac mini. It is never shown again, here or to anyone else.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="primary" disabled={change.isPending || !draft.trim()}>{change.isPending ? "Saving…" : "Save key"}</Button>
          {saved && !removing && <Button type="button" disabled={change.isPending} onClick={() => setRemoving(true)}>Remove key</Button>}
          {saved && removing && <>
            <Button type="button" disabled={change.isPending} onClick={() => change.mutate(null)}>Yes, remove key</Button>
            <Button type="button" disabled={change.isPending} onClick={() => setRemoving(false)}>Keep key</Button>
          </>}
        </div>
      </form>
      {change.isError && <p role="alert" className="text-sm text-danger">{change.error.message}</p>}
    </>}
  </div>;
}
