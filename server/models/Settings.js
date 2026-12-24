import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    storeName: {
      type: String,
      default: 'Tech Station'
    },
    tagline: {
      type: String,
      default: 'Powering Your Digital World.'
    },
    adminWhatsapp: {
      type: String,
      default: '+8801700123456'
    },
    supportPhone: {
      type: String,
      default: '+880 1700-123456'
    },
    supportEmail: {
      type: String,
      default: 'support@techstation.com'
    },
    storeAddress: {
      type: String,
      default: 'House 14, Road 11, Banani, Dhaka, Bangladesh'
    },
    googleSheetWebhookUrl: {
      type: String,
      default: ''
    },
    googleSheetSyncEnabled: {
      type: Boolean,
      default: true
    },
    insideDhakaShippingFee: {
      type: Number,
      default: 60
    },
    outsideDhakaShippingFee: {
      type: Number,
      default: 120
    },
    freeShippingThreshold: {
      type: Number,
      default: 5000
    },
    lastMemoSequence: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.model('Settings', settingsSchema);

