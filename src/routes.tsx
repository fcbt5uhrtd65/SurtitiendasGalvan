import AdminDiscounts from './pages/admin/Discounts';
import { createBrowserRouter } from 'react-router';
import Layout from './components/Layout';
import Home from './pages/Home';
import Categories from './pages/Categories';
import ProductList from './pages/ProductList';
import ProductDetail from './pages/ProductDetail';
import Search from './pages/Search';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import OrderConfirmed from './pages/OrderConfirmed';
import Account from './pages/Account';
import Profile from './pages/Profile';
import Orders from './pages/Orders';
import Favorites from './pages/Favorites';
import Addresses from './pages/Addresses';
import PaymentMethods from './pages/PaymentMethods';
import Coupons from './pages/Coupons';
import Notifications from './pages/Notifications';
import Help from './pages/Help';
import Company from './pages/Company';
import Login from './pages/Login';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import AdminUsers from './pages/admin/Users';
import AdminLogin from './pages/admin/AdminLogin';
import AdminLayout from './pages/admin/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import AdminProducts from './pages/admin/Products';
import AdminOrders from './pages/admin/Orders';
import Customers from './pages/admin/Customers';
import AdminEmployees from './pages/admin/Employees';
import AdminDocuments from './pages/admin/Documents';
import AdminPaymentAccounts from './pages/admin/PaymentAccounts';
import HrLayout from './pages/admin/hr/HrLayout';
import HrEmployees from './pages/admin/hr/Employees';
import HrRequests from './pages/admin/hr/Requests';
import HrCalendar from './pages/admin/hr/Calendar';
import HrPayroll from './pages/admin/hr/Payroll';
import HrAttendance from './pages/admin/hr/Attendance';
import HrFields from './pages/admin/hr/FieldSettings';
import HrPayslips from './pages/admin/hr/Payslips';
import HrOrgChart from './pages/admin/hr/OrgChart';
import HrPolicies from './pages/admin/hr/Policies';
import HrPortal from './pages/admin/hr/Portal';
import { Catalogs, Sedes } from './pages/admin/hr/Setup';
import NotFound from './pages/NotFound';
import AdminShipping from './pages/admin/Shipping';
import AdminEmergency from './pages/admin/Emergency';
import AdminPayments from './pages/admin/Payments';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Layout,
    ErrorBoundary: NotFound,
    children: [
      { index: true, Component: Home },
      { path: 'home', Component: Home },
      { path: 'categories', Component: Categories },
      { path: 'products', Component: ProductList },
      { path: 'categories/:categoryId', Component: ProductList },
      { path: 'product/:productId', Component: ProductDetail },
      { path: 'search', Component: Search },
      { path: 'cart', Component: Cart },
      { path: 'checkout', Component: Checkout },
      { path: 'order-confirmed', Component: OrderConfirmed },
      { path: 'account', Component: Account },
      { path: 'profile', Component: Profile },
      { path: 'orders', Component: Orders },
      { path: 'favorites', Component: Favorites },
      { path: 'addresses', Component: Addresses },
      { path: 'payment-methods', Component: PaymentMethods },
      { path: 'coupons', Component: Coupons },
      { path: 'notifications', Component: Notifications },
      { path: 'help', Component: Help },
      { path: 'nosotros', Component: Company },
      { path: 'login', Component: Login },
      { path: 'register', Component: Register },
      { path: 'reset-password', Component: ResetPassword },
      { path: '*', Component: NotFound },
    ],
  },
  { path: '/admin', Component: AdminLogin },
  {
    path: '/admin',
    Component: AdminLayout,
    ErrorBoundary: NotFound,
    children: [
      { path: 'dashboard', Component: Dashboard },
      { path: 'products', Component: AdminProducts },
      { path: 'orders', Component: AdminOrders },
      { path: 'shipping', Component: AdminShipping },
      { path: 'emergencias', Component: AdminEmergency },
      { path: 'pagos', Component: AdminPayments },
      { path: 'descuentos', Component: AdminDiscounts },
      { path: 'customers', Component: Customers },
      { path: 'usuarios', Component: AdminUsers },
      { path: 'documents', Component: AdminDocuments },
      { path: 'portal', Component: HrPortal },
      {
        path: 'rrhh',
        Component: HrLayout,
        children: [
          { index: true, Component: HrEmployees },
          { path: 'empleados', Component: HrEmployees },
          { path: 'solicitudes', Component: HrRequests },
          { path: 'calendario', Component: HrCalendar },
          { path: 'volantes', Component: HrPayslips },
          { path: 'nomina', Component: HrPayroll },
          { path: 'asistencia', Component: HrAttendance },
          { path: 'campos', Component: HrFields },
          { path: 'organigrama', Component: HrOrgChart },
          { path: 'normativa', element: <HrPolicies /> },
          { path: 'sedes', Component: Sedes },
          { path: 'catalogos', Component: Catalogs },
          { path: 'accesos', Component: AdminEmployees },
        ],
      },
      { path: 'cuentas-cobro', Component: AdminPaymentAccounts },
    ],
  },
]);
