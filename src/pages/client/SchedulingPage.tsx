import { clientMockData } from "../../data/mock/clientMockData";
import { StatusBadge } from "../../components/admin/adminShared";

export default function ClientSchedulingPage() {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="font-semibold text-slate-950">Programacion</h2>
      <div className="mt-4 grid gap-3">
        {clientMockData.campaigns.map((campaign) => (
          <div key={campaign.id} className="flex items-center justify-between gap-4 rounded-md border border-slate-200 p-3">
            <div>
              <p className="font-semibold text-slate-950">{campaign.name}</p>
              <p className="mt-1 text-sm text-slate-500">{campaign.locations}</p>
            </div>
            <StatusBadge tone={campaign.status === "Publicada" ? "success" : campaign.status === "Programada" ? "warning" : "neutral"}>
              {campaign.status}
            </StatusBadge>
          </div>
        ))}
      </div>
    </section>
  );
}
