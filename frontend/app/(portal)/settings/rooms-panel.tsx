"use client";

import { useCallback, useEffect, useState } from "react";
import { DoorOpen, Loader2, Pencil, Plus, Save, Trash2, Users, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Field, fieldAria } from "@/components/resource/field";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/resource/states";
import { ApiError } from "@/lib/api";
import { roomsApi, type Room, type RoomCreate } from "@/lib/resources";

const EMPTY: RoomCreate = {
  name: "",
  capacity: 10,
  equipment: "",
  location: "",
  is_active: true,
};

/** Gestion des salles (§ 3.4) : capacité et équipement. */
export function RoomsPanel() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Room | "new" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all: Room[] = [];
      let page = 1;
      for (;;) {
        const res = await roomsApi.list({ page });
        all.push(...res.results);
        if (!res.next) break;
        page += 1;
        if (page > 50) break;
      }
      setRooms(all);
    } catch {
      setError("Impossible de charger les salles.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function remove(room: Room) {
    if (!window.confirm(`Supprimer la salle « ${room.name} » ?`)) return;
    try {
      await roomsApi.remove(room.id);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Suppression impossible.",
      );
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Décrivez vos salles : capacité et équipement servent à la planification.
        </p>
        {editing === null && (
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" />
            Nouvelle salle
          </Button>
        )}
      </div>

      {editing !== null && (
        <RoomForm
          initial={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
          }}
        />
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <TableSkeleton cols={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : rooms.length === 0 ? (
          <EmptyState
            title="Aucune salle"
            description="Ajoutez les salles de votre institut pour les affecter aux séances."
            action={
              editing === null ? (
                <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
                  <Plus aria-hidden="true" />
                  Nouvelle salle
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Salle</TableHead>
                <TableHead>Capacité</TableHead>
                <TableHead>Équipement</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rooms.map((room) => (
                <TableRow key={room.id}>
                  <TableCell className="font-medium">
                    {room.name}
                    {room.location && (
                      <span className="block text-xs text-muted-foreground">
                        {room.location}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-sm tabular-nums">
                      <Users
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                      {room.capacity}
                      <span className="text-muted-foreground">pl.</span>
                    </span>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground">
                    {room.equipment || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={room.is_active ? "success" : "neutral"}>
                      {room.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setEditing(room)}
                        className={buttonVariants({ variant: "ghost", size: "icon" })}
                        aria-label={`Modifier ${room.name}`}
                      >
                        <Pencil aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(room)}
                        className={buttonVariants({ variant: "ghost", size: "icon" })}
                        aria-label={`Supprimer ${room.name}`}
                      >
                        <Trash2 className="text-danger" aria-hidden="true" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function RoomForm({
  initial,
  onCancel,
  onSaved,
}: {
  initial?: Room;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<RoomCreate>(
    initial
      ? {
          name: initial.name,
          capacity: initial.capacity,
          equipment: initial.equipment,
          location: initial.location,
          is_active: initial.is_active,
        }
      : EMPTY,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (initial) await roomsApi.update(initial.id, values);
      else await roomsApi.create(values);
      onSaved();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Enregistrement impossible.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-primary/30 p-5 shadow-md">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <DoorOpen className="size-4" aria-hidden="true" />
          </span>
          {initial ? "Modifier la salle" : "Nouvelle salle"}
        </h3>
        {error && (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="room-name" label="Nom" required>
            <Input
              {...fieldAria("room-name")}
              value={values.name}
              onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
              required
            />
          </Field>
          <Field id="room-capacity" label="Capacité" required>
            <Input
              {...fieldAria("room-capacity")}
              type="number"
              min={1}
              value={values.capacity}
              onChange={(e) =>
                setValues((v) => ({ ...v, capacity: Number(e.target.value) }))
              }
            />
          </Field>
          <Field id="room-location" label="Emplacement">
            <Input
              {...fieldAria("room-location")}
              value={values.location}
              onChange={(e) =>
                setValues((v) => ({ ...v, location: e.target.value }))
              }
            />
          </Field>
          <Field id="room-active" label="État" className="justify-end">
            <label className="flex h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={values.is_active}
                onChange={(e) =>
                  setValues((v) => ({ ...v, is_active: e.target.checked }))
                }
                className="size-4 rounded border-input"
              />
              Salle active
            </label>
          </Field>
        </div>
        <Field id="room-equipment" label="Équipement">
          <Textarea
            {...fieldAria("room-equipment")}
            value={values.equipment}
            onChange={(e) =>
              setValues((v) => ({ ...v, equipment: e.target.value }))
            }
            rows={2}
            placeholder="Vidéoprojecteur, tableau interactif, visioconférence…"
          />
        </Field>
        <div className="flex gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            Enregistrer
          </Button>
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            <X aria-hidden="true" />
            Annuler
          </Button>
        </div>
      </form>
    </Card>
  );
}
