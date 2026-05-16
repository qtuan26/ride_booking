// import { BrowserRouter, Routes, Route } from "react-router-dom";
// import { routers } from "./routers/router";
// import { Suspense } from "react";

// function renderRoutes(routes) {
//   return routes.map((route, index) => {
//     const Component = route.component;

//     if (route.children) {
//       return (
//         <Route key={index} path={route.path} element={<Component />}>
//           {renderRoutes(route.children)}
//         </Route>
//       );
//     }

//     if (route.index) {
//       return <Route key={index} index element={<Component />} />;
//     }

//     return <Route key={index} path={route.path} element={<Component />} />;
//   });
// }

// function App() {
//   return (
//     <BrowserRouter>
//       <Suspense fallback={<div>Loading...</div>}>
//         <Routes>{renderRoutes(routers)}</Routes>
//       </Suspense>
//     </BrowserRouter>
//   );
// }

// export default App;
import { useState, useEffect } from 'react';
import CustomerPage from './pages/CustomerPage';
import DriverPage from './pages/DriverPage';
import LoginPage from './pages/LoginPage';

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const saved = sessionStorage.getItem('user');
    if (saved) setUser(JSON.parse(saved));
  }, []);

  const handleLogin = (userData) => {
    sessionStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('refreshToken');
    sessionStorage.removeItem('user');
    setUser(null);
  };

  if (!user) return <LoginPage onLogin={handleLogin} />;
  if (user.role === 'DRIVER') return <DriverPage user={user} onLogout={handleLogout} />;
  return <CustomerPage user={user} onLogout={handleLogout} />;
}