import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    name: { type: String, required: true },
    nameBn: { type: String, default: '' },
    brand: { type: String, default: '' },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    image: { type: String, default: '' },
    sku: { type: String, default: '' }
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true
    },
    note: {
      type: String,
      default: ''
    },
    changedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    memoSerial: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    memoAccessToken: {
      type: String,
      default: () => Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10)
    },
    memoPdfUrl: {
      type: String,
      default: ''
    },
    memoPdfPath: {
      type: String,
      default: ''
    },
    memoPdfGeneratedAt: {
      type: Date
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    customerProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true
    },
    customerEmail: {
      type: String,
      default: '',
      trim: true
    },
    customerPhone: {
      type: String,
      required: [true, 'Primary mobile number is required'],
      trim: true,
      index: true
    },
    whatsappPhone: {
      type: String,
      default: '',
      trim: true
    },
    isPrimarySameAsWhatsapp: {
      type: Boolean,
      default: false
    },
    whatsappConsent: {
      type: Boolean,
      default: false
    },
    whatsappConsentAt: {
      type: Date
    },
    imoPhone: {
      type: String,
      default: '',
      trim: true
    },
    division: {
      type: String,
      default: 'Dhaka',
      trim: true
    },
    district: {
      type: String,
      required: [true, 'District is required'],
      trim: true
    },
    area: {
      type: String,
      required: [true, 'Area is required'],
      trim: true
    },
    street: {
      type: String,
      default: '',
      trim: true
    },
    house: {
      type: String,
      default: '',
      trim: true
    },
    shippingAddress: {
      type: String,
      required: [true, 'Delivery address is required'],
      trim: true
    },
    latitude: {
      type: Number,
      default: null
    },
    longitude: {
      type: Number,
      default: null
    },
    addressVerificationStatus: {
      type: String,
      enum: ['google_verified', 'manual_fallback', 'unverified'],
      default: 'manual_fallback'
    },
    deliveryInstructions: {
      type: String,
      default: '',
      trim: true
    },
    preferredContactMethod: {
      type: String,
      enum: ['WhatsApp', 'Call', 'SMS'],
      default: 'WhatsApp'
    },
    items: [orderItemSchema],
    subtotal: {
      type: Number,
      required: true
    },
    shippingFee: {
      type: Number,
      default: 60
    },
    discount: {
      type: Number,
      default: 0
    },
    total: {
      type: Number,
      required: true
    },
    paymentMethod: {
      type: String,
      default: 'Cash on Delivery (COD)'
    },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Paid', 'Refunded'],
      default: 'Unpaid'
    },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
      default: 'Pending',
      index: true
    },
    statusHistory: [statusHistorySchema],
    adminNotes: {
      type: String,
      default: ''
    },
    googleSheetSync: {
      status: {
        type: String,
        enum: ['pending', 'processing', 'synced', 'failed'],
        default: 'pending'
      },
      syncedAt: {
        type: Date,
        default: null
      },
      rowIndex: {
        type: Number,
        default: null
      },
      error: {
        type: String,
        default: ''
      },
      attempts: {
        type: Number,
        default: 0
      }
    },
    whatsappNotification: {
      status: {
        type: String,
        enum: ['pending', 'processing', 'sent', 'failed', 'no_whatsapp', 'prepared'],
        default: 'pending'
      },
      messageId: {
        type: String,
        default: ''
      },
      sentAt: {
        type: Date,
        default: null
      },
      error: {
        type: String,
        default: ''
      },
      attempts: {
        type: Number,
        default: 0
      }
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.model('Order', orderSchema);
