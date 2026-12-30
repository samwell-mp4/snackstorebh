import React, { useState } from 'react';
import { Crown, ShoppingBag, Package, Zap, ChevronRight, ChevronLeft, Check, Sparkles, X, ArrowRight } from 'lucide-react';

export default function ResellerWelcomeTourModal({ isOpen, onClose, userName, onGoToCatalog }) {
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 4;

  if (!isOpen) return null;

  const slides = [
    {
      step: 1,
      badge: 'Conta de atacado ativa',
      badgeColor: '#92400E',
      badgeBg: '#FEF3C7',
      title: 'Bem-vindo ao portal de revenda Snack Store',
      subtitle: `${userName || 'Revendedor'}, sua conta já está liberada com tabela de atacado.`,
      icon: <Crown size={32} color="var(--snack-gold)" />,
      highlights: [
        { title: 'Tabela de atacado direta', desc: 'Compre miniaturas a partir de R$ 45,92 com preço sugerido de venda entre R$ 74,90 e R$ 99,90.' },
        { title: 'Mais de 350 fragrâncias', desc: 'Brand Collection 25ml e linha árabe (Lattafa, Armaf e Afnan) em opções femininas, masculinas e unissex.' },
        { title: 'Atendimento comercial em BH', desc: 'Suporte direto pelo WhatsApp para dúvidas de estoque e envio.' }
      ]
    },
    {
      step: 2,
      badge: 'Catálogo e pedidos',
      badgeColor: '#166534',
      badgeBg: '#DCFCE7',
      title: 'Monte seus pedidos na aba Catálogo',
      subtitle: 'Consulte preços de revenda, estoque local e adicione itens em lote.',
      icon: <ShoppingBag size={32} color="#166534" />,
      highlights: [
        { title: 'Seleção em lote', desc: 'Marque vários perfumes de uma vez e gere um pedido único.' },
        { title: 'Estoque local atualizado', desc: 'Veja quantas unidades estão disponíveis para pronta entrega em Belo Horizonte.' },
        { title: 'Filtros por marca e gênero', desc: 'Busque por nome, código SKU, marca ou faixa de margem.' }
      ]
    },
    {
      step: 3,
      badge: 'Envio direto e multi-destinos',
      badgeColor: '#1E3A1A',
      badgeBg: '#E6F0E4',
      title: 'Despache direto para seus clientes',
      subtitle: 'Se preferir não manter estoque em casa, enviamos direto ao comprador final.',
      icon: <Package size={32} color="#1E3A1A" />,
      highlights: [
        { title: 'Embalagem neutra', desc: 'Enviamos sem etiqueta da Snack Store e sem valores de atacado na embalagem.' },
        { title: 'Vários endereços no mesmo pedido', desc: 'Em pedidos a partir de 5 unidades, você pode dividir a entrega entre diferentes destinatários.' },
        { title: 'Rastreio por remessa', desc: 'Cada pacote gera seu próprio código de rastreamento para repassar ao cliente.' }
      ]
    },
    {
      step: 4,
      badge: 'Prazos e entrega',
      badgeColor: '#9A3412',
      badgeBg: '#FFEDD5',
      title: 'Escolha o prazo conforme a urgência',
      subtitle: 'Combine pronta entrega em BH com encomendas programadas de menor custo.',
      icon: <Zap size={32} color="#C2410C" />,
      highlights: [
        { title: 'Expresso BH (1 a 6 horas)', desc: 'Motoboy em Belo Horizonte e região com frete fixo de R$ 14,90.' },
        { title: 'Programado (até 7 dias úteis)', desc: 'Mais variedade de fragrâncias com custo reduzido.' },
        { title: 'Econômico (até 15 dias úteis)', desc: 'Menor custo por unidade para reposições planejadas.' }
      ]
    }
  ];

  const currentSlide = slides[currentStep - 1];

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(prev => prev + 1);
    } else {
      if (onGoToCatalog) onGoToCatalog();
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 140,
      backgroundColor: 'rgba(5, 15, 6, 0.82)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
    }}>
      <div style={{
        backgroundColor: '#ffffff', borderRadius: '24px', maxWidth: '560px', width: '100%',
        boxShadow: '0 25px 60px rgba(0,0,0,0.4), 0 0 0 1px rgba(196,161,90,0.25)',
        overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column'
      }}>
        {/* Top Header */}
        <div style={{
          backgroundColor: '#142411',
          padding: '22px 26px', color: '#ffffff', position: 'relative'
        }}>
          <button
            onClick={onClose}
            style={{
              position: 'absolute', top: '18px', right: '18px', background: 'rgba(255,255,255,0.12)',
              border: 'none', borderRadius: '50%', width: '32px', height: '32px', color: '#ffffff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              transition: 'background-color 0.2s'
            }}
            title="Pular apresentação"
          >
            <X size={16} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '56px', height: '56px', borderRadius: '16px',
              backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(196,161,90,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              {currentSlide.icon}
            </div>
            <div>
              <span style={{
                fontSize: '10px', fontWeight: '800', letterSpacing: '1.2px', textTransform: 'uppercase',
                backgroundColor: currentSlide.badgeBg, color: currentSlide.badgeColor,
                padding: '4px 8px', borderRadius: '6px', display: 'inline-block', marginBottom: '6px'
              }}>
                {currentSlide.badge}
              </span>
              <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.65)', fontWeight: '600' }}>
                Passo {currentStep} de {totalSteps}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '28px', flex: 1 }}>
          <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--snack-green-dark)', margin: '0 0 8px 0', lineHeight: '1.25' }}>
            {currentSlide.title}
          </h2>
          <p style={{ fontSize: '13px', color: '#4b5563', lineHeight: '1.5', margin: '0 0 20px 0' }}>
            {currentSlide.subtitle}
          </p>

          {/* Highlights List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
            {currentSlide.highlights.map((h, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex', gap: '12px', alignItems: 'flex-start',
                  backgroundColor: '#f9fafb', borderRadius: '12px', padding: '12px 14px',
                  border: '1px solid #f3f4f6'
                }}
              >
                <div style={{
                  width: '20px', height: '20px', borderRadius: '50%',
                  backgroundColor: 'var(--snack-green-dark)', color: '#ffffff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px'
                }}>
                  <Check size={12} strokeWidth={3} />
                </div>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: '800', color: '#111827' }}>
                    {h.title}
                  </div>
                  <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '2px', lineHeight: '1.4' }}>
                    {h.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Step Indicators */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
            {slides.map(s => (
              <div
                key={s.step}
                onClick={() => setCurrentStep(s.step)}
                style={{
                  height: '8px', width: currentStep === s.step ? '28px' : '8px',
                  borderRadius: '999px',
                  backgroundColor: currentStep === s.step ? 'var(--snack-gold)' : '#e5e7eb',
                  transition: 'all 0.3s ease', cursor: 'pointer'
                }}
              />
            ))}
          </div>

          {/* Navigation Controls */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handlePrev}
                style={{
                  padding: '12px 20px', borderRadius: '10px', border: '1px solid #d1d5db',
                  backgroundColor: '#ffffff', color: '#374151', fontSize: '12px', fontWeight: '700',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
                }}
              >
                <ChevronLeft size={16} />
                <span>Voltar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: '12px 20px', border: 'none', background: 'none',
                  color: '#9ca3af', fontSize: '12px', fontWeight: '600', cursor: 'pointer'
                }}
              >
                Pular tour
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              style={{
                flex: currentStep === 1 ? 1 : 'none',
                padding: '14px 28px', borderRadius: '12px', border: 'none',
                background: currentStep === totalSteps
                  ? 'linear-gradient(135deg, var(--snack-gold) 0%, #a67c2e 100%)'
                  : 'linear-gradient(135deg, var(--snack-green-dark) 0%, #152712 100%)',
                color: currentStep === totalSteps ? 'var(--snack-green-dark)' : '#ffffff',
                fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px', textTransform: 'uppercase',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                boxShadow: currentStep === totalSteps ? '0 6px 20px rgba(196,161,90,0.4)' : '0 4px 15px rgba(23,43,20,0.3)',
                transition: 'transform 0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              {currentStep === totalSteps ? (
                <>
                  <span>Ir para o Catálogo e Comprar 🚀</span>
                  <ArrowRight size={16} />
                </>
              ) : (
                <>
                  <span>Próximo Passo</span>
                  <ChevronRight size={16} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
