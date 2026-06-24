"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, Download, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/resource/field";
import { formatDate } from "@/lib/format";
import { ApiError, downloadFile } from "@/lib/api";
import {
  CEFR_LEVELS,
  CERTIFICATE_KINDS,
  CERTIFICATE_KIND_LABELS,
  certificatesApi,
  type CefrLevel,
  type Certificate,
  type CertificateCreate,
  type CertificateKind,
} from "@/lib/resources";

/**
 * Section « Attestations » d'une fiche apprenant (cahier des charges § 3.7).
 *
 * Liste les attestations délivrées, permet au secrétariat d'en délivrer une
 * nouvelle (référence générée côté serveur) et de télécharger le PDF.
 */
export function StudentCertificates({
  studentId,
  defaultLevel,
  canManage,
}: {
  studentId: number;
  defaultLevel: CefrLevel | null;
  canManage: boolean;
}) {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [downloading, setDownloading] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await certificatesApi.list({ filters: { student: studentId } });
      setCertificates(res.results);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDownload(cert: Certificate) {
    setDownloading(cert.id);
    try {
      await downloadFile(
        `/certificates/${cert.id}/pdf/`,
        `attestation-${cert.reference}.pdf`,
      );
    } catch {
      setError("Le téléchargement du PDF a échoué.");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <Card className="mt-6">
      <div className="flex items-center justify-between gap-4 border-b border-border p-5">
        <div className="flex items-center gap-2">
          <Award className="size-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-tight">Attestations</h2>
          {!loading && <Badge variant="neutral">{certificates.length}</Badge>}
        </div>
        {canManage && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" />
            Délivrer une attestation
          </Button>
        )}
      </div>

      <CardContent className="pt-5">
        {loading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />
            Chargement…
          </p>
        ) : error ? (
          <div className="py-6 text-center">
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
            <Button variant="outline" size="sm" className="mt-3" onClick={load}>
              Réessayer
            </Button>
          </div>
        ) : certificates.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Aucune attestation délivrée.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {certificates.map((cert) => (
              <li
                key={cert.id}
                className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {CERTIFICATE_KIND_LABELS[cert.kind]}
                    {cert.level && ` · niveau ${cert.level}`}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {cert.reference} · {formatDate(cert.issue_date)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownload(cert)}
                  disabled={downloading === cert.id}
                >
                  {downloading === cert.id ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Download aria-hidden="true" />
                  )}
                  PDF
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      {createOpen && (
        <CreateCertificateDialog
          studentId={studentId}
          defaultLevel={defaultLevel}
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            void load();
          }}
        />
      )}
    </Card>
  );
}

/* ────────────────────── Délivrance d'une attestation ───────────────────── */

function CreateCertificateDialog({
  studentId,
  defaultLevel,
  onClose,
  onCreated,
}: {
  studentId: number;
  defaultLevel: CefrLevel | null;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [kind, setKind] = useState<CertificateKind>("completion");
  const [level, setLevel] = useState<CefrLevel | "">(defaultLevel ?? "");
  const [mention, setMention] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload: CertificateCreate = {
      student: studentId,
      kind,
      level: kind === "level" ? level : "",
      mention,
    };
    try {
      await certificatesApi.create(payload);
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Délivrance impossible.");
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Délivrer une attestation"
      description="La référence du document est générée automatiquement."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <Field id="ct-kind" label="Type d'attestation">
          <Select
            {...fieldAria("ct-kind")}
            value={kind}
            onChange={(e) => setKind(e.target.value as CertificateKind)}
          >
            {CERTIFICATE_KINDS.map((k) => (
              <option key={k} value={k}>
                {CERTIFICATE_KIND_LABELS[k]}
              </option>
            ))}
          </Select>
        </Field>
        {kind === "level" && (
          <Field id="ct-level" label="Niveau attesté" required>
            <Select
              {...fieldAria("ct-level")}
              value={level}
              onChange={(e) => setLevel(e.target.value as CefrLevel)}
            >
              <option value="">Choisir un niveau…</option>
              {CEFR_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field id="ct-mention" label="Mention">
          <Textarea
            {...fieldAria("ct-mention")}
            value={mention}
            onChange={(e) => setMention(e.target.value)}
            rows={2}
            placeholder="Mention particulière à faire figurer sur le document…"
          />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Annuler
          </Button>
          <Button type="submit" disabled={saving || (kind === "level" && !level)}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            Délivrer
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
