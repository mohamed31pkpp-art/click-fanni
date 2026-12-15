/* Tailwind design tokens. Edit brand colors and fonts here only. */
tailwind.config = {
  theme: {
    extend: {
      colors: {
        brand: {50:'#eef4ff',100:'#dbe7ff',500:'#1559b7',600:'#0b47a3',700:'#073a8a',800:'#062d6d',900:'#041f4d'},
        accent: {400:'#fb923c',500:'#f97316',600:'#ea580c'}
      },
      fontFamily: {
        sans: ['Cairo','Inter','system-ui','sans-serif'],
        cairo: ['Cairo','system-ui','sans-serif'],
        inter: ['Inter','system-ui','sans-serif']
      },
      boxShadow: {sm:'0 1px 2px rgb(15 23 42 / 0.06)'}
    }
  }
};
