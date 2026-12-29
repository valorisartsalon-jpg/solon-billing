import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, MessageCircle, Plus, ReceiptIndianRupee, X } from 'lucide-react';
import { supabase, supabaseUrl } from '../supabaseClient';
import CustomSelect from './CustomSelect';
import {
  formatINR,
  formatDateTime,
  getErrorMessage,
  toLocalInputValue,
  istInputToIso,
  scrollToTop
} from '../utils/salon';

const emptyForm = {
  customerId: '',
  customerName: '',
  customerPhone: '',
  customerType: 'adult',
  customerGender: '',
  customerParentName: '',
  itemType: 'service',
  serviceId: '',
  productId: '',
  variantId: '',
  stylistId: '',
  quantity: 1,
  discountPercent: 0,
  saleDate: toLocalInputValue(new Date()),
  paymentMethod: 'cash',
  status: 'completed',
  notes: ''
};

const SalesPoint = ({ session, navigationContext }) => {
  const userId = session.user.id;
  const [form, setForm] = useState(emptyForm);
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);
  const [products, setProducts] = useState([]);
  const [productVariants, setProductVariants] = useState([]);
  const [stylists, setStylists] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [whatsappLink, setWhatsappLink] = useState('');
  const [invoicePdf, setInvoicePdf] = useState(null);
  const [invoicePdfUrl, setInvoicePdfUrl] = useState('');
  const [publicInvoiceUrl, setPublicInvoiceUrl] = useState('');
  const [invoicePdfName, setInvoicePdfName] = useState('');
  const [contextFilter, setContextFilter] = useState(null);
  const [cartItems, setCartItems] = useState([]);

  const selectedService = useMemo(
    () => services.find((service) => service.id === form.serviceId),
    [services, form.serviceId]
  );
  const selectedProduct = useMemo(
    () => products.find((product) => product.id === form.productId),
    [products, form.productId]
  );
  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.id === form.customerId),
    [customers, form.customerId]
  );
  const customerAudience = selectedCustomer?.audience_type ||
    (form.customerType === 'kid' ? 'kids' : form.customerGender === 'female' ? 'women' : form.customerGender === 'male' ? 'men' : 'all');
  const visibleServices = useMemo(
    () => services.filter((service) =>
      customerAudience === 'all'
      || service.audience_type === 'all'
      || service.audience_type === customerAudience
    ),
    [services, customerAudience]
  );
  const selectedVariant = useMemo(
    () => productVariants.find((variant) => variant.id === form.variantId),
    [productVariants, form.variantId]
  );
  const selectedItem = form.itemType === 'product'
    ? (selectedVariant
      ? {
        ...selectedProduct,
        name: `${selectedProduct?.name || 'Product'} ${selectedVariant.unit_size}${selectedVariant.unit_type}`,
        price_cents: selectedVariant.price_cents,
        stock_quantity: selectedVariant.stock_quantity
      }
      : selectedProduct)
    : selectedService;
  const quantity = form.itemType === 'product' ? Number(form.quantity || 1) : 1;

  const subtotalCents = cartItems.reduce(
    (sum, item) => sum + item.price_cents * item.quantity,
    0
  );
  const discountPercent = Math.min(100, Math.max(0, Number(form.discountPercent || 0)));
  const discountCents = Math.round(subtotalCents * discountPercent / 100);
  const totalCents = Math.max(0, subtotalCents - discountCents);

  const filteredCustomers = useMemo(
    () => {
      const query = customerSearch.replace(/\D/g, '');
      if (!query) return [];
      return customers.filter((customer) => {
        const phone = String(customer.phone || '').replace(/\D/g, '');
        return query.length >= 10 ? phone === query : phone.includes(query);
      });
    },
    [customers, customerSearch]
  );

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      let salesQuery = supabase
        .from('sales')
        .select('*, customers(name), services(name), products(name), stylists(name), sale_items(*)')
        .eq('user_id', userId)
        .order('sale_date', { ascending: false })
        .limit(250);
      if (navigationContext?.startDate) {
        salesQuery = salesQuery.gte('sale_date', `${navigationContext.startDate}T00:00:00`);
      }
      if (navigationContext?.endDate) {
        salesQuery = salesQuery.lte('sale_date', `${navigationContext.endDate}T23:59:59`);
      }

      const [customerResult, serviceResult, productResult, variantResult, stylistResult, salesResult] = await Promise.all([
        supabase.from('customers').select('*').eq('user_id', userId).order('name'),
        supabase.from('services').select('*').eq('user_id', userId).eq('active', true).order('name'),
        supabase.from('products').select('*').eq('user_id', userId).eq('active', true).order('name'),
        supabase.from('product_variants').select('*').eq('user_id', userId).eq('active', true).order('unit_size'),
        supabase.from('stylists').select('*').eq('user_id', userId).eq('status', 'active').order('name'),
        salesQuery
      ]);
      const queryError = [
        customerResult.error,
        serviceResult.error,
        productResult.error,
        variantResult.error?.code === 'PGRST205' ? null : variantResult.error,
        stylistResult.error,
        salesResult.error
      ].find(Boolean);
      if (queryError) throw queryError;
      setCustomers(customerResult.data || []);
      setServices(serviceResult.data || []);
      setProducts(productResult.data || []);
      setProductVariants(variantResult.data || []);
      setStylists(stylistResult.data || []);
      setSales(salesResult.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load sales point data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [userId, navigationContext?.startDate, navigationContext?.endDate]);

  useEffect(() => {
    setContextFilter(navigationContext);
    if (navigationContext?.itemType) {
      setForm((current) => ({ ...current, itemType: navigationContext.itemType }));
    }
  }, [navigationContext]);

  useEffect(() => () => {
    if (invoicePdfUrl) URL.revokeObjectURL(invoicePdfUrl);
  }, [invoicePdfUrl]);

  const filteredSales = useMemo(() => {
    if (!contextFilter) return sales;
    return sales.filter((sale) => {
      if (contextFilter.saleId && sale.id !== contextFilter.saleId) return false;
      if (contextFilter.itemType && (sale.item_type || 'service') !== contextFilter.itemType) return false;
      if (contextFilter.category && contextFilter.category !== 'all' && sale.category !== contextFilter.category) return false;
      return true;
    });
  }, [sales, contextFilter]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const addCartItem = () => {
    if (!selectedItem) return;
    if (form.itemType === 'product') {
      if (productVariants.some((variant) => variant.product_id === form.productId) && !form.variantId) {
        setError('Select a product size before adding it.');
        return;
      }
      const existingQuantity = cartItems
        .filter((item) =>
          item.item_type === 'product'
          && item.item_id === selectedProduct.id
          && (!form.variantId || item.variant_id === form.variantId)
        )
        .reduce((sum, item) => sum + item.quantity, 0);
      const availableStock = selectedVariant?.stock_quantity ?? selectedProduct?.stock_quantity ?? 0;
      if (existingQuantity + quantity > availableStock) {
        setError(`Only ${availableStock} item(s) remain in stock.`);
        return;
      }
    }
    setCartItems((current) => {
      const existing = current.find((item) =>
        item.item_type === form.itemType
        && item.item_id === selectedItem.id
        && (!form.variantId || item.variant_id === form.variantId)
      );
      if (existing) {
        return current.map((item) =>
          item.key === existing.key
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...current,
        {
          key: `${form.itemType}-${selectedItem.id}-${Date.now()}`,
          item_type: form.itemType,
          item_id: selectedItem.id,
          variant_id: form.variantId || null,
          name: selectedItem.name,
          price_cents: selectedItem.price_cents,
          quantity,
          discount_cents: 0
        }
      ];
    });
    setError('');
  };

  const updateCartQuantity = (key, nextQuantity) => {
    setCartItems((current) => current.map((item) => {
      if (item.key !== key) return item;
      if (item.item_type === 'product') {
        const variant = item.variant_id
          ? productVariants.find((candidate) => candidate.id === item.variant_id)
          : null;
        const product = products.find((candidate) => candidate.id === item.item_id);
        const stock = variant?.stock_quantity ?? product?.stock_quantity ?? 0;
        if (stock < 1) {
          setError('This product is out of stock.');
          return item;
        }
        if (Number(nextQuantity) > stock) {
          setError(`Only ${stock} item(s) remain in stock.`);
          return { ...item, quantity: stock };
        }
      }
      return { ...item, quantity: Math.max(1, Number(nextQuantity || 1)) };
    }));
  };

  const removeCartItem = (key) => {
    setCartItems((current) => current.filter((item) => item.key !== key));
  };

  const createInvoicePdf = ({
    invoiceNumber,
    customerName,
    customerPhone,
    items,
    subtotal,
    discount,
    total,
    saleDate,
    paymentMethod,
    status,
    notes
  }) => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const formatPdfINR = (cents) => formatINR(cents).replace(/\u20B9/g, 'Rs.');
    let y = 18;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20);
    pdf.text('VALORIS', 14, y);
    pdf.setFontSize(11);
    pdf.text('TAX INVOICE', pageWidth - 14, y, { align: 'right' });

    y += 10;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text(`Invoice: ${invoiceNumber}`, pageWidth - 14, y, { align: 'right' });
    y += 5;
    pdf.text(`Date: ${formatDateTime(saleDate)}`, pageWidth - 14, y, { align: 'right' });

    y += 12;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Bill To', 14, y);
    pdf.setFont('helvetica', 'normal');
    y += 6;
    pdf.text(customerName || 'Customer', 14, y);
    y += 5;
    pdf.text(customerPhone, 14, y);

    y += 12;
    pdf.setDrawColor(200);
    pdf.line(14, y, pageWidth - 14, y);
    y += 7;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Item', 14, y);
    pdf.text('Qty', 125, y);
    pdf.text('Amount', pageWidth - 14, y, { align: 'right' });
    y += 4;
    pdf.line(14, y, pageWidth - 14, y);

    pdf.setFont('helvetica', 'normal');
    y += 7;
    items.forEach((item) => {
      if (y > 260) {
        pdf.addPage();
        y = 18;
      }
      const label = `${item.item_type === 'service' ? 'Service' : 'Product'} - ${item.name}`;
      const labelLines = pdf.splitTextToSize(label, 105);
      pdf.text(labelLines, 14, y);
      pdf.text(String(item.quantity), 125, y);
      pdf.text(formatPdfINR(item.price_cents * item.quantity), pageWidth - 14, y, { align: 'right' });
      y += Math.max(6, labelLines.length * 5);
    });

    y += 5;
    pdf.line(14, y, pageWidth - 14, y);
    y += 8;
    pdf.text(`Subtotal: ${formatPdfINR(subtotal)}`, pageWidth - 14, y, { align: 'right' });
    y += 6;
    if (discount > 0) {
      pdf.text(`Discount: -${formatPdfINR(discount)}`, pageWidth - 14, y, { align: 'right' });
      y += 6;
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.text(`Total: ${formatPdfINR(total)}`, pageWidth - 14, y, { align: 'right' });

    y += 12;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text(`Payment: ${paymentMethod}`, 14, y);
    y += 5;
    pdf.text(`Status: ${status}`, 14, y);
    if (notes) {
      y += 5;
      const noteLines = pdf.splitTextToSize(`Notes: ${notes}`, pageWidth - 28);
      pdf.text(noteLines, 14, y);
    }

    y = pdf.internal.pageSize.getHeight() - 12;
    pdf.setFontSize(9);
    pdf.text('Thank you for choosing Valoris.', pageWidth / 2, y, { align: 'center' });

    return pdf;
  };

  const handlePhoneChange = (phone) => {
    setCustomerSearch(phone);
    setIsNewCustomer(false);
    setForm((current) => ({
      ...current,
      customerPhone: phone,
      customerId: '',
      customerName: ''
    }));

    const normalized = phone.replace(/\D/g, '');
    if (normalized.length < 6) return;

    const matching = customers.filter((customer) => {
      const existingPhone = String(customer.phone || '').replace(/\D/g, '');
      return existingPhone === normalized;
    });

    if (matching.length === 1) {
      const existing = matching[0];
      setForm((current) => ({
        ...current,
        customerId: existing.id,
        customerName: existing.name,
        customerPhone: existing.phone || phone,
        customerType: existing.customer_type || 'adult',
        customerGender: existing.gender || '',
        customerParentName: existing.parent_name || ''
      }));
      setCustomerSearch(existing.phone || phone);
    }
  };

  const handleSendPdfToWhatsApp = async () => {
    if (!invoicePdf || !invoicePdfName) return;

    const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!isMobileDevice) {
      if (whatsappLink) {
        window.open(whatsappLink, '_blank', 'noopener,noreferrer');
        setNotice('WhatsApp opened with the invoice and PDF link.');
      }
      return;
    }

    const pdfFile = new File(
      [invoicePdf.output('blob')],
      invoicePdfName,
      { type: 'application/pdf' }
    );

    if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [pdfFile] }))) {
      try {
        await navigator.share({
          files: [pdfFile],
          title: `Invoice ${invoicePdfName.replace('.pdf', '')}`,
          text: publicInvoiceUrl
            ? `Your Valoris invoice PDF: ${publicInvoiceUrl}`
            : 'Your Valoris invoice'
        });
        setNotice('Invoice PDF shared successfully.');
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    if (invoicePdfUrl) {
      const downloadLink = document.createElement('a');
      downloadLink.href = invoicePdfUrl;
      downloadLink.download = invoicePdfName;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
    }

    setNotice('PDF downloaded. Attach it in WhatsApp and send it to the customer.');
    if (whatsappLink) {
      window.open(whatsappLink, '_blank', 'noopener,noreferrer');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    setWhatsappLink('');
    setInvoicePdf(null);
    setInvoicePdfUrl('');
    setPublicInvoiceUrl('');
    setInvoicePdfName('');

    try {
      if (cartItems.length === 0) throw new Error('Add at least one service or product.');
      if (!form.stylistId) throw new Error('Select a stylist before recording the sale.');
      const normalizedPhone = form.customerPhone.replace(/\D/g, '');
      if (normalizedPhone.length < 10) {
        throw new Error('Enter a valid customer phone number with at least 10 digits.');
      }

      const invoiceNumber = `VAL-${toLocalInputValue(new Date()).slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
      let customerId = form.customerId || null;
      if (!customerId && isNewCustomer) {
        const audience = form.customerType === 'kid'
          ? 'kids'
          : form.customerGender === 'female'
            ? 'women'
            : form.customerGender === 'male'
              ? 'men'
              : 'all';
        const { data: createdCustomer, error: customerError } = await supabase
          .from('customers')
          .insert({
            user_id: userId,
            name: form.customerName.trim(),
            phone: form.customerPhone.trim(),
            status: 'active',
            customer_type: form.customerType,
            gender: form.customerType === 'adult' && form.customerGender ? form.customerGender : null,
            parent_name: form.customerType === 'kid' ? form.customerParentName.trim() : null,
            audience_type: audience
          })
          .select('id')
          .single();
        if (customerError) throw customerError;
        customerId = createdCustomer.id;
      }
      const { data: saleId, error: saleError } = await supabase.rpc('record_salon_cart_sale', {
        p_customer_id: customerId,
        p_customer_name: form.customerName.trim() || null,
        p_customer_phone: form.customerPhone.trim(),
        p_stylist_id: form.stylistId,
        p_items: cartItems.map((item) => ({
          item_type: item.item_type,
          item_id: item.item_id,
          variant_id: item.variant_id || null,
          quantity: item.quantity,
          discount_cents: item.discount_cents
        })),
        p_discount_cents: discountCents,
        p_sale_date: istInputToIso(form.saleDate),
        p_payment_method: form.paymentMethod,
        p_status: form.status,
        p_notes: form.notes.trim() || null,
        p_invoice_number: invoiceNumber
      });
      if (saleError) throw saleError;

      const pdf = createInvoicePdf({
        invoiceNumber,
        customerName: form.customerName || 'Customer',
        customerPhone: form.customerPhone,
        items: cartItems,
        subtotal: subtotalCents,
        discount: discountCents,
        total: totalCents,
        saleDate: form.saleDate,
        paymentMethod: form.paymentMethod,
        status: form.status,
        notes: form.notes
      });
      const pdfName = `${invoiceNumber}.pdf`;
      const pdfBlob = pdf.output('blob');
      const pdfPath = `${userId}/${pdfName}`;
      let pdfPublicUrl = '';

      setInvoicePdf(pdf);
      setInvoicePdfName(pdfName);
      setInvoicePdfUrl(URL.createObjectURL(pdfBlob));

      const { error: uploadError } = await supabase.storage
        .from('invoice-pdfs')
        .upload(pdfPath, pdfBlob, {
          contentType: 'application/pdf',
          upsert: true,
          cacheControl: '3600'
        });

      if (uploadError) {
        setError(`Sale recorded, but the PDF link could not be uploaded: ${getErrorMessage(uploadError, 'Storage upload failed.')}`);
        setPublicInvoiceUrl('');
      } else {
        const { data: publicUrlData } = supabase.storage
          .from('invoice-pdfs')
          .getPublicUrl(pdfPath);
        pdfPublicUrl =
          publicUrlData?.publicUrl ||
          `${supabaseUrl}/storage/v1/object/public/invoice-pdfs/${encodeURIComponent(pdfPath).replaceAll('%2F', '/')}`;
        setPublicInvoiceUrl(pdfPublicUrl);

        if (pdfPublicUrl) {
          const { error: invoiceUpdateError } = await supabase
            .from('invoices')
            .update({ pdf_url: pdfPublicUrl })
            .eq('sale_id', saleId)
            .eq('user_id', userId);

          if (invoiceUpdateError) {
            setError(`Sale and PDF saved, but the invoice link could not be stored: ${getErrorMessage(invoiceUpdateError, 'Database update failed.')}`);
          }
        }
      }

      const whatsappPhone = normalizedPhone.length === 10 ? `91${normalizedPhone}` : normalizedPhone;
      const whatsappMessage = [
        `Hello ${form.customerName || 'Customer'},`,
        '',
        `*Valoris Invoice: ${invoiceNumber}*`,
        ...cartItems.map((item) =>
          `${item.item_type === 'service' ? 'Service' : 'Product'}: ${item.name} × ${item.quantity} — ${formatINR(item.price_cents * item.quantity)}`
        ),
        '',
        `Subtotal: ${formatINR(subtotalCents)}`,
        discountPercent > 0 ? `Discount: ${discountPercent}% (-${formatINR(discountCents)})` : null,
        `*Total: ${formatINR(totalCents)}*`,
        `Payment: ${form.paymentMethod.toUpperCase()}`,
        `Status: ${form.status}`,
        `Date: ${formatDateTime(form.saleDate)}`,
        pdfPublicUrl ? '' : null,
        pdfPublicUrl ? `PDF invoice: ${pdfPublicUrl}` : null,
        '',
        'Thank you for choosing Valoris.'
      ].filter(Boolean).join('\n');
      const isDesktop = !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      const link = isDesktop
        ? `https://web.whatsapp.com/send?phone=${whatsappPhone}&text=${encodeURIComponent(whatsappMessage)}`
        : `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(whatsappMessage)}`;
      setWhatsappLink(link);

      setNotice(`Sale recorded. Invoice ${invoiceNumber} is ready to send on WhatsApp.`);
      scrollToTop();
      setForm({ ...emptyForm, saleDate: toLocalInputValue(new Date()) });
      setCartItems([]);
      setCustomerSearch('');
      setIsNewCustomer(false);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to record the sale.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-7 sm:px-8">
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Point of sale</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight">Sales Point</h2>
        <p className="mt-2 text-sm text-foreground/60">Create or select a customer, then add services and products to one invoice.</p>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{error}</p>}
      {notice && (
        <div role="status" className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="shrink-0 rounded-lg p-1 text-success/70 hover:bg-success/10 hover:text-success"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {whatsappLink && (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-success/30 bg-success/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-success">Invoice ready to send</p>
            <p className="mt-1 text-xs text-foreground/60">
              {publicInvoiceUrl
                ? 'PDF link created. WhatsApp Web will send it with the invoice details.'
                : 'PDF storage link unavailable. Run the invoice storage migration or retry the sale.'}
            </p>
            {publicInvoiceUrl && (
              <a
                href={publicInvoiceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block break-all text-xs font-medium text-primary underline"
              >
                Open uploaded PDF
              </a>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            {invoicePdfUrl && (
              <a
                href={invoicePdfUrl}
                download={invoicePdfName}
                className="flex shrink-0 items-center justify-center gap-2 rounded-xl border border-success px-4 py-3 text-sm font-semibold text-success"
              >
                <Download className="h-4 w-4" />
                Download PDF
              </a>
            )}
            <button
              type="button"
              onClick={handleSendPdfToWhatsApp}
              className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-success px-5 py-3 text-sm font-semibold text-white"
            >
              <MessageCircle className="h-4 w-4" />
              Send PDF on WhatsApp
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <span className="mb-2 block text-sm font-medium">Customer phone number</span>
              <div className="relative">
                <input
                  value={customerSearch}
                  onChange={(event) => handlePhoneChange(event.target.value)}
                  inputMode="tel"
                  required
                  placeholder="Enter phone number..."
                  className="premium-input w-full rounded-xl px-4 py-3 text-sm outline-none"
                />
                {customerSearch && !form.customerId && !isNewCustomer && (
                  <div className="absolute inset-x-0 top-full z-20 mt-2 max-h-52 overflow-y-auto rounded-xl border border-border bg-card p-2 shadow-xl">
                    {filteredCustomers.map((customer) => (
                      <button
                        type="button"
                        key={customer.id}
                        onClick={() => {
                          setForm((current) => ({
                            ...current,
                            customerId: customer.id,
                            customerName: customer.name,
                            customerPhone: customer.phone || '',
                            customerType: customer.customer_type || 'adult',
                            customerGender: customer.gender || '',
                            customerParentName: customer.parent_name || ''
                          }));
                          setCustomerSearch(customer.phone || '');
                        }}
                        className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-background"
                      >
                        <span className="font-medium">{customer.name}</span>
                        <span className="ml-2 text-foreground/50">
                          {customer.phone}
                          {customer.parent_name ? ` · Parent: ${customer.parent_name}` : ''}
                        </span>
                      </button>
                    ))}
                    <button type="button" onClick={() => setIsNewCustomer(true)} className="mt-1 w-full rounded-lg border-t border-border px-3 py-2 text-left text-sm font-medium text-primary hover:bg-background">
                      + Add as a new customer
                    </button>
                  </div>
                )}
              </div>
              {form.customerId && (
                <div className="mt-2 flex items-center justify-between rounded-xl bg-success/10 px-3 py-2 text-sm">
                  <span><strong>{form.customerName}</strong> · {form.customerPhone}</span>
                  <button type="button" onClick={() => { update('customerId', ''); update('customerName', ''); setIsNewCustomer(false); setCustomerSearch(form.customerPhone); }} className="text-xs text-foreground/50 hover:text-error">
                    Change
                  </button>
                </div>
              )}
            </div>

            {!form.customerId && isNewCustomer && (
              <>
                <label className="sm:col-span-2">
                  <span className="mb-2 block text-sm font-medium">Customer name</span>
                  <input value={form.customerName} onChange={(event) => update('customerName', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" />
                </label>
                <label>
                  <span className="mb-2 block text-sm font-medium">Profile type</span>
                  <CustomSelect value={form.customerType} onChange={(value) => update('customerType', value)} options={[{ value: 'adult', label: 'Adult' }, { value: 'kid', label: 'Kid / Child' }]} />
                </label>
                {form.customerType === 'kid' ? (
                  <label>
                    <span className="mb-2 block text-sm font-medium">Parent name</span>
                    <input value={form.customerParentName} onChange={(event) => update('customerParentName', event.target.value)} required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" />
                  </label>
                ) : (
                  <label>
                    <span className="mb-2 block text-sm font-medium">Gender</span>
                    <CustomSelect value={form.customerGender} onChange={(value) => update('customerGender', value)} placeholder="Select gender" options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other / Not specified' }]} />
                  </label>
                )}
              </>
            )}

            <div className="sm:col-span-2">
              <span className="mb-2 block text-sm font-medium">Add to invoice</span>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-background p-1.5">
                <button
                  type="button"
                  onClick={() => update('itemType', 'service')}
                  className={`rounded-lg px-4 py-3 text-sm font-semibold transition ${
                    form.itemType === 'service'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-foreground/60 hover:bg-card'
                  }`}
                >
                  Service
                </button>
                <button
                  type="button"
                  onClick={() => update('itemType', 'product')}
                  className={`rounded-lg px-4 py-3 text-sm font-semibold transition ${
                    form.itemType === 'product'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-foreground/60 hover:bg-card'
                  }`}
                >
                  Product
                </button>
              </div>
              <p className="mt-2 text-xs text-foreground/50">
                Switch between Service and Product to add separate lines to the same invoice.
              </p>
            </div>
            <label>
              <span className="mb-2 block text-sm font-medium">{form.itemType === 'product' ? 'Product' : 'Service'}</span>
              {form.itemType === 'product' ? (
                <CustomSelect
                  value={form.productId}
                  onChange={(value) => {
                    setForm((current) => ({ ...current, productId: value, variantId: '' }));
                  }}
                  placeholder="Select a product"
                  options={products.map((product) => ({
                    value: product.id,
                    label: productVariants.some((variant) => variant.product_id === product.id)
                      ? `${product.name} — select size`
                      : `${product.name} — ${formatINR(product.price_cents)} · ${product.stock_quantity} in stock`
                  }))}
                />
              ) : (
                <CustomSelect
                  value={form.serviceId}
                  onChange={(value) => update('serviceId', value)}
                  placeholder="Select a service"
                  options={visibleServices.map((service) => ({
                    value: service.id,
                    label: `${service.name} — ${formatINR(service.price_cents)}`
                  }))}
                />
              )}
            </label>
            {form.itemType === 'product' && productVariants.some((variant) => variant.product_id === form.productId) && (
              <label>
                <span className="mb-2 block text-sm font-medium">Size</span>
                <CustomSelect
                  value={form.variantId}
                  onChange={(value) => update('variantId', value)}
                  placeholder="Select size"
                  options={productVariants
                    .filter((variant) => variant.product_id === form.productId)
                    .map((variant) => ({
                      value: variant.id,
                      label: `${variant.unit_size}${variant.unit_type} — ${formatINR(variant.price_cents)} · ${variant.stock_quantity} in stock`
                    }))}
                />
              </label>
            )}
            <label>
              <span className="mb-2 block text-sm font-medium">Price</span>
              <input readOnly value={selectedItem ? formatINR(selectedItem.price_cents) : '—'} className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground/60" />
            </label>
            {form.itemType === 'product' && (
              <label>
                <span className="mb-2 block text-sm font-medium">Quantity</span>
                <input
                  type="number"
                  min="1"
                  max={selectedVariant?.stock_quantity || selectedProduct?.stock_quantity || undefined}
                  value={form.quantity}
                  onChange={(event) => update('quantity', event.target.value)}
                  required
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
                />
                {selectedVariant && (
                  <p className="mt-2 text-xs text-foreground/50">
                    {selectedVariant.unit_size}{selectedVariant.unit_type} available: {selectedVariant.stock_quantity}
                  </p>
                )}
              </label>
            )}
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={addCartItem}
                disabled={!selectedItem}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary bg-primary/5 px-4 py-3 text-sm font-semibold text-primary disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Add {form.itemType} to invoice
              </button>
            </div>
            <label>
              <span className="mb-2 block text-sm font-medium">Stylist <span className="text-error">*</span></span>
              <CustomSelect
                value={form.stylistId}
                onChange={(value) => update('stylistId', value)}
                placeholder="Select a stylist"
                options={[
                  ...stylists.map((stylist) => ({ value: stylist.id, label: stylist.name }))
                ]}
              />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">Sale date</span>
              <input type="datetime-local" value={form.saleDate} readOnly required className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground/60 outline-none" />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">Discount (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.discountPercent}
                onChange={(event) => update('discountPercent', event.target.value)}
                className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">Payment method</span>
              <CustomSelect
                value={form.paymentMethod}
                onChange={(value) => update('paymentMethod', value)}
                options={[
                  { value: 'cash', label: 'Cash' },
                  { value: 'card', label: 'Card' },
                  { value: 'upi', label: 'UPI' },
                  { value: 'bank', label: 'Bank transfer' }
                ]}
              />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium">Status</span>
              <CustomSelect
                value={form.status}
                onChange={(value) => update('status', value)}
                options={[
                  { value: 'completed', label: 'Completed' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'refunded', label: 'Refunded' }
                ]}
              />
            </label>
            <label className="sm:col-span-2">
              <span className="mb-2 block text-sm font-medium">Notes</span>
              <textarea value={form.notes} onChange={(event) => update('notes', event.target.value)} rows="3" className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary" />
            </label>
          </div>

          {cartItems.length > 0 && (
            <div className="mt-6 rounded-xl border border-border bg-background p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold">Invoice items</h3>
                <span className="text-xs text-foreground/50">{cartItems.length} item(s)</span>
              </div>
              <div className="space-y-3">
                {cartItems.map((item) => (
                  <div key={item.key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs capitalize text-foreground/50">{item.item_type} · {formatINR(item.price_cents)} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.item_type === 'product' && (
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(event) => updateCartQuantity(item.key, event.target.value)}
                          className="w-20 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                          aria-label={`Quantity for ${item.name}`}
                        />
                      )}
                      <span className="font-semibold">{formatINR(item.price_cents * item.quantity)}</span>
                      <button type="button" onClick={() => removeCartItem(item.key)} className="text-xs text-error">Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t border-border pt-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs uppercase tracking-wider text-foreground/50">Price breakdown</p>
              <p className="mt-1 text-sm text-foreground/60">Subtotal: {formatINR(subtotalCents)}</p>
              {discountPercent > 0 && (
                <p className="text-sm text-success">
                  Discount ({discountPercent}%): -{formatINR(discountCents)}
                </p>
              )}
              <p className="mt-1 text-3xl font-bold text-primary">{formatINR(totalCents)}</p>
            </div>
            <button disabled={saving || loading} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white disabled:opacity-60">
              <Plus className="h-4 w-4" />
              {saving ? 'Recording…' : 'Record sale'}
            </button>
          </div>
        </form>

        <aside className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ReceiptIndianRupee className="h-5 w-5" /></div>
            <div><h3 className="font-semibold">Recent sales</h3><p className="text-xs text-foreground/50">Latest 5 records</p></div>
          </div>
          <div className="space-y-3">
            {filteredSales.slice(0, 5).map((sale) => (
              <div key={sale.id} className="rounded-xl border border-border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{sale.customers?.name || 'Customer'}</p>
                    <p className="text-xs text-foreground/50">
                      {sale.item_type === 'cart'
                        ? (sale.sale_items || []).map((item) => item.item_name).join(', ') || 'Invoice items'
                        : sale.services?.name || sale.products?.name || sale.service_name || 'Sale'}
                    </p>
                  </div>
                  <p className="font-semibold text-primary">{formatINR(sale.total_cents)}</p>
                </div>
                <p className="mt-3 text-xs text-foreground/50">Created {formatDateTime(sale.created_at)} · Updated {formatDateTime(sale.updated_at)}</p>
              </div>
            ))}
            {!loading && filteredSales.length === 0 && <p className="py-10 text-center text-sm text-foreground/50">No matching sales found.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default SalesPoint;
