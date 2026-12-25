import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import type { CardStyleId, PlayerProfile } from "../../api/types";
import { useVeoLibrary } from "../../api/veo";
import { connectionShown } from "../../lib/connections";
import { storageRemove } from "../../lib/safeStorage";
import { useVeoTeam } from "../../lib/useHomeTeams";
import { veoClubChoices } from "../../lib/veoPlayer";
import { Button } from "../ui/Button";
import { PhotoCropper } from "./PhotoCropper";
import { CARD_STYLES, PlayerCard } from "./PlayerCard";

const NO_TOTALS = { matches: 0, moments: 0, unwatched: 0, favourites: 0 };

/** Spec 1670: with no Hudl in the library no tag names a player, so the details are typed in: name,
 *  number, position, club, card style and a photo. Saving makes them "my player" and opens their hub.
 *  `another`: there are players to choose from above it already. */
export function AddPlayerForm({ another = false }: { another?: boolean }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const veoTeam = useVeoTeam();
  const veo = useVeoLibrary();
  const veoShown = connectionShown("veo");
  const clubs = useMemo(() => veoClubChoices(veoShown ? veo.data : undefined, veoTeam), [veoShown, veo.data, veoTeam]);
  const [form, setForm] = useState({ display_name: "", shirt_number: "", position: "", card_style: "classic" as CardStyleId });
  // Untouched, "Plays for" follows the Veo team setting once it has loaded.
  const [typedClub, setTypedClub] = useState<string | null>(null);
  const club = typedClub ?? veoTeam ?? "";
  const [photo, setPhoto] = useState<File>();
  const [cropping, setCropping] = useState<File>();
  const photoInput = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  // Kept once made, so a photo that fails is retried without making the player twice.
  const [made, setMade] = useState<PlayerProfile>();
  const listId = useId();
  const name = form.display_name.trim();

  const save = useMutation({
    mutationFn: async () => {
      const details = { display_name: name, shirt_number: form.shirt_number.trim(), position: form.position.trim(), club_name: club.trim(), card_style: form.card_style };
      const player = made ? await api.updatePlayer(made.id, details) : await api.createPlayer(details);
      setMade(player);
      storageRemove("fm.hudl.player");
      if (photo) {
        await api.uploadPhoto(player.id, photo).catch((e: Error) => { throw new Error(`The details are saved, but the photo was not: ${e.message}`); });
      }
      return player;
    },
    onSuccess: (player) => navigate(`/player/${player.id}`),
    onSettled: () => void qc.invalidateQueries(),
  });

  const draft: PlayerProfile = {
    id: 0, display_name: name || "Your player", shirt_number: form.shirt_number.trim() || null, position: form.position.trim() || null,
    club_name: club.trim() || null, card_style: form.card_style, photo_url: preview, is_primary: true, totals: NO_TOTALS, categories: [], teams: [],
    per_match: [], teammates: [], first_match_date: null, latest_match_date: null,
  };

  return (
    <section aria-label="Add your player" className={`panel p-5 sm:p-6 ${another ? "mt-6" : "mb-6"}`}>
      <div className="grid gap-6 md:grid-cols-[265px_minmax(0,1fr)] md:items-start">
        {/* On a phone the card comes after the boxes it previews, so the form is not a screen away. */}
        <div className="order-last min-w-0 pt-2 md:order-first">
          <PlayerCard player={draft} caption="Preview" />
        </div>
        <form className="grid min-w-0 gap-3 sm:grid-cols-3" onSubmit={(e: FormEvent) => { e.preventDefault(); if (name) save.mutate(); }}>
          <div className="sm:col-span-3">
            <h2 className="text-lg font-semibold">{another ? "Add another player" : "Player details"}</h2>
            <p className="mt-1 max-w-2xl text-sm text-fg-muted">
              Veo does not say which player is which yet, so there is nobody to pick from. Type in your player&rsquo;s details and add a photo;
              you can change any of it later.
            </p>
          </div>
          <div className="space-y-2 rounded-xl border border-white/10 bg-ink-900/60 p-3 sm:col-span-3">
            <p className="text-sm text-fg-muted">Photo</p>
            <div className="flex flex-wrap items-center gap-2">
              <input ref={photoInput} type="file" accept="image/*" aria-label="Choose a photo" className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setCropping(f);
                  e.target.value = "";
                }} />
              {/* The card shows the photo as it will look; this small copy is for a phone, where the card is further down. */}
              {preview && <img src={preview} alt="" className="size-10 rounded-full object-cover ring-1 ring-white/20 md:hidden" />}
              <Button type="button" onClick={() => photoInput.current?.click()}><Camera size={15} aria-hidden /> {photo ? "Change photo" : "Add photo"}</Button>
              {photo && <Button type="button" variant="ghost" onClick={() => setPhoto(undefined)}><Trash2 size={15} aria-hidden /> Remove photo</Button>}
            </div>
            <p className="text-xs text-fg-subtle">Any photo size. You position, resize and crop it before it is saved, and its location and camera details are removed.</p>
            {cropping && <PhotoCropper file={cropping} onCancel={() => setCropping(undefined)} onSave={(cropped) => { setCropping(undefined); setPhoto(cropped); }} />}
          </div>
          <label className="space-y-1 text-sm sm:col-span-3">
            <span className="text-fg-muted">Player&rsquo;s name</span>
            <input className="field" aria-label="Player's name" required maxLength={200} autoComplete="off" value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-fg-muted">Shirt number</span>
            <input className="field" maxLength={10} inputMode="numeric" value={form.shirt_number} onChange={(e) => setForm({ ...form, shirt_number: e.target.value })} />
          </label>
          <label className="space-y-1 text-sm sm:col-span-2">
            <span className="text-fg-muted">Position</span>
            <input className="field" maxLength={40} placeholder="e.g. Goalkeeper" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
          </label>
          <label className="space-y-1 text-sm sm:col-span-3">
            <span className="text-fg-muted">Plays for</span>
            <input className="field" aria-label="Plays for" maxLength={200} list={listId} placeholder="e.g. Riverside Juniors" value={club} onChange={(e) => setTypedClub(e.target.value)} />
            <datalist id={listId}>{clubs.map((c) => <option key={c} value={c} />)}</datalist>
            <span className="block text-xs text-fg-subtle">
              The club&rsquo;s crest is found automatically.{veoShown && " The hub shows this club's matches from Veo."}
            </span>
          </label>
          <fieldset className="space-y-2 text-sm sm:col-span-3">
            <legend className="mb-2 text-fg-muted">Card style</legend>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {CARD_STYLES.map((s) => (
                <label key={s.id} className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-xs ${form.card_style === s.id ? "border-accent bg-accent/10 text-fg" : "border-white/10 text-fg-muted hover:border-white/30"}`}>
                  <input type="radio" name="new_card_style" value={s.id} className="sr-only" checked={form.card_style === s.id} onChange={() => setForm({ ...form, card_style: s.id })} />
                  <span aria-hidden className="h-8 w-6 rounded-md ring-1 ring-white/20 [clip-path:polygon(0_10%,20%_0,80%_0,100%_10%,100%_78%,50%_100%,0_78%)]" style={{ background: s.swatch }} />
                  {s.label}
                </label>
              ))}
            </div>
          </fieldset>
          {save.isError && (
            <p role="alert" className="text-sm text-danger sm:col-span-3">{save.error.message}</p>
          )}
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <Button type="submit" variant="primary" disabled={!name || save.isPending}>{save.isPending ? "Saving" : "Save my player"}</Button>
            {made && save.isError && <Link to={`/player/${made.id}`} className="text-sm text-accent hover:underline">Open {made.display_name} without a photo</Link>}
          </div>
        </form>
      </div>
    </section>
  );
}
