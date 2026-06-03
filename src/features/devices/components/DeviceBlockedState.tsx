import { useNavigate } from "react-router-dom";
import { MaterialIcon } from "../../../components/admin/adminShared";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import { getBlockedStateCopy } from "../deviceContentLayout";
import type { DeviceDetail } from "../types";
import DeviceHardwareStatusPanel from "./DeviceHardwareStatusPanel";

type DeviceBlockedStateProps = {
  device: DeviceDetail;
  returnToScreens: boolean;
  screensPath: string;
  screensLabel?: string;
  agentsPath?: string;
  agentsLabel?: string;
  onRefresh: () => void | Promise<void>;
};

export default function DeviceBlockedState({
  device,
  returnToScreens,
  screensPath,
  screensLabel = "Volver a Pantallas",
  agentsPath = "/admin/players",
  agentsLabel = "Volver a Agentes",
  onRefresh,
}: DeviceBlockedStateProps) {
  const navigate = useNavigate();
  const blockedState = getBlockedStateCopy(device);

  return (
    <section className="grid gap-5">
      <Card className="border-dashed">
        <div className="mx-auto grid max-w-xl justify-items-center text-center">
          <div className={`grid h-14 w-14 place-items-center rounded-2xl ${blockedState.tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700"}`}>
            <MaterialIcon className="text-3xl">{blockedState.icon}</MaterialIcon>
          </div>
          <span className={`mt-4 rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] ${blockedState.tone === "amber" ? "bg-amber-100 text-amber-700" : "bg-sky-100 text-sky-700"}`}>
            {blockedState.badge}
          </span>
          <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-950">{blockedState.title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">{blockedState.description}</p>
          <p className="mt-2 text-sm font-semibold text-slate-700">No se puede gestionar contenido hasta que el agente este listo.</p>
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">{device.enrollment_code || device.device_id}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant={returnToScreens ? "primary" : undefined} onClick={() => navigate(screensPath)}>
              <MaterialIcon className="text-base">connected_tv</MaterialIcon>
              {screensLabel}
            </Button>
            <Button onClick={() => navigate(agentsPath)}>
              <MaterialIcon className="text-base">arrow_back</MaterialIcon>
              {agentsLabel}
            </Button>
            <Button onClick={() => void onRefresh()}>
              <MaterialIcon className="text-base">refresh</MaterialIcon>
              Actualizar
            </Button>
          </div>
        </div>
      </Card>
      {device.screens.length || device.capture_devices.length ? (
        <Card>
          <DeviceHardwareStatusPanel screens={device.screens} captureDevices={device.capture_devices} />
        </Card>
      ) : null}
    </section>
  );
}
