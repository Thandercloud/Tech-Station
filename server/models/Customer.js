import mongoose from 'mongoose';

const contactHistorySchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    oldValue: { type: String, default: '' },
    newValue: { type: String, required: true },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: String, default: 'customer' }
  },
  { _id: false }
);

const customerSchema = new mongoose.Schema(
  {
    customerId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true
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
    imoPhone: {
      type: String,
      default: '',
      trim: true
    },
    email: {
      type: String,
      default: '',
      trim: true,
      lowercase: true
    },
    division: {
      type: String,
      default: 'Dhaka',
      trim: true
    },
    district: {
      type: String,
      default: '',
      trim: true
    },
    area: {
      type: String,
      default: '',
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
      default: '',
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
    ordersCount: {
      type: Number,
      default: 1
    },
    totalSpent: {
      type: Number,
      default: 0
    },
    orders: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order'
      }
    ],
    contactHistory: [contactHistorySchema],
    firstOrderAt: {
      type: Date,
      default: Date.now
    },
    lastOrderAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.model('Customer', customerSchema);
