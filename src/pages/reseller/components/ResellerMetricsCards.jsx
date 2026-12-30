import React from 'react';
import { DollarSign, ShoppingBag, Package, TrendingUp, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function ResellerMetricsCards({
  salesMonth = 0,
  salesGrowthPercent = null,
  ordersTotal = 0,
  ordersInProgress = 0,
  productsSoldMonth = 0,
  estimatedMargin = 0,
  onOpenOrders = () => {}
}) {
  const formatCurrency = (val) => {
    return (parseFloat(val) || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  };

  const cardStyle = {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    padding: '18px 20px',
    border: '1px solid #E5E7EB',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    minHeight: '124px',
    textAlign: 'left',
    width: '100%',
    transition: 'border-color 0.15s ease'
  };

  const labelStyle = {
    fontSize: '12px',
    fontWeight: '600',
    color: '#64748B',
    margin: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%'
  };

  const valueStyle = {
    fontSize: '26px',
    fontWeight: '700',
    color: '#111827',
    margin: '10px 0 4px 0',
    lineHeight: 1.15,
    letterSpacing: '-0.4px'
  };

  const subTextStyle = {
    fontSize: '12px',
    color: '#64748B',
    margin: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        gap: '14px',
        width: '100%'
      }}
      className="reseller-metrics-grid"
    >
      <style dangerouslySetInnerHTML={{ __html: `
        @media (max-width: 640px) {
          .reseller-metrics-grid {
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 10px !important;
          }
          .reseller-metric-card {
            padding: 14px 12px !important;
            min-height: 112px !important;
          }
          .reseller-metric-value {
            font-size: 20px !important;
          }
          .reseller-metric-label {
            font-size: 11px !important;
          }
        }
      `}} />

      {/* Vendas no mês */}
      <div style={cardStyle} className="reseller-metric-card">
        <div style={labelStyle} className="reseller-metric-label">
          <span>Vendas no mês</span>
          <span style={{ color: '#475569' }}><DollarSign size={15} /></span>
        </div>
        <div>
          <div style={valueStyle} className="reseller-metric-value">{formatCurrency(salesMonth)}</div>
          <div style={subTextStyle}>
            <span>Total faturado</span>
            {salesGrowthPercent !== null && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  fontSize: '11px',
                  fontWeight: '600',
                  color: salesGrowthPercent >= 0 ? '#166534' : '#B91C1C',
                  backgroundColor: salesGrowthPercent >= 0 ? '#ECFDF3' : '#FEF2F2',
                  padding: '1px 6px',
                  borderRadius: '4px'
                }}
              >
                {salesGrowthPercent >= 0 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                {salesGrowthPercent >= 0 ? `+${salesGrowthPercent}%` : `${salesGrowthPercent}%`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Pedidos (clicável e acessível por teclado) */}
      <button
        type="button"
        style={{ ...cardStyle, cursor: 'pointer', fontFamily: 'inherit' }}
        className="reseller-metric-card"
        onClick={onOpenOrders}
        onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#1E3A1A'; }}
        onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#E5E7EB'; }}
      >
        <div style={labelStyle} className="reseller-metric-label">
          <span>Pedidos</span>
          <span style={{ color: '#475569' }}><ShoppingBag size={15} /></span>
        </div>
        <div>
          <div style={valueStyle} className="reseller-metric-value">{ordersTotal}</div>
          <p style={subTextStyle}>
            {ordersInProgress > 0 ? (
              <span style={{ color: '#B45309', fontWeight: '600' }}>
                {ordersInProgress} em andamento
              </span>
            ) : (
              'Nenhum pendente'
            )}
          </p>
        </div>
      </button>

      {/* Unidades vendidas */}
      <div style={cardStyle} className="reseller-metric-card">
        <div style={labelStyle} className="reseller-metric-label">
          <span>Unidades no mês</span>
          <span style={{ color: '#475569' }}><Package size={15} /></span>
        </div>
        <div>
          <div style={valueStyle} className="reseller-metric-value">{productsSoldMonth}</div>
          <p style={subTextStyle}>Frascos pedidos</p>
        </div>
      </div>

      {/* Margem estimada */}
      <div style={cardStyle} className="reseller-metric-card">
        <div style={labelStyle} className="reseller-metric-label">
          <span>Margem estimada</span>
          <span style={{ color: '#166534' }}><TrendingUp size={15} /></span>
        </div>
        <div>
          <div style={{ ...valueStyle, color: '#166534' }} className="reseller-metric-value">{formatCurrency(estimatedMargin)}</div>
          <p style={subTextStyle}>
            {estimatedMargin > 0 ? 'Sobre preço sugerido' : 'Calculada a cada pedido'}
          </p>
        </div>
      </div>
    </div>
  );
}
