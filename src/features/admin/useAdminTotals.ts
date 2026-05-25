import { useMemo } from "react";
import { adminMockData } from "../../data/mock/adminMockData";

export default function useAdminTotals() {
  return useMemo(() => {
    const clients = adminMockData.clients.length;
    const locations = adminMockData.clients.reduce((sum, client) => sum + client.locations, 0);
    const screens = adminMockData.clients.reduce((sum, client) => sum + client.screens, 0);
    const onlineScreens = adminMockData.clients.reduce((sum, client) => sum + client.onlineScreens, 0);
    const offlineScreens = adminMockData.clients.reduce((sum, client) => sum + client.offlineScreens, 0);
    const onlinePercent = screens > 0 ? Math.round((onlineScreens / screens) * 100) : 0;

    return { clients, locations, screens, onlineScreens, offlineScreens, onlinePercent };
  }, []);
}
