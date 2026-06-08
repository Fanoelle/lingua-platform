"use client";

import { useEffect, useState } from "react";
import { Building2, DoorOpen, Receipt } from "lucide-react";
import { PageHeader } from "@/components/resource/page-header";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { instituteApi } from "@/lib/resources";
import { InstitutePanel } from "./institute-panel";
import { RoomsPanel } from "./rooms-panel";
import { TariffsPanel } from "./tariffs-panel";

const TABS: TabItem[] = [
  { value: "institute", label: "Institut", icon: Building2 },
  { value: "rooms", label: "Salles", icon: DoorOpen },
  { value: "tariffs", label: "Tarifs", icon: Receipt },
];

/**
 * Paramétrage de la plateforme (§ 2 — rôle Administrateur) :
 * identité de l'institut, salles et grille tarifaire.
 */
export default function SettingsPage() {
  const [tab, setTab] = useState("institute");
  // La devise choisie dans l'onglet Institut sert au formatage des tarifs.
  const [currency, setCurrency] = useState("EUR");

  // Charge la devise réelle au montage (sinon l'onglet Tarifs afficherait EUR
  // tant que l'utilisateur n'a pas ré-enregistré les paramètres).
  useEffect(() => {
    void instituteApi
      .get()
      .then((s) => setCurrency(s.currency || "EUR"))
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Paramètres"
        description="Configurez votre institut, vos salles et vos tarifs."
      />

      <Tabs items={TABS} value={tab} onChange={setTab} />

      <div className="animate-fade-in">
        {tab === "institute" && (
          <InstitutePanel onCurrencyChange={setCurrency} />
        )}
        {tab === "rooms" && <RoomsPanel />}
        {tab === "tariffs" && <TariffsPanel currency={currency} />}
      </div>
    </div>
  );
}
