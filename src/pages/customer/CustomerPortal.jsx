import React, { useState, useMemo, Suspense, lazy } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  MessageSquare,
  Clock,
  MapPin,
  LogOut,
  Shield,
  Truck,
  Users,
  Copy,
  Check,
  Trash2,
  Box,
  Phone,
  ArrowRight,
  Loader2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStoreData } from '../../context/StoreDataContext';

const ResellerDashboard = lazy(() => import('../reseller/ResellerDashboard'));

const STATUS_META = {
  entregue: { bg: '#ECFDF3', color: '#166534', border: '#BBF7D0', label: 'Entregue' },
  pago: { bg: '#ECFDF3', color: '#166534', border: '#BBF7D0', label: 'Pago' },
  enviado: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE', label: 'Enviado' },
  transito: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE', label: 'Em trânsito' },
  separacao: { bg: '#FEF9C3', color: '#854D0E', border: '#FDE047', label: 'Em separação' },
  embalagem: { bg: '#FEF9C3', color: '#854D0E', border: '#FDE047', label: 'Em separação' },
  cancelado: { bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA', label: 'Cancelado' }
};

const MODALITY_META = {
  programado_7: { bg: '#F0F9FF', color: '#0369A1', label: 'Programado (7 dias)' },
  economico_15: { bg: '#FFFBEB', color: '#92400E', label: 'Econômico (15 dias)' },
  expresso: { bg: '#F0FDF4', color: '#166534', label: 'Expresso BH' }
};

function formatCurrency(value) {
  return (parseFloat(value) || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

export default function CustomerPortal({ addToCart }) {
  const navigate = useNavigate();
  const { currentUser, role, isStaff, logout } = useAuth();
  const { orders, shipments, recipients, deleteRecipient } = useStoreData();

  const [activeTab, setActiveTab] = useState('pedidos');
  const [copiedCode, setCopiedCode] = useState(null);

  if (currentUser && (currentUser.role === 'revendedor' || role === 'revendedor')) {
    return (
      <Suspense
        fallback={
          <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFC' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#1E293B', fontSize: '14px', fontWeight: '600' }}>
              <Loader2 size={18} className="animate-spin" />
              <span>Carregando painel do revendedor...</span>
            </div>
          </div>
        }
      >
        <ResellerDashboard addToCart={addToCart} />
      </Suspense>
    );
  }

  if (!currentUser) {
    return (
      <main style={{ minHeight: '72vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', backgroundColor: 'var(--snack-cream)' }}>
        <section style={{ maxWidth: '420px', width: '100%', backgroundColor: '#FFFFFF', padding: '32px', borderRadius: '12px', textAlign: 'center', border: '1px solid var(--snack-border)' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '10px', backgroundColor: 'var(--snack-cream)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: 'var(--snack-green-dark)' }}>
            <ShoppingBag size={22} />
          </div>
          <h1 style={{ fontSize: '22px', fontFamily: 'var(--font-display)', color: 'var(--snack-green-dark)', margin: '0 0 8px' }}>
            Entre na sua conta
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--snack-muted)', margin: '0 0 24px', lineHeight: 1.5 }}>
            Acesse seu histórico de compras, códigos de rastreio e endereços salvos.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            style={{ width: '100%', backgroundColor: 'var(--snack-green-dark)', color: '#FFFFFF', padding: '12px 16px', borderRadius: '8px', border: 'none', fontWeight: '600', fontSize: '14px', cursor: 'pointer' }}
          >
            Entrar ou criar conta
          </button>
        </section>
      </main>
    );
  }

  const myOrders = useMemo(() => {
    return (orders || []).filter(o =>
      (currentUser.email && o.customer_email?.toLowerCase() === currentUser.email?.toLowerCase()) ||
      (currentUser.id && o.customer_id === currentUser.id)
    );
  }, [orders, currentUser]);

  const myShipments = useMemo(() => {
    const orderIds = new Set(myOrders.map(o => o.id));
    return (shipments || []).filter(s =>
      (s.order_id && orderIds.has(s.order_id)) ||
      (currentUser.id && s.customer_id === currentUser.id)
    );
  }, [shipments, myOrders, currentUser]);

  const myRecipients = useMemo(() => {
    return (recipients || []).filter(r => !r.owner_user_id || r.owner_user_id === currentUser.id);
  }, [recipients, currentUser]);

  const totalSpent = useMemo(() => {
    return myOrders
      .filter(o => (o.status || '').toLowerCase() !== 'cancelado')
      .reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);
  }, [myOrders]);

  const handleCopyTracking = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const renderStatusBadge = (status) => {
    const key = (status || '').toLowerCase();
    const meta = STATUS_META[key] || { bg: '#F1F5F9', color: '#475569', border: '#CBD5E1', label: status || 'Pendente' };
    return (
      <span
        style={{
          backgroundColor: meta.bg,
          color: meta.color,
          border: `1px solid ${meta.border}`,
          fontSize: '11px',
          fontWeight: '600',
          padding: '3px 8px',
          borderRadius: '6px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px'
        }}
      >
        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: meta.color }} />
        {meta.label}
      </span>
    );
  };

  const renderModalityBadge = (mode) => {
    const meta = MODALITY_META[mode] || MODALITY_META.expresso;
    return (
      <span style={{ backgroundColor: meta.bg, color: meta.color, fontSize: '11px', fontWeight: '600', padding: '3px 8px', borderRadius: '6px' }}>
        {meta.label}
      </span>
    );
  };

  const tabs = [
    { id: 'pedidos', label: 'Pedidos', count: myOrders.length, icon: ShoppingBag },
    { id: 'remessas', label: 'Entregas e rastreio', count: myShipments.length, icon: Truck },
    { id: 'clientes', label: 'Endereços salvos', count: myRecipients.length, icon: Users }
  ];

  return (
    <main style={{ minHeight: '85vh', backgroundColor: 'var(--snack-cream)', padding: '32px 20px 64px' }}>
      <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>

        {/* Cabeçalho da conta */}
        <header style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '12px',
          padding: '24px',
          border: '1px solid var(--snack-border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px'
        }}>
          <div>
            <p style={{ margin: '0 0 4px', fontSize: '12px', fontWeight: '600', color: 'var(--snack-muted)', letterSpacing: '0.4px' }}>
              Minha conta
            </p>
            <h1 style={{ margin: 0, fontSize: '24px', fontFamily: 'var(--font-display)', color: 'var(--snack-green-dark)', fontWeight: '700' }}>
              {currentUser.name}
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--snack-muted)' }}>
              {currentUser.email}{currentUser.phone ? ` · ${currentUser.phone}` : ''}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {isStaff && (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                style={{
                  backgroundColor: 'var(--snack-green-dark)',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '9px 14px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Shield size={14} /> Painel admin
              </button>
            )}

            <button
              type="button"
              onClick={() => { logout(); navigate('/'); }}
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid var(--snack-border)',
                padding: '9px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                color: 'var(--snack-text)'
              }}
            >
              <LogOut size={14} /> Sair
            </button>
          </div>
        </header>

        {/* Resumo rápido */}
        <section aria-label="Resumo da conta" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <div style={{ backgroundColor: '#FFFFFF', border: '1px solid var(--snack-border)', borderRadius: '10px', padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--snack-muted)', fontWeight: '600' }}>Pedidos realizados</div>
            <div style={{ fontSize: '22px', fontWeight: '700', color: 'var(--snack-green-dark)', marginTop: '4px' }}>{myOrders.length}</div>
          </div>
          <div style={{ backgroundColor: '#FFFFFF', border: '1px solid var(--snack-border)', borderRadius: '10px', padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--snack-muted)', fontWeight: '600' }}>Total comprado</div>
            <div style={{ fontSize: '22px', fontWeight: '700', color: 'var(--snack-green-dark)', marginTop: '4px' }}>{formatCurrency(totalSpent)}</div>
          </div>
          <div style={{ backgroundColor: '#FFFFFF', border: '1px solid var(--snack-border)', borderRadius: '10px', padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--snack-muted)', fontWeight: '600' }}>Entregas registradas</div>
            <div style={{ fontSize: '22px', fontWeight: '700', color: 'var(--snack-green-dark)', marginTop: '4px' }}>{myShipments.length}</div>
          </div>
        </section>

        {/* Navegação por abas */}
        <div role="tablist" aria-label="Seções da conta" style={{ display: 'flex', gap: '4px', borderBottom: '1px solid var(--snack-border)', overflowX: 'auto' }}>
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '10px 16px',
                  border: 'none',
                  borderBottom: isActive ? '2px solid var(--snack-green-dark)' : '2px solid transparent',
                  backgroundColor: 'transparent',
                  color: isActive ? 'var(--snack-green-dark)' : 'var(--snack-muted)',
                  fontWeight: isActive ? '700' : '600',
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  marginBottom: '-1px'
                }}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
                <span style={{
                  fontSize: '11px',
                  padding: '1px 6px',
                  borderRadius: '999px',
                  backgroundColor: isActive ? 'rgba(41,69,31,0.1)' : 'rgba(100,116,139,0.1)',
                  color: isActive ? 'var(--snack-green-dark)' : 'var(--snack-muted)'
                }}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* ABA 1: PEDIDOS */}
        {activeTab === 'pedidos' && (
          <section role="tabpanel" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', padding: '24px', border: '1px solid var(--snack-border)' }}>
            <h2 style={{ margin: '0 0 16px', fontSize: '16px', fontWeight: '700', color: 'var(--snack-green-dark)' }}>
              Histórico de pedidos
            </h2>

            {myOrders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--snack-muted)' }}>
                <p style={{ margin: '0 0 16px', fontSize: '14px' }}>Você ainda não tem pedidos nesta conta.</p>
                <Link
                  to="/mini-perfumes-25ml/"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: 'var(--snack-green-dark)',
                    color: '#FFFFFF',
                    padding: '10px 18px',
                    borderRadius: '8px',
                    textDecoration: 'none',
                    fontSize: '13px',
                    fontWeight: '600'
                  }}
                >
                  Ver catálogo <ArrowRight size={14} />
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {myOrders.map(order => (
                  <article
                    key={order.id}
                    style={{
                      border: '1px solid var(--snack-border)',
                      borderRadius: '10px',
                      padding: '18px',
                      backgroundColor: '#FCFBF8'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
                      <div>
                        <div style={{ fontSize: '11px', color: 'var(--snack-muted)' }}>Pedido</div>
                        <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--snack-green-dark)' }}>#{order.order_number}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '11px', color: 'var(--snack-muted)' }}>Data</div>
                        <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--snack-text)' }}>
                          {new Date(order.created_at).toLocaleDateString('pt-BR')}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '11px', color: 'var(--snack-muted)' }}>Total</div>
                        <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--snack-green-dark)' }}>
                          {formatCurrency(order.total_amount)}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        {order.fulfillment_mode === 'multi_recipient' && (
                          <span style={{ backgroundColor: '#FEF9C3', color: '#854D0E', fontSize: '11px', fontWeight: '600', padding: '3px 8px', borderRadius: '6px' }}>
                            {order.recipient_count || 2} destinos
                          </span>
                        )}
                        {renderStatusBadge(order.status)}
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid var(--snack-border)', paddingTop: '12px' }}>
                      {(order.items || order.items_json || []).map((item, idx) => (
                        <div key={idx} style={{ fontSize: '13px', color: 'var(--snack-text)', display: 'flex', justifyContent: 'space-between', padding: '3px 0', gap: '12px' }}>
                          <span style={{ color: 'var(--snack-muted)' }}>
                            {item.quantity}x {item.name}
                          </span>
                          <span style={{ fontWeight: '600', whiteSpace: 'nowrap' }}>
                            {formatCurrency((parseFloat(item.price) || 0) * (parseInt(item.quantity, 10) || 1))}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      {order.neutral_packing && (
                        <span style={{ fontSize: '12px', color: '#166534', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <Box size={14} /> Embalagem neutra
                        </span>
                      )}

                      <a
                        href={`https://api.whatsapp.com/send?phone=553175650503&text=${encodeURIComponent(`Olá! Preciso de ajuda com o pedido #${order.order_number}.`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          backgroundColor: '#FFFFFF',
                          color: 'var(--snack-green-dark)',
                          border: '1px solid var(--snack-border)',
                          padding: '7px 12px',
                          borderRadius: '8px',
                          textDecoration: 'none',
                          fontSize: '12px',
                          fontWeight: '600',
                          marginLeft: 'auto'
                        }}
                      >
                        <MessageSquare size={14} /> Suporte no WhatsApp
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ABA 2: ENTREGAS E RASTREIO */}
        {activeTab === 'remessas' && (
          <section role="tabpanel" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', padding: '24px', border: '1px solid var(--snack-border)' }}>
            <h2 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: '700', color: 'var(--snack-green-dark)' }}>
              Entregas e rastreio
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: '13px', color: 'var(--snack-muted)' }}>
              Status e código de rastreamento de cada envio.
            </p>

            {myShipments.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--snack-muted)', fontSize: '14px' }}>
                Nenhuma entrega em andamento no momento.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {myShipments.map(s => (
                  <article key={s.id} style={{ border: '1px solid var(--snack-border)', borderRadius: '10px', padding: '16px', backgroundColor: '#FCFBF8' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--snack-text)' }}>
                            Envio {s.shipment_number}
                          </span>
                          {renderModalityBadge(s.logistics_mode)}
                          {renderStatusBadge(s.status)}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--snack-muted)', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <MapPin size={13} /> {s.recipient_name}, {s.recipient_address}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '11px', color: 'var(--snack-muted)' }}>Previsão</div>
                        <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--snack-text)' }}>
                          {s.estimated_delivery || '1 a 2 dias úteis'}
                        </div>
                      </div>
                    </div>

                    {s.tracking_code ? (
                      <div style={{
                        backgroundColor: '#F0FDF4',
                        border: '1px solid #BBF7D0',
                        borderRadius: '8px',
                        padding: '10px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                        marginTop: '10px'
                      }}>
                        <div>
                          <div style={{ fontSize: '11px', fontWeight: '600', color: '#166534' }}>Código de rastreio</div>
                          <div style={{ fontSize: '14px', fontWeight: '700', fontFamily: 'monospace', color: '#166534' }}>{s.tracking_code}</div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyTracking(s.tracking_code)}
                          style={{
                            backgroundColor: '#FFFFFF',
                            border: '1px solid #BBF7D0',
                            borderRadius: '6px',
                            padding: '6px 10px',
                            fontSize: '12px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            color: '#166534'
                          }}
                        >
                          {copiedCode === s.tracking_code ? <Check size={13} /> : <Copy size={13} />}
                          {copiedCode === s.tracking_code ? 'Copiado' : 'Copiar'}
                        </button>
                      </div>
                    ) : (
                      <div style={{
                        backgroundColor: '#F8FAFC',
                        border: '1px solid #E2E8F0',
                        borderRadius: '8px',
                        padding: '8px 12px',
                        fontSize: '12px',
                        color: 'var(--snack-muted)',
                        marginTop: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        <Clock size={14} /> Em separação. O código de rastreio aparece aqui assim que o pedido for postado.
                      </div>
                    )}

                    <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--snack-muted)' }}>
                      Itens: {(s.items_json || []).map(i => `${i.quantity}x ${i.name}`).join(', ') || 'Fragrâncias do pedido'}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ABA 3: ENDEREÇOS SALVOS */}
        {activeTab === 'clientes' && (
          <section role="tabpanel" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', padding: '24px', border: '1px solid var(--snack-border)' }}>
            <h2 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: '700', color: 'var(--snack-green-dark)' }}>
              Endereços salvos
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: '13px', color: 'var(--snack-muted)' }}>
              Destinatários cadastrados para agilizar novos envios.
            </p>

            {myRecipients.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--snack-muted)', fontSize: '14px' }}>
                Nenhum endereço salvo ainda.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
                {myRecipients.map(r => (
                  <article key={r.id} style={{
                    border: '1px solid var(--snack-border)',
                    borderRadius: '10px',
                    padding: '16px',
                    backgroundColor: '#FCFBF8',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '10px'
                  }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--snack-text)' }}>{r.name}</span>
                        <button
                          type="button"
                          aria-label={`Remover endereço de ${r.name}`}
                          onClick={() => {
                            if (window.confirm(`Remover ${r.name} dos endereços salvos?`)) {
                              deleteRecipient(r.id);
                            }
                          }}
                          style={{ background: 'none', border: 'none', color: '#B91C1C', cursor: 'pointer', padding: '4px' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {r.phone && (
                        <div style={{ fontSize: '12px', color: 'var(--snack-muted)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <Phone size={12} /> {r.phone}
                        </div>
                      )}

                      <div style={{ fontSize: '12px', color: 'var(--snack-text)', lineHeight: 1.45, display: 'flex', alignItems: 'flex-start', gap: '5px' }}>
                        <MapPin size={12} style={{ marginTop: '3px', flexShrink: 0, color: 'var(--snack-muted)' }} />
                        <span>
                          {r.street}, {r.number}{r.complement ? ` (${r.complement})` : ''}, {r.district}, {r.city}/{r.state}
                          {r.zipcode ? ` · CEP ${r.zipcode}` : ''}
                        </span>
                      </div>
                    </div>

                    <div style={{ paddingTop: '8px', borderTop: '1px solid var(--snack-border)', fontSize: '11px', color: 'var(--snack-muted)' }}>
                      Salvo em {new Date(r.created_at || Date.now()).toLocaleDateString('pt-BR')}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

      </div>
    </main>
  );
}
