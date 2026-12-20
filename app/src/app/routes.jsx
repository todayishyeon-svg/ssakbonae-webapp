import { Navigate, createBrowserRouter } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import AppShell from '../layouts/Layouts.jsx';
import Login from '../pages/Login.jsx';
import Home from '../pages/Home.jsx';
import OrdersPage from '../pages/orders/OrdersPage.jsx';
import OrderForm from '../pages/orders/OrderForm.jsx';
import OrderClone from '../pages/orders/OrderClone.jsx';
import ImportWizard from '../pages/orders/ImportWizard.jsx';
import ExportLabels from '../pages/orders/ExportLabels.jsx';
import TrackingBatch from '../pages/orders/TrackingBatch.jsx';
import CustomersPage from '../pages/customers/CustomersPage.jsx';
import CustomerForm from '../pages/customers/CustomerForm.jsx';
import CustomerBulk from '../pages/customers/CustomerBulk.jsx';
import ProductsPage from '../pages/products/ProductsPage.jsx';
import ProductForm from '../pages/products/ProductForm.jsx';
import Settings from '../pages/settings/Settings.jsx';
import Me from '../pages/settings/Me.jsx';
import Couriers from '../pages/settings/Couriers.jsx';
import CourierForm from '../pages/settings/CourierForm.jsx';
import More from '../pages/settings/More.jsx';

function RequireAuth({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}
function GuestOnly({ children }) {
  const { user } = useAuth();
  return user ? <Navigate to="/" replace /> : children;
}

// handle: tab = 모바일 아래 탭 / nav = 태블릿·PC 메뉴 / form = 아래 탭 숨김 / split = 목록+상세 나눠 보기
export const router = createBrowserRouter([
  { path: '/login', element: <GuestOnly><Login /></GuestOnly> },
  {
    path: '/',
    element: <RequireAuth><AppShell /></RequireAuth>,
    children: [
      { index: true, element: <Home />, handle: { tab: 'home' } },
      { path: 'orders', element: <OrdersPage />, handle: { tab: 'orders', split: true } },
      { path: 'orders/new', element: <OrderForm />, handle: { tab: 'orders', form: true } },
      { path: 'orders/:id', element: <OrdersPage />, handle: { tab: 'orders', split: true } },
      { path: 'orders/:id/edit', element: <OrderForm />, handle: { tab: 'orders', form: true } },
      { path: 'orders/:id/clone', element: <OrderClone />, handle: { tab: 'orders', form: true } },
      { path: 'import', element: <ImportWizard />, handle: { tab: 'more', nav: 'import', form: true } },
      { path: 'export', element: <ExportLabels />, handle: { tab: 'orders', form: true } },
      { path: 'tracking', element: <TrackingBatch />, handle: { tab: 'more', nav: 'tracking', form: true } },
      { path: 'customers', element: <CustomersPage />, handle: { tab: 'customers', split: true } },
      { path: 'customers/new', element: <CustomerForm />, handle: { tab: 'customers', form: true } },
      { path: 'customers/bulk', element: <CustomerBulk />, handle: { tab: 'customers', form: true } },
      { path: 'customers/:id', element: <CustomersPage />, handle: { tab: 'customers', split: true } },
      { path: 'customers/:id/edit', element: <CustomerForm />, handle: { tab: 'customers', form: true } },
      { path: 'products', element: <ProductsPage />, handle: { tab: 'products' } },
      { path: 'products/new', element: <ProductForm />, handle: { tab: 'products', form: true } },
      { path: 'products/:id/edit', element: <ProductForm />, handle: { tab: 'products', form: true } },
      { path: 'settings', element: <Settings />, handle: { tab: 'more', nav: 'settings' } },
      { path: 'me', element: <Me />, handle: { tab: 'more', nav: 'me' } },
      { path: 'couriers', element: <Couriers />, handle: { tab: 'more', nav: 'couriers' } },
      { path: 'couriers/new', element: <CourierForm />, handle: { tab: 'more', nav: 'couriers', form: true } },
      { path: 'couriers/:id/edit', element: <CourierForm />, handle: { tab: 'more', nav: 'couriers', form: true } },
      { path: 'more', element: <More />, handle: { tab: 'more' } },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
