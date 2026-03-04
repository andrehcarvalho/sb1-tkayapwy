import React from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { SaleEditor } from '../../components/Sales/SaleEditor'

const NovaVenda: React.FC = () => {
  const { t } = useTranslation('common')
  const location = useLocation()
  const queryParams = new URLSearchParams(location.search)
  const existingSaleId = queryParams.get('saleId')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t('cashier.newSale')}</h1>
          <p className="mt-2 text-gray-600">Registre uma nova venda de produtos</p>
        </div>
      </div>
      <SaleEditor mode="walkin" existingSaleId={existingSaleId || undefined} />
    </div>
  )
}

export default NovaVenda