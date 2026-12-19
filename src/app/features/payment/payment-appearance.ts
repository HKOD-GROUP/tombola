import type { Appearance, StripeElementsOptionsMode } from '@stripe/stripe-js';

/**
 * Habillage des champs de paiement à la charte ESPER (Appearance API) :
 * police Jost, noir #171717, émeraude #025532 au focus, angles nets et filets
 * fins, comme les champs `.input` du site.
 */
export const PAYMENT_APPEARANCE: Appearance = {
  theme: 'flat',
  labels: 'above',
  variables: {
    fontFamily: 'Jost, system-ui, -apple-system, "Segoe UI", sans-serif',
    fontSizeBase: '16px',
    fontWeightNormal: '400',
    fontWeightMedium: '500',
    fontWeightBold: '500',
    colorPrimary: '#025532',
    colorBackground: '#FFFFFF',
    colorText: '#171717',
    colorTextSecondary: '#737370',
    colorTextPlaceholder: '#A3A39E',
    colorDanger: '#B42318',
    colorIcon: '#555552',
    borderRadius: '0px',
    spacingUnit: '4px',
    gridRowSpacing: '20px',
    gridColumnSpacing: '16px',
    focusBoxShadow: '0 0 0 1px #025532',
    focusOutline: 'none',
  },
  rules: {
    '.Input': {
      border: '1px solid #D2D2CE',
      boxShadow: 'none',
      padding: '13px 16px',
    },
    '.Input:hover': {
      border: '1px solid #A3A39E',
    },
    '.Input:focus': {
      border: '1px solid #025532',
      boxShadow: '0 0 0 1px #025532',
    },
    '.Input--invalid': {
      border: '1px solid #B42318',
      boxShadow: 'none',
    },
    '.Label': {
      fontSize: '12px',
      fontWeight: '500',
      letterSpacing: '0.1em',
      textTransform: 'uppercase',
      color: '#555552',
      marginBottom: '8px',
    },
    '.Tab': {
      border: '1px solid #D2D2CE',
      backgroundColor: '#FFFFFF',
      boxShadow: 'none',
    },
    '.Tab:hover': {
      border: '1px solid #171717',
    },
    '.Tab--selected, .Tab--selected:hover, .Tab--selected:focus': {
      border: '1px solid #171717',
      backgroundColor: '#FFFFFF',
      color: '#171717',
      boxShadow: 'none',
    },
    '.Error': {
      fontSize: '14px',
    },
  },
};

/**
 * Police Jost auto-hébergée (`/fonts`), déclarée aux cadres de paiement : ils
 * ne voient pas les polices de la page. `origin` : origine du site
 * (`location.origin`), l'URL devant être absolue.
 */
export function paymentFonts(origin: string): StripeElementsOptionsMode['fonts'] {
  return [
    {
      family: 'Jost',
      src: `url(${origin.replace(/\/+$/, '')}/fonts/jost-latin.woff2)`,
      weight: '300 600',
      style: 'normal',
      display: 'swap',
    },
  ];
}
