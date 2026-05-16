import { lazy } from "react";

const RideBooking = lazy(() => import("../pages/RideBooking.jsx"));

export const routers = [
  {
    path: "",
    component: RideBooking,
  },
];