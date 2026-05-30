import { MaterialIcon } from "../../../components/admin/adminShared";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";

type SelectOption = {
  value: string;
  label: string;
};

type AgentLinkModalProps = {
  enrollmentCode: string;
  isEnrollmentCodeReadOnly: boolean;
  agentName: string;
  selectedClientId: string;
  selectedLocationId: string;
  businessModel: string;
  mode: string;
  clientOptions: SelectOption[];
  locationOptions: SelectOption[];
  businessModelOptions: SelectOption[];
  modeOptions: SelectOption[];
  isCatalogLoading: boolean;
  hasClients: boolean;
  hasSelectedClientLocations: boolean;
  catalogsReady: boolean;
  detectedScreensCount?: number;
  onEnrollmentCodeChange: (value: string) => void;
  onAgentNameChange: (value: string) => void;
  onClientChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  onBusinessModelChange: (value: string) => void;
  onModeChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

export default function AgentLinkModal({
  enrollmentCode,
  isEnrollmentCodeReadOnly,
  agentName,
  selectedClientId,
  selectedLocationId,
  businessModel,
  mode,
  clientOptions,
  locationOptions,
  businessModelOptions,
  modeOptions,
  isCatalogLoading,
  hasClients,
  hasSelectedClientLocations,
  catalogsReady,
  detectedScreensCount = 0,
  onEnrollmentCodeChange,
  onAgentNameChange,
  onClientChange,
  onLocationChange,
  onBusinessModelChange,
  onModeChange,
  onClose,
  onSubmit,
}: AgentLinkModalProps) {
  const isTvLiveWithMultipleScreens = mode === "tv_live" && detectedScreensCount > 1;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
      <div className="w-full max-w-[560px] rounded-lg border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="font-semibold text-slate-950">Vincular agente</h3>
            <p className="mt-1 text-sm text-slate-500">Asocia el codigo visible del agent con cliente, sede y modo inicial.</p>
          </div>
          <button className="grid h-9 w-9 place-items-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800" type="button" onClick={onClose} title="Cerrar">
            <MaterialIcon className="text-lg">close</MaterialIcon>
          </button>
        </div>

        <div className="grid gap-3 px-5 py-4">
          <div className="grid gap-2">
            <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
              <div className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Codigo de vinculacion</span>
                <Input
                  className={isEnrollmentCodeReadOnly ? "bg-slate-50 text-slate-500" : ""}
                  placeholder="BEBI-P6DJ"
                  readOnly={isEnrollmentCodeReadOnly}
                  value={enrollmentCode}
                  onChange={(event) => onEnrollmentCodeChange(event.target.value.toUpperCase())}
                />
                <p className="min-h-8 text-xs font-medium leading-4 text-slate-500">
                  {isEnrollmentCodeReadOnly ? "Codigo generado por el Agent. No se modifica desde el CMS." : "Codigo visible que muestra el Agent en pantalla."}
                </p>
              </div>
              <div className="grid gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Nombre interno</span>
                <Input placeholder="Agente comedor principal" value={agentName} onChange={(event) => onAgentNameChange(event.target.value)} />
                <p className="min-h-8 text-xs font-medium leading-4 text-slate-500">Etiqueta para identificar este agente dentro del CMS.</p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Cliente</span>
              <Select value={selectedClientId} options={clientOptions} placeholder={isCatalogLoading ? "Cargando clientes..." : "Seleccionar cliente"} onChange={onClientChange} />
            </div>

            <div className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Sede</span>
              <Select value={selectedLocationId} options={locationOptions} placeholder={selectedClientId ? "Seleccionar sede" : "Selecciona cliente"} onChange={onLocationChange} />
            </div>
          </div>

          {!hasClients && !isCatalogLoading ? <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Sin clientes reales. Crea un cliente antes de vincular agentes.</p> : null}
          {hasClients && !hasSelectedClientLocations && !isCatalogLoading ? <p className="rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Cliente sin sedes. Crea una sede antes de vincular agentes.</p> : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Modelo</span>
              <Select value={businessModel} options={businessModelOptions} onChange={onBusinessModelChange} />
            </div>

            <div className="grid gap-1.5">
              <span className="text-xs font-semibold text-slate-600">Modo</span>
              <Select value={mode} options={modeOptions} onChange={onModeChange} />
            </div>
          </div>

          {isTvLiveWithMultipleScreens ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
              Modo TV live requiere exactamente 1 pantalla. Este agente tiene {detectedScreensCount} pantallas detectadas.
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!catalogsReady || isCatalogLoading || isTvLiveWithMultipleScreens} onClick={onSubmit}>
            Vincular
          </Button>
        </div>
      </div>
    </div>
  );
}
