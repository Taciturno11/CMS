import { clientMockData } from "../../data/mock/clientMockData";
import { StatusBadge } from "../../components/admin/adminShared";

export default function ClientScreensPage() {
  const screens = clientMockData.locations.flatMap((location) =>
    location.layout.map((screen) => ({ ...screen, locationName: location.name })),
  );

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="font-semibold text-slate-950">Pantallas registradas</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {screens.map((screen) => (
          <article key={screen.id} className="rounded-md border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-950">{screen.name}</p>
                <p className="mt-1 text-sm text-slate-500">{screen.locationName} / {screen.orientation}</p>
              </div>
              <StatusBadge tone={screen.status === "Online" ? "success" : "warning"}>{screen.status}</StatusBadge>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
