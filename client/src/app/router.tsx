import { createBrowserRouter, Navigate } from "react-router-dom";
import { LoginPage } from "../features/auth/LoginPage";
import { QrLoginPage } from "../features/auth/QrLoginPage";
import { ChildLayout } from "../features/child/ChildLayout";
import { ChildHomePage } from "../features/child/ChildHomePage";
import { MyShiftPage } from "../features/child/MyShiftPage";
import { SparksBoardPage } from "../features/child/SparksBoardPage";
import { LegendPage } from "../features/child/LegendPage";
import { ChildWinnersPage } from "../features/child/ChildWinnersPage";
import { ChildPeopleOfShiftPage } from "../features/child/ChildPeopleOfShiftPage";
import { ChildPeopleOfDayPage } from "../features/child/ChildPeopleOfDayPage";
import { AdminLayout } from "../features/admin/AdminLayout";
import { AdminRankingPanel } from "../features/sparks/AdminRankingPanel";
import { OverallRatingPage } from "../features/sparks/OverallRatingPage";
import { LookupPage } from "../features/sparks/LookupPage";
import { AnalyticsPage } from "../features/analytics/AnalyticsPage";
import { ShiftPeopleOfDayPage } from "../features/shifts/ShiftPeopleOfDayPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { ChildrenPage } from "../features/children/ChildrenPage";
import { ChildDashboardPage } from "../features/dashboard/ChildDashboardPage";
import { ShiftsPage } from "../features/shifts/ShiftsPage";
import { ShiftDetailPage } from "../features/shifts/ShiftDetailPage";
import { ShiftEditPage } from "../features/shifts/ShiftEditPage";
import { LivePage } from "../features/shifts/live/LivePage";
import { EventPage } from "../features/shifts/EventPage";
import { TrialsPage } from "../features/trials/TrialsPage";
import { WinnersPage } from "../features/shifts/WinnersPage";
import { ContestsPage } from "../features/shifts/ContestsPage";
import { PeopleOfShiftPage } from "../features/shifts/PeopleOfShiftPage";
import {
  AdminRoute,
  GuestRoute,
  ProtectedRoute,
} from "../shared/ui/route-guards";

export const router = createBrowserRouter([
  { path: "/login/qr", element: <QrLoginPage /> },
  {
    path: "/show",
    lazy: async () => ({
      Component: (await import("../features/show/ShowPages")).ShowTeamPage,
    }),
  },
  {
    path: "/show/screen/:code",
    lazy: async () => ({
      Component: (await import("../features/show/ShowPages")).ShowScreenPage,
    }),
  },
  {
    element: <GuestRoute />,
    children: [{ path: "/login", element: <LoginPage /> }],
  },
  {
    element: <ProtectedRoute />,
    children: [
      // Смена с испытаниями («Разбитый парк») — своя тема и шапка, вне общей
      // раскладки. Ленивая: шрифты и тема парка не грузятся остальным.
      {
        path: "/trials",
        lazy: async () => ({
          Component: (await import("../features/trials/MyTrialsPage"))
            .MyTrialsPage,
        }),
      },
      {
        element: <ChildLayout />,
        children: [
          { path: "/", element: <ChildHomePage /> },
          { path: "/my-shift", element: <MyShiftPage /> },
          { path: "/board", element: <SparksBoardPage /> },
          { path: "/legend", element: <LegendPage /> },
          { path: "/winners", element: <ChildWinnersPage /> },
          { path: "/people-of-shift", element: <ChildPeopleOfShiftPage /> },
          { path: "/people-of-day", element: <ChildPeopleOfDayPage /> },
        ],
      },
      {
        element: <AdminRoute />,
        children: [
          {
            path: "/admin/shifts/:id/qr",
            lazy: async () => ({
              Component: (await import("../features/shifts/LoginCardsPage")).LoginCardsPage,
            }),
          },
          {
            path: "/admin",
            element: <AdminLayout />,
            children: [
              { index: true, element: <Navigate to="ranking" replace /> },
              { path: "ranking", element: <AdminRankingPanel /> },
              { path: "overview", element: <OverallRatingPage /> },
              { path: "lookup", element: <LookupPage /> },
              { path: "analytics", element: <AnalyticsPage /> },
              { path: "people-of-day", element: <ShiftPeopleOfDayPage /> },
              { path: "people-of-shift", element: <PeopleOfShiftPage /> },
              { path: "children", element: <ChildrenPage /> },
              { path: "children/:id", element: <ChildDashboardPage /> },
              { path: "shifts", element: <ShiftsPage /> },
              { path: "winners", element: <WinnersPage /> },
              { path: "contests", element: <ContestsPage /> },
              { path: "shifts/:id", element: <ShiftDetailPage /> },
              { path: "shifts/:id/edit", element: <ShiftEditPage /> },
              { path: "shifts/:id/live", element: <LivePage /> },
              { path: "shifts/:id/event", element: <EventPage /> },
              { path: "shifts/:id/trials", element: <TrialsPage /> },
              {
                path: "show",
                lazy: async () => ({
                  Component: (await import("../features/show/ShowPages")).ShowHostPage,
                }),
              },
              { path: "settings", element: <SettingsPage /> },
            ],
          },
        ],
      },
    ],
  },
]);
