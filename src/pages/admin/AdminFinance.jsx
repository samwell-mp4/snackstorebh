import React, { useState, useMemo } from 'react';
import {
  DollarSign,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Receipt,
  Edit2,
  Trash2,
  Search,
  Check,
  X
} from 'lucide-react';
import { useStoreData } from '../../context/StoreDataContext';

const EMPTY_FORM = {
  type: 'despesa',
  category: 'Embalagens & Envio',
  amount: '',
  description: '',
  payment_method: 'Pix'
};

export default function AdminFinance() {
  const {
    financeSummary,
    transactions = [],
    addTransaction,
    updateTransaction,
    deleteTransaction,
    bulkDeleteTransactions
  } = useStoreData();

  const [typeFilter, setTypeFilter] = useState('ALL'); // 'ALL' | 'receita' | 'despesa'
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [feedback, setFeedback] = useState('');

  // Modal Create / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx => {
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchDesc = (tx.description || '').toLowerCase().includes(q);
        const matchCat = (tx.category || '').toLowerCase().includes(q);
        const matchPay = (tx.payment_method || '').toLowerCase().includes(q);
        if (!matchDesc && !matchCat && !matchPay) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, searchTerm]);

  const allVisibleSelected =
    filteredTransactions.length > 0 &&
    filteredTransactions.every(tx => selectedIds.has(tx.id));

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredTransactions.map(tx => tx.id)));
    }
  };

  const openCreateModal = (type = 'despesa') => {
    setEditingTx(null);
    setForm({
      ...EMPTY_FORM,
      type,
      category: type === 'receita' ? 'Venda de Pedido' : 'Embalagens & Envio'
    });
    setIsModalOpen(true);
  };

  const openEditModal = (tx) => {
    setEditingTx(tx);
    setForm({
      type: tx.type || 'despesa',
      category: tx.category || 'Geral',
      amount: String(parseFloat(tx.amount || 0)),
      description: tx.description || '',
      payment_method: tx.payment_method || 'Pix'
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(form.amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      alert('Informe um valor válido maior que zero.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        type: form.type,
        category: form.category,
        amount: numericAmount,
        description: form.description.trim() || form.category,
        payment_method: form.payment_method
      };

      if (editingTx) {
        await updateTransaction(editingTx.id, payload);
        showToast('Movimentação atualizada com sucesso.');
      } else {
        await addTransaction(payload);
        showToast(form.type === 'receita' ? 'Receita registrada com sucesso.' : 'Despesa registrada com sucesso.');
      }
      setIsModalOpen(false);
      setEditingTx(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      alert('Erro ao salvar movimentação: ' + (err.message || 'tente novamente.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteOne = async (tx) => {
    if (!window.confirm(`Excluir movimentação "${tx.description}" (R$ ${parseFloat(tx.amount || 0).toFixed(2)})?`)) return;
    await deleteTransaction(tx.id);
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.delete(tx.id);
      return next;
    });
    showToast('Movimentação excluída.');
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!window.confirm(`Excluir permanentemente ${ids.length} movimentação(ões) selecionada(s)?`)) return;
    await bulkDeleteTransactions(ids);
    setSelectedIds(new Set());
    showToast(`${ids.length} movimentação(ões) excluída(s).`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Bar */}
      <div style={{
        backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '20px 24px',
        border: '1px solid rgba(41,69,31,0.1)', display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', flexWrap: 'wrap', gap: '16px'
      }}>
        <div>
          <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '1.2px', color: 'var(--snack-gold)' }}>
            Financeiro
          </span>
          <h2 style={{ margin: '2px 0 0 0', fontSize: '20px', fontFamily: 'var(--font-display)', color: 'var(--snack-green-dark)' }}>
            Fluxo de Caixa e DRE
          </h2>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => openCreateModal('receita')}
            style={{
              backgroundColor: '#ECFDF3', color: '#166534', border: '1px solid #BBF7D0',
              padding: '9px 16px', borderRadius: '8px', fontSize: '12px', fontWeight: '700',
              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px'
            }}
          >
            <Plus size={15} /> Lançar Receita
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('despesa')}
            style={{
              backgroundColor: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA',
              padding: '9px 16px', borderRadius: '8px', fontSize: '12px', fontWeight: '700',
              cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px'
            }}
          >
            <Plus size={15} /> Lançar Despesa
          </button>
        </div>
      </div>

      {feedback && (
        <div style={{
          backgroundColor: '#ECFDF3', border: '1px solid #BBF7D0', color: '#166534',
          padding: '10px 16px', borderRadius: '10px', fontSize: '13px', fontWeight: '600',
          display: 'flex', alignItems: 'center', gap: '8px'
        }}>
          <Check size={16} /> {feedback}
        </div>
      )}

      {/* DRE KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div style={{ backgroundColor: '#FFFFFF', padding: '18px 20px', borderRadius: '12px', border: '1px solid rgba(41,69,31,0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--snack-muted)', textTransform: 'uppercase' }}>Receita Bruta</span>
            <ArrowUpRight size={16} color="#166534" />
          </div>
          <div style={{ fontSize: '22px', fontWeight: '800', color: 'var(--snack-green-dark)' }}>
            R$ {(financeSummary.receitaBruta || 0).toFixed(2)}
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', padding: '18px 20px', borderRadius: '12px', border: '1px solid rgba(41,69,31,0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--snack-muted)', textTransform: 'uppercase' }}>Custo Mercadorias (CPV)</span>
            <Receipt size={16} color="#B45309" />
          </div>
          <div style={{ fontSize: '22px', fontWeight: '800', color: '#B45309' }}>
            - R$ {(financeSummary.custoTotal || 0).toFixed(2)}
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', padding: '18px 20px', borderRadius: '12px', border: '1px solid rgba(41,69,31,0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--snack-muted)', textTransform: 'uppercase' }}>Despesas Operacionais</span>
            <ArrowDownLeft size={16} color="#B91C1C" />
          </div>
          <div style={{ fontSize: '22px', fontWeight: '800', color: '#DC2626' }}>
            - R$ {(financeSummary.despesasExtras || 0).toFixed(2)}
          </div>
        </div>

        <div style={{ backgroundColor: '#FAF8F2', padding: '18px 20px', borderRadius: '12px', border: '1px solid rgba(41,69,31,0.18)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--snack-green-dark)', textTransform: 'uppercase' }}>Lucro Líquido</span>
            <DollarSign size={16} color="var(--snack-green-dark)" />
          </div>
          <div style={{ fontSize: '22px', fontWeight: '800', color: 'var(--snack-green-dark)' }}>
            R$ {(financeSummary.lucroLiquido || 0).toFixed(2)}
          </div>
          <div style={{ fontSize: '11px', color: '#166534', fontWeight: '700', marginTop: '2px' }}>
            Margem: {financeSummary.margem || 0}%
          </div>
        </div>
      </div>

      {/* Filters + Bulk Action Bar */}
      <div style={{
        backgroundColor: '#FFFFFF', borderRadius: '12px', padding: '14px 18px',
        border: '1px solid rgba(41,69,31,0.08)', display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', flexWrap: 'wrap', gap: '12px'
      }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: `Todas (${transactions.length})` },
            { id: 'receita', label: `Receitas (${transactions.filter(t => t.type === 'receita').length})` },
            { id: 'despesa', label: `Despesas (${transactions.filter(t => t.type === 'despesa').length})` }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              style={{
                padding: '7px 12px', borderRadius: '8px', border: 'none',
                backgroundColor: typeFilter === tab.id ? 'var(--snack-green-dark)' : '#FAF8F2',
                color: typeFilter === tab.id ? '#FFFFFF' : 'var(--snack-text)',
                fontSize: '12px', fontWeight: '600', cursor: 'pointer'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: '220px', flex: '0 1 280px' }}>
          <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--snack-muted)' }} />
          <input
            type="text"
            placeholder="Buscar descrição ou categoria..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '8px 10px 8px 32px', borderRadius: '8px', border: '1px solid rgba(41,69,31,0.15)', fontSize: '12px', boxSizing: 'border-box' }}
          />
        </div>
      </div>

      {/* Segmented Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div style={{
          backgroundColor: '#142411', color: '#FFFFFF', borderRadius: '10px', padding: '12px 16px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px'
        }}>
          <span style={{ fontSize: '13px', fontWeight: '700' }}>
            {selectedIds.size} movimentação(ões) selecionada(s)
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={handleBulkDelete}
              style={{
                backgroundColor: '#DC2626', color: '#FFFFFF', border: 'none',
                padding: '7px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: '700',
                cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px'
              }}
            >
              <Trash2 size={14} /> Excluir selecionadas
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              style={{
                backgroundColor: 'rgba(255,255,255,0.12)', color: '#FFFFFF', border: 'none',
                padding: '7px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '600', cursor: 'pointer'
              }}
            >
              Limpar seleção
            </button>
          </div>
        </div>
      )}

      {/* Transactions Table */}
      <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', overflow: 'hidden', border: '1px solid rgba(41,69,31,0.08)' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(41,69,31,0.08)', color: 'var(--snack-muted)', textTransform: 'uppercase', fontSize: '11px', backgroundColor: '#FAF8F2' }}>
                <th style={{ padding: '12px 14px', width: '36px' }}>
                  <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectAll} aria-label="Selecionar todas" />
                </th>
                <th style={{ padding: '12px 12px' }}>Tipo</th>
                <th style={{ padding: '12px 12px' }}>Descrição</th>
                <th style={{ padding: '12px 12px' }}>Categoria</th>
                <th style={{ padding: '12px 12px' }}>Meio</th>
                <th style={{ padding: '12px 12px' }}>Data</th>
                <th style={{ padding: '12px 12px', textAlign: 'right' }}>Valor</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '32px', color: 'var(--snack-muted)' }}>
                    Nenhuma movimentação encontrada.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map(tx => {
                  const isIncome = tx.type === 'receita';
                  const checked = selectedIds.has(tx.id);
                  return (
                    <tr key={tx.id} style={{ borderBottom: '1px solid rgba(41,69,31,0.05)', backgroundColor: checked ? '#F0FDF4' : '#FFFFFF' }}>
                      <td style={{ padding: '12px 14px' }}>
                        <input type="checkbox" checked={checked} onChange={() => toggleSelect(tx.id)} aria-label={`Selecionar ${tx.description}`} />
                      </td>
                      <td style={{ padding: '12px 12px' }}>
                        <span style={{
                          fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '6px',
                          backgroundColor: isIncome ? '#ECFDF3' : '#FEF2F2',
                          color: isIncome ? '#166534' : '#B91C1C'
                        }}>
                          {isIncome ? 'Receita' : 'Despesa'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 12px', fontWeight: '600', color: 'var(--snack-text)' }}>{tx.description}</td>
                      <td style={{ padding: '12px 12px', color: 'var(--snack-muted)', fontSize: '12px' }}>{tx.category}</td>
                      <td style={{ padding: '12px 12px', color: 'var(--snack-text)', fontSize: '12px' }}>{tx.payment_method || 'Pix'}</td>
                      <td style={{ padding: '12px 12px', color: 'var(--snack-muted)', fontSize: '12px' }}>
                        {tx.created_at ? new Date(tx.created_at).toLocaleDateString('pt-BR') : '-'}
                      </td>
                      <td style={{ padding: '12px 12px', textAlign: 'right', fontWeight: '700', color: isIncome ? '#166534' : '#DC2626', whiteSpace: 'nowrap' }}>
                        {isIncome ? '+' : '-'} R$ {parseFloat(tx.amount || 0).toFixed(2)}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            title="Editar movimentação"
                            style={{ backgroundColor: '#FAF8F2', border: '1px solid rgba(41,69,31,0.15)', borderRadius: '6px', padding: '6px', cursor: 'pointer', color: 'var(--snack-green-dark)' }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOne(tx)}
                            title="Excluir movimentação"
                            style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '6px', padding: '6px', cursor: 'pointer', color: '#B91C1C' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1200,
          backgroundColor: 'rgba(20, 36, 17, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
        }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', width: '100%', maxWidth: '460px', border: '1px solid rgba(41,69,31,0.12)', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(41,69,31,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FAF8F2' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '700', color: 'var(--snack-green-dark)' }}>
                {editingTx ? 'Editar Movimentação' : (form.type === 'receita' ? 'Lançar Receita' : 'Lançar Despesa')}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--snack-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                {['despesa', 'receita'].map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setForm({ ...form, type: t })}
                    style={{
                      flex: 1, padding: '8px', borderRadius: '8px', fontWeight: '700', fontSize: '12px', cursor: 'pointer',
                      border: form.type === t ? '2px solid var(--snack-green-dark)' : '1px solid #CBD5E1',
                      backgroundColor: form.type === t ? '#FAF8F2' : '#FFFFFF',
                      color: t === 'receita' ? '#166534' : '#B91C1C'
                    }}
                  >
                    {t === 'receita' ? 'Receita (+)' : 'Despesa (-)'}
                  </button>
                ))}
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '4px' }}>Categoria</label>
                <select
                  value={form.category}
                  onChange={e => setForm({ ...form, category: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', backgroundColor: '#fff' }}
                >
                  <option value="Venda de Pedido">Venda de Pedido</option>
                  <option value="Venda Balcão / Atacado">Venda Balcão / Atacado</option>
                  <option value="Embalagens & Envio">Embalagens & Envio</option>
                  <option value="Tráfego & Anúncios">Tráfego & Anúncios</option>
                  <option value="Combustível / Frete">Combustível / Frete Motoboy BH</option>
                  <option value="Taxas Bancárias">Taxas Bancárias / Gateway</option>
                  <option value="Compra de Estoque">Compra de Estoque</option>
                  <option value="Outros">Outros</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '4px' }}>Valor (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={e => setForm({ ...form, amount: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '4px' }}>Descrição</label>
                <input
                  type="text"
                  placeholder="Ex: Compra de 100 caixas de envio"
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', display: 'block', marginBottom: '4px' }}>Forma de Pagamento</label>
                <select
                  value={form.payment_method}
                  onChange={e => setForm({ ...form, payment_method: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', backgroundColor: '#fff' }}
                >
                  <option value="Pix">Pix</option>
                  <option value="Cartão de Crédito">Cartão de Crédito</option>
                  <option value="Boleto">Boleto</option>
                  <option value="Dinheiro">Dinheiro</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', cursor: 'pointer', fontSize: '13px' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', backgroundColor: 'var(--snack-green-dark)', color: '#FFFFFF', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}
                >
                  {isSaving ? 'Salvando...' : (editingTx ? 'Salvar Alterações' : 'Confirmar Lançamento')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
