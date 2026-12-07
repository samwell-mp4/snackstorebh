import React, { useState, useEffect } from 'react';
import { Search, X, ShoppingBag, ArrowLeft, ArrowRight, SlidersHorizontal } from 'lucide-react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { SeoHead } from '../components/SeoHead';
import { useStoreData } from '../context/StoreDataContext';
import { useAuth } from '../context/AuthContext';

const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const initialCategoryLinks = [
  { slug: 'mini-perfumes-25ml', label: 'Todos' },
  { slug: 'colecao-nova', label: 'Coleção Nova ✨' },
  { slug: 'brand-collection', label: 'Brand Collection' },
  { slug: 'perfumes-arabes', label: 'Arabic Collection' },
  { slug: 'perfumes-femininos', label: 'Femininos' },
  { slug: 'perfumes-masculinos', label: 'Masculinos' },
  { slug: 'mini-perfumes-unissex', label: 'Unissex' },
  { slug: 'mini-perfumes-para-presente', label: 'Para Presente' },
  { slug: 'mini-perfumes-em-bh', label: 'Em BH' }
];

const GENDERS = ['Feminino', 'Masculino', 'Compartilhável'];

export default function CategoryPage({ perfumes, addToCart }) {
  const navigate = useNavigate();
  const { isReseller } = useAuth();
  const { categorySlug } = useParams();
  const [searchParams] = useSearchParams();
  const { categories, tags } = useStoreData();

  const [search, setSearch] = useState('');
  const [gender, setGender] = useState(null);
  const [collection, setCollection] = useState(null);
  const [activeBrand, setActiveBrand] = useState(() => searchParams.get('marca') || null);
  const [sort, setSort] = useState('relevance');
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const isBrand = p => p.categorySlugs && p.categorySlugs.includes('brand-collection');
  const isArabic = p => p.categorySlugs && p.categorySlugs.includes('arabic-collection') || (p.categorySlugs && p.categorySlugs.includes('perfumes-arabes'));

  let base = perfumes;
  let pageTitle = "Mini Perfumes Importados 25ml | Perfumes em BH";
  let h1Title = "Mini Perfumes Importados";

  if (categorySlug === 'perfumes-femininos') {
    base = perfumes.filter(p => p.gender === 'Feminino');
    pageTitle = "Mini Perfumes Femininos 25ml | Perfumes Importados";
    h1Title = "Mini Perfumes Femininos 25ml";
  } else if (categorySlug === 'perfumes-masculinos') {
    base = perfumes.filter(p => p.gender === 'Masculino');
    pageTitle = "Mini Perfumes Masculinos 25ml | Perfumes Importados";
    h1Title = "Mini Perfumes Masculinos 25ml";
  } else if (categorySlug === 'mini-perfumes-unissex') {
    base = perfumes.filter(p => p.gender === 'Compartilhável');
    pageTitle = "Mini Perfumes Unissex 25ml | Miniaturas Importadas";
    h1Title = "Mini Perfumes Unissex 25ml";
  } else if (categorySlug === 'brand-collection') {
    base = perfumes.filter(isBrand);
    pageTitle = "Brand Collection 25ml | Mini Perfumes Femininos e Masculinos";
    h1Title = "Perfumes Brand Collection 25ml";
  } else if (categorySlug === 'colecao-nova') {
    base = perfumes.filter(p => (p.categorySlugs && p.categorySlugs.includes('colecao-nova')) || (p.tags && (p.tags.includes('Coleção Nova') || p.tags.includes('colecao-nova'))));
    pageTitle = "Coleção Nova & Lançamentos | Snack Store BH";
    h1Title = "Coleção Nova & Lançamentos";
  } else if (categorySlug === 'perfumes-arabes') {
    base = perfumes.filter(isArabic);
    pageTitle = "Arabic Collection 25ml | Mini Perfumes Árabes";
    h1Title = "Perfumes Arabic Collection 25ml";
  } else if (categorySlug === 'mini-perfumes-para-presente') {
    base = perfumes.filter(p => p.categorySlugs && p.categorySlugs.includes('mini-perfumes-para-presente'));
    pageTitle = "Mini Perfumes para Presente | Perfumes 25ml";
    h1Title = "Mini Perfumes para Presente";
  } else if (categorySlug === 'mini-perfumes-em-bh') {
    base = perfumes;
    pageTitle = "Mini Perfumes em BH | Miniaturas de Perfumes 25ml";
    h1Title = "Mini Perfumes em Belo Horizonte";
  } else if (categorySlug === 'mini-perfumes-25ml') {
    base = perfumes;
    pageTitle = "Mini Perfumes Importados 25ml | Perfumes de Luxo";
    h1Title = "Mini Perfumes Importados 25ml";
  } else {
    // Dynamic category and tag filter
    const foundCat = categories?.find(c => c.slug === categorySlug);
    const foundTag = tags?.find(t => t.slug === categorySlug || norm(t.name) === norm(categorySlug));

    if (foundCat) {
      base = perfumes.filter(p => p.categorySlugs && p.categorySlugs.includes(categorySlug));
      pageTitle = `${foundCat.name} 25ml | Snack Store BH`;
      h1Title = foundCat.name;
    } else if (foundTag) {
      base = perfumes.filter(p => p.tags && p.tags.some(t => norm(t) === norm(foundTag.name) || norm(t) === norm(categorySlug)));
      pageTitle = `Perfumes ${foundTag.name} | Snack Store BH`;
      h1Title = foundTag.name;
    } else {
      const match = perfumes.filter(p => 
        (p.categorySlugs && p.categorySlugs.includes(categorySlug)) ||
        (p.tags && p.tags.some(t => norm(t) === norm(categorySlug)))
      );
      if (match.length > 0) {
        base = match;
        const formatted = categorySlug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        pageTitle = `${formatted} | Snack Store BH`;
        h1Title = formatted;
      }
    }
  }

  const q = norm(search);
  const searchFiltered = base.filter(p => !q || norm(p.name).includes(q) || norm(p.brand).includes(q));

  const brandCounts = {};
  searchFiltered.forEach(p => { brandCounts[p.brand] = (brandCounts[p.brand] || 0) + 1; });
  const brandOptions = Object.entries(brandCounts).sort((a, b) => b[1] - a[1]);
  
  const dynamicCategoryLinks = [
    ...initialCategoryLinks,
    ...(categories || [])
      .filter(c => !initialCategoryLinks.some(cl => cl.slug === c.slug))
      .map(c => ({ slug: c.slug, label: c.name }))
  ];
  const categoryLinks = dynamicCategoryLinks;

  let shown = searchFiltered;
  if (gender) shown = shown.filter(p => p.gender === gender);
  if (collection === 'brand') shown = shown.filter(isBrand);
  if (collection === 'arabic') shown = shown.filter(isArabic);
  if (activeBrand) shown = shown.filter(p => p.brand === activeBrand);
  shown = [...shown];

  if (sort === 'price-asc') shown.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') shown.sort((a, b) => b.price - a.price);
  else if (sort === 'name-asc') shown.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === 'name-desc') shown.sort((a, b) => b.name.localeCompare(a.name));

  const activeCount = [search, gender, collection, activeBrand].filter(Boolean).length;

  const hasActiveFilters = Boolean(search || gender || collection || activeBrand);

  const clearAll = () => {
    setSearch('');
    setGender(null);
    setCollection(null);
    setActiveBrand(null);
    setSort('relevance');
    setCurrentPage(1);
  };

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  useEffect(() => {
    setCurrentPage(1);
  }, [search, gender, collection, activeBrand, sort]);

  const totalPages = Math.ceil(shown.length / itemsPerPage);
  const currentItems = shown.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const chipStyle = (active) => ({
    backgroundColor: active ? '#000000' : '#ffffff',
    color: active ? '#ffffff' : '#1a1a1a',
    border: '1px solid #e0e0e0',
    padding: '8px 14px',
    fontSize: '11px',
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    cursor: 'pointer',
    borderRadius: '2px',
    whiteSpace: 'nowrap'
  });

  const visibleBrands = showAllBrands ? brandOptions : brandOptions.slice(0, 12);

  return (
    <>
      <SeoHead
        title={pageTitle}
        description={`Descubra nossa seleção especial de ${h1Title}. Fragrâncias exclusivas em miniaturas de 25ml com entrega rápida em BH e envio para todo o Brasil.`}
        url={`/${categorySlug}`}
        schemaType="CollectionPage"
      />

      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--snack-border)', backgroundColor: '#ffffff' }}>
        <div style={{ maxWidth: '1320px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <Link to="/" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: 'var(--snack-green-dark)', textDecoration: 'none', letterSpacing: '0.3px' }}>
            <ArrowLeft size={15} /> Voltar à loja inicial
          </Link>
          <span style={{ fontSize: '11px', color: 'var(--snack-muted)', textTransform: 'uppercase', letterSpacing: '1.2px', fontWeight: 600 }}>
            Snack Store BH • Curadoria 25ml
          </span>
        </div>
      </div>

      <section className="category-page" style={{ maxWidth: '1320px', margin: '28px auto 80px auto', padding: '0 20px' }}>
        {/* Editorial Boutique Header */}
        <div className="shop-hero-banner">
          <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '20px', flexWrap: 'wrap' }}>
            <div>
              <span style={{ display: 'inline-block', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', color: 'var(--snack-gold)', marginBottom: '10px' }}>
                Alta Perfumaria em Miniaturas 25ml
              </span>
              <h1 className="editorial-title" style={{ color: '#faf8f2', fontSize: '34px', lineHeight: 1.1, margin: '0 0 10px 0' }}>
                {h1Title}
              </h1>
              <p style={{ color: 'rgba(245, 241, 232, 0.8)', fontSize: '14px', maxWidth: '620px', margin: 0 }}>
                Fragrâncias importadas e árabes selecionadas com alta fixação, frasco portátil de 25ml e envio expresso para BH e todo o Brasil.
              </p>
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'rgba(255,255,255,0.1)', border: '1px solid rgba(196, 161, 90, 0.4)', borderRadius: '999px', padding: '8px 16px', backdropFilter: 'blur(8px)' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#4ade80' }} />
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#faf8f2' }}>
                {shown.length} {shown.length === 1 ? 'perfume disponível' : 'perfumes disponíveis'}
              </span>
            </div>
          </div>
        </div>

        {/* Categorias rápidas */}
        <div className="shop-category-pills">
          {categoryLinks.map(link => (
            <Link
              key={link.slug}
              to={`/${link.slug}`}
              className={`shop-cat-pill ${categorySlug === link.slug ? 'active' : ''}`}
            >
              {link.label} {categorySlug === link.slug && <ArrowRight size={12} />}
            </Link>
          ))}
        </div>

        {/* Barra fixa de filtros (mobile) */}
        <button
          className="filters-toggle-bar"
          onClick={() => setFiltersOpen(true)}
          style={{
            border: 'none', cursor: 'pointer',
            alignItems: 'center', justifyContent: 'center', gap: '8px',
            fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px'
          }}
        >
          <SlidersHorizontal size={16} /> Filtrar Catálogo
          {activeCount > 0 && (
            <span style={{ backgroundColor: 'var(--snack-gold)', color: 'var(--snack-green-dark)', borderRadius: '999px', padding: '2px 8px', fontSize: '11px', fontWeight: 800 }}>
              {activeCount}
            </span>
          )}
        </button>

        <div className="shop-layout">

          {/* Sidebar de filtros */}
          <aside className={`filters-sidebar shop-sidebar ${filtersOpen ? 'filters-open' : ''}`}>
            <div className="filters-drawer-header" style={{ alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <span style={{ fontSize: '14px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--snack-green-dark)' }}>Filtros</span>
              <button onClick={() => setFiltersOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', color: 'var(--snack-green-dark)' }} aria-label="Fechar filtros">
                <X size={20} />
              </button>
            </div>
            <div className="shop-filter-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--snack-green-dark)' }}>
                  <SlidersHorizontal size={15} color="var(--snack-gold)" /> Refinar Busca
                </span>
                {hasActiveFilters && (
                  <button onClick={clearAll} style={{ background: 'none', border: 'none', color: '#b91c1c', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <X size={13} /> Limpar
                  </button>
                )}
              </div>

              {/* Busca */}
              <div style={{ position: 'relative', marginBottom: '18px' }}>
                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--snack-muted)' }} />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Nome, marca ou inspiração..."
                  className="shop-search-input"
                />
                {search && (
                  <button onClick={() => setSearch('')} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--snack-muted)' }}>
                    <X size={15} />
                  </button>
                )}
              </div>

              {/* Gênero */}
              <div style={{ marginBottom: '16px' }}>
                <span style={{ fontSize: '10px', color: 'var(--snack-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '8px' }}>Gênero</span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button onClick={() => setGender(null)} className={`shop-filter-chip ${!gender ? 'active' : ''}`}>Todos</button>
                  {GENDERS.map(g => (
                    <button key={g} onClick={() => setGender(gender === g ? null : g)} className={`shop-filter-chip ${gender === g ? 'active' : ''}`}>{g}</button>
                  ))}
                </div>
              </div>

              {/* Coleção */}
              <div style={{ marginBottom: '16px' }}>
                <span style={{ fontSize: '10px', color: 'var(--snack-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '8px' }}>Linha / Coleção</span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button onClick={() => setCollection(null)} className={`shop-filter-chip ${!collection ? 'active' : ''}`}>Todas</button>
                  <button onClick={() => setCollection(collection === 'brand' ? null : 'brand')} className={`shop-filter-chip ${collection === 'brand' ? 'active' : ''}`}>Brand Collection</button>
                  <button onClick={() => setCollection(collection === 'arabic' ? null : 'arabic')} className={`shop-filter-chip ${collection === 'arabic' ? 'active' : ''}`}>Arabic Collection</button>
                </div>
              </div>

              {/* Marcas */}
              {brandOptions.length > 1 && (
                <div style={{ marginBottom: '16px' }}>
                  <span style={{ fontSize: '10px', color: 'var(--snack-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '8px' }}>
                    Marcas ({brandOptions.length})
                  </span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button onClick={() => setActiveBrand(null)} className={`shop-filter-chip ${!activeBrand ? 'active' : ''}`}>Todas</button>
                    {visibleBrands.map(([brand, count]) => (
                      <button key={brand} onClick={() => setActiveBrand(activeBrand === brand ? null : brand)} className={`shop-filter-chip ${activeBrand === brand ? 'active' : ''}`}>
                        {brand} <span style={{ opacity: 0.65 }}>({count})</span>
                      </button>
                    ))}
                    {brandOptions.length > 12 && (
                      <button onClick={() => setShowAllBrands(!showAllBrands)} className="shop-filter-chip" style={{ borderStyle: 'dashed' }}>
                        {showAllBrands ? 'Ver menos' : `Ver todas (${brandOptions.length})`}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Ordenação */}
              <div>
                <span style={{ fontSize: '10px', color: 'var(--snack-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '8px' }}>Ordenar por</span>
                <select
                  value={sort}
                  onChange={e => setSort(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid rgba(41,69,31,0.15)', borderRadius: '12px', fontSize: '13px', backgroundColor: '#faf8f2', color: 'var(--snack-text)', outline: 'none', cursor: 'pointer' }}
                >
                  <option value="relevance">Relevância</option>
                  <option value="price-asc">Menor preço</option>
                  <option value="price-desc">Maior preço</option>
                  <option value="name-asc">Nome (A–Z)</option>
                  <option value="name-desc">Nome (Z–A)</option>
                </select>
              </div>
            </div>
          </aside>

          {/* Conteúdo: grade */}
          <div className="shop-main-content">
            {/* Filtros ativos */}
            {hasActiveFilters && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: 'var(--snack-muted)', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 600 }}>Filtros ativos:</span>
                {search && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--snack-green-dark)', color: '#ffffff', padding: '5px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: 600 }}>
                    "{search}" <button onClick={() => setSearch('')} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer', display: 'flex' }}><X size={12} /></button>
                  </span>
                )}
                {gender && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--snack-green-dark)', color: '#ffffff', padding: '5px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: 600 }}>
                    {gender} <button onClick={() => setGender(null)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer', display: 'flex' }}><X size={12} /></button>
                  </span>
                )}
                {collection && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--snack-green-dark)', color: '#ffffff', padding: '5px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: 600 }}>
                    {collection === 'brand' ? 'Brand Collection' : 'Arabic Collection'} <button onClick={() => setCollection(null)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer', display: 'flex' }}><X size={12} /></button>
                  </span>
                )}
                {activeBrand && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--snack-green-dark)', color: '#ffffff', padding: '5px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: 600 }}>
                    {activeBrand} <button onClick={() => setActiveBrand(null)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer', display: 'flex' }}><X size={12} /></button>
                  </span>
                )}
              </div>
            )}

            {shown.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '64px 24px', backgroundColor: '#ffffff', borderRadius: '20px', border: '1px solid var(--snack-border)', color: 'var(--snack-muted)' }}>
                <p style={{ fontSize: '15px', marginBottom: '14px' }}>Nenhum perfume encontrado com esses filtros.</p>
                {hasActiveFilters && (
                  <button onClick={clearAll} className="shop-cat-pill active" style={{ cursor: 'pointer' }}>
                    Limpar filtros
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="product-grid">
                  {currentItems.map(perfume => {
                    const isOut = (perfume.stock !== undefined && perfume.stock <= 0) || perfume.is_active === false;
                    const retailVal = parseFloat(perfume.price) || 79.90;
                    const wholesaleVal = perfume.wholesale_price !== undefined ? parseFloat(perfume.wholesale_price) : Math.round((retailVal * 0.72) * 10) / 10;
                    const activePrice = isReseller ? wholesaleVal : retailVal;
                    const priceFormatted = activePrice.toFixed(2).replace('.', ',');
                    const retailFormatted = retailVal.toFixed(2).replace('.', ',');
                    const originalPrice = (retailVal * 1.5).toFixed(2).replace('.', ',');

                    return (
                      <div
                        key={perfume.code}
                        className="product-card"
                        onClick={() => navigate(`/produto/${perfume.slug}`)}
                        style={{ opacity: isOut ? 0.85 : 1 }}
                      >
                        <div className="product-card-image-container">
                          <img
                            src={perfume.image}
                            alt={perfume.name}
                            loading="lazy"
                            style={{ filter: isOut ? 'grayscale(35%)' : 'none' }}
                          />
                          <span
                            className="product-card-badge"
                            style={{
                              backgroundColor: 'rgba(23, 43, 20, 0.85)',
                              color: '#faf8f2',
                              backdropFilter: 'blur(6px)',
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '9px'
                            }}
                          >
                            {perfume.gender}
                          </span>
                          {isOut && (
                            <span
                              style={{
                                position: 'absolute', top: '10px', right: '10px', zIndex: 4,
                                backgroundColor: '#ef4444', color: '#ffffff', fontSize: '9px',
                                fontWeight: 800, padding: '4px 10px', borderRadius: '999px',
                                letterSpacing: '0.8px', textTransform: 'uppercase'
                              }}
                            >
                              Esgotado
                            </span>
                          )}
                        </div>

                        <div style={{ padding: '14px 4px 4px 4px', display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
                          <span style={{ fontSize: '10px', color: 'var(--snack-gold-hover)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.1px' }}>
                            {perfume.brand}
                          </span>
                          <h3 className="shop-product-title">{perfume.name}</h3>
                          {perfume.inspiredBy && (
                            <span style={{ fontSize: '11px', color: 'var(--snack-muted)', marginBottom: '10px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              Ref: {perfume.inspiredBy.split('(')[0].trim()}
                            </span>
                          )}

                          <div style={{ marginTop: 'auto', marginBottom: '12px', paddingTop: '8px', borderTop: '1px solid rgba(41, 69, 31, 0.07)' }}>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' }}>
                              {isReseller ? (
                                <>
                                  <span style={{ fontSize: '11px', color: 'var(--snack-muted)', textDecoration: 'line-through' }}>R$ {retailFormatted}</span>
                                  <span style={{ fontSize: '17px', fontWeight: 700, color: '#7c3aed' }}>R$ {priceFormatted}</span>
                                  <span style={{ fontSize: '9px', fontWeight: 800, backgroundColor: '#f3e8ff', color: '#6b21a8', padding: '2px 6px', borderRadius: '999px', textTransform: 'uppercase' }}>VIP Atacado</span>
                                </>
                              ) : (
                                <>
                                  <span style={{ fontSize: '11px', color: 'var(--snack-muted)', textDecoration: 'line-through' }}>R$ {originalPrice}</span>
                                  <span style={{ fontSize: '17px', fontWeight: 700, color: isOut ? '#9ca3af' : 'var(--snack-green-dark)' }}>R$ {priceFormatted}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <button
                            className="shop-add-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isOut) addToCart({ ...perfume, price: activePrice });
                            }}
                            disabled={isOut}
                          >
                            <ShoppingBag size={14} /> {isOut ? 'Esgotado' : 'Adicionar à Sacola'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginTop: '48px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="shop-filter-chip"
                      style={{ padding: '9px 18px', opacity: currentPage === 1 ? 0.45 : 1, cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
                    >
                      Anterior
                    </button>

                    <div style={{ display: 'flex', gap: '6px' }}>
                      {Array.from({ length: totalPages }).map((_, idx) => {
                        const p = idx + 1;
                        const isActive = p === currentPage;
                        return (
                          <button
                            key={p}
                            onClick={() => setCurrentPage(p)}
                            className={`shop-filter-chip ${isActive ? 'active' : ''}`}
                            style={{ width: '36px', height: '36px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}
                          >
                            {p}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="shop-filter-chip"
                      style={{ padding: '9px 18px', opacity: currentPage === totalPages ? 0.45 : 1, cursor: currentPage === totalPages ? 'not-allowed' : 'pointer' }}
                    >
                      Próxima
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {categorySlug === 'mini-perfumes-em-bh' && (
          <div style={{ marginTop: '60px', padding: '32px 36px', backgroundColor: '#ffffff', border: '1px solid var(--snack-border)', borderRadius: '20px', boxShadow: '0 8px 24px rgba(23, 43, 20, 0.04)' }}>
            <h2 className="editorial-title" style={{ fontSize: '22px', marginBottom: '8px' }}>Entregas Expressas em Belo Horizonte</h2>
            <p style={{ color: 'var(--snack-muted)', fontSize: '14px', margin: 0 }}>A Snack Store oferece entregas no mesmo dia para diversos bairros de BH. Consulte taxa e disponibilidade via WhatsApp.</p>
          </div>
        )}
      </section>
    </>
  );
}