/**
 * Tech Station – Official Google Apps Script Web App Integration
 * 
 * Instructions:
 * 1. Open your Google Drive and create a new Google Sheet named "Tech Station Orders"
 * 2. In Google Sheets, click "Extensions" -> "Apps Script"
 * 3. Delete any code in the editor and paste this entire file
 * 4. Click "Deploy" -> "New deployment"
 * 5. Select type: "Web app"
 * 6. Set Description: "Tech Station Orders Webhook"
 * 7. Set "Execute as": "Me"
 * 8. Set "Who has access": "Anyone"
 * 9. Click "Deploy", authorize permissions, and copy the Web App URL
 * 10. Paste the Web App URL in your Tech Station Admin Dashboard Settings!
 */

function setupHeaders(sheet) {
  var headers = [
    "Order ID",
    "Memo Serial",
    "Order Date",
    "Customer Name",
    "Mobile Number",
    "WhatsApp Number",
    "IMO Number",
    "Delivery Address",
    "Products",
    "Quantities",
    "Subtotal (BDT)",
    "Delivery Charge (BDT)",
    "Discount (BDT)",
    "Total Amount (BDT)",
    "Payment Method",
    "Payment Status",
    "Order Status"
  ];

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground("#0f172a");
    headerRange.setFontColor("#f97316");
    headerRange.setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
}

function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    setupHeaders(sheet);

    var data = JSON.parse(e.postData.contents);

    // Check if Order ID already exists in column 1 (for updating order status)
    var lastRow = sheet.getLastRow();
    var existingRow = -1;

    if (lastRow > 1) {
      var orderIds = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < orderIds.length; i++) {
        if (orderIds[i][0] === data.orderId) {
          existingRow = i + 2;
          break;
        }
      }
    }

    var rowValues = [
      data.orderId || "",
      data.memoSerial || "",
      data.orderDate || new Date().toLocaleString(),
      data.customerName || "",
      "'" + (data.mobileNumber || ""), // Prefix with apostrophe to avoid auto-formatting phone
      "'" + (data.whatsappNumber || ""),
      "'" + (data.imoNumber || ""),
      data.deliveryAddress || "",
      data.products || "",
      data.quantities || 0,
      data.subtotal || 0,
      data.deliveryCharge || 0,
      data.discount || 0,
      data.totalAmount || 0,
      data.paymentMethod || "COD",
      data.paymentStatus || "Unpaid",
      data.orderStatus || "Pending"
    ];

    if (existingRow > -1) {
      // Update existing row
      sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);
    } else {
      // Append new order row
      sheet.appendRow(rowValues);
    }

    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      message: "Order recorded successfully in Google Sheets",
      orderId: data.orderId
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({
    status: "online",
    message: "Tech Station Google Sheets Webhook is active and waiting for order events."
  })).setMimeType(ContentService.MimeType.JSON);
}

