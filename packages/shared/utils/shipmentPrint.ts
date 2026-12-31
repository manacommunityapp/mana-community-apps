import { Share } from 'react-native';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { apiClient } from '@/services/apiClient';
import { sharePdf } from '@/utils/sharePdf';
import type {
  DispatchBatchDto,
  PrintPaperFormat,
  ShipmentDocumentKind,
  ShipmentDto,
} from '@/types/shipment';

export interface PrintExportResult {
  ok: boolean;
  channel: 'SERVER_PDF' | 'HTML_SHARE_PRINT' | 'TEXT_SHARE';
  message: string;
}

function escapeHtml(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pageSizeCss(format: PrintPaperFormat): string {
  return format === 'THERMAL_4X6' ? '4in 6in' : 'A4 portrait';
}

/** Builds standalone printable HTML for a Carrier Label, Mana Package Label, or separate Invoice/Packing Slip. */
export function buildShipmentDocumentHtml(
  shipment: ShipmentDto,
  kind: Exclude<ShipmentDocumentKind, 'DISPATCH_MANIFEST' | 'HANDOVER_RECEIPT'>,
  format: PrintPaperFormat,
): string {
  const primaryId =
    shipment.identityMode === 'CARRIER_AWB'
      ? shipment.awbNumber || shipment.shipmentId
      : shipment.shipmentId;
  const identityHeading =
    shipment.identityMode === 'CARRIER_AWB'
      ? `${shipment.carrierName || shipment.carrierCode || 'Carrier'} · AWB`
      : 'Mana Internal Route · Shipment ID';

  if (kind === 'INVOICE_PACKING_SLIP') {
    const rows = shipment.items
      .map(
        (it) =>
          `<tr><td>${escapeHtml(it.name)}${it.variant ? ` (${escapeHtml(it.variant)})` : ''}</td><td>${escapeHtml(it.sku)}</td><td style="text-align:right">${it.quantity}</td><td style="text-align:right">₹${(it.unitPrice * it.quantity).toFixed(2)}</td></tr>`,
      )
      .join('');
    const subtotal = shipment.items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);

    return `<!doctype html><html><head><meta charset="utf-8"><style>
      @page { size: ${pageSizeCss(format)}; margin: 12mm; }
      body { font-family: Arial, sans-serif; color: #131B2E; font-size: 12px; }
      h1 { font-size: 16px; margin: 0 0 4px; }
      .muted { color: #434655; font-size: 11px; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      th, td { border-bottom: 1px solid #E2E7FF; padding: 6px 4px; text-align: left; }
      .total { margin-top: 12px; font-weight: bold; text-align: right; font-size: 14px; }
    </style></head><body>
      <h1>Invoice &amp; Packing Slip</h1>
      <div class="muted">Order #${escapeHtml(shipment.orderNumber)} · Shipment ${escapeHtml(shipment.shipmentId)}</div>
      <p><strong>Seller:</strong> ${escapeHtml(shipment.vendorName)}<br>
      <strong>Deliver to:</strong> ${escapeHtml(shipment.recipientName)} (${escapeHtml(shipment.recipientFlat)})</p>
      <table><thead><tr><th>Item</th><th>SKU</th><th style="text-align:right">Qty</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="total">Total (${escapeHtml(shipment.paymentMode)}): ₹${subtotal.toFixed(2)}</div>
      <p class="muted">Note: Keep this packing slip inside the parcel. Do not use it in place of the scannable shipping label.</p>
    </body></html>`;
  }

  if (kind === 'MANA_PACKAGE_LABEL') {
    return `<!doctype html><html><head><meta charset="utf-8"><style>
      @page { size: ${pageSizeCss(format)}; margin: 6mm; }
      body { font-family: Arial, sans-serif; color: #131B2E; border: 2px solid #131B2E; padding: 12px; }
      .tag { font-size: 11px; font-weight: bold; letter-spacing: 0.6px; text-transform: uppercase; color: #004AC6; }
      .big { font-size: 20px; font-weight: bold; margin: 6px 0; }
      .qr { font-family: monospace; font-size: 14px; padding: 10px; border: 1px dashed #131B2E; margin: 10px 0; }
    </style></head><body>
      <div class="tag">Mana Package QR Label</div>
      <div class="big">${escapeHtml(shipment.packageShortCode)}</div>
      <div>Shipment: <strong>${escapeHtml(shipment.shipmentId)}</strong> · Order #${escapeHtml(shipment.orderNumber)}</div>
      <div class="qr">PKG QR TOKEN: ${escapeHtml(shipment.packageQrToken)}</div>
      <div>Destination: ${escapeHtml(shipment.recipientFlat)} · ${escapeHtml(shipment.recipientName)}</div>
    </body></html>`;
  }

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: ${pageSizeCss(format)}; margin: 6mm; }
    body { font-family: Arial, sans-serif; color: #131B2E; border: 2px solid #131B2E; padding: 12px; }
    .head { display: flex; justify-content: space-between; border-bottom: 2px solid #131B2E; padding-bottom: 6px; }
    .awb { font-family: monospace; font-size: 18px; font-weight: bold; letter-spacing: 1px; margin: 10px 0; padding: 8px; background: #F2F3FF; border: 1px solid #131B2E; }
    .box { border-top: 1px solid #C3C6D7; padding-top: 8px; margin-top: 8px; font-size: 12px; }
  </style></head><body>
    <div class="head"><strong>${escapeHtml(identityHeading)}</strong><span>${escapeHtml(format)}</span></div>
    <div class="awb">${escapeHtml(primaryId)}</div>
    <div><strong>To:</strong> ${escapeHtml(shipment.recipientName)} — ${escapeHtml(shipment.recipientFlat)}</div>
    <div><strong>Route / Destination:</strong> ${escapeHtml(shipment.destinationType)} ${shipment.deliveryWindow ? `(${escapeHtml(shipment.deliveryWindow)})` : ''}</div>
    <div class="box"><strong>Payment:</strong> ${shipment.paymentMode === 'COD' ? `COD COLLECT ₹${shipment.codAmount.toFixed(0)}` : 'PREPAID'}</div>
    <div class="box"><strong>From:</strong> ${escapeHtml(shipment.vendorName)} · Order #${escapeHtml(shipment.orderNumber)}</div>
    <div class="box"><strong>Package QR Pair Ref:</strong> ${escapeHtml(shipment.packageQrToken)}</div>
  </body></html>`;
}

export function buildDispatchManifestHtml(batch: DispatchBatchDto, shipments: ShipmentDto[]): string {
  const rows = shipments
    .map(
      (s, i) =>
        `<tr><td>${i + 1}</td><td>${escapeHtml(s.orderNumber)}</td><td>${escapeHtml(s.awbNumber || s.shipmentId)}</td><td>${escapeHtml(s.packageShortCode)}</td><td>${escapeHtml(s.recipientFlat)}</td><td>${s.paymentMode === 'COD' ? `₹${s.codAmount}` : 'Prepaid'}</td></tr>`,
    )
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: Arial, sans-serif; color: #131B2E; font-size: 12px; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #C3C6D7; padding: 6px; text-align: left; }
    .sign { margin-top: 24px; display: flex; justify-content: space-between; }
  </style></head><body>
    <h1>Mana Dispatch Manifest · ${escapeHtml(batch.manifestCode)}</h1>
    <div>Vendor: ${escapeHtml(batch.vendorName)} · Carrier: ${escapeHtml(batch.carrierName)} · Route: ${escapeHtml(batch.routeLabel)}</div>
    <div>Packages: ${batch.scannedCount}/${batch.requiredCount} · Exceptions: ${batch.exceptionCount} · Total COD: ₹${batch.totalCodAmount.toFixed(2)}</div>
    <table><thead><tr><th>#</th><th>Order</th><th>AWB / Shipment</th><th>Pkg Code</th><th>Flat</th><th>COD</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="sign"><div>Seller Sign: ___________________</div><div>Pickup Agent (${escapeHtml(batch.pickupAgentName || 'Pending')}): ___________________</div></div>
  </body></html>`;
}

/**
 * Downloads server PDF if `documentUrl` exists, otherwise generates a local printable HTML
 * file and opens the OS share/print sheet via `expo-sharing`. Never claims success on failure.
 */
export async function exportOrPrintDocument(params: {
  fileName: string;
  title: string;
  htmlContent: string;
  serverDocumentUrl?: string;
  textFallback: string;
}): Promise<PrintExportResult> {
  if (params.serverDocumentUrl) {
    try {
      const res = await apiClient.get<ArrayBuffer>(params.serverDocumentUrl, {
        responseType: 'arraybuffer',
      });
      if (res.data) {
        await sharePdf(res.data, params.fileName.replace(/\.html$/i, '.pdf'), params.title);
        return {
          ok: true,
          channel: 'SERVER_PDF',
          message: 'Server PDF opened in share/print sheet.',
        };
      }
    } catch {
      // Fall through to local HTML export when server PDF endpoint is offline/unavailable.
    }
  }

  try {
    const canShare = typeof Sharing.isAvailableAsync === 'function' && (await Sharing.isAvailableAsync());
    if (canShare) {
      const htmlName = params.fileName.endsWith('.html') ? params.fileName : `${params.fileName}.html`;
      const file = new File(Paths.cache, htmlName);
      if (file.exists) file.delete();
      file.create();
      await file.write(params.htmlContent);
      await Sharing.shareAsync(file.uri, {
        mimeType: 'text/html',
        dialogTitle: params.title,
        UTI: 'public.html',
      });
      return {
        ok: true,
        channel: 'HTML_SHARE_PRINT',
        message: 'Printable document opened in OS share/print sheet.',
      };
    }

    await Share.share({ title: params.title, message: params.textFallback });
    return {
      ok: true,
      channel: 'TEXT_SHARE',
      message: 'Shared printable summary.',
    };
  } catch (err: any) {
    return {
      ok: false,
      channel: 'TEXT_SHARE',
      message: err?.message || 'Print/export failed. Order status was not advanced.',
    };
  }
}
