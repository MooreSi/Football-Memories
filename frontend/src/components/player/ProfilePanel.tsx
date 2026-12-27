import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Pencil, Shield, Shirt, Trash2 } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { api } from "../../api/client";
import type { CardStyleId, PlayerProfile } from "../../api/types";
import { clubsToSave, playerClubs } from "../../lib/playerClubs";
import { CARD_STYLES } from "./PlayerCard";
import { TeamsField } from "./TeamsField";
import { Button } from "../ui/Button";
import { PhotoCropper } from "./PhotoCropper";

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="profile-chip inline-flex items-center gap-2 rounded-xl border border-white/10 bg-ink-800/80 px-3.5 py-2 text-sm">
      {children}
    </span>
  );
}

const NONE: string[] = [];

/** Reference 03's "My teams / My numbers / My roles / My teammates" panels. Spec 1840: `found` is the teams of the
 *  matches the player is named in, for a player with none saved; `choices` the clubs to offer when editing. */
export function ProfilePanel({ player, found = NONE, choices = NONE }: { player: PlayerProfile; found?: string[]; choices?: string[] }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    display_name: player.display_name, shirt_number: player.shirt_number ?? "", position: player.position ?? "",
    card_style: (player.card_style ?? "classic") as CardStyleId,
  });
  const saved = playerClubs(player), teams = saved.length ? saved : found;
  const [typed, setTyped] = useState<string[] | null>(null);
  const save = useMutation({
    mutationFn: () => api.updatePlayer(player.id, { ...form, ...clubsToSave(typed ?? teams) }),
    onSuccess: () => {
      setEditing(false);
      void qc.invalidateQueries();
    },
  });
  const keep = useMutation({ mutationFn: () => api.updatePlayer(player.id, clubsToSave(found)), onSuccess: () => void qc.invalidateQueries() });
  const photoInput = useRef<HTMLInputElement>(null);
  const [cropping, setCropping] = useState<File>();
  const upload = useMutation({
    mutationFn: (file: File) => api.uploadPhoto(player.id, file),
    onSuccess: () => void qc.invalidateQueries(),
  });
  const removePhoto = useMutation({
    mutationFn: () => api.removePhoto(player.id),
    onSuccess: () => void qc.invalidateQueries(),
  });
  const photoError = (upload.error ?? removePhoto.error) as Error | null;

  return (
    <div className={editing ? "profile-editing h-full" : "h-full"}>
      <section aria-label="Teams and numbers" className="panel h-full space-y-5 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Teams</h2>
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
              <Pencil size={14} aria-hidden /> Edit
            </button>
          )}
        </div>
        {player.teams.length > 0 && <div className="flex flex-wrap gap-2">
          {player.teams.map((t) => (
            <Chip key={`${t.team_name}-${t.season_label}`}>
              <Shield size={15} className="text-accent" aria-hidden />
              {t.team_name}
              <span className="text-xs text-fg-muted">
                {[t.age_group, t.season_label].filter(Boolean).join(" · ")}
              </span>
            </Chip>
          ))}
        </div>}

        {editing ? (
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <div className="space-y-2 rounded-xl border border-white/10 bg-ink-900/60 p-3 sm:col-span-3">
              <p className="text-sm text-fg-muted">Photo</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={photoInput}
                  type="file"
                  accept="image/*"
                  aria-label="Choose a photo"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    // Owner request: always position, resize and crop before saving.
                    if (f) setCropping(f);
                    e.target.value = "";
                  }}
                />

                <Button type="button" onClick={() => photoInput.current?.click()} disabled={upload.isPending}>
                  <Camera size={15} aria-hidden /> {upload.isPending ? "Uploading" : player.photo_url ? "Change photo" : "Add photo"}
                </Button>

                {player.photo_url && (
                  <Button type="button" variant="ghost" onClick={() => removePhoto.mutate()} disabled={removePhoto.isPending}>
                    <Trash2 size={15} aria-hidden /> Remove photo
                  </Button>
                )}
              </div>
              <p className="text-xs text-fg-subtle">
                Any photo size. You position, resize and crop it before it is saved. Stored only on this computer,
                with location and camera details removed.
              </p>
              {photoError && <p role="alert" className="text-sm text-danger">{photoError.message}</p>}
              {cropping && (
                <PhotoCropper file={cropping} onCancel={() => setCropping(undefined)}
                  onSave={(photo) => { setCropping(undefined); upload.mutate(photo); }} />
              )}
            </div>
            <label className="space-y-1 text-sm sm:col-span-3">
              <span className="text-fg-muted">Display name</span>
              <input className="field" required value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-fg-muted">Shirt number</span>
              <input className="field" maxLength={10} value={form.shirt_number} onChange={(e) => setForm({ ...form, shirt_number: e.target.value })} />
            </label>
            <label className="space-y-1 text-sm sm:col-span-2">
              <span className="text-fg-muted">Position</span>
              <input className="field" maxLength={40} placeholder="e.g. Goalkeeper" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
            </label>
            <TeamsField value={typed ?? teams} onChange={setTyped} choices={choices} placeholder="e.g. Aston Villa"
              note="Each club's crest is found automatically and shown on the player card." />
            <fieldset className="space-y-2 text-sm sm:col-span-3">
              <legend className="mb-2 text-fg-muted">Card style</legend>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                {CARD_STYLES.map((s) => (
                  <label key={s.id} className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-xs ${form.card_style === s.id ? "border-accent bg-accent/10 text-fg" : "border-white/10 text-fg-muted hover:border-white/30"}`}>
                    <input type="radio" name="card_style" value={s.id} className="sr-only" checked={form.card_style === s.id}
                      onChange={() => setForm({ ...form, card_style: s.id })} />
                    <span aria-hidden className="h-8 w-6 rounded-md ring-1 ring-white/20 [clip-path:polygon(0_10%,20%_0,80%_0,100%_10%,100%_78%,50%_100%,0_78%)]" style={{ background: s.swatch }} />
                    {s.label}
                  </label>
                ))}
              </div>
            </fieldset>
            {save.isError && <p role="alert" className="text-sm text-danger sm:col-span-3">{(save.error as Error).message}</p>}
            <div className="flex gap-2 sm:col-span-3">
              <Button type="submit" variant="primary" disabled={save.isPending}>Save</Button>
              <Button type="button" variant="ghost" onClick={() => { setTyped(null); setEditing(false); }}>Cancel</Button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <h3 className="mb-2 text-sm font-medium text-fg-muted">Plays for</h3>
              {teams.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {teams.map((club) => (
                    <Chip key={club}>
                      <img src={`/api/team-logo?name=${encodeURIComponent(club)}`} alt="" className="size-5 object-contain"
                        onError={(e) => { e.currentTarget.style.display = "none"; }} />
                      {club}
                    </Chip>
                  ))}
                </div>
              ) : <span className="text-sm text-fg-subtle">Not set. Edit to add the club.</span>}
              {saved.length === 0 && found.length > 0 && (
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-fg-subtle">Found from the matches {player.display_name.trim().split(/\s+/)[0]} is named in. Not saved yet.</p>
                  <Button type="button" onClick={() => keep.mutate()} disabled={keep.isPending}>{found.length === 1 ? "Keep this team" : "Keep these teams"}</Button>
                  {keep.isError && <p role="alert" className="text-sm text-danger">{(keep.error as Error).message}</p>}
                </div>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium text-fg-muted">Shirt number</h3>
              {player.shirt_number ? (
                <Chip><Shirt size={15} aria-hidden /> {player.shirt_number}</Chip>
              ) : (
                <span className="text-sm text-fg-subtle">Not set</span>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium text-fg-muted">Position</h3>
              {player.position ? <Chip>{player.position}</Chip> : <span className="text-sm text-fg-subtle">Not set</span>}
            </div>
          </div>
        )}
      </section>

    </div>
  );
}
