export interface StripeProduct {
  priceId: string
  name: string
  description: string
  mode: 'payment' | 'subscription'
}

export const STRIPE_PRODUCTS: StripeProduct[] = [
  {
    priceId: 'price_1SPSDSB47mwhOJSNAnXrCJcO', // Oferta de Lançamento R$ 49,90/ano (ATIVO)
    name: 'Kllino',
    description: 'Software completo para salões — organize clientes, serviços e acompanhe resultados do seu negócio.',
    mode: 'subscription'
  },
  {
    priceId: 'price_1SFz0oB47mwhOJSN6duszELI', // Price Regular R$ 97/ano (manter para clientes existentes)
    name: 'Kllino',
    description: 'Software completo para salões — organize clientes, serviços e acompanhe resultados do seu negócio.',
    mode: 'subscription'
  },
  {
    priceId: 'price_1SD4PtBVElBKn2uipo9CFPXD', // Conta Internacional (antiga - manter temporariamente)
    name: 'Kllino',
    description: 'Software completo para salões — organize clientes, serviços e acompanhe resultados do seu negócio.',
    mode: 'subscription'
  }
]