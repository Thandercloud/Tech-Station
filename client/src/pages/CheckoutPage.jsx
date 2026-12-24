import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Truck,
  AlertTriangle,
  ArrowLeft,
  UserCheck,
  Sparkles,
  CheckCircle2,
  Phone,
  MessageCircle,
  MapPin,
  Navigation,
  Check,
  FileText
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { formatCurrency } from '../utils/currency';
import { normalizeBDPhone, isValidBDPhone, isValidImoPhone } from '../utils/phoneValidator';

// All 64 Districts of Bangladesh grouped by Division
const BANGLADESH_DIVISIONS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh'
];

const BANGLADESH_DISTRICTS = [
  'Bagerhat', 'Bandarban', 'Barguna', 'Barishal', 'Bhola', 'Bogura', 'Brahmanbaria',
  'Chandpur', 'Chattogram', 'Chuadanga', 'Cox\'s Bazar', 'Cumilla', 'Dhaka', 'Dinajpur',
  'Faridpur', 'Feni', 'Gaibandha', 'Gazipur', 'Gopalganj', 'Habiganj', 'Jamalpur',
  'Jashore', 'Jhalokati', 'Jhenaidah', 'Joypurhat', 'Khagrachhari', 'Khulna', 'Kishoreganj',
  'Kurigram', 'Kushtia', 'Lakshmipur', 'Lalmonirhat', 'Madaripur', 'Magura', 'Manikganj',
  'Meherpur', 'Moulvibazar', 'Munshiganj', 'Mymensingh', 'Naogaon', 'Narail', 'Narayanganj',
  'Narsingdi', 'Natore', 'Netrokona', 'Nilphamari', 'Noakhali', 'Pabna', 'Panchagarh',
  'Patuakhali', 'Pirojpur', 'Rajbari', 'Rajshahi', 'Rangamati', 'Rangpur', 'Satkhira',
  'Shariatpur', 'Sherpur', 'Sirajganj', 'Sunamganj', 'Sylhet', 'Tangail', 'Thakurgaon'
];

export default function CheckoutPage() {
  const { user, token } = useAuth();
  const { cartItems, subtotal, clearCart } = useCart();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  // Core form state
  const [formData, setFormData] = useState({
    customerName: user?.name || '',
    customerEmail: user?.email || '',
    customerPhone: user?.phone || '',
    whatsappPhone: user?.phone || '',
    imoPhone: '',
    division: 'Dhaka',
    district: 'Dhaka',
    area: '',
    street: '',
    house: '',
    shippingAddress: user?.address || '',
    deliveryInstructions: '',
    preferredContactMethod: 'WhatsApp',
    latitude: null,
    longitude: null,
    addressVerificationStatus: 'manual_fallback'
  });

  // Contact flow states
  const [isPrimarySameAsWhatsapp, setIsPrimarySameAsWhatsapp] = useState(true);
  const [whatsappConsent, setWhatsappConsent] = useState(true);

  // Address search & Geolocation state
  const [placesSearch, setPlacesSearch] = useState('');
  const [geoLocating, setGeoLocating] = useState(false);
  const [geoSuccess, setGeoSuccess] = useState(false);
  const autocompleteInputRef = useRef(null);

  // General state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [settings, setSettings] = useState(null);

  // Returning Customer recognition
  const [lookupCustomer, setLookupCustomer] = useState(null);
  const [autoFilled, setAutoFilled] = useState(false);

  // Fetch store settings for shipping fees
  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.settings) setSettings(data.settings);
      })
      .catch(() => {});
  }, []);

  // Shipping calculation based on District
  const isDhaka = formData.district.toLowerCase().includes('dhaka');
  const baseShippingFee = isDhaka
    ? (settings?.insideDhakaShippingFee !== undefined ? settings.insideDhakaShippingFee : 60)
    : (settings?.outsideDhakaShippingFee !== undefined ? settings.outsideDhakaShippingFee : 120);

  const freeThreshold = settings?.freeShippingThreshold || 5000;
  const shippingFee = subtotal >= freeThreshold ? 0 : baseShippingFee;
  const grandTotal = subtotal + shippingFee;

  // Returning customer phone lookup
  const checkReturningCustomer = (phone) => {
    const clean = normalizeBDPhone(phone);
    if (isValidBDPhone(clean)) {
      fetch('/api/orders/lookup-customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: clean })
      })
        .then(res => res.json())
        .then(data => {
          if (data.success && data.customer) {
            setLookupCustomer(data.customer);
          } else {
            setLookupCustomer(null);
          }
        })
        .catch(() => {});
    }
  };

  // Google Places Autocomplete integration (if script loaded)
  useEffect(() => {
    if (window.google && window.google.maps && window.google.maps.places && autocompleteInputRef.current) {
      try {
        const autocomplete = new window.google.maps.places.Autocomplete(autocompleteInputRef.current, {
          componentRestrictions: { country: 'bd' },
          fields: ['address_components', 'geometry', 'formatted_address']
        });

        autocomplete.addListener('place_changed', () => {
          const place = autocomplete.getPlace();
          if (!place || !place.geometry) return;

          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          const formattedAddress = place.formatted_address || '';

          // Parse address components
          let extractedDistrict = 'Dhaka';
          let extractedArea = '';
          let extractedStreet = '';

          if (place.address_components) {
            for (const comp of place.address_components) {
              const types = comp.types || [];
              if (types.includes('administrative_area_level_2')) {
                const matchDist = BANGLADESH_DISTRICTS.find(d => d.toLowerCase() === comp.long_name.toLowerCase());
                if (matchDist) extractedDistrict = matchDist;
              } else if (types.includes('sublocality') || types.includes('locality') || types.includes('neighborhood')) {
                if (!extractedArea) extractedArea = comp.long_name;
              } else if (types.includes('route')) {
                extractedStreet = comp.long_name;
              }
            }
          }

          setFormData(prev => ({
            ...prev,
            shippingAddress: formattedAddress,
            district: extractedDistrict || prev.district,
            area: extractedArea || prev.area,
            street: extractedStreet || prev.street,
            latitude: lat,
            longitude: lng,
            addressVerificationStatus: 'google_verified'
          }));
          setGeoSuccess(true);
        });
      } catch (e) {
        console.warn('Google Places init notice:', e.message);
      }
    }
  }, []);

  // HTML5 Browser Geolocation Detection (Free, No API key needed)
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert(lang === 'bn' ? 'আপনার ব্রাউজারে লোকেশন সার্ভিস সমর্থিত নয়।' : 'Geolocation is not supported by your browser.');
      return;
    }

    setGeoLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setFormData(prev => ({
          ...prev,
          latitude: Number(latitude.toFixed(6)),
          longitude: Number(longitude.toFixed(6)),
          addressVerificationStatus: 'google_verified'
        }));
        setGeoLocating(false);
        setGeoSuccess(true);
      },
      (err) => {
        console.warn('Geolocation lookup notice:', err.message);
        setGeoLocating(false);
        alert(lang === 'bn' ? 'লোকেশন শনাক্ত করতে ব্যর্থ হয়েছে। দয়া করে ম্যানুয়ালি ঠিকানা পূরণ করুন।' : 'Could not detect location. Please fill your address manually.');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Handle generic form input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      if (name === 'customerPhone') {
        if (isPrimarySameAsWhatsapp) {
          updated.whatsappPhone = value;
        }
        checkReturningCustomer(value);
      }
      return updated;
    });
  };

  // Sync address changes
  const handleStructuredAddressChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      // Auto-update combined full shippingAddress if user has not entered a fully custom one
      const parts = [
        updated.house ? `House: ${updated.house}` : '',
        updated.street ? `Road: ${updated.street}` : '',
        updated.area ? `Area: ${updated.area}` : '',
        updated.district ? `District: ${updated.district}` : ''
      ].filter(Boolean);

      if (parts.length > 0) {
        updated.shippingAddress = parts.join(', ');
      }
      return updated;
    });
  };

  const handleApplyReturningCustomer = () => {
    if (!lookupCustomer) return;
    setFormData(prev => ({
      ...prev,
      customerName: lookupCustomer.name || prev.customerName,
      whatsappPhone: lookupCustomer.whatsappPhone || prev.whatsappPhone,
      imoPhone: lookupCustomer.imoPhone || prev.imoPhone,
      division: lookupCustomer.division || prev.division,
      district: lookupCustomer.district || prev.district,
      area: lookupCustomer.area || prev.area,
      street: lookupCustomer.street || prev.street,
      house: lookupCustomer.house || prev.house,
      shippingAddress: lookupCustomer.shippingAddress || prev.shippingAddress,
      latitude: lookupCustomer.latitude || prev.latitude,
      longitude: lookupCustomer.longitude || prev.longitude
    }));
    setIsPrimarySameAsWhatsapp(lookupCustomer.isPrimarySameAsWhatsapp ?? true);
    setAutoFilled(true);
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError(null);

    // 1. Full name validation
    if (!formData.customerName.trim()) {
      setError(lang === 'bn' ? 'দয়া করে আপনার পূর্ণ নাম লিখুন।' : 'Please enter your full customer name.');
      return;
    }

    // 2. Primary phone validation
    const normalizedPrimary = normalizeBDPhone(formData.customerPhone);
    if (!normalizedPrimary || !isValidBDPhone(normalizedPrimary)) {
      setError(lang === 'bn' ? 'দয়া করে একটি সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01712345678)।' : 'Please provide a valid 11-digit Bangladeshi mobile number (e.g. 01712345678).');
      return;
    }

    // 3. WhatsApp phone validation
    let finalWhatsapp = normalizedPrimary;
    if (!isPrimarySameAsWhatsapp) {
      if (!formData.whatsappPhone.trim()) {
        setError(lang === 'bn' ? 'দয়া করে আপনার হোয়াটসঅ্যাপ নম্বর দিন বা একই নম্বর নির্বাচন করুন।' : 'Please provide your WhatsApp number or choose same as primary.');
        return;
      }
      const normWa = normalizeBDPhone(formData.whatsappPhone);
      if (!isValidBDPhone(normWa)) {
        setError(lang === 'bn' ? 'দয়া করে একটি সঠিক ১১ ডিজিটের হোয়াটসঅ্যাপ নম্বর দিন।' : 'Please provide a valid 11-digit WhatsApp number.');
        return;
      }
      finalWhatsapp = normWa;
    }

    // 4. IMO phone validation (optional)
    if (formData.imoPhone.trim() && !isValidImoPhone(formData.imoPhone)) {
      setError(lang === 'bn' ? 'আইএমও (IMO) নম্বর ফরম্যাট সঠিক নয়।' : 'Invalid IMO number format.');
      return;
    }

    // 5. Address validation
    if (!formData.district.trim()) {
      setError(lang === 'bn' ? 'দয়া করে জেলা নির্বাচন করুন।' : 'Please select your delivery district.');
      return;
    }

    if (!formData.area.trim()) {
      setError(lang === 'bn' ? 'দয়া করে এলাকা বা থানা উল্লেখ করুন।' : 'Please specify your delivery area / thana.');
      return;
    }

    const finalAddress = formData.shippingAddress.trim() || `${formData.house} ${formData.street}, ${formData.area}, ${formData.district}`.trim();
    if (finalAddress.length < 8) {
      setError(lang === 'bn' ? 'দয়া করে পূর্ণ রোড/বাড়ি নম্বর সহ সম্পূর্ণ ঠিকানা দিন।' : 'Please provide complete delivery address with road and house details.');
      return;
    }

    if (cartItems.length === 0) {
      setError(t('cartEmpty'));
      return;
    }

    setLoading(true);

    try {
      const orderPayload = {
        customerName: formData.customerName.trim(),
        customerEmail: formData.customerEmail.trim(),
        customerPhone: normalizedPrimary,
        whatsappPhone: finalWhatsapp,
        imoPhone: formData.imoPhone.trim(),
        isPrimarySameAsWhatsapp,
        whatsappConsent,
        division: formData.division,
        district: formData.district,
        area: formData.area.trim(),
        street: formData.street.trim(),
        house: formData.house.trim(),
        shippingAddress: finalAddress,
        latitude: formData.latitude,
        longitude: formData.longitude,
        addressVerificationStatus: formData.latitude && formData.longitude ? 'google_verified' : 'manual_fallback',
        deliveryInstructions: formData.deliveryInstructions.trim(),
        preferredContactMethod: formData.preferredContactMethod,
        items: cartItems.map(item => ({
          productId: item.product,
          quantity: item.quantity
        }))
      };

      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify(orderPayload)
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.message || 'Failed to place order.');
      }

      // Order successfully placed!
      clearCart();
      // Instantly navigate to Page 1: Order Confirmation (Sub-second response)
      navigate(`/order-success/${encodeURIComponent(data.order.orderId)}`, {
        state: { order: data.order }
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // If cart is empty
  if (cartItems.length === 0) {
    return (
      <div className="container" style={{ padding: '5rem 1.5rem', textAlign: 'center' }}>
        <h2 style={{ fontSize: '2rem', color: 'var(--text-heading)', marginBottom: '1rem' }}>{t('cartEmpty')}</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>{t('cartEmptySub')}</p>
        <Link to="/products" className="btn btn-primary" style={{ padding: '0.85rem 1.75rem' }}>{t('continueShopping')}</Link>
      </div>
    );
  }

  const isPrimaryPhoneValid = isValidBDPhone(formData.customerPhone);
  const isWhatsappValid = isPrimarySameAsWhatsapp ? isPrimaryPhoneValid : isValidBDPhone(formData.whatsappPhone);

  return (
    <div className="container" style={{ padding: '2.5rem 1.5rem', maxWidth: '1200px', margin: '0 auto' }}>
      <Link to="/cart" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '1.5rem' }}>
        <ArrowLeft size={16} /> {t('returnToCart')}
      </Link>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '2.2rem', color: 'var(--text-heading)', fontWeight: 800 }}>{t('customerCheckout')}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>{t('noRegistrationNeeded')}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--bg-card)', padding: '0.6rem 1.25rem', borderRadius: '30px', border: '1px solid var(--border-color)', color: 'var(--secondary)', fontSize: '0.88rem', fontWeight: 700, boxShadow: 'var(--card-shadow)' }}>
          <ShieldCheck size={18} /> Cash on Delivery (COD)
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <AlertTriangle size={20} />
          <div><strong>Error:</strong> {error}</div>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '2rem' }}>
        
        {/* Left Column: Customer & Delivery Details */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          
          {/* SECTION 1: Customer Contact Information */}
          <div style={{ background: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border-color)', padding: '1.75rem', boxShadow: 'var(--card-shadow)' }}>
            <h2 style={{ fontSize: '1.25rem', color: 'var(--text-heading)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <Phone size={20} color="var(--primary)" /> {lang === 'bn' ? 'গ্রাহকের যোগাযোগের তথ্য' : 'Customer Contact Details'}
            </h2>

            {/* Returning Customer Banner */}
            {lookupCustomer && !autoFilled && (
              <div style={{
                background: 'var(--primary-light)',
                border: '1px solid var(--primary)',
                borderRadius: '12px',
                padding: '0.85rem 1rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-heading)', fontSize: '0.88rem' }}>
                  <Sparkles size={18} color="var(--primary)" />
                  <span>
                    <strong>{t('welcomeBack')}, {lookupCustomer.name}!</strong> {t('autoFillPrompt')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleApplyReturningCustomer}
                  className="btn btn-primary"
                  style={{ padding: '0.4rem 0.85rem', fontSize: '0.82rem' }}
                >
                  <UserCheck size={14} /> {t('autoFillBtn')}
                </button>
              </div>
            )}

            {autoFilled && (
              <div style={{
                background: 'var(--success-bg)',
                border: '1px solid var(--success)',
                borderRadius: '8px',
                padding: '0.5rem 0.75rem',
                marginBottom: '1.25rem',
                fontSize: '0.82rem',
                color: 'var(--success-text)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}>
                <CheckCircle2 size={15} /> {lang === 'bn' ? 'সংরক্ষিত তথ্য লোড করা হয়েছে।' : 'Saved details loaded.'}
              </div>
            )}

            {/* Full Name */}
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label className="form-label" style={{ fontWeight: 600 }}>{t('fullName')} *</label>
              <input
                type="text"
                name="customerName"
                className="form-input"
                placeholder="e.g. Tanvir Hossain"
                value={formData.customerName}
                onChange={handleChange}
                required
              />
            </div>

            {/* Primary Phone */}
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label className="form-label" style={{ fontWeight: 600, margin: 0 }}>
                  {lang === 'bn' ? 'প্রধান মোবাইল নম্বর' : 'Primary Mobile Number'} *
                </label>
                {formData.customerPhone && (
                  <span style={{ fontSize: '0.78rem', color: isPrimaryPhoneValid ? 'var(--success)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                    {isPrimaryPhoneValid ? <><Check size={13} /> 11-digit Valid BD</> : 'Enter 11 digits (013–019)'}
                  </span>
                )}
              </div>
              <input
                type="tel"
                name="customerPhone"
                className="form-input"
                placeholder="01712345678"
                value={formData.customerPhone}
                onChange={handleChange}
                maxLength={14}
                required
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {lang === 'bn' ? 'অবশ্যই ১১ ডিজিটের চালু বাংলাদেশি মোবাইল নম্বর।' : 'Required 11-digit active Bangladeshi mobile number.'}
              </span>
            </div>

            {/* WhatsApp Question Toggle */}
            <div style={{ background: 'var(--bg-secondary)', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-heading)', display: 'block', marginBottom: '0.6rem' }}>
                {lang === 'bn' ? 'আপনার প্রধান মোবাইল নম্বরটি কি হোয়াটসঅ্যাপ (WhatsApp) নম্বর?' : 'Is your primary mobile number also your WhatsApp number?'}
              </label>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    setIsPrimarySameAsWhatsapp(true);
                    setFormData(prev => ({ ...prev, whatsappPhone: prev.customerPhone }));
                  }}
                  style={{
                    flex: 1,
                    padding: '0.6rem 1rem',
                    borderRadius: '8px',
                    border: isPrimarySameAsWhatsapp ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                    background: isPrimarySameAsWhatsapp ? 'var(--primary-light)' : 'var(--bg-card)',
                    color: isPrimarySameAsWhatsapp ? 'var(--primary)' : 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <Check size={16} style={{ opacity: isPrimarySameAsWhatsapp ? 1 : 0 }} />
                  {lang === 'bn' ? 'হ্যাঁ, এটিই হোয়াটসঅ্যাপ' : 'Yes, same as WhatsApp'}
                </button>

                <button
                  type="button"
                  onClick={() => setIsPrimarySameAsWhatsapp(false)}
                  style={{
                    flex: 1,
                    padding: '0.6rem 1rem',
                    borderRadius: '8px',
                    border: !isPrimarySameAsWhatsapp ? '2px solid var(--primary)' : '1px solid var(--border-color)',
                    background: !isPrimarySameAsWhatsapp ? 'var(--primary-light)' : 'var(--bg-card)',
                    color: !isPrimarySameAsWhatsapp ? 'var(--primary)' : 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem'
                  }}
                >
                  <MessageCircle size={16} />
                  {lang === 'bn' ? 'না, আলাদা নম্বর' : 'No, different number'}
                </button>
              </div>

              {/* Conditional WhatsApp input if separate */}
              {!isPrimarySameAsWhatsapp && (
                <div style={{ marginTop: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <label className="form-label" style={{ fontWeight: 600, margin: 0 }}>
                      {lang === 'bn' ? 'হোয়াটসঅ্যাপ নম্বর' : 'WhatsApp Number'} *
                    </label>
                    {formData.whatsappPhone && (
                      <span style={{ fontSize: '0.78rem', color: isWhatsappValid ? 'var(--success)' : 'var(--text-muted)' }}>
                        {isWhatsappValid ? '✓ Valid' : '11 digits'}
                      </span>
                    )}
                  </div>
                  <input
                    type="tel"
                    name="whatsappPhone"
                    className="form-input"
                    placeholder="01812345678"
                    value={formData.whatsappPhone}
                    onChange={handleChange}
                    maxLength={14}
                    required={!isPrimarySameAsWhatsapp}
                  />
                </div>
              )}
            </div>

            {/* Optional IMO Number */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600 }}>{t('imoNumber')}</label>
                <input
                  type="tel"
                  name="imoPhone"
                  className="form-input"
                  placeholder="01700123456 (Optional)"
                  value={formData.imoPhone}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600 }}>{t('preferredContactMethod')}</label>
                <select
                  name="preferredContactMethod"
                  className="form-select"
                  value={formData.preferredContactMethod}
                  onChange={handleChange}
                >
                  <option value="WhatsApp">{t('contactViaWhatsApp')}</option>
                  <option value="Call">{t('contactViaCall')}</option>
                  <option value="SMS">{t('contactViaSMS')}</option>
                </select>
              </div>
            </div>

            {/* WhatsApp PDF Delivery Consent */}
            <div style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '0.85rem 1rem',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem'
            }}>
              <input
                type="checkbox"
                id="whatsappConsentCheck"
                checked={whatsappConsent}
                onChange={(e) => setWhatsappConsent(e.target.checked)}
                style={{ marginTop: '0.25rem', width: '18px', height: '18px', accentColor: 'var(--primary)', cursor: 'pointer' }}
              />
              <label htmlFor="whatsappConsentCheck" style={{ fontSize: '0.85rem', color: 'var(--text-heading)', cursor: 'pointer', lineHeight: 1.4 }}>
                <strong>{lang === 'bn' ? 'হোয়াটসঅ্যাপে অফিশিয়াল মেমো ও ইনভয়েস গ্রহণ করতে সম্মত' : 'Receive official PDF memo directly via WhatsApp'}</strong>
                <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  {lang === 'bn'
                    ? 'অর্ডার নিশ্চিত হওয়ার সাথে সাথে টেক স্টেশন অফিসিয়াল বিজনেস হোয়াটসঅ্যাপ থেকে আপনার মেমোর পিডিএফ কপি পাঠানো হবে।'
                    : 'The official Tech Station PDF memo will be automatically dispatched to your WhatsApp upon order placement.'}
                </span>
              </label>
            </div>

          </div>

          {/* SECTION 2: Address & Google Maps Location */}
          <div style={{ background: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border-color)', padding: '1.75rem', boxShadow: 'var(--card-shadow)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ fontSize: '1.25rem', color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: '0.6rem', margin: 0 }}>
                <MapPin size={20} color="var(--primary)" /> {lang === 'bn' ? 'ডেলিভারি ঠিকানা ও অবস্থান' : 'Delivery Address & Location'}
              </h2>

              {/* Geolocation Button */}
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={geoLocating}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 0.85rem',
                  borderRadius: '20px',
                  border: '1px solid var(--border-color)',
                  background: geoSuccess ? 'var(--success-bg)' : 'var(--bg-secondary)',
                  color: geoSuccess ? 'var(--success-text)' : 'var(--text-heading)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Navigation size={14} className={geoLocating ? 'spin' : ''} />
                {geoLocating ? 'Detecting GPS...' : (geoSuccess ? '✓ GPS Captured' : 'Detect My Location')}
              </button>
            </div>

            {/* Coordinates / Map Verified Badge */}
            {formData.latitude && formData.longitude && (
              <div style={{
                background: 'var(--success-bg)',
                border: '1px solid var(--success)',
                borderRadius: '8px',
                padding: '0.5rem 0.75rem',
                marginBottom: '1rem',
                fontSize: '0.8rem',
                color: 'var(--success-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span>📍 GPS Location Verified: {formData.latitude}, {formData.longitude}</span>
                <span style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '0.72rem' }}>Google Verified</span>
              </div>
            )}

            {/* Google Places Autocomplete Search Box */}
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label className="form-label" style={{ fontWeight: 600 }}>
                {lang === 'bn' ? 'গুগল ম্যাপে ঠিকানা খুঁজুন (ঐচ্ছিক)' : 'Search Location on Google Maps (Optional)'}
              </label>
              <input
                ref={autocompleteInputRef}
                type="text"
                className="form-input"
                placeholder="Search landmark, road, building..."
                value={placesSearch}
                onChange={(e) => setPlacesSearch(e.target.value)}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {lang === 'bn' ? 'বা নিচে সরাসরি ড্রপডাউন এবং টেক্সট ফিল্ড ব্যবহার করুন।' : 'Or use the structured fields below for instant manual entry.'}
              </span>
            </div>

            {/* Structured Division & District */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600 }}>{lang === 'bn' ? 'বিভাগ' : 'Division'} *</label>
                <select
                  name="division"
                  className="form-select"
                  value={formData.division}
                  onChange={handleStructuredAddressChange}
                  required
                >
                  {BANGLADESH_DIVISIONS.map(div => (
                    <option key={div} value={div}>{div}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600 }}>{t('district')} *</label>
                <select
                  name="district"
                  className="form-select"
                  value={formData.district}
                  onChange={handleStructuredAddressChange}
                  required
                >
                  {BANGLADESH_DISTRICTS.map(dist => (
                    <option key={dist} value={dist}>{dist}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Area & Road/Street */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600 }}>{t('area')} *</label>
                <input
                  type="text"
                  name="area"
                  className="form-input"
                  placeholder="e.g. Banani / Mirpur / Dhanmondi"
                  value={formData.area}
                  onChange={handleStructuredAddressChange}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600 }}>{lang === 'bn' ? 'রাস্তা / রোড / ব্লক' : 'Road / Street / Block'}</label>
                <input
                  type="text"
                  name="street"
                  className="form-input"
                  placeholder="e.g. Road 11, Block D"
                  value={formData.street}
                  onChange={handleStructuredAddressChange}
                />
              </div>
            </div>

            {/* House / Flat & Full Combined Shipping Address */}
            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label className="form-label" style={{ fontWeight: 600 }}>{lang === 'bn' ? 'বাড়ি / ফ্ল্যাট / হোল্ডিং নম্বর' : 'House / Building / Flat No.'}</label>
              <input
                type="text"
                name="house"
                className="form-input"
                placeholder="e.g. House 14, Flat 4B"
                value={formData.house}
                onChange={handleStructuredAddressChange}
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1.25rem' }}>
              <label className="form-label" style={{ fontWeight: 600 }}>{t('shippingAddress')} *</label>
              <textarea
                name="shippingAddress"
                className="form-textarea"
                rows={2}
                placeholder="Complete street address details..."
                value={formData.shippingAddress}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" style={{ fontWeight: 600 }}>{t('specialInstructions')}</label>
              <input
                type="text"
                name="deliveryInstructions"
                className="form-input"
                placeholder="e.g. Call before delivery, deliver after 2 PM"
                value={formData.deliveryInstructions}
                onChange={handleChange}
              />
            </div>

          </div>

        </div>

        {/* Right Column: Order Summary & Placement */}
        <div>
          <div style={{
            background: 'var(--bg-card)',
            borderRadius: '16px',
            border: '1px solid var(--border-color)',
            padding: '1.75rem',
            position: 'sticky',
            top: '90px',
            boxShadow: 'var(--card-shadow)'
          }}>
            <h3 style={{ fontSize: '1.25rem', color: 'var(--text-heading)', marginBottom: '1.25rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <FileText size={18} color="var(--primary)" /> {t('orderSummary')} ({cartItems.length})
            </h3>

            {/* Items List */}
            <div style={{ maxHeight: '240px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.25rem', paddingRight: '0.4rem' }}>
              {cartItems.map((item) => (
                <div key={item.product} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.85rem' }}>
                  <img src={item.image || '/logo.png'} alt="" style={{ width: '42px', height: '42px', objectFit: 'contain', background: 'var(--bg-secondary)', borderRadius: '6px', border: '1px solid var(--border-color)', padding: '2px' }} />
                  <div style={{ flex: 1, overflow: 'hidden' }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-heading)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                      {lang === 'bn' && item.nameBn ? item.nameBn : item.name}
                    </div>
                    <div style={{ color: 'var(--text-muted)' }}>{item.quantity} x {formatCurrency(item.price)}</div>
                  </div>
                  <div style={{ fontWeight: 700, color: 'var(--primary)' }}>{formatCurrency(item.quantity * item.price)}</div>
                </div>
              ))}
            </div>

            {/* Price Breakdown */}
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
                <span>{t('subtotal')}</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
                <span>{t('shippingFee')} ({isDhaka ? 'Inside Dhaka' : 'Outside Dhaka'})</span>
                <span>{shippingFee === 0 ? <strong style={{ color: 'var(--success)' }}>{t('freeShipping')}</strong> : formatCurrency(shippingFee)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-heading)', paddingTop: '0.6rem', borderTop: '1px dashed var(--border-color)' }}>
                <span>{t('total')}</span>
                <span style={{ color: 'var(--primary)' }}>{formatCurrency(grandTotal)}</span>
              </div>
            </div>

            {/* COD Notice */}
            <div style={{ background: 'var(--bg-secondary)', padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
              ℹ️ {t('codNotice')}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '0.95rem 1rem', fontSize: '1.05rem', fontWeight: 800, borderRadius: '10px' }}
              disabled={loading}
            >
              {loading ? (lang === 'bn' ? 'অর্ডার প্রসেস হচ্ছে...' : 'Processing Order...') : t('placeOrder')}
            </button>
          </div>
        </div>

      </form>
    </div>
  );
}
