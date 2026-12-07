import React, { useState, useEffect, useRef } from 'react';
import ScrollCarousel from '../components/ScrollCarousel';
import { ArrowRight, ShoppingBag, AtSign, Star, Heart, Truck, ShieldCheck, CreditCard, MessageCircle, Sparkles, Check, ChevronRight, HelpCircle } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { SeoHead } from '../components/SeoHead';
import PerfumeScrollytelling from '../components/scrollytelling/PerfumeScrollytelling';
import { useAuth } from '../context/AuthContext';

export default function Home({ perfumes, addToCart }) {
  const navigate = useNavigate();
  const { isReseller } = useAuth();
  const [recentBuyer, setRecentBuyer] = useState(null);
  const [activeCollection, setActiveCollection] = useState('todos');
  const [activeBrand, setActiveBrand] = useState(null);
  // Persisted Wishlist in localStorage
  const [favoriteCodes, setFavoriteCodes] = useState(() => {
    try {
      const saved = localStorage.getItem('snack_store_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const toggleFavorite = (code, e) => {
    e.stopPropagation();
    setFavoriteCodes(prev => {
      const updated = prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code];
      try {
        localStorage.setItem('snack_store_favorites', JSON.stringify(updated));
      } catch (err) {}
      return updated;
    });
  };

  const names = ['Ana Silva', 'Marcos Souza', 'Mariana Costa', 'Gabriel Santos', 'Juliana Rezende', 'Thiago Moreira'];
  const cities = ['Savassi, BH', 'Lourdes, BH', 'Buritis, BH', 'Belvedere, BH', 'Sion, BH', 'Pampulha, BH'];
  const perfumesList = (perfumes || []).map(p => p.name);

  useEffect(() => {
    const interval = setInterval(() => {
      const randomName = names[Math.floor(Math.random() * names.length)];
      const randomCity = cities[Math.floor(Math.random() * cities.length)];
      const randomPerfume = perfumesList[Math.floor(Math.random() * perfumesList.length)];
      setRecentBuyer({ name: randomName, city: randomCity, product: randomPerfume });

      setTimeout(() => setRecentBuyer(null), 5000);
    }, 20000);
    return () => clearInterval(interval);
  }, []);

  const isBrand = p => p.categorySlugs && p.categorySlugs.includes('brand-collection');
  const isArabic = p => p.categorySlugs && (p.categorySlugs.includes('arabic-collection') || p.categorySlugs.includes('perfumes-arabes'));
  const isColecaoNova = p => (p.categorySlugs && p.categorySlugs.includes('colecao-nova')) || (p.tags && p.tags.includes('Coleção Nova'));

  const brandPerfumes = (perfumes || []).filter(isBrand);
  const arabicPerfumes = (perfumes || []).filter(isArabic);
  const allBrands = [...new Set(brandPerfumes.map(p => p.brand))].sort((a, b) => a.localeCompare(b));

  // Listas dedicadas sem repetição na Home: Masculinos e Femininos
  const masculineGrid = (perfumes || []).filter(p => p.gender === 'Masculino').slice(0, 8);
  const feminineGrid = (perfumes || []).filter(p => p.gender === 'Feminino').slice(0, 8);
  const shownInGenderGrids = new Set([...masculineGrid.map(p => p.code), ...feminineGrid.map(p => p.code)]);
  const remainingCatalog = (perfumes || []).filter(p => !shownInGenderGrids.has(p.code));

  const selectCollection = (c) => {
    setActiveCollection(c);
    if (c === 'arabic' || c === 'colecao-nova') setActiveBrand(null);
  };

  const visiblePerfumes = (activeCollection === 'todos' && !activeBrand ? remainingCatalog : (perfumes || [])).filter(p => {
    if (activeCollection === 'colecao-nova' && !isColecaoNova(p)) return false;
    if (activeCollection === 'brand' && !isBrand(p)) return false;
    if (activeCollection === 'arabic' && !isArabic(p)) return false;
    if (activeBrand && p.brand !== activeBrand) return false;
    return true;
  });

  const brandCountMap = {};
  brandPerfumes.forEach(p => { brandCountMap[p.brand] = (brandCountMap[p.brand] || 0) + 1; });
  const brandOptions = Object.entries(brandCountMap).sort((a, b) => b[1] - a[1]);

  const brandRowRef = useRef(null);
  const scrollBrands = (offset) => {
    if (brandRowRef.current) brandRowRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const vitrineRef = useRef(null);
  const scrollVitrine = (offset) => {
    if (vitrineRef.current) vitrineRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const getWhatsAppOrderUrl = (perfume) => {
    const text = `Olá! Gostaria de pedir o perfume ${perfume.name} (cód. ${perfume.code || ''}) que vi na Snack Store BH.`;
    return `https://wa.me/5531983058862?text=${encodeURIComponent(text)}`;
  };

  const renderProductCard = (perfume, isFeatured = false) => {
    const isOut = (perfume.stock !== undefined && perfume.stock <= 0) || perfume.is_active === false;
    const retailVal = parseFloat(perfume.price) || 79.90;
    const wholesaleVal = perfume.wholesale_price !== undefined ? parseFloat(perfume.wholesale_price) : Math.round((retailVal * 0.72) * 10) / 10;
    const activePrice = isReseller ? wholesaleVal : retailVal;
    const priceFormatted = activePrice.toFixed(2).replace('.', ',');
    const retailFormatted = retailVal.toFixed(2).replace('.', ',');
    const isFav = favoriteCodes.includes(perfume.code);
    const isAutoral = perfume.tags?.includes('Coleção Nova') || (perfume.image && perfume.image.includes('colecao-nova'));
    const installmentVal = (activePrice / 3).toFixed(2).replace('.', ',');

    return (
      <div
        key={`card-${perfume.code}`}
        className="product-card"
        onClick={() => navigate(`/produto/${perfume.slug}`)}
        style={{
          position: 'relative',
          backgroundColor: '#ffffff',
          border: '1px solid rgba(41, 69, 31, 0.12)',
          borderRadius: '20px',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 4px 18px rgba(23, 43, 20, 0.05)',
          cursor: 'pointer',
          height: '100%',
          boxSizing: 'border-box',
          opacity: isOut ? 0.85 : 1,
          transition: 'transform 0.3s ease, box-shadow 0.3s ease'
        }}
      >
        <div
          className="product-card-image-container"
          style={{
            position: 'relative',
            width: '100%',
            height: '275px',
            background: 'radial-gradient(circle at 50% 35%, #ffffff 0%, #f6f3ed 100%)',
            borderRadius: '14px',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '12px 10px 16px 10px',
            boxSizing: 'border-box'
          }}
        >
          <img
            src={perfume.image}
            alt={perfume.name}
            loading="lazy"
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/perfumes/200.webp'; }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              objectPosition: 'center bottom',
              filter: isOut ? 'grayscale(35%)' : 'none',
              display: 'block'
            }}
          />

          {isFeatured ? (
            <span
              className="product-card-badge"
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                zIndex: 5,
                fontSize: '10px',
                fontWeight: '700',
                textTransform: 'uppercase',
                letterSpacing: '0.8px',
                padding: '4px 10px',
                borderRadius: '999px',
                background: 'rgba(23, 43, 20, 0.9)',
                color: '#f5f1e8',
                border: '1px solid rgba(196, 161, 90, 0.35)'
              }}
            >
              Top Vendas
            </span>
          ) : (
            <span
              className="product-card-badge"
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                zIndex: 5,
                fontSize: '10px',
                fontWeight: '700',
                textTransform: 'uppercase',
                letterSpacing: '0.8px',
                padding: '4px 10px',
                borderRadius: '999px',
                background: 'rgba(23, 43, 20, 0.9)',
                color: '#f5f1e8',
                border: '1px solid rgba(196, 161, 90, 0.35)'
              }}
            >
              {perfume.gender || '25ml'}
            </span>
          )}

          {isOut && (
            <span style={{ position: 'absolute', top: '12px', right: '54px', backgroundColor: '#ef4444', color: '#fff', fontSize: '9px', fontWeight: '800', padding: '3px 8px', borderRadius: '4px', textTransform: 'uppercase', letterSpacing: '0.5px', zIndex: 6 }}>
              Esgotado
            </span>
          )}

          <span
            className="product-card-volume-pill"
            style={{
              position: 'absolute',
              bottom: '10px',
              left: '10px',
              zIndex: 5,
              fontSize: '9px',
              fontWeight: '700',
              letterSpacing: '0.5px',
              padding: '3px 8px',
              borderRadius: '6px',
              background: 'rgba(255, 255, 255, 0.94)',
              color: '#172b14',
              border: '1px solid rgba(41, 69, 31, 0.12)',
              boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
            }}
          >
            25ml • Pronta Entrega
          </span>

          {/* BOTÃO DE FAVORITOS COM CSS COMPLETO E FEEDBACK VISUAL */}
          <button
            className={`product-card-fav-btn ${isFav ? 'active' : ''}`}
            onClick={(e) => toggleFavorite(perfume.code, e)}
            aria-label={isFav ? "Remover dos favoritos" : "Salvar nos favoritos"}
            title={isFav ? "Salvo nos favoritos" : "Favoritar este perfume"}
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              backgroundColor: isFav ? '#FFF1F2' : 'rgba(255, 255, 255, 0.95)',
              border: isFav ? '1.5px solid #E11D48' : '1px solid rgba(0, 0, 0, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 10,
              boxShadow: isFav ? '0 4px 14px rgba(225, 29, 72, 0.35)' : '0 4px 12px rgba(0, 0, 0, 0.08)',
              transition: 'all 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
              padding: 0
            }}
          >
            <Heart
              size={18}
              fill={isFav ? '#E11D48' : 'none'}
              stroke={isFav ? '#E11D48' : '#4B5563'}
              strokeWidth={isFav ? 0 : 2}
            />
          </button>
        </div>

        <div style={{ padding: '12px 2px 0 2px', display: 'flex', flexDirection: 'column', flex: 1 }}>
          <span style={{ fontSize: '10px', color: 'var(--snack-gold)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '1.2px', marginBottom: '4px' }}>
            {perfume.brand || 'Brand Collection'}
          </span>
          <h3 style={{ fontSize: '13.5px', fontWeight: '700', color: 'var(--snack-green-dark)', lineHeight: '1.35', margin: '0 0 6px 0', minHeight: '38px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {perfume.name}
          </h3>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: 'var(--snack-muted)', marginBottom: '8px' }}>
            <span>{perfume.gender} • Miniatura 25ml</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#f59e0b', fontSize: '11px', fontWeight: '600' }}>
              <Star size={11} fill="#f59e0b" stroke="#f59e0b" />
              <span>4.9</span>
            </div>
          </div>

          <div style={{ marginTop: 'auto', marginBottom: '12px', paddingTop: '8px', borderTop: '1px solid rgba(41, 69, 31, 0.08)' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
              {isReseller ? (
                <>
                  <span style={{ fontSize: '11px', color: 'var(--snack-muted)', textDecoration: 'line-through' }}>R$ {retailFormatted}</span>
                  <span style={{ fontSize: '17px', fontWeight: '800', color: '#7c3aed' }}>R$ {priceFormatted}</span>
                  <span style={{ fontSize: '8px', fontWeight: '800', backgroundColor: '#f3e8ff', color: '#6b21a8', padding: '2px 5px', borderRadius: '4px', textTransform: 'uppercase' }}>Atacado</span>
                </>
              ) : (
                <>
                  <span style={{ fontSize: '11px', color: 'var(--snack-muted)', textDecoration: 'line-through' }}>R$ 119,90</span>
                  <span style={{ fontSize: '17px', fontWeight: '800', color: isOut ? '#9ca3af' : 'var(--snack-green-dark)' }}>R$ {priceFormatted}</span>
                </>
              )}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--snack-muted)', marginTop: '2px' }}>
              3x de R$ {installmentVal} sem juros
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '8px', alignItems: 'center' }}>
            <button
              className="product-card-buy-btn"
              onClick={(e) => {
                e.stopPropagation();
                if (!isOut) addToCart({ ...perfume, price: activePrice });
              }}
              disabled={isOut}
              style={{
                width: '100%',
                backgroundColor: isOut ? '#e5e7eb' : 'var(--snack-green-dark)',
                color: isOut ? '#9ca3af' : 'var(--snack-cream)',
                border: 'none',
                padding: '10px 14px',
                borderRadius: '999px',
                cursor: isOut ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                fontSize: '11px',
                fontWeight: '700',
                textTransform: 'uppercase',
                letterSpacing: '0.8px',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => { if (!isOut) e.currentTarget.style.backgroundColor = 'var(--snack-green)'; }}
              onMouseLeave={(e) => { if (!isOut) e.currentTarget.style.backgroundColor = 'var(--snack-green-dark)'; }}
            >
              <ShoppingBag size={14} /> {isOut ? 'Esgotado' : 'Comprar'}
            </button>

            <a
              href={getWhatsAppOrderUrl(perfume)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="product-card-whatsapp-btn"
              title="Pedir direto no WhatsApp"
              aria-label="Pedir direto no WhatsApp"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                backgroundColor: '#25D366',
                color: '#ffffff',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
                transition: 'all 0.2s ease',
                boxShadow: '0 2px 8px rgba(37, 211, 102, 0.35)',
                textDecoration: 'none'
              }}
            >
              <MessageCircle size={18} />
            </a>
          </div>
        </div>
      </div>
    );
  };

  const brandPill = (active) => ({
    backgroundColor: active ? 'var(--snack-green-dark)' : 'transparent',
    color: active ? 'var(--snack-cream)' : 'var(--snack-text)',
    border: '1px solid var(--snack-border)', padding: '8px 16px', fontSize: '11px',
    fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer', borderRadius: '99px', whiteSpace: 'nowrap',
    transition: 'all 0.2s'
  });

  const paginationBtn = {
    backgroundColor: 'var(--snack-paper)', color: 'var(--snack-text)', border: '1px solid var(--snack-border)',
    padding: '10px 16px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer',
    borderRadius: '999px', textTransform: 'uppercase', letterSpacing: '1px', transition: 'all 0.2s'
  };

  return (
    <>
      <SeoHead
        title="Mini Perfumes Importados 25ml | Miniaturas de Perfumes - Snack Store BH"
        description="Compre mini perfumes importados de 25ml, femininos e masculinos, com diversas fragrâncias. Miniaturas de perfumes em BH e envio para todo o Brasil."
        url="/"
        videoUrl="/assets/campaign/hero-video.mp4"
        videoTitle="Review de Miniaturas de Perfumes Importados - Snack Store BH"
        videoDescription="Descubra a praticidade e a fixação incrível das miniaturas de perfumes importados de 25ml. Compre na Snack Store BH com frete grátis."
        videoThumbnail="/scrollytelling/desktop/01.webp"
        videoUploadDate="2026-08-18T10:00:00-03:00"
      />

      {recentBuyer && (
        <div style={{
          position: 'fixed', bottom: '20px', left: '20px', zIndex: 999,
          backgroundColor: 'var(--snack-paper)', border: '1px solid var(--snack-border)',
          borderRadius: '12px', padding: '16px', maxWidth: '320px',
          boxShadow: 'var(--box-shadow-premium)', borderLeft: '4px solid var(--snack-gold)'
        }}>
          <p style={{ fontSize: '9px', color: 'var(--snack-gold)', margin: 0, textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '700' }}>Pedido Recente</p>
          <p style={{ fontSize: '14px', fontWeight: 'bold', margin: '4px 0', color: 'var(--snack-green-dark)' }}>{recentBuyer.name} ({recentBuyer.city})</p>
          <p style={{ fontSize: '12px', color: 'var(--snack-muted)', margin: 0 }}>Comprou 1x {recentBuyer.product}</p>
        </div>
      )}

      {/* 2. HERO SECTOR */}
      <section style={{
        position: 'relative',
        height: '85vh',
        minHeight: '580px',
        backgroundColor: 'var(--snack-cream)',
        display: 'flex',
        alignItems: 'center',
        overflow: 'hidden',
        borderBottom: '1px solid var(--snack-border)'
      }}>
        {/* Video Background Wrapper */}
        <div style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 1,
          backgroundColor: 'var(--snack-green-dark)',
          overflow: 'hidden'
        }}>
          {/* Native HTML5 Video Background Frame for seamless looping */}
          <div style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            pointerEvents: 'none'
          }}>
            <video
              src="/assets/campaign/hero-video.mp4"
              autoPlay
              muted
              loop
              playsInline
              style={{
                width: '100%',
                height: '100%',
                opacity: 0.65,
                pointerEvents: 'none',
                objectFit: 'cover',
                maxWidth: 'calc(85vh * 9 / 16)', // Maintain 9:16 ratio on desktop relative to container height
                minWidth: '280px',
                aspectRatio: '9/16'
              }}
            />
          </div>

          {/* Gradient overlay to ensure text contrast */}
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(to right, rgba(23, 43, 20, 0.98) 0%, rgba(23, 43, 20, 0.8) 50%, rgba(23, 43, 20, 0.5) 100%)'
          }}></div>
        </div>

        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px', zIndex: 10, width: '100%', textAlign: 'left' }}>
          <div style={{ maxWidth: '650px', color: 'var(--snack-paper)' }}>

            {/* SEO Semantics: Keep H1 structure but integrate with premium UI */}
            <h1 className="editorial-eyebrow" style={{ color: 'var(--snack-gold)', marginBottom: '8px' }}>
              Mini Perfumes Importados 25ml
            </h1>

            <p style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(36px, 5vw, 68px)',
              lineHeight: '0.9',
              fontWeight: '700',
              margin: '0 0 20px 0',
              letterSpacing: '-0.02em',
              textTransform: 'uppercase'
            }}>
              PEQUENOS FRASCOS.<br />
              <span style={{ fontStyle: 'italic', fontWeight: '400', color: 'var(--snack-gold)', textTransform: 'none' }}>Grandes Histórias.</span>
            </p>

            <p style={{ color: 'rgba(250, 248, 242, 0.85)', fontSize: 'clamp(14px, 2.5vw, 18px)', margin: '0 auto 28px 0', lineHeight: '1.5', fontWeight: '300' }}>
              Fragrâncias que você ama em um tamanho feito para acompanhar sua rotina. Práticos, luxuosos e com excelente fixação.
            </p>

            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              backgroundColor: 'rgba(255,255,255,0.08)',
              backdropFilter: 'blur(8px)',
              padding: '6px 16px',
              borderRadius: '99px',
              fontSize: '13px',
              color: 'var(--snack-gold)',
              border: '1px solid rgba(196, 161, 90, 0.3)',
              marginBottom: '32px',
              fontWeight: '500'
            }}>
              Miniaturas 25ml • Diversas fragrâncias • Apenas R$ 79,90
            </div>

            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                onClick={() => scrollToSection('vitrine')}
                style={{
                  backgroundColor: 'var(--snack-gold)',
                  color: 'var(--snack-green-dark)',
                  border: 'none',
                  padding: '16px 36px',
                  fontWeight: 'bold',
                  letterSpacing: '1px',
                  fontSize: '12px',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                  borderRadius: '999px',
                  boxShadow: '0 4px 15px rgba(196,161,90,0.3)',
                  transition: 'background-color 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-gold-hover)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-gold)'}
              >
                Ver Miniaturas →
              </button>

              <button
                onClick={() => navigate('/perfumes-arabes/')}
                style={{
                  backgroundColor: 'transparent',
                  color: '#ffffff',
                  border: '1px solid rgba(255,255,255,0.4)',
                  padding: '15px 32px',
                  fontWeight: 'bold',
                  letterSpacing: '1px',
                  fontSize: '12px',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                  borderRadius: '999px',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.borderColor = '#ffffff'; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.4)'; }}
              >
                Conhecer a Arabic Collection
              </button>
            </div>

            {/* Badges line under CTAs */}
            <div style={{ display: 'flex', gap: '20px', marginTop: '36px', fontSize: '11px', color: 'rgba(250, 248, 242, 0.65)', fontWeight: '600', letterSpacing: '0.5px' }}>
              <span>✓ 25ml Original Size</span>
              <span>✓ Envio para todo o Brasil</span>
              <span>✓ Entrega rápida em BH</span>
            </div>

          </div>
        </div>
      </section>

      {/* 3. BRANDS ROW SECTION */}
      <section style={{ borderBottom: '1px solid var(--snack-border)', backgroundColor: 'var(--snack-paper)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '16px 24px 0 24px', textAlign: 'center' }}>
          <span style={{ fontSize: '10px', fontWeight: 'bold', letterSpacing: '1.5px', color: 'var(--snack-muted)', textTransform: 'uppercase' }}>
            Fragrâncias inspiradas nos grandes ícones da perfumaria
          </span>
        </div>
        <div className="brands-marquee-container">
          <div className="brands-marquee-inner">
            {/* Double the list to support infinite loop marquee scrolling */}
            {['DIOR', 'CHANEL', 'CAROLINA HERRERA', 'LANCÔME', 'VERSACE', 'ARMANI', 'PACO RABANNE', 'YSL', 'BVLGARI', 'DIOR', 'CHANEL', 'CAROLINA HERRERA', 'LANCÔME', 'VERSACE', 'ARMANI', 'PACO RABANNE', 'YSL', 'BVLGARI'].map((brand, i) => (
              <span key={`${brand}-${i}`} className="brands-marquee-item">{brand}</span>
            ))}
          </div>
        </div>
      </section>

      {/* 4. POR QUE 25ML SECTION */}
      <section style={{ padding: '80px 24px', backgroundColor: 'var(--snack-paper)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div className="details-grid" style={{ alignItems: 'center' }}>

            {/* Image Column */}
            <div style={{ position: 'relative', borderRadius: '24px', overflow: 'hidden', height: '480px', border: '1px solid var(--snack-border)' }}>
              <img
                src="/assets/campaign/revised_IMG_3268.webp"
                alt="Mini perfume de 25ml ao lado de uma bolsa Snack Store"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            {/* Text details column */}
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <span className="editorial-eyebrow">Por que 25ml?</span>
              <h2 className="editorial-title" style={{ fontSize: 'clamp(32px, 4vw, 48px)', marginBottom: '32px' }}>
                O PERFUME QUE CABE<br />
                <span className="italic">na sua rotina.</span>
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', marginBottom: '36px' }}>
                {[
                  { title: 'Cabe na Bolsa', text: 'Leve sua fragrância favorita para onde quiser sem ocupar espaço ou pesar.' },
                  { title: 'Mais Variedade', text: 'Tenha diferentes aromas para diferentes momentos: mude o perfume conforme o dia, a noite ou seu humor.' },
                  { title: 'Perfeito para Presentear', text: 'Um frasco elegante, útil e cheio de personalidade que agrada a qualquer estilo.' }
                ].map((b, i) => (
                  <div key={i} style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                    <div style={{
                      width: '28px', height: '28px', borderRadius: '50%', backgroundColor: 'var(--snack-green)',
                      display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '12px', fontWeight: 'bold', flexShrink: 0, marginTop: '2px'
                    }}>
                      {i + 1}
                    </div>
                    <div>
                      <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--snack-green-dark)', marginBottom: '4px' }}>{b.title}</h3>
                      <p style={{ fontSize: '13px', color: 'var(--snack-muted)', lineHeight: '1.5' }}>{b.text}</p>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={() => scrollToSection('vitrine')}
                style={{
                  alignSelf: 'flex-start',
                  backgroundColor: 'var(--snack-green)',
                  color: 'var(--snack-cream)',
                  border: 'none',
                  padding: '14px 32px',
                  borderRadius: '999px',
                  fontWeight: 'bold',
                  fontSize: '12px',
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-green-dark)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-green)'}
              >
                Encontre a sua <ArrowRight size={14} />
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* 4b. BLOC DE ESCALA ("Pequeno no tamanho. Gigante na experiência.") */}
      <section style={{ padding: '80px 24px', backgroundColor: 'var(--snack-cream)', borderTop: '1px solid var(--snack-border)', borderBottom: '1px solid var(--snack-border)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div className="details-grid" style={{ alignItems: 'center', gridTemplateColumns: '1fr 1.3fr' }}>

            {/* Text details column */}
            <div>
              <span className="editorial-eyebrow">Equilíbrio Perfeito</span>
              <h2 className="editorial-title" style={{ fontSize: 'clamp(32px, 4vw, 44px)', marginBottom: '20px' }}>
                PEQUENO NO TAMANHO.<br />
                <span className="italic">Gigante na experiência.</span>
              </h2>

              <p style={{ fontSize: '14px', color: 'var(--snack-muted)', lineHeight: '1.6', marginBottom: '32px', maxWidth: '480px' }}>
                25ml é o equilíbrio entre praticidade e experiência: compacto para levar com você e perfeito para variar suas fragrâncias favoritas do dia a dia.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                {[
                  { title: '25ML', text: 'Volume ideal de alta fixação' },
                  { title: 'COMPACTO', text: 'Não pesa na nécessaire' },
                  { title: 'FÁCIL DE LEVAR', text: 'Permitido em bagagem de mão' },
                  { title: 'IDEAL PARA VARIAR', text: 'Preço acessível para coleções' }
                ].map((ind, i) => (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderLeft: '2px solid var(--snack-gold)', paddingLeft: '14px' }}>
                    <span style={{ fontSize: '14px', fontWeight: '900', color: 'var(--snack-green-dark)', letterSpacing: '0.5px' }}>{ind.title}</span>
                    <span style={{ fontSize: '11px', color: 'var(--snack-muted)' }}>{ind.text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Image Column showing hand scale (Now Video) */}
            <div style={{ position: 'relative', borderRadius: '24px', overflow: 'hidden', height: '420px', border: '1px solid var(--snack-border)' }}>
              <video
                src="/assets/campaign/why-25ml-video.mp4"
                autoPlay
                muted
                loop
                playsInline
                style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.01)' }}
              />
            </div>

          </div>
        </div>
      </section>

      {/* 5. CATEGORIAS VISUAIS SECTION */}
      <section style={{ padding: '80px 24px', backgroundColor: 'var(--snack-paper)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

          <div style={{ textAlign: 'center', marginBottom: '40px' }}>
            <span className="editorial-eyebrow">Explore as Coleções</span>
            <h2 className="editorial-title" style={{ fontSize: 'clamp(32px, 3.5vw, 44px)' }}>
              CATEGORIAS <span className="italic">Editoriais</span>
            </h2>
          </div>

          <div className="editorial-mosaic">

            {/* CARD GRANDE: FEMININOS */}
            <div className="mosaic-card" style={{ gridRow: 'span 2' }} onClick={() => navigate('/perfumes-femininos/')}>
              <div className="mosaic-card-bg">
                <img src="/assets/campaign/revised_IMG_3243.webp" alt="Coleção Feminina" />
              </div>
              <div className="mosaic-card-overlay"></div>
              <div className="mosaic-card-content">
                <span style={{ fontSize: '9px', fontWeight: 'bold', letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--snack-gold)' }}>Coleção Exclusiva</span>
                <h3 className="mosaic-card-title">FEMININOS</h3>
                <p className="mosaic-card-desc">Florais, doces, elegantes e marcantes em frascos de luxo.</p>
                <span className="mosaic-card-cta">Explorar →</span>
              </div>
            </div>

            {/* CARD 2: MASCULINOS */}
            <div className="mosaic-card" onClick={() => navigate('/perfumes-masculinos/')}>
              <div className="mosaic-card-bg">
                <img src="/assets/campaign/revised_IMG_3248.webp" alt="Coleção Masculina" />
              </div>
              <div className="mosaic-card-overlay"></div>
              <div className="mosaic-card-content">
                <h3 className="mosaic-card-title" style={{ fontSize: '20px' }}>MASCULINOS</h3>
                <p className="mosaic-card-desc" style={{ fontSize: '11px', marginBottom: '8px' }}>Frescos, amadeirados e intensos.</p>
                <span className="mosaic-card-cta" style={{ fontSize: '10px' }}>Explorar →</span>
              </div>
            </div>

            {/* CARD 3: BRAND COLLECTION */}
            <div className="mosaic-card" onClick={() => navigate('/brand-collection/')}>
              <div className="mosaic-card-bg">
                <img src="/assets/campaign/revised_IMG_3252.webp" alt="Brand Collection" />
              </div>
              <div className="mosaic-card-overlay"></div>
              <div className="mosaic-card-content">
                <h3 className="mosaic-card-title" style={{ fontSize: '20px' }}>BRAND COLLECTION</h3>
                <p className="mosaic-card-desc" style={{ fontSize: '11px', marginBottom: '8px' }}>Grandes ícones da perfumaria em 25ml.</p>
                <span className="mosaic-card-cta" style={{ fontSize: '10px' }}>Explorar →</span>
              </div>
            </div>

          </div>

          {/* CARD VISUALMENTE DIFERENTE: ARABIC COLLECTION */}
          <div
            className="mosaic-card mosaic-card-arabic"
            onClick={() => navigate('/perfumes-arabes/')}
            style={{
              marginTop: '24px',
              height: '180px',
              display: 'flex',
              alignItems: 'center',
              padding: '32px',
              borderRadius: '24px',
              backgroundColor: 'var(--snack-green-dark)'
            }}
          >
            <div className="mosaic-card-bg" style={{ opacity: 0.4 }}>
              <img src="/assets/campaign/revised_IMG_3254.webp" alt="Arabic Collection Background" />
            </div>
            <div style={{ zIndex: 10, color: 'var(--snack-cream)' }}>
              <span style={{ fontSize: '9px', fontWeight: 'bold', letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--snack-gold)' }}>Campanha Premium</span>
              <h3 className="mosaic-card-title" style={{ fontSize: '28px', color: 'var(--snack-gold)' }}>ARABIC COLLECTION</h3>
              <p className="mosaic-card-desc" style={{ maxWidth: '480px', margin: '4px 0 16px 0' }}>Intensidade, personalidade, fixação excepcional e presença olfativa incomparável.</p>
              <span className="mosaic-card-cta" style={{ color: '#ffffff' }}>Descobrir Alta Perfumaria Árabe →</span>
            </div>
          </div>

        </div>
      </section>


      {/* 7. GRADE MASCULINOS SECTION */}
      <section className="home-section-pad" style={{ padding: '72px 24px', backgroundColor: 'var(--snack-paper)' }}>
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div className="home-section-header">
            <div>
              <span className="editorial-eyebrow">Para Ele • Seleção 25ml</span>
              <h2 className="editorial-title" style={{ fontSize: 'clamp(28px, 3.2vw, 40px)' }}>
                Perfumes Masculinos <span className="italic">em destaque.</span>
              </h2>
              <p className="editorial-subtitle" style={{ marginTop: '6px' }}>
                Fragrâncias amadeiradas, especiadas e marcantes com alta fixação.
              </p>
            </div>
            <Link to="/perfumes-masculinos/" className="home-view-all-btn">
              Ver todos os Masculinos →
            </Link>
          </div>

          <div className="home-product-grid">
            {masculineGrid.map(perfume => renderProductCard(perfume, false))}
          </div>
        </div>
      </section>

      {/* 8. GRADE FEMININOS SECTION */}
      <section className="home-section-pad" style={{ padding: '72px 24px', backgroundColor: 'var(--snack-cream)', borderTop: '1px solid var(--snack-border)', borderBottom: '1px solid var(--snack-border)' }}>
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div className="home-section-header">
            <div>
              <span className="editorial-eyebrow">Para Ela • Seleção 25ml</span>
              <h2 className="editorial-title" style={{ fontSize: 'clamp(28px, 3.2vw, 40px)' }}>
                Perfumes Femininos <span className="italic">mais desejados.</span>
              </h2>
              <p className="editorial-subtitle" style={{ marginTop: '6px' }}>
                Florais envolventes, doces sofisticados e ícones da perfumaria mundial.
              </p>
            </div>
            <Link to="/perfumes-femininos/" className="home-view-all-btn">
              Ver todos os Femininos →
            </Link>
          </div>

          <div className="home-product-grid">
            {feminineGrid.map(perfume => renderProductCard(perfume, false))}
          </div>
        </div>
      </section>

      {/* 9. ARABIC COLLECTION SECTION */}
      <section style={{
        position: 'relative',
        padding: '120px 24px',
        backgroundColor: 'var(--snack-green-dark)',
        color: 'var(--snack-cream)',
        overflow: 'hidden'
      }}>
        {/* Oriental backdrop overlay */}
        <div style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 1, opacity: 0.15 }}>
          <img src="/assets/campaign/revised_IMG_3254.webp" alt="Background oriental" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </div>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(23,43,20,0.9) 0%, rgba(23,43,20,0.7) 100%)', zIndex: 2 }}></div>

        <div style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center', position: 'relative', zIndex: 10 }}>
          <span className="editorial-eyebrow" style={{ color: 'var(--snack-gold)' }}>Arabic Collection</span>
          <h2 className="editorial-title" style={{ fontSize: 'clamp(32px, 5vw, 54px)', color: 'var(--snack-gold)', marginTop: '8px', marginBottom: '24px' }}>
            INTENSIDADE QUE<br />
            <span style={{ fontStyle: 'italic', fontWeight: '400', color: 'var(--snack-cream)' }}>não passa despercebida.</span>
          </h2>

          <p style={{ fontSize: '15px', color: 'rgba(245,241,232,0.8)', lineHeight: '1.7', maxWidth: '600px', margin: '0 auto 36px auto', fontWeight: '300' }}>
            Fragrâncias marcantes, envolventes e cheias de personalidade em frascos de miniaturas 25ml. Lattafa, Armaf, Afnan e o melhor do luxo oriental.
          </p>

          <button
            onClick={() => navigate('/perfumes-arabes/')}
            style={{
              backgroundColor: 'var(--snack-gold)',
              color: 'var(--snack-green-dark)',
              border: 'none',
              padding: '16px 44px',
              borderRadius: '999px',
              fontWeight: 'bold',
              fontSize: '12px',
              textTransform: 'uppercase',
              letterSpacing: '1.5px',
              cursor: 'pointer',
              boxShadow: '0 4px 15px rgba(196,161,90,0.3)',
              transition: 'background-color 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-gold-hover)'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-gold)'}
          >
            Descobrir Perfumes Árabes →
          </button>
        </div>
      </section>

      {/* 10. VITRINE (CATÁLOGO GERAL) SECTION */}
      <section id="vitrine" style={{ padding: '80px 24px', backgroundColor: 'var(--snack-paper)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid var(--snack-border)', paddingBottom: '20px', marginBottom: '32px', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <span className="editorial-eyebrow">Catálogo de Miniaturas</span>
              <h2 className="editorial-title" style={{ fontSize: '28px' }}>
                Miniaturas de Perfumes 25ml <span style={{ opacity: 0.6, fontSize: '18px', fontWeight: 'normal' }}>({visiblePerfumes.length})</span>
              </h2>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={() => scrollVitrine(-320)} style={paginationBtn} aria-label="Anterior">←</button>
              <button onClick={() => scrollVitrine(320)} style={paginationBtn} aria-label="Próximos">→</button>
            </div>
          </div>

          {/* BANNER DESCOBERTA: TABELA DE EQUIVALÊNCIAS BRAND COLLECTION (TOP SEO RANKING) */}
          <div style={{
            backgroundColor: '#F5F1E8',
            border: '1px solid var(--snack-border)',
            borderRadius: '16px',
            padding: '16px 22px',
            marginBottom: '26px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
            boxShadow: '0 4px 14px rgba(23,43,20,0.03)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '38px', height: '38px', borderRadius: '50%',
                backgroundColor: 'rgba(196,161,90,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--snack-gold)', fontSize: '18px', flexShrink: 0, fontWeight: 'bold'
              }}>
                ⇄
              </div>
              <div>
                <p style={{ margin: 0, fontWeight: '700', fontSize: '13.5px', color: 'var(--snack-green-dark)' }}>
                  Procurando a numeração oficial da sua fragrância?
                </p>
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--snack-muted)' }}>
                  Consulte nossa Tabela de Equivalências Brand Collection completa e encontre seu perfume favorito.
                </p>
              </div>
            </div>
            <Link
              to="/tabela-brand-collection/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: 'var(--snack-green-dark)',
                color: 'var(--snack-cream)',
                padding: '10px 22px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: '700',
                textTransform: 'uppercase',
                textDecoration: 'none',
                letterSpacing: '0.8px',
                transition: 'background-color 0.2s',
                whiteSpace: 'nowrap'
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-green)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-green-dark)'}
            >
              Consultar Tabela Oficial →
            </Link>
          </div>

          {/* Collection Tab Selector */}
          <div style={{ display: 'flex', backgroundColor: 'var(--snack-cream)', borderRadius: '99px', padding: '4px', marginBottom: '24px', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', border: '1px solid var(--snack-border)' }}>
            {[
              { key: 'todos', label: 'Mais Fragrâncias' },
              { key: 'colecao-nova', label: 'Lançamentos' },
              { key: 'brand', label: 'Brand Collection' },
              { key: 'arabic', label: 'Arabic Collection' }
            ].map(c => (
              <button
                key={c.key}
                onClick={() => selectCollection(c.key)}
                style={{
                  flex: '1 0 auto', padding: '10px 24px', borderRadius: '99px', border: 'none', cursor: 'pointer',
                  fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', whiteSpace: 'nowrap',
                  backgroundColor: activeCollection === c.key ? 'var(--snack-green-dark)' : 'transparent',
                  color: activeCollection === c.key ? 'var(--snack-cream)' : 'var(--snack-muted)', transition: 'all 0.2s'
                }}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Brands Tab Selector (Brand Collection only) */}
          {activeCollection !== 'arabic' && (
            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', padding: '4px 4px 12px 4px', scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch', marginBottom: '24px' }}>
              <button onClick={() => setActiveBrand(null)} style={{ flex: '0 0 auto', ...brandPill(!activeBrand) }}>Todas as Marcas</button>
              {allBrands.map(brand => (
                <button key={brand} onClick={() => setActiveBrand(activeBrand === brand ? null : brand)} style={{ flex: '0 0 auto', ...brandPill(activeBrand === brand) }}>
                  {brand} <span style={{ opacity: 0.6 }}>({brandCountMap[brand]})</span>
                </button>
              ))}
            </div>
          )}

          <ScrollCarousel containerRef={vitrineRef} pageSize={4} itemWidth={260}>
            {visiblePerfumes.map(perfume => renderProductCard(perfume, false))}
          </ScrollCarousel>

        </div>
      </section>

      {/* 11. SCROLLYTELLING SECTION */}
      <PerfumeScrollytelling />

      {/* 12. COMPRE 2 / FRETE GRÁTIS BH SECTION */}
      <section style={{ padding: '80px 24px', backgroundColor: 'var(--snack-cream)', borderTop: '1px solid var(--snack-border)', borderBottom: '1px solid var(--snack-border)' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <div className="details-grid" style={{ alignItems: 'center', gridTemplateColumns: '1.2fr 1fr' }}>

            {/* Context promo column */}
            <div>
              <span className="editorial-eyebrow">📍 Entrega Expressa</span>
              <h2 className="editorial-title" style={{ fontSize: 'clamp(28px, 3.5vw, 42px)', marginBottom: '18px' }}>
                É DE BELO HORIZONTE?<br />
                <span className="italic" style={{ color: 'var(--snack-gold)' }}>Compre 2 miniaturas e aproveite o frete grátis.*</span>
              </h2>

              <p style={{ fontSize: '13px', color: 'var(--snack-muted)', lineHeight: '1.6', marginBottom: '28px' }}>
                Como cada miniatura custa R$ 79,90, ao levar duas peças (2 × R$ 79,90 = R$ 159,80) você ultrapassa automaticamente o limite mínimo de R$ 150 e recebe com entrega rápida e frete grátis na capital mineira.
              </p>

              <button
                onClick={() => scrollToSection('vitrine')}
                style={{
                  backgroundColor: 'var(--snack-green)',
                  color: 'var(--snack-cream)',
                  border: 'none',
                  padding: '16px 36px',
                  borderRadius: '999px',
                  fontWeight: 'bold',
                  fontSize: '11px',
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-green-dark)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-green)'}
              >
                Montar Minha Dupla →
              </button>
            </div>

            {/* Campaign promo visual image */}
            <div style={{ position: 'relative', borderRadius: '24px', overflow: 'hidden', height: '360px', border: '1px solid var(--snack-border)' }}>
              <img
                src="/assets/campaign/revised_IMG_3306.webp"
                alt="Duas miniaturas de perfume juntas - Promoção frete grátis BH"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

          </div>
        </div>
      </section>

      {/* 13. BENEFÍCIOS SECTION */}
      <section style={{ padding: '48px 24px', backgroundColor: 'var(--snack-paper)' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{
            display: 'flex',
            gap: '24px',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            borderTop: '1px solid var(--snack-border)',
            borderBottom: '1px solid var(--snack-border)',
            padding: '32px 0'
          }}>
            {[
              { icon: <Truck size={24} />, title: 'Envio para todo o Brasil', text: 'Sua miniatura rápida e com código de rastreamento' },
              { icon: <ShieldCheck size={24} />, title: 'Compra 100% segura', text: 'Transações criptografadas e checkout verificado' },
              { icon: <CreditCard size={24} />, title: 'Parcelamento Fácil', text: 'Até 12x no cartão ou pagamento Pix simplificado' },
              { icon: <MessageCircle size={24} />, title: 'Suporte humanizado', text: 'Tire dúvidas e finalize pelo canal do WhatsApp' }
            ].map((b, i) => (
              <div key={i} style={{ flex: '1 1 240px', display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <span style={{ color: 'var(--snack-gold)', flexShrink: 0, marginTop: '2px' }}>{b.icon}</span>
                <div>
                  <h3 style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--snack-green-dark)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>{b.title}</h3>
                  <p style={{ fontSize: '12px', color: 'var(--snack-muted)', lineHeight: '1.4' }}>{b.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 13b. PORTAL DE ATACADO & REVENDA VIP (ESTILO NEWSLETTER EXCLUSIVO) */}
      <section style={{
        padding: '70px 24px',
        backgroundColor: '#172b14',
        color: '#f5f1e8',
        position: 'relative',
        overflow: 'hidden',
        borderTop: '1px solid rgba(196,161,90,0.25)',
        borderBottom: '1px solid rgba(196,161,90,0.25)'
      }}>
        {/* Subtle decorative glow */}
        <div style={{
          position: 'absolute',
          top: '-50%',
          right: '-20%',
          width: '600px',
          height: '600px',
          background: 'radial-gradient(circle, rgba(196,161,90,0.12) 0%, transparent 70%)',
          pointerEvents: 'none'
        }}></div>

        <div style={{
          maxWidth: '1100px',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '40px',
          alignItems: 'center',
          position: 'relative',
          zIndex: 2
        }}>
          <div>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '999px',
              backgroundColor: 'rgba(196,161,90,0.15)',
              border: '1px solid rgba(196,161,90,0.35)',
              color: '#c4a15a',
              fontSize: '11px',
              fontWeight: '700',
              textTransform: 'uppercase',
              letterSpacing: '1px',
              marginBottom: '16px'
            }}>
              💼 Para Lojistas & Revendedoras
            </div>

            <h2 style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(28px, 3.5vw, 40px)',
              lineHeight: '1.15',
              margin: '0 0 16px 0',
              color: '#f5f1e8'
            }}>
              Quer lucrar alto revendendo <br />
              <span style={{ color: '#c4a15a', fontStyle: 'italic' }}>miniaturas de perfumes?</span>
            </h2>

            <p style={{
              fontSize: '14px',
              color: 'rgba(245,241,232,0.85)',
              lineHeight: '1.6',
              margin: '0 0 24px 0',
              maxWidth: '480px'
            }}>
              Margens de até 100% de lucro, pedido mínimo de apenas 10 peças variadas, envio rápido para todo o Brasil e atendimento consultivo direto no WhatsApp.
            </p>

            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '12px', color: '#c4a15a', fontWeight: '600' }}>
              <span>✓ Catálogo com 180+ modelos</span>
              <span>✓ Pronta entrega</span>
              <span>✓ Atendimento VIP</span>
            </div>
          </div>

          {/* Card VIP Newsletter */}
          <div style={{
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(196, 161, 90, 0.3)',
            borderRadius: '20px',
            padding: '32px 28px',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 12px 32px rgba(0,0,0,0.2)'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '700', margin: '0 0 8px 0', color: '#ffffff' }}>
              Portal de Atacado & Revenda VIP
            </h3>
            <p style={{ fontSize: '13px', color: 'rgba(245,241,232,0.75)', lineHeight: '1.5', margin: '0 0 22px 0' }}>
              Conheça as condições exclusivas para revendedores ou fale diretamente com nosso consultor no WhatsApp:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <Link
                to="/atacado-revenda-perfumes/"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  backgroundColor: 'var(--snack-gold)',
                  color: 'var(--snack-green-dark)',
                  textDecoration: 'none',
                  padding: '14px 24px',
                  borderRadius: '999px',
                  fontWeight: '700',
                  fontSize: '12px',
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  boxShadow: '0 4px 14px rgba(196,161,90,0.35)',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-gold-hover)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-gold)'}
              >
                Acessar Portal de Atacado →
              </Link>

              <a
                href="https://wa.me/5531983058862?text=Ol%C3%A1!%20Gostaria%20de%20receber%20a%20tabela%20de%20pre%C3%A7os%20de%20atacado%20para%20revenda."
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  backgroundColor: 'transparent',
                  color: '#25D366',
                  border: '1.5px solid #25D366',
                  textDecoration: 'none',
                  padding: '13px 24px',
                  borderRadius: '999px',
                  fontWeight: '700',
                  fontSize: '12px',
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(37,211,102,0.1)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                <MessageCircle size={16} /> Falar no WhatsApp de Atacado
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 14. CLIENTES INSTAGRAM SECTION */}
      <section className="instagram-clients" style={{ maxWidth: '1200px', margin: '60px auto', padding: '0 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid var(--snack-border)', paddingBottom: '16px', marginBottom: '24px', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--snack-green-dark)' }}>Clientes no Instagram</h2>
            <p style={{ fontSize: '12px', color: 'var(--snack-muted)', margin: '4px 0 0 0' }}>Veja a confiança de quem já comprou: depoimentos e clientes reais</p>
          </div>
          <a
            href="https://www.instagram.com/snackstorebh"
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase', textDecoration: 'none', color: 'var(--snack-gold)' }}
          >
            @snackstorebh
          </a>
        </div>

        <div style={{ display: 'flex', gap: '28px', overflowX: 'auto', padding: '4px 4px 16px 4px', scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}>
          {[
            {
              href: 'https://www.instagram.com/stories/highlights/17865704509551791/',
              icon: <Star size={26} color="#ffffff" />,
              label: 'Depoimentos',
              sub: 'Feedbacks de quem comprou'
            },
            {
              href: 'https://www.instagram.com/stories/highlights/17875198793085549/',
              icon: <Heart size={26} color="#ffffff" />,
              label: 'Clientes',
              sub: 'Quem já recebeu o seu'
            },
            {
              href: 'https://www.instagram.com/snackstorebh',
              icon: <AtSign size={26} color="#ffffff" />,
              label: 'Seguir @snackstorebh',
              sub: 'Acompanhe todas as novidades'
            }
          ].map(h => (
            <a
              key={h.label}
              href={h.href}
              target="_blank"
              rel="noopener noreferrer"
              style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', textDecoration: 'none', cursor: 'pointer' }}
            >
              <span
                style={{
                  width: '80px', height: '80px', borderRadius: '50%', padding: '3px',
                  background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
              >
                <span style={{ width: '100%', height: '100%', borderRadius: '50%', backgroundColor: 'var(--snack-paper)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ width: '100%', height: '100%', borderRadius: '50%', background: 'linear-gradient(135deg, var(--snack-green-dark), #111)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {h.icon}
                  </span>
                </span>
              </span>
              <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--snack-text)', textAlign: 'center' }}>{h.label}</span>
              <span style={{ fontSize: '10px', color: 'var(--snack-muted)', textAlign: 'center', maxWidth: '120px' }}>{h.sub}</span>
            </a>
          ))}
        </div>
      </section>

      {/* 15. FIQUE POR DENTRO (COMUNIDADE WHATSAPP) SECTION */}
      <section style={{ 
        backgroundColor: '#F6F2E9', 
        borderTop: '1px solid var(--snack-border)', 
        borderBottom: '1px solid var(--snack-border)', 
        padding: '80px 24px', 
        textAlign: 'center'
      }}>
        <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <span style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--snack-gold)', letterSpacing: '2px', textTransform: 'uppercase' }}>Fique por Dentro</span>
          <h2 style={{ fontSize: 'clamp(28px, 4vw, 36px)', fontWeight: '900', color: 'var(--snack-green-dark)', fontFamily: 'var(--font-display)', margin: 0, textTransform: 'uppercase', letterSpacing: '1px' }}>
            Entre no grupo da Snack Store
          </h2>
          <p style={{ fontSize: '15px', color: 'var(--snack-muted)', lineHeight: '1.6', margin: '0 0 16px 0', maxWidth: '540px' }}>
            Perfumes importados, miniaturas 25ml, novidades e reposições direto no seu WhatsApp.
          </p>
          <Link 
            to="/grupos-whatsapp-perfumes/"
            style={{
              backgroundColor: 'var(--snack-green-dark)',
              color: 'var(--snack-cream)',
              textDecoration: 'none',
              padding: '16px 36px',
              borderRadius: '999px',
              fontWeight: 'bold',
              fontSize: '12px',
              textTransform: 'uppercase',
              letterSpacing: '1.5px',
              boxShadow: '0 8px 24px rgba(30, 64, 24, 0.15)',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#153011'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--snack-green-dark)'}
          >
            ENTRAR NO GRUPO
          </Link>
        </div>
      </section>
    </>
  );
}
