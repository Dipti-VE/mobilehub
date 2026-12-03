// Defaults for settings added after a site was first created.
// Anything saved in the admin panel overrides these.
export const DEFAULT_SETTINGS = {
  theme_color: 'default',
  button_color: 'default',
  hero_button_visible: true,

  hero_payment_button_visible: true,
  hero_payment_button: 'Payment information',

  payment_page_title: 'Payment information',
  payment_page_intro:
    'We want paying for your new phone to be simple and secure. Here is everything you need to know about how payments work at our store.',
  payment_methods: [
    { icon: '💳', name: 'Credit & debit cards', description: 'Visa, Mastercard and American Express.' },
    { icon: '🅿️', name: 'PayPal', description: 'Pay with your PayPal balance or linked account.' },
    { icon: '📱', name: 'Apple Pay', description: 'Fast checkout on supported Apple devices.' },
    { icon: '🟢', name: 'Google Pay', description: 'Pay quickly with cards saved to your Google account.' },
  ],
  payment_sections: [
    { title: 'When will I be charged?', body: 'Your payment is taken when you place your order. If an item is unavailable, you will not be charged for it.' },
    { title: 'Is my payment secure?', body: 'All payments are handled through an encrypted connection. We never store your full card details.' },
    { title: 'Prices and VAT', body: 'All prices are shown in GBP and include VAT. Delivery charges, if any, are shown before you pay.' },
    { title: 'Refunds', body: 'If you return an item within our 14-day returns period, your refund is made to the original payment method, normally within 5–10 working days.' },
  ],
  payment_page_note: 'Questions about a payment? Contact our team and we will be happy to help.',
}

export const withDefaults = (settings) => ({ ...DEFAULT_SETTINGS, ...(settings || {}) })
