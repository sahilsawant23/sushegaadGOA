import { API_BASE_URL } from '../config';

export type PaymentCategory = 'marketplace' | 'bundle' | 'culinary' | 'tour' | 'rental' | 'other';

export interface PaymentRecord {
  id?: number | string;
  payment_ref: string;
  user_id?: number | null;
  category: PaymentCategory | string;
  title: string;
  customer_name: string;
  customer_email: string;
  customer_phone?: string;
  details?: Record<string, any>;
  amount: number;
  currency?: string;
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
  status: string;
  created_at: string;
}

export const PAYMENT_CATEGORY_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  marketplace: {
    label: 'Authentic Goan Marketplace',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  },
  bundle: {
    label: 'Dynamic Vacation Bundle',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300',
  },
  culinary: {
    label: 'Goan Culinary & Home Dining',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
  },
  tour: {
    label: 'Tours & Experiences',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
  },
  rental: {
    label: 'Scooter & Car Rentals',
    badgeClass: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/50 dark:text-cyan-300',
  },
  other: {
    label: 'Other Payment',
    badgeClass: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
  },
};

export const getCategoryLabel = (category: string): string =>
  PAYMENT_CATEGORY_META[category]?.label || 'Goa Booking';

const formatDetailsLines = (payment: PaymentRecord): string[] => {
  const details = payment.details || {};
  const lines: string[] = [];
  if (Array.isArray(details.items) && details.items.length > 0) {
    lines.push('Items:');
    details.items.forEach((i: any) => {
      lines.push(`  - ${i.title || i.name} x${i.quantity || 1} (₹${Number(i.price || 0) * Number(i.quantity || 1)})`);
    });
  }
  if (details.address) lines.push(`Delivery Address : ${details.address}`);
  if (details.days) lines.push(`Trip Duration    : ${details.days} Day(s)`);
  if (details.discountAmount) lines.push(`Bundle Savings   : ₹${Number(details.discountAmount).toLocaleString('en-IN')}`);
  if (details.startDate) lines.push(`Start / Meal Date: ${details.startDate}`);
  if (details.timeSlot) lines.push(`Time Slot        : ${details.timeSlot}`);
  if (details.guests) lines.push(`Guests           : ${details.guests}`);
  if (details.hostName) lines.push(`Host / Venue     : ${details.hostName}`);
  if (details.hub) lines.push(`Pickup Hub       : ${details.hub}`);
  if (details.pickupDate) lines.push(`Pickup           : ${details.pickupDate}`);
  if (details.dropoffDate) lines.push(`Dropoff          : ${details.dropoffDate}`);
  if (details.notes) lines.push(`Notes            : ${details.notes}`);
  return lines;
};

export const downloadPaymentReceiptTxt = (payment: PaymentRecord): void => {
  const lines = [
    '================================================',
    '          SUSHEGAAD GOA - PAYMENT RECEIPT       ',
    '================================================',
    `Receipt Ref      : ${payment.payment_ref}`,
    `Razorpay Pay ID  : ${payment.razorpay_payment_id || 'N/A'}`,
    `Razorpay Order   : ${payment.razorpay_order_id || 'N/A'}`,
    `Date & Time      : ${new Date(payment.created_at).toLocaleString('en-IN')}`,
    `Status           : ${payment.status}`,
    '------------------------------------------------',
    `Section          : ${getCategoryLabel(payment.category)}`,
    `Package / Item   : ${payment.title}`,
    `Customer Name    : ${payment.customer_name}`,
    `Customer Email   : ${payment.customer_email}`,
    payment.customer_phone ? `Customer Phone   : ${payment.customer_phone}` : null,
    ...formatDetailsLines(payment),
    '------------------------------------------------',
    `TOTAL PAID       : ₹${Number(payment.amount || 0).toLocaleString('en-IN')} (${payment.currency || 'INR'})`,
    '================================================',
    'Thank you for choosing Sushegaad GOA!',
  ].filter(Boolean) as string[];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Receipt-${payment.payment_ref}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const printPaymentReceiptPdf = (payment: PaymentRecord): void => {
  const esc = (s: unknown) =>
    String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const detailLines = formatDetailsLines(payment)
    .map((line) => `<li>${esc(line)}</li>`)
    .join('');

  const win = window.open('', '_blank', 'width=820,height=700');
  if (!win) {
    window.print();
    return;
  }

  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>Payment Receipt - ${esc(payment.payment_ref)}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #0f172a; padding: 32px; max-width: 720px; margin: 0 auto; }
          .card { border: 1px solid #cbd5e1; border-radius: 12px; padding: 24px; }
          .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #2563eb; padding-bottom: 16px; margin-bottom: 18px; }
          .brand { font-size: 22px; font-weight: 800; color: #1e3a8a; }
          .badge { background: #dcfce7; color: #166534; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 18px; font-size: 13px; }
          .box { background: #f8fafc; padding: 12px; border-radius: 8px; }
          .label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
          .val { margin-top: 4px; font-weight: 600; color: #0f172a; }
          .total { background: #eff6ff; border-left: 4px solid #2563eb; padding: 14px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-top: 16px; }
          ul { margin: 8px 0 0 0; padding-left: 18px; font-size: 13px; color: #334155; }
          @media print { body { padding: 8px; } }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="top">
            <div>
              <div class="brand">Sushegaad GOA</div>
              <div style="font-size:12px;color:#475569;margin-top:4px;">Official Razorpay Payment Receipt</div>
            </div>
            <span class="badge">${esc(payment.status)}</span>
          </div>
          <div class="grid">
            <div class="box"><div class="label">Receipt Reference</div><div class="val">${esc(payment.payment_ref)}</div></div>
            <div class="box"><div class="label">Date &amp; Time</div><div class="val">${esc(new Date(payment.created_at).toLocaleString('en-IN'))}</div></div>
            <div class="box"><div class="label">Razorpay Payment ID</div><div class="val">${esc(payment.razorpay_payment_id || 'N/A')}</div></div>
            <div class="box"><div class="label">Razorpay Order ID</div><div class="val">${esc(payment.razorpay_order_id || 'N/A')}</div></div>
            <div class="box"><div class="label">Customer</div><div class="val">${esc(payment.customer_name)}<br/>${esc(payment.customer_email)}${payment.customer_phone ? `<br/>${esc(payment.customer_phone)}` : ''}</div></div>
            <div class="box"><div class="label">Section &amp; Item</div><div class="val">${esc(getCategoryLabel(payment.category))}<br/>${esc(payment.title)}</div></div>
          </div>
          ${detailLines ? `<div class="box"><div class="label">Order / Booking Details</div><ul>${detailLines}</ul></div>` : ''}
          <div class="total">
            <span style="font-weight:700;color:#1e3a8a;">Total Amount Paid</span>
            <span style="font-size:22px;font-weight:900;color:#1e3a8a;">₹${Number(payment.amount || 0).toLocaleString('en-IN')}</span>
          </div>
        </div>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
};

interface RazorpayCheckoutParams {
  category: PaymentCategory;
  title: string;
  amount: number;
  description: string;
  themeColor?: string;
  customer: {
    name: string;
    email: string;
    phone: string;
  };
  details?: Record<string, any>;
  onSuccess: (record: PaymentRecord) => void;
  onError: (msg: string) => void;
  onDismiss?: () => void;
}

export const launchUnifiedRazorpayCheckout = async (params: RazorpayCheckoutParams): Promise<void> => {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const checkoutRes = await fetch(`${API_BASE_URL}/payments/checkout`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      category: params.category,
      title: params.title,
      amount: params.amount,
      customer: params.customer,
      details: params.details || {},
    }),
  });

  const orderData = await checkoutRes.json();
  if (!checkoutRes.ok) {
    throw new Error(orderData.message || 'Could not initialize payment');
  }

  if (typeof (window as any).Razorpay === 'undefined') {
    throw new Error('Razorpay payment script failed to load. Please refresh and try again.');
  }

  const isLiveOrderId = String(orderData.razorpayOrderId || '').startsWith('order_');
  const rzp = new (window as any).Razorpay({
    key: orderData.keyId || (import.meta as any).env?.VITE_RAZORPAY_KEY_ID || 'rzp_test_TDstsI3dZOt2yf',
    amount: orderData.amount,
    currency: orderData.currency || 'INR',
    name: 'Sushegaad GOA',
    description: params.description,
    ...(isLiveOrderId ? { order_id: orderData.razorpayOrderId } : {}),
    handler: async (paymentRes: any) => {
      try {
        const verifyRes = await fetch(`${API_BASE_URL}/payments/verify-order`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            paymentRef: orderData.paymentRef,
            razorpayPaymentId: paymentRes.razorpay_payment_id,
            razorpayOrderId: paymentRes.razorpay_order_id || orderData.razorpayOrderId,
            razorpaySignature: paymentRes.razorpay_signature,
          }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok) {
          throw new Error(verifyData.message || 'Payment verification failed');
        }
        const receiptRecord: PaymentRecord = verifyData.payment || {
          payment_ref: orderData.paymentRef,
          category: params.category,
          title: params.title,
          customer_name: params.customer.name,
          customer_email: params.customer.email,
          customer_phone: params.customer.phone,
          details: params.details || {},
          amount: params.amount,
          currency: 'INR',
          razorpay_order_id: orderData.razorpayOrderId,
          razorpay_payment_id: paymentRes.razorpay_payment_id,
          status: 'Paid',
          created_at: new Date().toISOString(),
        };
        if (receiptRecord && !receiptRecord.details) {
          receiptRecord.details = params.details || {};
        }
        params.onSuccess(receiptRecord);
      } catch (err: any) {
        params.onError(err?.message || 'Payment verification failed');
      }
    },
    prefill: {
      name: params.customer.name,
      email: params.customer.email,
      contact: params.customer.phone,
    },
    theme: {
      color: params.themeColor || '#2563eb',
    },
    modal: {
      ondismiss: () => params.onDismiss?.(),
    },
  });

  rzp.on('payment.failed', (resp: any) => {
    params.onError(resp?.error?.description || 'Payment failed. Please try again.');
  });
  rzp.open();
};
