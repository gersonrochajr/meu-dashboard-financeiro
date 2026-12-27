const supabaseUrl = "https://mojdiaadwjopfofmcdlp.supabase.co";
const supabaseKey = "sb_publishable_BMDS9EQEk59_5n_5ZqPYGQ_wXMjqFil";
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

let contasAtuais = [];
let graficoPizza = null;
let resumoAtual = {
    rendaMensal: 0,
    totalCasa: 0,
    totalPessoal: 0,
    totalGeral: 0,
    parteParceiro: 0,
    meusGastos: 0,
    sobraMensal: 0,
    totalPago: 0
};

// Define o mês atual automaticamente no seletor
const mesSeletor = document.getElementById('mes-seletor');
const hoje = new Date();
mesSeletor.value = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;

// Carrega renda e títulos editados salvos no navegador
const rendaInput = document.getElementById('renda-mensal-input');
const rendaSalva = localStorage.getItem('financas_renda_mensal');
if (rendaSalva !== null) rendaInput.value = rendaSalva;

rendaInput.addEventListener('input', () => {
    localStorage.setItem('financas_renda_mensal', rendaInput.value);
    calcularResumo();
});

document.querySelectorAll('.card-title-edit').forEach(input => {
    const salvo = localStorage.getItem('financas_titulo_' + input.id);
    if (salvo) input.value = salvo;
    input.addEventListener('input', () => {
        localStorage.setItem('financas_titulo_' + input.id, input.value);
    });
});

function formatarMoeda(valor) {
    return `R$ ${valor.toFixed(2).replace('.', ',')}`;
}

async function carregarContas() {
    try {
        const { data, error } = await supabaseClient
            .from('contaspessoais')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Erro ao buscar contas:', error.message);
            return;
        }

        contasAtuais = data || [];
        const container = document.getElementById('tabela-contas');
        container.innerHTML = '';

        if (contasAtuais.length > 0) {
            contasAtuais.forEach(conta => {
                const isPessoal = conta.tipo_conta === 'pessoal';
                const badge = isPessoal
                    ? '<span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">👤 Pessoal (100%)</span>'
                    : '<span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">🏠 Casa (50/50)</span>';

                const divConta = document.createElement('div');
                divConta.className = "py-3 flex flex-wrap justify-between items-center gap-3";
                divConta.innerHTML = `
                    <div class="flex items-center gap-3">
                        <input type="checkbox" ${conta.pago ? 'checked' : ''} onchange="alternarPago(${conta.id}, this.checked)" class="w-5 h-5 accent-emerald-600 cursor-pointer">
                        <div>
                            <p class="font-medium ${conta.pago ? 'line-through text-slate-400' : 'text-slate-800'}">${conta.nome_conta || 'Conta sem nome'}</p>
                            <div class="mt-0.5">${badge}</div>
                        </div>
                    </div>
                    <div class="flex items-center gap-4">
                        <span class="font-bold ${conta.pago ? 'text-emerald-600' : 'text-slate-700'}">${formatarMoeda(parseFloat(conta.valor_conta) || 0)}</span>
                        <button onclick="apagarConta(${conta.id})" class="text-red-600 hover:text-red-800 font-bold px-2.5 py-1 text-sm bg-red-50 rounded">Excluir</button>
                    </div>
                `;
                container.appendChild(divConta);
            });
        } else {
            container.innerHTML = '<p class="text-sm text-slate-500 py-4 text-center">Nenhuma conta cadastrada ainda.</p>';
        }

        calcularResumo();
    } catch (err) {
        console.error('Erro inesperado:', err);
    }
}

function calcularResumo() {
    const rendaMensal = parseFloat(rendaInput.value) || 0;

    let totalCasa = 0;
    let totalPessoal = 0;
    let totalPago = 0;

    contasAtuais.forEach(item => {
        const valor = parseFloat(item.valor_conta) || 0;
        if (item.tipo_conta === 'pessoal') {
            totalPessoal += valor;
        } else {
            totalCasa += valor;
        }
        if (item.pago) {
            totalPago += valor;
        }
    });

    const totalGeral = totalCasa + totalPessoal;
    const parteParceiro = totalCasa * 0.5;
    const meusGastos = (totalCasa * 0.5) + totalPessoal;
    const sobraMensal = rendaMensal - meusGastos;

    resumoAtual = { rendaMensal, totalCasa, totalPessoal, totalGeral, parteParceiro, meusGastos, sobraMensal, totalPago };

    document.getElementById('contribuicao-parceiro-output').innerText = formatarMoeda(parteParceiro);
    document.getElementById('total-meus-gastos').innerText = formatarMoeda(meusGastos);
    document.getElementById('total-casal').innerText = formatarMoeda(totalCasa);
    document.getElementById('sobra-mensal').innerText = formatarMoeda(sobraMensal);
    document.getElementById('balanco-final').innerText = formatarMoeda(totalCasa);

    // Alerta de limite de gastos
    const limiteSalvo = parseFloat(localStorage.getItem('financas_limite_gastos')) || 0;
    const alertaDiv = document.getElementById('alerta-limite');
    if (limiteSalvo > 0 && meusGastos > limiteSalvo) {
        document.getElementById('alerta-limite-texto').innerText =
            `⚠️ Atenção: seus gastos (${formatarMoeda(meusGastos)}) ultrapassaram o limite de ${formatarMoeda(limiteSalvo)}!`;
        alertaDiv.classList.remove('hidden');
    } else {
        alertaDiv.classList.add('hidden');
    }

    // Barra de Progresso
    const percentual = totalGeral > 0 ? (totalPago / totalGeral) * 100 : 0;
    const faltaPagar = Math.max(totalGeral - totalPago, 0);

    document.getElementById('progresso-barra').style.width = `${percentual.toFixed(0)}%`;
    document.getElementById('progresso-texto').innerText = `Pago ${formatarMoeda(totalPago)} de ${formatarMoeda(totalGeral)} • Falta ${formatarMoeda(faltaPagar)}`;

    atualizarGrafico(totalCasa, totalPessoal);
}

function atualizarGrafico(totalCasa, totalPessoal) {
    const ctx = document.getElementById('grafico-pizza').getContext('2d');

    if (graficoPizza) {
        graficoPizza.data.datasets[0].data = [totalCasa, totalPessoal];
        graficoPizza.update();
        return;
    }

    graficoPizza = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['Contas da Casa', 'Gastos Pessoais'],
            datasets: [{
                data: [totalCasa, totalPessoal],
                backgroundColor: ['#3b82f6', '#9333ea'],
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });
}

async function adicionarConta(event) {
    event.preventDefault();

    const nome = document.getElementById('nome-conta').value;
    const valor = parseFloat(document.getElementById('valor-conta').value);
    const tipo = document.getElementById('tipo-conta').value;

    try {
        const { error } = await supabaseClient
            .from('contaspessoais')
            .insert([{ nome_conta: nome, valor_conta: valor, tipo_conta: tipo, pago: false }]);

        if (error) {
            alert('Erro ao salvar: ' + error.message);
            return;
        }

        document.getElementById('nome-conta').value = '';
        document.getElementById('valor-conta').value = '';
        carregarContas();
    } catch (err) {
        console.error('Erro inesperado ao salvar:', err);
    }
}

async function alternarPago(id, pago) {
    try {
        const { error } = await supabaseClient
            .from('contaspessoais')
            .update({ pago: pago })
            .eq('id', id);

        if (error) {
            alert('Erro ao marcar como pago: ' + error.message);
            return;
        }

        carregarContas();
    } catch (err) {
        console.error('Erro inesperado ao atualizar:', err);
    }
}

async function apagarConta(id) {
    try {
        const { error } = await supabaseClient
            .from('contaspessoais')
            .delete()
            .eq('id', id);

        if (error) {
            alert('Erro ao apagar: ' + error.message);
            return;
        }

        carregarContas();
    } catch (err) {
        console.error('Erro inesperado ao apagar:', err);
    }
}

// --- EXPORTAÇÃO EXCEL (COM LARGURA AUTOMÁTICA E MOEDA) ---
function exportarExcel() {
    if (contasAtuais.length === 0) {
        alert('Não há contas cadastradas para exportar.');
        return;
    }

    const linhas = [
        ['Descrição', 'Tipo', 'Valor (R$)', 'Status'],
        ...contasAtuais.map(c => [
            c.nome_conta || 'Sem nome',
            c.tipo_conta === 'pessoal' ? 'Pessoal (100%)' : 'Casa (50/50)',
            parseFloat(c.valor_conta) || 0,
            c.pago ? 'Pago' : 'Pendente'
        ]),
        [],
        ['RESUMO DO MÊS', '', '', ''],
        ['Minha Renda Mensal', '', resumoAtual.rendaMensal, ''],
        ['Parte da Marcelle (50% Casa)', '', resumoAtual.parteParceiro, ''],
        ['Meus Gastos no Mês', '', resumoAtual.meusGastos, ''],
        ['Total Geral da Casa (100%)', '', resumoAtual.totalCasa, ''],
        ['Minha Sobra Mensal', '', resumoAtual.sobraMensal, '']
    ];

    const ws = XLSX.utils.aoa_to_sheet(linhas);

    // Define larguras generosas para não cortar nada no Excel bloqueado
    ws['!cols'] = [
        { wch: 34 }, // Coluna A: Descrição
        { wch: 18 }, // Coluna B: Tipo
        { wch: 16 }, // Coluna C: Valor (R$)
        { wch: 14 }  // Coluna D: Status
    ];

    // Formata a coluna C (valores numéricos) como Moeda Brasileira
    const range = XLSX.utils.decode_range(ws['!ref']);
    for (let R = 1; R <= range.e.r; ++R) {
        const cellRef = XLSX.utils.encode_cell({ r: R, c: 2 });
        if (ws[cellRef] && typeof ws[cellRef].v === 'number') {
            ws[cellRef].z = '"R$" #,##0.00';
        }
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Finanças');
    const mes = mesSeletor.value || 'mes';
    XLSX.writeFile(wb, `Financas_a_Dois_${mes}.xlsx`);
}

// --- EXPORTAÇÃO PDF ---
function exportarPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const mes = mesSeletor.value || 'Atual';

    doc.setFontSize(18);
    doc.setTextColor(16, 185, 129);
    doc.text(`Finanças a Dois — Relatório (${mes})`, 14, 20);

    doc.setDrawColor(200, 200, 200);
    doc.line(14, 24, 196, 24);

    doc.setFontSize(11);
    doc.setTextColor(40, 40, 40);
    doc.text(`Minha Renda Mensal: ${formatarMoeda(resumoAtual.rendaMensal)}`, 14, 34);
    doc.text(`Parte da Marcelle (50% Casa): ${formatarMoeda(resumoAtual.parteParceiro)}`, 14, 41);
    doc.text(`Meus Gastos no Mês: ${formatarMoeda(resumoAtual.meusGastos)}`, 14, 48);
    doc.text(`Total Geral da Casa (100%): ${formatarMoeda(resumoAtual.totalCasa)}`, 14, 55);
    doc.text(`Minha Sobra Mensal: ${formatarMoeda(resumoAtual.sobraMensal)}`, 14, 62);

    doc.line(14, 68, 196, 68);

    doc.setFontSize(13);
    doc.text('Contas Cadastradas:', 14, 77);

    doc.setFontSize(10);
    let y = 86;
    contasAtuais.forEach(c => {
        if (y > 280) {
            doc.addPage();
            y = 20;
        }
        const tipo = c.tipo_conta === 'pessoal' ? 'Pessoal' : 'Casa 50/50';
        const status = c.pago ? '[PAGO]' : '[PENDENTE]';
        const linha = `${status} ${c.nome_conta} (${tipo}) — ${formatarMoeda(parseFloat(c.valor_conta) || 0)}`;
        doc.text(linha, 14, y);
        y += 7;
    });

    doc.save(`Financas_a_Dois_${mes}.pdf`);
}

// --- BACKUP E CONFIGURAÇÕES ---
function fazerBackup() {
    const backup = {
        dataBackup: new Date().toISOString(),
        mes: mesSeletor.value,
        rendaMensal: rendaInput.value,
        limiteGastos: localStorage.getItem('financas_limite_gastos') || 0,
        contas: contasAtuais
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_financas_${mesSeletor.value || 'dados'}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function abrirConfig() {
    document.getElementById('input-limite-gastos').value = localStorage.getItem('financas_limite_gastos') || '';
    document.getElementById('modal-config').classList.remove('hidden');
}

function fecharConfig() {
    document.getElementById('modal-config').classList.add('hidden');
}

function salvarConfig() {
    const limite = parseFloat(document.getElementById('input-limite-gastos').value) || 0;
    localStorage.setItem('financas_limite_gastos', limite);
    calcularResumo();
    fecharConfig();
}

function restaurarTitulos() {
    document.querySelectorAll('.card-title-edit').forEach(input => {
        localStorage.removeItem('financas_titulo_' + input.id);
    });
    location.reload();
}

carregarContas();

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js');
}