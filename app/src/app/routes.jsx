import { Navigate, createBrowserRouter } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext.jsx';
import AppLayout from '../layouts/AppLayout.jsx';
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
import Grades from '../pages/settings/Grades.jsx';
import Templates from '../pages/settings/Templates.jsx';
import NotFound from '../pages/NotFound.jsx';

function RequireAuth({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}
function GuestOnly({ children }) {
  const { user } = useAuth();
  return user ? <Navigate to="/" replace /> : children;
}

// handle 값
//  tab   = 모바일 아래 탭 / nav = 태블릿·PC 메뉴 / form = 아래 탭과 + 버튼 숨김
//  split = 태블릿·PC에서 목록+상세 나눠 보기
//  fab   = 모바일 오른쪽 아래 떠 있는 버튼. 없으면 "+ 주문", false면 숨김
const CUSTOMER_FAB = { to: '/customers/new', label: '고객' };
const PRODUCT_FAB = { to: '/products/new', label: '상품' };

export const router = createBrowserRouter([
  { path: '/login', element: <GuestOnly><Login /></GuestOnly> }, // S01
  {
    path: '/',
    element: <RequireAuth><AppLayout /></RequireAuth>,
    children: [
      { index: true, element: <Home />, handle: { tab: 'home' } }, // S02
      { path: 'orders', element: <OrdersPage />, handle: { tab: 'orders', split: true } }, // S03
      { path: 'orders/new', element: <OrderForm />, handle: { tab: 'orders', form: true } }, // S04
      { path: 'orders/import-cafe24', element: <ImportWizard />, handle: { tab: 'more', nav: 'import', form: true } }, // S06
      { path: 'orders/export-invoice', element: <ExportLabels />, handle: { tab: 'orders', form: true } }, // S07
      { path: 'orders/tracking-input', element: <TrackingBatch />, handle: { tab: 'more', nav: 'tracking', form: true } }, // S08
      { path: 'orders/:id', element: <OrdersPage />, handle: { tab: 'orders', split: true, fab: false } }, // S05
      { path: 'orders/:id/edit', element: <OrderForm />, handle: { tab: 'orders', form: true } }, // S04
      { path: 'orders/:id/clone', element: <OrderClone />, handle: { tab: 'orders', form: true } }, // S15
      { path: 'customers', element: <CustomersPage />, handle: { tab: 'customers', split: true, fab: CUSTOMER_FAB } }, // S09
      { path: 'customers/new', element: <CustomerForm />, handle: { tab: 'customers', form: true } }, // S10
      { path: 'customers/bulk', element: <CustomerBulk />, handle: { tab: 'customers', form: true } }, // S09 보조
      { path: 'customers/:id', element: <CustomersPage />, handle: { tab: 'customers', split: true, fab: false } }, // S10
      { path: 'customers/:id/edit', element: <CustomerForm />, handle: { tab: 'customers', form: true } }, // S10
      { path: 'products', element: <ProductsPage />, handle: { tab: 'products', fab: PRODUCT_FAB } }, // S11
      { path: 'products/new', element: <ProductForm />, handle: { tab: 'products', form: true } }, // S12
      { path: 'products/:id/edit', element: <ProductForm />, handle: { tab: 'products', form: true } }, // S12
      { path: 'settings', element: <Settings />, handle: { tab: 'more', nav: 'settings' } }, // S13
      { path: 'settings/grades', element: <Grades />, handle: { tab: 'more', nav: 'settings' } }, // S13
      { path: 'settings/templates', element: <Templates />, handle: { tab: 'more', nav: 'settings' } }, // S13
      { path: 'settings/couriers', element: <Couriers />, handle: { tab: 'more', nav: 'couriers' } }, // S16
      { path: 'settings/couriers/new', element: <CourierForm />, handle: { tab: 'more', nav: 'couriers', form: true } }, // S16
      { path: 'settings/couriers/:id/edit', element: <CourierForm />, handle: { tab: 'more', nav: 'couriers', form: true } }, // S16
      { path: 'me', element: <Me />, handle: { tab: 'more', nav: 'me' } }, // S14
      { path: 'more', element: <More />, handle: { tab: 'more' } }, // 모바일 더보기
      { path: '*', element: <NotFound />, handle: { fab: false } }, // S17 404
    ],
  },
]);
