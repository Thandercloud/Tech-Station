import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Package,
  Users,
  ShoppingBag,
  Clock,
  Plus,
  Edit,
  Trash2,
  Search,
  Shield,
  RefreshCw,
  Eye,
  DollarSign,
  Truck,
  Settings as SettingsIcon,
  MessageCircle,
  FileSpreadsheet,
  FileText,
  X,
  Phone,
  Save,
  Check,
  Download,
  Edit3
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/currency';
import OrderInvoice from '../components/OrderInvoice';

export default function AdminDashboard() {
  const { user, token, isAdmin, logout } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('inventory'); // 'inventory', 'orders', 'products', 'categories', 'settings', 'customers'
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Settings State
  const [settingsForm, setSettingsForm] = useState({
    storeName: 'Tech Station',
    tagline: 'Powering Your Digital World.',
    adminWhatsapp: '+8801700123456',
    supportPhone: '+880 1700-123456',
    supportEmail: 'support@techstation.com',
    storeAddress: 'House 14, Road 11, Banani, Dhaka-1213, Bangladesh',
    googleSheetWebhookUrl: '',
    googleSheetSyncEnabled: true,
    insideDhakaShippingFee: 60,
    outsideDhakaShippingFee: 120,
    freeShippingThreshold: 5000
  });
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Categories Tab State
  const [categoriesList, setCategoriesList] = useState([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    nameBn: '',
    description: '',
    image: '',
    active: true,
    displayOrder: 0
  });

  // Products Tab State
  const [productsList, setProductsList] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState('All');
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '',
    nameBn: '',
    brand: '',
    category: 'Phones',
    description: '',
    descriptionBn: '',
    price: '',
    discountPrice: '',
    stock: '10',
    sku: '',
    images: '',
    specificationsStr: 'Processor: Octa-core\nWarranty: 1 Year',
    featured: false,
    active: true
  });

  // Orders Tab State
  const [ordersList, setOrdersList] = useState([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [orderNoteInput, setOrderNoteInput] = useState('');
  const [syncLoading, setSyncLoading] = useState(false);
  const [whatsappLoading, setWhatsappLoading] = useState(false);

  // Admin Customer Contact Editing
  const [adminContactOrder, setAdminContactOrder] = useState(null);
  const [adminEditForm, setAdminEditForm] = useState({
    primaryPhone: '',
    whatsappPhone: '',
    imoPhone: '',
    isPrimarySameAsWhatsapp: true
  });
  const [adminContactSaving, setAdminContactSaving] = useState(false);
  const [adminContactMsg, setAdminContactMsg] = useState(null);

  // Customers Tab State
  const [customersList, setCustomersList] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');

  const fetchDashboardStats = () => {
    if (!token || !isAdmin) return;
    setLoading(true);
    fetch('/api/admin/dashboard', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setDashboardData(data);
        } else {
          setError(data.message || 'Unauthorized admin access.');
        }
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  };

  const fetchSettings = () => {
    if (!token || !isAdmin) return;
    fetch('/api/admin/settings', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.settings) {
          setSettingsForm({
            storeName: data.settings.storeName || 'Tech Station',
            tagline: data.settings.tagline || 'Powering Your Digital World.',
            adminWhatsapp: data.settings.adminWhatsapp || '+8801700123456',
            supportPhone: data.settings.supportPhone || '+880 1700-123456',
            supportEmail: data.settings.supportEmail || 'support@techstation.com',
            storeAddress: data.settings.storeAddress || '',
            googleSheetWebhookUrl: data.settings.googleSheetWebhookUrl || '',
            googleSheetSyncEnabled: Boolean(data.settings.googleSheetSyncEnabled),
            insideDhakaShippingFee: data.settings.insideDhakaShippingFee ?? 60,
            outsideDhakaShippingFee: data.settings.outsideDhakaShippingFee ?? 120,
            freeShippingThreshold: data.settings.freeShippingThreshold ?? 5000
          });
        }
      })
      .catch(() => {});
  };

  const fetchCategories = () => {
    if (!token || !isAdmin) return;
    fetch('/api/admin/categories', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) setCategoriesList(data.categories || []);
      })
      .catch(err => console.error('Fetch categories error:', err));
  };

  const fetchProducts = () => {
    if (!token || !isAdmin) return;
    const query = new URLSearchParams({ search: productSearch, category: productCategory }).toString();
    fetch(`/api/admin/products?${query}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) setProductsList(data.products || []);
      });
  };

  const fetchOrders = () => {
    if (!token || !isAdmin) return;
    const query = new URLSearchParams({
      status: orderStatusFilter,
      search: orderSearch
    }).toString();
    fetch(`/api/admin/orders?${query}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) setOrdersList(data.orders || []);
      });
  };

  const fetchCustomers = () => {
    if (!token || !isAdmin) return;
    const query = new URLSearchParams({ search: customerSearch }).toString();
    fetch(`/api/admin/customers?${query}`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) setCustomersList(data.customers || []);
      })
      .catch(err => console.error('Fetch customers error:', err));
  };

  useEffect(() => {
    if (token && isAdmin) {
      fetchDashboardStats();
      fetchSettings();
      fetchCategories();
    }
  }, [token, isAdmin]);

  useEffect(() => {
    if (activeTab === 'categories') fetchCategories();
    if (activeTab === 'products') {
      fetchProducts();
      fetchCategories();
    }
    if (activeTab === 'orders') fetchOrders();
    if (activeTab === 'settings') fetchSettings();
    if (activeTab === 'customers') fetchCustomers();
  }, [activeTab, productSearch, productCategory, orderStatusFilter, orderSearch, customerSearch]);

  if (!user || !isAdmin) {
    return (
      <div className="container" style={{ padding: '5rem 1.5rem', textAlign: 'center' }}>
        <div style={{ background: '#111827', border: '1px solid #ef4444', borderRadius: '16px', padding: '3.5rem 2rem', maxWidth: '600px', margin: '0 auto' }}>
          <XCircle size={56} color="#ef4444" style={{ marginBottom: '1rem' }} />
          <h2 style={{ color: '#ffffff', fontSize: '1.8rem', marginBottom: '0.5rem' }}>403 Access Denied</h2>
          <p style={{ color: '#94a3b8', marginBottom: '1.5rem' }}>
            Administrator authorization required. Please sign in with an official admin account.
          </p>
          <Link to="/login" className="btn btn-primary">Sign In as Admin</Link>
        </div>
      </div>
    );
  }

  // Save Store Settings Handler
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(settingsForm)
      });
      const data = await res.json();
      if (data.success) {
        setSettingsSaved(true);
        setTimeout(() => setSettingsSaved(false), 3000);
      } else {
        alert(data.message || 'Failed to save settings.');
      }
    } catch (err) {
      alert('Error updating settings.');
    }
  };

  // Category Save / Delete Handlers
  const handleOpenAddCategoryModal = () => {
    setEditingCategory(null);
    setCategoryForm({ name: '', nameBn: '', description: '', image: '', active: true, displayOrder: categoriesList.length + 1 });
    setShowCategoryModal(true);
  };

  const handleOpenEditCategoryModal = (cat) => {
    setEditingCategory(cat);
    setCategoryForm({
      name: cat.name,
      nameBn: cat.nameBn || '',
      description: cat.description || '',
      image: cat.image || '',
      active: cat.active,
      displayOrder: cat.displayOrder || 0
    });
    setShowCategoryModal(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) return;

    try {
      const categoryId = editingCategory ? (editingCategory._id || editingCategory.id) : null;
      const url = editingCategory ? `/api/admin/categories/${categoryId}` : '/api/admin/categories';
      const method = editingCategory ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(categoryForm)
      });

      const data = await res.json();
      if (data.success) {
        setShowCategoryModal(false);
        fetchCategories();
        fetchDashboardStats();
      } else {
        alert(data.message || 'Failed to save category.');
      }
    } catch (err) {
      alert('Error saving category.');
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Are you sure you want to delete category "${cat.name}"?`)) return;

    try {
      const catId = cat._id || cat.id;
      const res = await fetch(`/api/admin/categories/${catId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        fetchCategories();
        fetchDashboardStats();
      } else {
        alert(data.message);
      }
    } catch (err) {
      alert('Failed to delete category.');
    }
  };

  // Product CRUD Handlers
  const handleOpenAddProductModal = () => {
    setEditingProduct(null);
    setProductForm({
      name: '',
      nameBn: '',
      brand: '',
      category: categoriesList[0]?.name || 'Phones',
      description: '',
      descriptionBn: '',
      price: '',
      discountPrice: '',
      stock: '10',
      sku: '',
      images: 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?auto=format&fit=crop&w=800&q=80',
      specificationsStr: 'Display: 6.7 inch\nWarranty: 1 Year',
      featured: false,
      active: true
    });
    setShowProductModal(true);
  };

  const handleOpenEditProductModal = (p) => {
    setEditingProduct(p);
    const specsFormatted = (p.specifications || []).map(s => `${s.key}: ${s.value}`).join('\n');
    let imagesStr = '';
    if (Array.isArray(p.images)) {
      imagesStr = p.images.join('\n');
    } else if (p.images) {
      imagesStr = String(p.images);
    }
    setProductForm({
      name: p.name || '',
      nameBn: p.nameBn || '',
      brand: p.brand || '',
      category: p.category || (categoriesList[0]?.name || ''),
      description: p.description || '',
      descriptionBn: p.descriptionBn || '',
      price: p.price ?? '',
      discountPrice: p.discountPrice || '',
      stock: p.stock ?? '',
      sku: p.sku || '',
      images: imagesStr,
      specificationsStr: specsFormatted,
      featured: Boolean(p.featured),
      active: p.active !== undefined ? Boolean(p.active) : true
    });
    setShowProductModal(true);
  };

  const handleOpenEditModal = handleOpenEditProductModal;

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      const specsArray = productForm.specificationsStr
        .split('\n')
        .filter(line => line.includes(':'))
        .map(line => {
          const parts = line.split(':');
          return { key: parts[0].trim(), value: parts.slice(1).join(':').trim() };
        });

      const imagesArray = productForm.images
        .split('\n')
        .map(url => url.trim())
        .filter(Boolean);

      const payload = {
        name: productForm.name.trim(),
        nameBn: productForm.nameBn.trim(),
        brand: productForm.brand.trim(),
        category: productForm.category.trim(),
        description: productForm.description,
        descriptionBn: productForm.descriptionBn,
        price: Number(productForm.price),
        discountPrice: productForm.discountPrice ? Number(productForm.discountPrice) : null,
        stock: Number(productForm.stock),
        sku: productForm.sku,
        images: imagesArray,
        specifications: specsArray,
        featured: productForm.featured,
        active: productForm.active
      };

      const productId = editingProduct ? (editingProduct._id || editingProduct.id) : null;
      const url = editingProduct ? `/api/admin/products/${productId}` : '/api/admin/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!data.success) {
        alert(data.message || 'Error saving product.');
        return;
      }

      setShowProductModal(false);
      fetchProducts();
      fetchDashboardStats();
    } catch (err) {
      alert(`Save error: ${err.message}`);
    }
  };

  const handleDeleteProduct = async (p) => {
    if (!window.confirm(`Are you sure you want to delete product "${p.name}"?`)) return;

    try {
      const productId = p._id || p.id;
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      alert(data.message);
      fetchProducts();
      fetchDashboardStats();
    } catch (err) {
      alert('Delete failed.');
    }
  };

  // Order Status & Notes Update Handlers
  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (data.success) {
        fetchOrders();
        fetchDashboardStats();
        if (selectedOrder && selectedOrder._id === orderId) {
          setSelectedOrder(data.order);
        }
      } else {
        alert(data.message);
      }
    } catch (err) {
      alert('Status update failed.');
    }
  };

  const handleSaveOrderNotes = async (orderId) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/notes`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ adminNotes: orderNoteInput })
      });
      const data = await res.json();
      if (data.success) {
        setSelectedOrder(data.order);
        fetchOrders();
        alert('Internal admin note saved.');
      }
    } catch (err) {
      alert('Failed to save note.');
    }
  };

  const handleResyncSheets = async (orderId) => {
    setSyncLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/resync-sheets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      alert(data.message);
      if (selectedOrder && selectedOrder._id === orderId) {
        setSelectedOrder(prev => ({ ...prev, googleSheetSync: data.googleSheetSync }));
      }
      fetchOrders();
    } catch (err) {
      alert('Sync error: ' + err.message);
    } finally {
      setSyncLoading(false);
    }
  };

  const handleSendWhatsAppAPI = async (orderId) => {
    setWhatsappLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/send-whatsapp`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      alert(data.message || (data.success ? 'WhatsApp message dispatched!' : 'WhatsApp API notice: ' + JSON.stringify(data.error || data.status)));
      fetchOrders();
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setWhatsappLoading(false);
    }
  };

  const handleOpenAdminContactModal = (ord) => {
    setAdminContactOrder(ord);
    setAdminEditForm({
      primaryPhone: ord.customerPhone || '',
      whatsappPhone: ord.whatsappPhone || ord.customerPhone || '',
      imoPhone: ord.imoPhone || '',
      isPrimarySameAsWhatsapp: ord.isPrimarySameAsWhatsapp ?? (ord.whatsappPhone === ord.customerPhone)
    });
    setAdminContactMsg(null);
  };

  const handleSaveAdminContact = async (e) => {
    e.preventDefault();
    if (!adminContactOrder) return;
    setAdminContactSaving(true);
    setAdminContactMsg(null);
    try {
      const res = await fetch('/api/orders/customer-contact', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          orderIdentifier: adminContactOrder.orderId,
          primaryPhone: adminEditForm.primaryPhone,
          whatsappPhone: adminEditForm.whatsappPhone,
          imoPhone: adminEditForm.imoPhone,
          isPrimarySameAsWhatsapp: adminEditForm.isPrimarySameAsWhatsapp
        })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Failed to update contact');
      setAdminContactMsg('Customer contact updated & synced to Google Sheets!');
      fetchOrders();
      setTimeout(() => setAdminContactOrder(null), 1200);
    } catch (err) {
      alert(err.message);
    } finally {
      setAdminContactSaving(false);
    }
  };

  const stats = dashboardData?.stats || {};
  const alerts = dashboardData?.inventoryAlerts || {};

  return (
    <div className="container" style={{ padding: '2.5rem 1.5rem', minHeight: '85vh', color: 'var(--text-main)' }}>
      {/* Admin Panel Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1.5rem', marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <img src="/logo.png" alt="Tech Station Admin" style={{ width: '48px', height: '48px', borderRadius: '50%', border: '2px solid var(--primary)' }} />
          <div>
            <h1 style={{ fontSize: '1.75rem', color: 'var(--text-heading)', lineHeight: 1.1, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              {t('adminDashboardTitle')}
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
              Tech Station Control Center • Logged in as <strong>{user?.name}</strong>
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {settingsForm.googleSheetWebhookUrl && settingsForm.googleSheetWebhookUrl.includes('docs.google.com/spreadsheets') && (
            <a
              href={settingsForm.googleSheetWebhookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              style={{ fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', textDecoration: 'none', fontWeight: 700 }}
            >
              <FileSpreadsheet size={16} /> Open Google Sheet
            </a>
          )}
          <Link to="/" className="btn btn-outline" style={{ fontSize: '0.85rem' }}>
            Storefront
          </Link>
          <button onClick={fetchDashboardStats} className="btn btn-secondary" style={{ padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Admin Tabs Bar */}
      <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '2rem' }}>
        {[
          { id: 'inventory', label: t('tabDashboard'), icon: <Package size={16} /> },
          { id: 'orders', label: `${t('tabOrders')} (${stats.totalOrders || 0})`, icon: <ShoppingBag size={16} /> },
          { id: 'products', label: `${t('tabProducts')} (${stats.totalProducts || 0})`, icon: <Package size={16} /> },
          { id: 'categories', label: `${t('tabCategories')} (${stats.totalCategories || 0})`, icon: <Clock size={16} /> },
          { id: 'settings', label: t('tabSettings'), icon: <SettingsIcon size={16} /> },
          { id: 'customers', label: `${t('tabUsers')} (${stats.totalCustomers || 0})`, icon: <Users size={16} /> }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.6rem 1.15rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid',
              borderColor: activeTab === tab.id ? 'var(--primary)' : 'var(--border-color)',
              background: activeTab === tab.id ? 'var(--primary)' : 'var(--bg-secondary)',
              color: activeTab === tab.id ? '#ffffff' : 'var(--text-secondary)',
              fontWeight: activeTab === tab.id ? 700 : 500,
              cursor: 'pointer',
              fontSize: '0.88rem',
              whiteSpace: 'nowrap',
              transition: 'all 0.15s ease'
            }}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* =========================================================================
          TAB 1: DASHBOARD OVERVIEW & 5 KEY STATS CARDS (Part 8)
          ========================================================================= */}
      {activeTab === 'inventory' && (
        <div>
          {/* 5 Key Summary Cards Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
            {/* 1. Total Products */}
            <div style={{ background: 'var(--bg-card)', padding: '1.25rem', borderRadius: 'var(--radius)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px' }}>
                Total Products
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-heading)', marginTop: '4px' }}>
                {stats.totalProducts || 0}
              </div>
            </div>

            {/* 2. Total Orders */}
            <div style={{ background: 'var(--bg-card)', padding: '1.25rem', borderRadius: 'var(--radius)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px' }}>
                Total Orders
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-heading)', marginTop: '4px' }}>
                {stats.totalOrders || 0}
              </div>
            </div>

            {/* 3. Pending Orders */}
            <div style={{ background: 'var(--bg-card)', padding: '1.25rem', borderRadius: 'var(--radius)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ color: 'var(--primary)', fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px' }}>
                Pending Orders
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--primary)', marginTop: '4px' }}>
                {stats.pendingOrders || 0}
              </div>
            </div>

            {/* 4. Total Customers */}
            <div style={{ background: 'var(--bg-card)', padding: '1.25rem', borderRadius: 'var(--radius)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px' }}>
                Total Customers
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-heading)', marginTop: '4px' }}>
                {stats.totalCustomers || 0}
              </div>
            </div>

            {/* 5. Revenue */}
            <div style={{ background: 'var(--bg-card)', padding: '1.25rem', borderRadius: 'var(--radius)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px' }}>
                Revenue
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--primary)', marginTop: '4px' }}>
                {formatCurrency(stats.totalSales || 0)}
              </div>
            </div>
          </div>

          {/* Secondary Order Breakdown Status Pills */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', marginBottom: '2.5rem' }}>
            <div style={{ background: 'var(--bg-secondary)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Confirmed</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-heading)' }}>{stats.confirmedOrders || 0}</div>
            </div>
            <div style={{ background: 'var(--bg-secondary)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Processing</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-heading)' }}>{stats.processingOrders || 0}</div>
            </div>
            <div style={{ background: 'var(--bg-secondary)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Shipped</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-heading)' }}>{stats.shippedOrders || 0}</div>
            </div>
            <div style={{ background: 'var(--bg-secondary)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Delivered</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--success)' }}>{stats.deliveredOrders || 0}</div>
            </div>
            <div style={{ background: 'var(--bg-secondary)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Cancelled</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--error)' }}>{stats.cancelledOrders || 0}</div>
            </div>
          </div>

          {/* Stock Alerts & Inventory Health */}
          <div style={{ background: '#111827', borderRadius: '16px', border: '1px solid #1f293d', padding: '2rem', marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '1.3rem', color: '#ffffff', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertTriangle size={20} color="#f59e0b" /> {t('inventoryAlerts')}
            </h2>

            {alerts.healthy ? (
              <div style={{ background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.3)', padding: '1rem 1.25rem', borderRadius: '8px', color: '#86efac', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CheckCircle2 size={18} /> {t('inventoryHealthy')}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                {alerts.outOfStockProducts?.map(p => (
                  <div key={p._id} style={{ background: '#0b0f19', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <strong style={{ color: '#ffffff', fontSize: '0.9rem' }}>{p.name}</strong>
                      <span className="badge badge-out-of-stock">0 in stock</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>SKU: {p.sku} | Price: {formatCurrency(p.price)}</div>
                  </div>
                ))}

                {alerts.lowStockProducts?.map(p => (
                  <div key={p._id} style={{ background: '#0b0f19', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(245, 158, 11, 0.3)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <strong style={{ color: '#ffffff', fontSize: '0.9rem' }}>{p.name}</strong>
                      <span className="badge badge-low-stock">{p.stock} units left</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>SKU: {p.sku} | Price: {formatCurrency(p.price)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Orders Overview */}
          <div style={{ background: '#111827', borderRadius: '16px', border: '1px solid #1f293d', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: '1.3rem', color: '#ffffff' }}>Recent Orders</h2>
              <button onClick={() => setActiveTab('orders')} className="btn btn-outline" style={{ fontSize: '0.85rem' }}>
                View All Orders
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order ID / Memo</th>
                    <th>Customer</th>
                    <th>Mobile</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(dashboardData?.recentOrders || []).map(ord => (
                    <tr key={ord._id}>
                      <td>
                        <strong style={{ color: '#2563eb' }}>#{ord.orderId || ord._id}</strong>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{ord.memoSerial}</div>
                      </td>
                      <td style={{ color: '#ffffff', fontWeight: 600 }}>{ord.customerName}</td>
                      <td style={{ color: '#cbd5e1' }}>{ord.customerPhone}</td>
                      <td style={{ color: '#2563eb', fontWeight: 700 }}>{formatCurrency(ord.total)}</td>
                      <td>
                        <span className={`badge ${ord.status === 'Delivered' ? 'badge-in-stock' : ord.status === 'Cancelled' ? 'badge-out-of-stock' : 'badge-low-stock'}`}>
                          {ord.status}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => {
                            setSelectedOrder(ord);
                            setOrderNoteInput(ord.adminNotes || '');
                            setActiveTab('orders');
                          }}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem' }}
                        >
                          <Eye size={14} /> Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: ORDER MANAGEMENT WITH 7 STATUS FILTERS (Section 15)
          ========================================================================= */}
      {activeTab === 'orders' && (
        <div>
          {/* Order Filters & Search */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {['All', 'Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(st => (
                <button
                  key={st}
                  onClick={() => setOrderStatusFilter(st)}
                  className={`btn ${orderStatusFilter === st ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.45rem 0.85rem', fontSize: '0.85rem' }}
                >
                  {st}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', minWidth: '280px' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Search Order ID, Memo, Customer, Mobile..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                style={{ fontSize: '0.88rem' }}
              />
            </div>
          </div>

          {/* Orders Table */}
          <div style={{ overflowX: 'auto', background: '#111827', borderRadius: '16px', border: '1px solid #1f293d', padding: '1rem' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Memo Serial</th>
                  <th>Customer Info</th>
                  <th>Delivery Address</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>WhatsApp</th>
                  <th>Sheets Sync</th>
                  <th>Address</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {ordersList.map(ord => (
                  <tr key={ord._id}>
                    <td>
                      <strong style={{ color: '#2563eb' }}>#{ord.orderId || ord._id}</strong>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                        {new Date(ord.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td>
                      <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#f59e0b' }}>
                        {ord.memoSerial}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#ffffff' }}>{ord.customerName}</div>
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>📞 {ord.customerPhone}</div>
                      {ord.whatsappPhone && <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>💬 {ord.whatsappPhone}</div>}
                    </td>
                    <td style={{ fontSize: '0.85rem', color: '#cbd5e1', maxWidth: '180px' }}>
                      {ord.shippingAddress}, {ord.area}, {ord.district}
                    </td>
                    <td style={{ fontWeight: 800, color: '#2563eb' }}>
                      {formatCurrency(ord.total)}
                    </td>
                    <td>
                      <select
                        value={ord.status}
                        onChange={(e) => handleUpdateOrderStatus(ord._id, e.target.value)}
                        className="form-select"
                        style={{ padding: '0.35rem 0.6rem', fontSize: '0.82rem', width: 'auto' }}
                      >
                        {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span className={`badge ${ord.whatsappNotification?.status === 'sent' ? 'badge-in-stock' : ord.whatsappNotification?.status === 'prepared' ? 'badge-low-stock' : ord.whatsappNotification?.status === 'no_whatsapp' ? 'badge-secondary' : 'badge-out-of-stock'}`} style={{ fontSize: '0.75rem' }}>
                        {ord.whatsappNotification?.status || 'prepared'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${ord.googleSheetSync?.status === 'synced' ? 'badge-in-stock' : ord.googleSheetSync?.status === 'failed' ? 'badge-out-of-stock' : 'badge-low-stock'}`} style={{ fontSize: '0.75rem' }}>
                        {ord.googleSheetSync?.status || 'pending'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${ord.addressVerificationStatus === 'google_verified' ? 'badge-in-stock' : 'badge-secondary'}`} style={{ fontSize: '0.72rem' }}>
                        {ord.addressVerificationStatus === 'google_verified' ? 'Google Verified' : 'Manual'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button
                          onClick={() => {
                            setSelectedOrder(ord);
                            setOrderNoteInput(ord.adminNotes || '');
                          }}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem' }}
                          title="View Order Details"
                        >
                          <Eye size={14} />
                        </button>
                        <a
                          href={`/api/orders/${encodeURIComponent(ord.orderId || ord._id)}/pdf`}
                          download
                          className="btn btn-outline"
                          style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center' }}
                          title="Download PDF Memo"
                        >
                          <Download size={14} />
                        </a>
                        <button
                          onClick={() => handleOpenAdminContactModal(ord)}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem' }}
                          title="Edit Customer Contact"
                        >
                          <Edit3 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Single Order Management Modal */}
          {selectedOrder && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
              <div style={{ background: '#111827', borderRadius: '16px', maxWidth: '820px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '2rem', border: '1px solid #1f293d', position: 'relative' }}>
                <button
                  onClick={() => setSelectedOrder(null)}
                  style={{ position: 'absolute', top: '15px', right: '15px', background: '#1e293b', border: 'none', color: '#ffffff', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={18} />
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #1f293d', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.5rem', color: '#ffffff' }}>Order #{selectedOrder.orderId}</h2>
                    <div style={{ color: '#f59e0b', fontWeight: 700 }}>Memo Serial: {selectedOrder.memoSerial}</div>
                    <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Date: {new Date(selectedOrder.createdAt).toLocaleString()}</div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => setShowInvoiceModal(true)}
                      className="btn btn-primary"
                      style={{ padding: '0.45rem 0.85rem', fontSize: '0.82rem' }}
                    >
                      <FileText size={15} /> View Official Invoice Memo
                    </button>
                  </div>
                </div>

                {/* Customer Details Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', background: '#0b0f19', padding: '1.25rem', borderRadius: '10px', border: '1px solid #1f293d', marginBottom: '1.5rem', fontSize: '0.88rem' }}>
                  <div>
                    <div style={{ color: '#94a3b8', fontSize: '0.75rem', textTransform: 'uppercase' }}>Customer Contact</div>
                    <div style={{ fontWeight: 700, color: '#ffffff', fontSize: '1rem' }}>{selectedOrder.customerName}</div>
                    <div>Phone: {selectedOrder.customerPhone}</div>
                    <div>WhatsApp: {selectedOrder.whatsappPhone}</div>
                    {selectedOrder.imoPhone && <div>IMO: {selectedOrder.imoPhone}</div>}
                    <div style={{ color: '#f59e0b' }}>Preferred: {selectedOrder.preferredContactMethod}</div>
                  </div>

                  <div>
                    <div style={{ color: '#94a3b8', fontSize: '0.75rem', textTransform: 'uppercase' }}>Delivery Location</div>
                    <div style={{ fontWeight: 600, color: '#ffffff' }}>{selectedOrder.shippingAddress}</div>
                    <div>{selectedOrder.area}, {selectedOrder.district}</div>
                    {selectedOrder.deliveryInstructions && (
                      <div style={{ fontStyle: 'italic', color: '#cbd5e1', marginTop: '4px' }}>
                        Note: "{selectedOrder.deliveryInstructions}"
                      </div>
                    )}
                  </div>
                </div>

                {/* Status & Actions Bar */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', background: '#0b0f19', padding: '1.25rem', borderRadius: '10px', border: '1px solid #1f293d', marginBottom: '1.5rem' }}>
                  <div>
                    <label className="form-label">Update Order Status:</label>
                    <select
                      value={selectedOrder.status}
                      onChange={(e) => handleUpdateOrderStatus(selectedOrder._id, e.target.value)}
                      className="form-select"
                    >
                      {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '4px' }}>
                      *Setting to Cancelled automatically restores product stock.
                    </div>
                  </div>

                  <div>
                    <label className="form-label">Integrations:</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <button
                        onClick={() => handleResyncSheets(selectedOrder._id)}
                        className="btn btn-outline"
                        style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', justifyContent: 'flex-start' }}
                        disabled={syncLoading}
                      >
                        <FileSpreadsheet size={15} color="#22c55e" />
                        {syncLoading ? 'Syncing...' : `Google Sheets: ${selectedOrder.googleSheetSync?.status || 'pending'}`}
                      </button>

                      <button
                        onClick={() => handleSendWhatsAppAPI(selectedOrder._id)}
                        className="btn btn-outline"
                        style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', justifyContent: 'flex-start' }}
                        disabled={whatsappLoading}
                      >
                        <MessageCircle size={15} color="#2563eb" />
                        {whatsappLoading ? 'Dispatching...' : `WhatsApp API: ${selectedOrder.whatsappNotification?.status || 'pending'}`}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Admin Internal Notes */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label className="form-label">Internal Administrator Notes:</label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Add internal note e.g. Call verified, packing started..."
                      value={orderNoteInput}
                      onChange={(e) => setOrderNoteInput(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveOrderNotes(selectedOrder._id)}
                      className="btn btn-secondary"
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      <Save size={15} /> Save Note
                    </button>
                  </div>
                </div>

                {/* Ordered Items List */}
                <h3 style={{ fontSize: '1.1rem', color: '#ffffff', marginBottom: '0.75rem' }}>
                  Ordered Items ({selectedOrder.items.length})
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.5rem' }}>
                  {selectedOrder.items.map((i, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0b0f19', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #1f293d', fontSize: '0.88rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <img src={i.image || '/logo.png'} alt="" style={{ width: '40px', height: '40px', objectFit: 'contain', background: '#111827', borderRadius: '4px' }} />
                        <div>
                          <div style={{ fontWeight: 600, color: '#ffffff' }}>{i.name}</div>
                          <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Qty: {i.quantity} x {formatCurrency(i.price)}</div>
                        </div>
                      </div>
                      <div style={{ fontWeight: 800, color: '#2563eb' }}>
                        {formatCurrency(i.quantity * i.price)}
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ textAlign: 'right', fontSize: '1.3rem', fontWeight: 900, color: '#ffffff', borderTop: '1px solid #1f293d', paddingTop: '1rem' }}>
                  Total Payable: <span style={{ color: '#2563eb' }}>{formatCurrency(selectedOrder.total)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Full Memo Modal */}
          {showInvoiceModal && selectedOrder && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
              <div style={{ background: '#0b0f19', borderRadius: '16px', maxWidth: '860px', width: '100%', maxHeight: '92vh', overflowY: 'auto', padding: '1.5rem', border: '1px solid #1f293d', position: 'relative' }}>
                <button
                  onClick={() => setShowInvoiceModal(false)}
                  style={{ position: 'absolute', top: '15px', right: '15px', background: '#1e293b', border: 'none', color: '#ffffff', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={18} />
                </button>
                <OrderInvoice order={selectedOrder} settings={settingsForm} defaultLang={lang} />
              </div>
            </div>
          )}

          {/* Admin Customer Contact Editing Modal */}
          {adminContactOrder && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.85)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
              <div style={{ background: '#111827', borderRadius: '16px', maxWidth: '480px', width: '100%', padding: '2rem', border: '1px solid #1f293d', position: 'relative' }}>
                <button
                  onClick={() => setAdminContactOrder(null)}
                  style={{ position: 'absolute', top: '15px', right: '15px', background: '#1e293b', border: 'none', color: '#ffffff', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={18} />
                </button>

                <h3 style={{ fontSize: '1.25rem', color: '#ffffff', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Edit3 size={18} color="#2563eb" /> Edit Customer Contact
                </h3>
                <p style={{ color: '#94a3b8', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                  Order #{adminContactOrder.orderId} • Memo: {adminContactOrder.memoSerial}
                </p>

                {adminContactMsg && (
                  <div className="alert alert-success" style={{ fontSize: '0.82rem', padding: '0.5rem 0.75rem', marginBottom: '1rem' }}>
                    {adminContactMsg}
                  </div>
                )}

                <form onSubmit={handleSaveAdminContact} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.85rem' }}>Primary Phone (11 digits) *</label>
                    <input
                      type="tel"
                      className="form-input"
                      value={adminEditForm.primaryPhone}
                      onChange={(e) => setAdminEditForm(prev => ({ ...prev, primaryPhone: e.target.value }))}
                      required
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.82rem', color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
                      <input
                        type="checkbox"
                        checked={adminEditForm.isPrimarySameAsWhatsapp}
                        onChange={(e) => setAdminEditForm(prev => ({ ...prev, isPrimarySameAsWhatsapp: e.target.checked }))}
                      />
                      Primary phone is also WhatsApp
                    </label>

                    {!adminEditForm.isPrimarySameAsWhatsapp && (
                      <input
                        type="tel"
                        className="form-input"
                        placeholder="WhatsApp Number (01812345678)"
                        value={adminEditForm.whatsappPhone}
                        onChange={(e) => setAdminEditForm(prev => ({ ...prev, whatsappPhone: e.target.value }))}
                        required={!adminEditForm.isPrimarySameAsWhatsapp}
                      />
                    )}
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.85rem' }}>IMO Number (Optional)</label>
                    <input
                      type="tel"
                      className="form-input"
                      value={adminEditForm.imoPhone}
                      onChange={(e) => setAdminEditForm(prev => ({ ...prev, imoPhone: e.target.value }))}
                      placeholder="01700123456"
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => setAdminContactOrder(null)}
                      className="btn btn-outline"
                      style={{ flex: 1, padding: '0.65rem' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={adminContactSaving}
                      className="btn btn-primary"
                      style={{ flex: 1, padding: '0.65rem', fontWeight: 700 }}
                    >
                      {adminContactSaving ? 'Saving...' : 'Save & Sync'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 3: PRODUCT CATALOG CRUD (Section 13)
          ========================================================================= */}
      {activeTab === 'products' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem', flex: 1, maxWidth: '500px' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Search products by title, SKU, brand..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
              />
              <select
                className="form-select"
                style={{ width: 'auto' }}
                value={productCategory}
                onChange={(e) => setProductCategory(e.target.value)}
              >
                <option value="All">All Categories</option>
                {categoriesList.map(c => (
                  <option key={c._id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <button onClick={handleOpenAddProductModal} className="btn btn-primary">
              <Plus size={16} /> Add New Product
            </button>
          </div>

          <div style={{ overflowX: 'auto', background: '#111827', borderRadius: '16px', border: '1px solid #1f293d', padding: '1rem' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Discount Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {productsList.map(p => (
                  <tr key={p._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <img src={p.images?.[0] || '/logo.png'} alt="" style={{ width: '42px', height: '42px', objectFit: 'contain', background: '#0b0f19', borderRadius: '4px', border: '1px solid #1f293d' }} />
                        <div>
                          <div style={{ fontWeight: 600, color: '#ffffff' }}>{p.name}</div>
                          {p.nameBn && <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{p.nameBn}</div>}
                          <div style={{ fontSize: '0.75rem', color: '#f59e0b' }}>{p.brand}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{p.sku}</td>
                    <td>{p.category}</td>
                    <td style={{ fontWeight: 700 }}>{formatCurrency(p.price)}</td>
                    <td style={{ color: p.discountPrice ? '#2563eb' : '#94a3b8' }}>
                      {p.discountPrice ? formatCurrency(p.discountPrice) : '—'}
                    </td>
                    <td>
                      <span className={`badge ${p.stock === 0 ? 'badge-out-of-stock' : p.stock <= 5 ? 'badge-low-stock' : 'badge-in-stock'}`}>
                        {p.stock} in stock
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: '0.8rem', color: p.active ? '#22c55e' : '#ef4444', fontWeight: 700 }}>
                        {p.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button type="button" onClick={() => handleOpenEditProductModal(p)} className="btn btn-secondary" style={{ padding: '0.35rem 0.65rem' }} title="Edit Product">
                          <Edit size={14} />
                        </button>
                        <button onClick={() => handleDeleteProduct(p)} className="btn btn-danger" style={{ padding: '0.35rem 0.65rem' }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add/Edit Product Modal */}
          {showProductModal && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
              <div style={{ background: '#111827', borderRadius: '16px', maxWidth: '720px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '2rem', border: '1px solid #1f293d', position: 'relative' }}>
                <button
                  onClick={() => setShowProductModal(false)}
                  style={{ position: 'absolute', top: '15px', right: '15px', background: '#1e293b', border: 'none', color: '#ffffff', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={18} />
                </button>

                <h2 style={{ fontSize: '1.5rem', color: '#ffffff', marginBottom: '1.5rem' }}>
                  {editingProduct ? 'Edit Product' : 'Add New Product'}
                </h2>

                <form onSubmit={handleSaveProduct}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label className="form-label">{t('productNameEn')} *</label>
                      <input
                        type="text"
                        className="form-input"
                        value={productForm.name}
                        onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">{t('productNameBn')}</label>
                      <input
                        type="text"
                        className="form-input"
                        value={productForm.nameBn}
                        onChange={(e) => setProductForm({ ...productForm, nameBn: e.target.value })}
                        placeholder="বাংলা নাম"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <div className="form-group">
                      <label className="form-label">{t('brand')} *</label>
                      <input
                        type="text"
                        className="form-input"
                        value={productForm.brand}
                        onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">{t('category')} *</label>
                      <select
                        className="form-select"
                        value={productForm.category}
                        onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                        required
                      >
                        {categoriesList.map(c => (
                          <option key={c._id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">{t('sku')} (Leave empty to auto-generate)</label>
                      <input
                        type="text"
                        className="form-input"
                        value={productForm.sku}
                        onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                    <div className="form-group">
                      <label className="form-label">{t('regularPrice')} (BDT) *</label>
                      <input
                        type="number"
                        className="form-input"
                        value={productForm.price}
                        onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">{t('discountPrice')} (BDT)</label>
                      <input
                        type="number"
                        className="form-input"
                        value={productForm.discountPrice}
                        onChange={(e) => setProductForm({ ...productForm, discountPrice: e.target.value })}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">{t('stock')} *</label>
                      <input
                        type="number"
                        className="form-input"
                        value={productForm.stock}
                        onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div className="form-group">
                      <label className="form-label">{t('descriptionEn')}</label>
                      <textarea
                        className="form-textarea"
                        rows={2}
                        value={productForm.description}
                        onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">{t('descriptionBn')}</label>
                      <textarea
                        className="form-textarea"
                        rows={2}
                        value={productForm.descriptionBn}
                        onChange={(e) => setProductForm({ ...productForm, descriptionBn: e.target.value })}
                        placeholder="বাংলা বিবরণ"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t('imageUrls')}</label>
                    <textarea
                      className="form-textarea"
                      rows={2}
                      value={productForm.images}
                      onChange={(e) => setProductForm({ ...productForm, images: e.target.value })}
                      placeholder="https://... (one per line)"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Specifications (Format: "Key: Value", one per line)</label>
                    <textarea
                      className="form-textarea"
                      rows={2}
                      value={productForm.specificationsStr}
                      onChange={(e) => setProductForm({ ...productForm, specificationsStr: e.target.value })}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '2rem', marginBottom: '1.5rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ffffff', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={productForm.featured}
                        onChange={(e) => setProductForm({ ...productForm, featured: e.target.checked })}
                      />
                      {t('featuredProduct')}
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ffffff', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={productForm.active}
                        onChange={(e) => setProductForm({ ...productForm, active: e.target.checked })}
                      />
                      {t('activeStatus')}
                    </label>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                    <button type="button" onClick={() => setShowProductModal(false)} className="btn btn-outline">
                      {t('cancel')}
                    </button>
                    <button type="submit" className="btn btn-primary">
                      {editingProduct ? 'Save Changes' : 'Create Product'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 4: CATEGORY MANAGEMENT (Section 14)
          ========================================================================= */}
      {activeTab === 'categories' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.4rem', color: '#ffffff' }}>Category Catalog</h2>
            <button onClick={handleOpenAddCategoryModal} className="btn btn-primary">
              <Plus size={16} /> Add Category
            </button>
          </div>

          <div style={{ overflowX: 'auto', background: '#111827', borderRadius: '16px', border: '1px solid #1f293d', padding: '1rem' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Category Name (EN)</th>
                  <th>Category Name (BN)</th>
                  <th>Slug</th>
                  <th>Display Order</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categoriesList.map(c => (
                  <tr key={c._id}>
                    <td style={{ fontWeight: 700, color: '#ffffff' }}>{c.name}</td>
                    <td style={{ color: '#f59e0b' }}>{c.nameBn || '—'}</td>
                    <td style={{ fontFamily: 'monospace', color: '#94a3b8' }}>{c.slug}</td>
                    <td>{c.displayOrder}</td>
                    <td>
                      <span style={{ fontSize: '0.8rem', color: c.active ? '#22c55e' : '#ef4444', fontWeight: 700 }}>
                        {c.active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button onClick={() => handleOpenEditCategoryModal(c)} className="btn btn-secondary" style={{ padding: '0.35rem 0.65rem' }}>
                          <Edit size={14} />
                        </button>
                        <button onClick={() => handleDeleteCategory(c)} className="btn btn-danger" style={{ padding: '0.35rem 0.65rem' }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add/Edit Category Modal */}
          {showCategoryModal && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
              <div style={{ background: '#111827', borderRadius: '16px', maxWidth: '520px', width: '100%', padding: '2rem', border: '1px solid #1f293d', position: 'relative' }}>
                <button
                  onClick={() => setShowCategoryModal(false)}
                  style={{ position: 'absolute', top: '15px', right: '15px', background: '#1e293b', border: 'none', color: '#ffffff', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={18} />
                </button>

                <h2 style={{ fontSize: '1.4rem', color: '#ffffff', marginBottom: '1.5rem' }}>
                  {editingCategory ? 'Edit Category' : 'Add Category'}
                </h2>

                <form onSubmit={handleSaveCategory}>
                  <div className="form-group">
                    <label className="form-label">{t('categoryNameEn')} *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={categoryForm.name}
                      onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t('categoryNameBn')}</label>
                    <input
                      type="text"
                      className="form-input"
                      value={categoryForm.nameBn}
                      onChange={(e) => setCategoryForm({ ...categoryForm, nameBn: e.target.value })}
                      placeholder="বাংলা নাম"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Category Image / Icon URL</label>
                    <input
                      type="text"
                      className="form-input"
                      value={categoryForm.image}
                      onChange={(e) => setCategoryForm({ ...categoryForm, image: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Display Order</label>
                    <input
                      type="number"
                      className="form-input"
                      value={categoryForm.displayOrder}
                      onChange={(e) => setCategoryForm({ ...categoryForm, displayOrder: e.target.value })}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ffffff', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={categoryForm.active}
                        onChange={(e) => setCategoryForm({ ...categoryForm, active: e.target.checked })}
                      />
                      Active (Visible to customers)
                    </label>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                    <button type="button" onClick={() => setShowCategoryModal(false)} className="btn btn-outline">
                      {t('cancel')}
                    </button>
                    <button type="submit" className="btn btn-primary">
                      Save Category
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 5: STORE SETTINGS (WhatsApp, Google Sheets, Fees)
          ========================================================================= */}
      {activeTab === 'settings' && (
        <div style={{ maxWidth: '780px' }}>
          <div style={{ background: '#111827', borderRadius: '16px', border: '1px solid #1f293d', padding: '2.5rem' }}>
            <h2 style={{ fontSize: '1.5rem', color: '#ffffff', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <SettingsIcon size={22} color="#2563eb" /> Tech Station Store Settings & Integrations
            </h2>

            {settingsSaved && (
              <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                <Check size={18} /> Store settings updated successfully!
              </div>
            )}

            <form onSubmit={handleSaveSettings}>
              {/* WhatsApp Configuration */}
              <div style={{ borderBottom: '1px solid #1f293d', paddingBottom: '1.5rem', marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1.1rem', color: '#f59e0b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <MessageCircle size={18} /> WhatsApp Integration Settings
                </h3>
                <div className="form-group">
                  <label className="form-label">{t('adminWhatsappNumber')} *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="+8801700123456"
                    value={settingsForm.adminWhatsapp}
                    onChange={(e) => setSettingsForm({ ...settingsForm, adminWhatsapp: e.target.value })}
                    required
                  />
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '4px' }}>
                    Customer invoices and order memos will generate click-to-chat links pointing to this number.
                  </div>
                </div>
              </div>

              {/* Google Sheets Webhook Configuration */}
              <div style={{ borderBottom: '1px solid #1f293d', paddingBottom: '1.5rem', marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1.1rem', color: '#22c55e', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <FileSpreadsheet size={18} /> Google Sheets Integration
                </h3>
                <div className="form-group">
                  <label className="form-label">{t('googleSheetsWebhookUrl')}</label>
                  <input
                    type="url"
                    className="form-input"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={settingsForm.googleSheetWebhookUrl}
                    onChange={(e) => setSettingsForm({ ...settingsForm, googleSheetWebhookUrl: e.target.value })}
                  />
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '4px' }}>
                    Paste your Google Apps Script Web App URL here. Every new order and status change will automatically synchronize to Google Sheets. Ready-to-use script is in <code>backend/google-apps-script.js</code>.
                  </div>
                </div>
              </div>

              {/* Delivery Rates */}
              <div style={{ borderBottom: '1px solid #1f293d', paddingBottom: '1.5rem', marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1.1rem', color: '#38bdf8', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Truck size={18} /> Delivery Charges & Shipping Policy
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">{t('insideDhakaFee')}</label>
                    <input
                      type="number"
                      className="form-input"
                      value={settingsForm.insideDhakaShippingFee}
                      onChange={(e) => setSettingsForm({ ...settingsForm, insideDhakaShippingFee: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t('outsideDhakaFee')}</label>
                    <input
                      type="number"
                      className="form-input"
                      value={settingsForm.outsideDhakaShippingFee}
                      onChange={(e) => setSettingsForm({ ...settingsForm, outsideDhakaShippingFee: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">{t('freeShippingMin')}</label>
                    <input
                      type="number"
                      className="form-input"
                      value={settingsForm.freeShippingThreshold}
                      onChange={(e) => setSettingsForm({ ...settingsForm, freeShippingThreshold: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Store Identity & Contact */}
              <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ fontSize: '1.1rem', color: '#ffffff', marginBottom: '1rem' }}>
                  Store Identity & Helpline
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Support Helpline Phone</label>
                    <input
                      type="text"
                      className="form-input"
                      value={settingsForm.supportPhone}
                      onChange={(e) => setSettingsForm({ ...settingsForm, supportPhone: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Support Email</label>
                    <input
                      type="email"
                      className="form-input"
                      value={settingsForm.supportEmail}
                      onChange={(e) => setSettingsForm({ ...settingsForm, supportEmail: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Store HQ Address</label>
                  <input
                    type="text"
                    className="form-input"
                    value={settingsForm.storeAddress}
                    onChange={(e) => setSettingsForm({ ...settingsForm, storeAddress: e.target.value })}
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ padding: '0.85rem 2rem', fontWeight: 800 }}>
                <Save size={18} /> {t('saveSettings')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 6: CUSTOMER PROFILES & CRM
          ========================================================================= */}
      {activeTab === 'customers' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
            <div>
              <h2 style={{ fontSize: '1.4rem', color: '#ffffff' }}>Customer Profiles ({customersList.length})</h2>
              <p style={{ color: '#94a3b8', fontSize: '0.88rem' }}>Auto-generated profiles from guest checkout and registered buyers</p>
            </div>

            <div style={{ position: 'relative', width: '280px' }}>
              <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="Search by name, phone..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="form-input"
                style={{ paddingLeft: '2.4rem', fontSize: '0.85rem' }}
              />
            </div>
          </div>

          <div style={{ overflowX: 'auto', background: '#111827', borderRadius: '16px', border: '1px solid #1f293d', padding: '1rem' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Customer Name</th>
                  <th>Mobile Phone</th>
                  <th>WhatsApp</th>
                  <th>District & Area</th>
                  <th>Total Orders</th>
                  <th>Total Spent</th>
                  <th>Last Order</th>
                </tr>
              </thead>
              <tbody>
                {customersList.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
                      No customer profiles found.
                    </td>
                  </tr>
                ) : (
                  customersList.map(c => {
                    const cleanPhone = (c.whatsappPhone || c.phone || '').replace(/[^0-9]/g, '');
                    const waNum = cleanPhone.startsWith('88') ? cleanPhone : (cleanPhone.startsWith('0') ? `88${cleanPhone}` : `880${cleanPhone}`);
                    return (
                      <tr key={c._id}>
                        <td style={{ fontWeight: 600, color: '#ffffff' }}>{c.name}</td>
                        <td>
                          <a href={`tel:${c.phone}`} style={{ color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                            <Phone size={13} /> {c.phone}
                          </a>
                        </td>
                        <td>
                          {c.whatsappPhone ? (
                            <a
                              href={`https://wa.me/${waNum}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#22c55e', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}
                            >
                              <MessageCircle size={14} /> {c.whatsappPhone}
                            </a>
                          ) : '—'}
                        </td>
                        <td style={{ color: '#cbd5e1' }}>
                          <div>{c.district || '—'}</div>
                          {c.area && <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{c.area}</div>}
                        </td>
                        <td>
                          <span className="badge badge-in-stock" style={{ fontWeight: 800 }}>
                            {c.ordersCount ?? c.totalOrders ?? 0} Orders
                          </span>
                        </td>
                        <td style={{ fontWeight: 700, color: '#2563eb' }}>
                          {formatCurrency(c.totalSpent || 0)}
                        </td>
                        <td style={{ color: '#64748b', fontSize: '0.85rem' }}>
                          {c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString() : (c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
