import { lazy } from "react";

// ── Auth ──────────────────────────────────────────────────────
// const Login    = lazy(() => import("../components/auth/Login.jsx"));
// const Register = lazy(() => import("../components/auth/Register.jsx"));


const RideBooking = lazy(() => import("../pages/RideBooking.jsx"));

// ── Shop ─────────────────────────────────────────────────────
// ShopPage       : danh sách tất cả sản phẩm / tìm kiếm / filter
// ShopDetailPage : trang riêng của 1 shop (xem shop theo shopId)
// ProductDetail  : chi tiết 1 sản phẩm




export const routers = [
  // ── Auth (standalone, không dùng MainLayout) ──
  { path: "",    component: RideBooking    },
 

  // ── Main app ──────────────────────────────────
  // {
  //   path: "/",
  //   component: MainLayout,
  //   children: [
  //     // Trang chủ
  //     { index: true, component: HomePage },

  //     // Shop
  //     { path: "product",                          component: ProductPage       },
  //     { path: "product/:productId",       component: ProductDetail  },

  //     { path: "shop",                  component: ShopList },
  //     { path: "shop/:shopId",          component: ShopDetail },

  //     // Các trang khác
  //     { path: "voucher", component: VoucherPage },
  //     { path: "cart",    component: Cart    },
  //     { path: "account", component: Account },
      // { path: "orders",  component: Order   },
  //   ],
  // },
];