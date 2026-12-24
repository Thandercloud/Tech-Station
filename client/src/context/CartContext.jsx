import { trackEvent } from '../lib/analytics';
import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(() => {
    try {
      const saved = localStorage.getItem('techstation_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [notification, setNotification] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem('techstation_cart', JSON.stringify(cartItems));
    } catch (e) {
      console.error('Failed to save cart to localStorage:', e);
    }
  }, [cartItems]);

  const showNotification = (msg, type = 'info') => {
    setNotification({ msg, type });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  const addToCart = (product, quantity = 1) => {
    if (!product || product.stock <= 0) {
      showNotification(`"${product?.name || 'Product'}" is currently out of stock.`, 'error');
      return false;
    }

    setCartItems(prevItems => {
      const existingIndex = prevItems.findIndex(item => item.product === product._id);
      const currentQtyInCart = existingIndex > -1 ? prevItems[existingIndex].quantity : 0;
      const targetQty = currentQtyInCart + quantity;

      if (targetQty > product.stock) {
        showNotification(`Only ${product.stock} items currently available in stock.`, 'warning');
        const maxAddable = product.stock - currentQtyInCart;
        if (maxAddable <= 0) return prevItems; // Already at max stock in cart

        const updated = [...prevItems];
        updated[existingIndex].quantity = product.stock;
        return updated;
      }

      showNotification(`Added ${product.name} to cart!`, 'success');
      trackEvent('add_to_cart', { productId: product._id, name: product.name, quantity });

      if (existingIndex > -1) {
        const updated = [...prevItems];
        updated[existingIndex].quantity = targetQty;
        return updated;
      } else {
        const unitPrice = product.discountPrice !== null && product.discountPrice !== undefined && product.discountPrice < product.price
          ? product.discountPrice
          : product.price;

        return [
          ...prevItems,
          {
            product: product._id,
            name: product.name,
            nameBn: product.nameBn || '',
            brand: product.brand,
            price: unitPrice,
            originalPrice: product.price,
            stock: product.stock,
            quantity: quantity,
            image: product.images && product.images.length > 0 ? product.images[0] : '',
            sku: product.sku
          }
        ];
      }
    });

    return true;
  };

  const updateQuantity = (productId, newQuantity) => {
    setCartItems(prevItems => {
      return prevItems.map(item => {
        if (item.product === productId) {
          if (newQuantity <= 0) return null;
          if (newQuantity > item.stock) {
            showNotification(`Cannot exceed available stock of ${item.stock}.`, 'warning');
            return { ...item, quantity: item.stock };
          }
          return { ...item, quantity: newQuantity };
        }
        return item;
      }).filter(Boolean);
    });
  };

  const removeFromCart = (productId) => {
    setCartItems(prevItems => prevItems.filter(item => item.product !== productId));
    showNotification('Item removed from cart.', 'info');
  };

  const clearCart = () => {
    setCartItems([]);
  };

  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      totalItems,
      subtotal,
      notification
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
