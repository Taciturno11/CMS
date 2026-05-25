import { clientMockData } from "../../data/mock/clientMockData";
import { StatsCard, StatusBadge } from "../../components/admin/adminShared";

export default function ClientDashboardPage() {
  return (
    <section className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Resumen cliente</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{clientMockData.name}</h2>
        </div>
        <StatusBadge tone="success">{clientMockData.plan}</StatusBadge>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard label="Sedes" value={clientMockData.summary.locations} supporting="Locales asociados" icon="storefront" tone="blue" />
        <StatsCard label="Pantallas" value={clientMockData.summary.screens} supporting="Total instaladas" icon="connected_tv" tone="sky" />
        <StatsCard label="Online" value={clientMockData.summary.online} supporting="Reportando ahora" icon="wifi" tone="emerald" />
        <StatsCard label="Campanas" value={clientMockData.summary.activeCampaigns} supporting="Activas o programadas" icon="campaign" tone="amber" />
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="font-semibold text-slate-950">Campanas recientes</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {clientMockData.campaigns.map((campaign) => (
            <article key={campaign.id} className="rounded-md border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold text-slate-950">{campaign.name}</p>
                <StatusBadge tone={campaign.status === "Publicada" ? "success" : campaign.status === "Programada" ? "warning" : "neutral"}>
                  {campaign.status}
                </StatusBadge>
              </div>
              <p className="mt-2 text-sm text-slate-500">{campaign.locations}</p>
              <p className="mt-2 text-xs text-slate-400">{campaign.updatedAt}</p>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
