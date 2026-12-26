import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import LoadingScreen from "./components/ui/LoadingScreen";
import type { LoginResponse, LoginSuccessResponse } from "./api/auth.api";
import useAuthSession from "./hooks/useAuthSession";
import { getCurrentMode } from "./lib/appMode";
import LoginPage from "./pages/LoginPage";
import { ThemeProvider } from "./providers/ThemeProvider";

const AdminLayout = lazy(() => import("./layouts/admin/AdminLayout"));
const ClientLayout = lazy(() => import("./layouts/client/ClientLayout"));
const DashboardPage = lazy(() => import("./pages/admin/DashboardPage"));
const UsersPage = lazy(() => import("./pages/admin/UsersPage"));
const ClientsPage = lazy(() => import("./pages/admin/ClientsPage"));
const LocationsPage = lazy(() => import("./pages/admin/LocationsPage"));
const ScreensPage = lazy(() => import("./pages/admin/ScreensPage"));
const DeviceContentPage = lazy(() => import("./pages/admin/DeviceContentPage"));
const PlayersPage = lazy(() => import("./pages/admin/PlayersPage"));
const ContentPage = lazy(() => import("./pages/admin/ContentPage"));
const SchedulingPage = lazy(() => import("./pages/admin/SchedulingPage"));
const IncidentsPage = lazy(() => import("./pages/admin/IncidentsPage"));
const SettingsPage = lazy(() => import("./pages/admin/SettingsPage"));
const ClientDashboardPage = lazy(() => import("./pages/client/DashboardPage"));
const ClientLocationsPage = lazy(() => import("./pages/client/LocationsPage"));
const ClientScreensPage = lazy(() => import("./pages/client/ScreensPage"));
const ClientContentPage = lazy(() => import("./pages/client/ContentPage"));
const ClientEventsPage = lazy(() => import("./pages/client/EventsPage"));

const ClientSettingsPage = lazy(() => import("./pages/client/SettingsPage"));
const PlayerPage = lazy(() => import("./pages/PlayerPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));

function replaceToUserHome(user: LoginSuccessResponse["user"]) {
  const nextPath = user.role === "operador_eventos" ? "/client/events" : user.role === "usuario_cliente" ? "/client/dashboard" : "/admin/dashboard";
  window.history.replaceState(null, "", nextPath);
}

export default function App() {
  const mode = getCurrentMode();
  const {
    authRole,
    isAuthenticated,
    isLoading,
    login,
    verifyLoginOtp,
    resendLoginOtp,
    requestEnableTwoFactor,
    confirmEnableTwoFactor,
    disableTwoFactor,
    logout,
    user,
  } = useAuthSession();

  if (mode === "player") {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <PlayerPage />
      </Suspense>
    );
  }

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!isAuthenticated) {
    async function handleLogin(credentials: { email: string; password: string }): Promise<LoginResponse> {
      const response = await login(credentials);
      if ("token" in response) {
        replaceToUserHome(response.user);
      }

      return response;
    }

    async function handleVerifyOtp(challengeId: string, code: string): Promise<LoginSuccessResponse> {
      const response = await verifyLoginOtp(challengeId, code);
      replaceToUserHome(response.user);
      return response;
    }

    return <LoginPage onLogin={handleLogin} onVerifyOtp={handleVerifyOtp} onResendOtp={resendLoginOtp} />;
  }

  return (
    <ThemeProvider>
      <BrowserRouter>
        <Suspense fallback={<LoadingScreen />}>
          <Routes>
          <Route path="/login" element={<Navigate replace to="/" />} />
          <Route path="/player" element={<PlayerPage />} />

          {authRole !== "admin" ? (
            <Route path="/client" element={user ? <ClientLayout user={user} onLogout={logout} /> : <Navigate replace to="/" />}>
              <Route index element={<Navigate replace to={authRole === "events" ? "/client/events" : "/client/dashboard"} />} />
              {authRole === "client" ? <Route path="dashboard" element={<ClientDashboardPage />} /> : null}
              <Route path="profile" element={user ? <ProfilePage user={user} /> : <Navigate replace to="/" />} />
              {authRole === "client" ? <Route path="locations" element={<ClientLocationsPage />} /> : null}
              {authRole === "client" ? <Route path="locations/device/:deviceId" element={<DeviceContentPage scope="client" />} /> : null}
              {authRole === "client" ? <Route path="screens" element={<ClientScreensPage />} /> : null}
              {authRole === "client" ? <Route path="content" element={<ClientContentPage />} /> : null}
              {authRole === "events" ? <Route path="events" element={<ClientEventsPage />} /> : null}
              <Route
                path="settings"
                element={
                  user ? (
                    <ClientSettingsPage
                      user={user}
                      onRequestEnable={requestEnableTwoFactor}
                      onConfirmEnable={confirmEnableTwoFactor}
                      onDisable={disableTwoFactor}
                    />
                  ) : (
                    <Navigate replace to="/" />
                  )
                }
              />
            </Route>
          ) : (
            <Route path="/admin" element={user ? <AdminLayout user={user} onLogout={logout} /> : <Navigate replace to="/" />}>
              <Route index element={<Navigate replace to="/admin/dashboard" />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="profile" element={user ? <ProfilePage user={user} /> : <Navigate replace to="/" />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="locations" element={<LocationsPage />} />
              <Route path="screens" element={<ScreensPage />} />
              <Route path="screens/device/:deviceId" element={<DeviceContentPage />} />
              <Route path="players" element={<PlayersPage />} />
              <Route path="content" element={<ContentPage />} />
              <Route path="scheduling" element={<SchedulingPage />} />
              <Route path="incidents" element={<IncidentsPage />} />
              <Route
                path="settings"
                element={
                  user ? (
                    <SettingsPage
                      user={user}
                      onRequestEnable={requestEnableTwoFactor}
                      onConfirmEnable={confirmEnableTwoFactor}
                      onDisable={disableTwoFactor}
                    />
                  ) : (
                    <Navigate replace to="/" />
                  )
                }
              />
            </Route>
          )}

          <Route path="*" element={<Navigate replace to={authRole === "events" ? "/client/events" : authRole === "client" ? "/client" : "/admin/dashboard"} />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  );
}
