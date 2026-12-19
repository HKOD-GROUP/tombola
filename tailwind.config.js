/** @type {import('tailwindcss').Config} */
// Charte ESPER : vert émeraude #025532, blanc, noir #171717.
// Minimaliste et premium : angles nets, filets fins, beaucoup d'air, une seule
// famille (Jost, géométrique) en graisses légères, capitales très espacées pour
// les libellés. Les noms historiques (`ink`, `go`, `flame`, `page`, `line`,
// `danger`) sont conservés pour que l'admin et le tunnel de commande compilent.
const esper = {
  DEFAULT: '#025532',
  50: '#F1F6F3',
  100: '#E0EBE5',
  200: '#BFD6CA',
  300: '#8FB8A3',
  400: '#4F8E72',
  500: '#1F6E4C',
  600: '#025532',
  700: '#024428',
  800: '#02361F',
  900: '#012616',
};

module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        /** Vert émeraude de la marque (boutons, liens actifs, pied de page). */
        esper,
        /** Noir de la marque et gris neutres légèrement chauds (texte, filets, fonds). */
        ink: {
          DEFAULT: '#171717',
          50: '#FAFAF9',
          100: '#F4F4F2',
          200: '#E6E6E3',
          300: '#D2D2CE',
          400: '#A3A39E',
          500: '#737370',
          600: '#555552',
          700: '#3D3D3B',
          800: '#262626',
          900: '#171717',
        },
        /** Fond des pages. */
        page: '#FFFFFF',
        /** Fond neutre légèrement teinté de vert : blocs visuels provisoires, bandeaux. */
        mist: '#EEF2EF',
        line: '#E6E6E3',
        /** Alias historique du vert (pastilles positives) : pointe sur l'émeraude ESPER. */
        go: esper,
        /** Accent chaud discret (pastilles « à compléter », alertes douces). */
        flame: {
          50: '#FBF5EA',
          100: '#F3E5C8',
          500: '#B7791F',
          600: '#9A6417',
          700: '#7A4F12',
        },
        danger: {
          50: '#FEF3F2',
          200: '#FECDCA',
          600: '#B42318',
          700: '#912018',
        },
      },
      fontFamily: {
        display: ['Jost', '"Jost Fallback"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        sans: ['Jost', '"Jost Fallback"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '16px' }],
        sm: ['14px', { lineHeight: '20px' }],
        base: ['16px', { lineHeight: '26px' }],
        lg: ['18px', { lineHeight: '28px' }],
        xl: ['20px', { lineHeight: '28px' }],
        '2xl': ['24px', { lineHeight: '30px' }],
        '3xl': ['30px', { lineHeight: '36px' }],
        '4xl': ['38px', { lineHeight: '44px' }],
        '5xl': ['50px', { lineHeight: '54px' }],
        '6xl': ['64px', { lineHeight: '66px' }],
        '7xl': ['84px', { lineHeight: '84px' }],
      },
      letterSpacing: {
        /** Libellés en capitales (boutons, sur-titres, navigation). */
        label: '0.16em',
        /** Mot-symbole « E S P E R ». */
        brand: '0.42em',
      },
      borderRadius: {
        card: '2px',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(23, 23, 23, 0.04), 0 2px 8px rgba(23, 23, 23, 0.04)',
        lift: '0 2px 6px rgba(23, 23, 23, 0.06), 0 16px 40px rgba(23, 23, 23, 0.12)',
      },
      maxWidth: {
        page: '1360px',
        prose: '680px',
      },
      transitionTimingFunction: {
        esper: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      },
      keyframes: {
        marquee: {
          from: { transform: 'translateX(0)' },
          to: { transform: 'translateX(-50%)' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      animation: {
        marquee: 'marquee 38s linear infinite',
        'fade-up': 'fade-up 0.7s cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'fade-in': 'fade-in 0.6s ease-out both',
      },
    },
  },
  plugins: [],
};
