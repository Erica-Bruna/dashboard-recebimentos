const CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRUhYAMLxTCQCda-UC3miYvm6FnslYgxozIcC0532lU_Jwt2Xp7OnOJkjdvh2r3gyaKj7l2zm965_g4/pub?gid=1540801849&single=true&output=csv';
let graficoPizza = null;
let todosDadosGlobais = [];
let timerFiltro = null;

function parseValorBR(valorTexto) {
  if (!valorTexto) return 0;
  if (typeof valorTexto === 'number') return valorTexto;
  const limpo = valorTexto.toString().replace(/\./g, '').replace(',', '.').trim();
  return parseFloat(limpo) || 0;
}

function parseDataBR(dataTexto) {
  if (!dataTexto) return null;
  const partes = dataTexto.trim().split('/');
  if (partes.length !== 3) return null;
  const dia = parseInt(partes[0], 10);
  const mes = parseInt(partes[1], 10) - 1;
  const ano = parseInt(partes[2], 10);
  return new Date(ano, mes, dia, 12, 0, 0);
}

function formatarMoeda(valor) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

window.addEventListener('DOMContentLoaded', () => {
  definirDatasPadrao();
  carregarDashboard();
});

function definirDatasPadrao() {
  const inputInicio = document.getElementById('filtro-data-inicio');
  const inputFim = document.getElementById('filtro-data-fim');
  
  const hoje = new Date();
  const primeiroDia = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const ultimoDia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);

  const formatarDataInput = (d) => {
    const ano = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  };

  if (inputInicio && !inputInicio.value) inputInicio.value = formatarDataInput(primeiroDia);
  if (inputFim && !inputFim.value) inputFim.value = formatarDataInput(ultimoDia);
}

function limparFiltros() {
  definirDatasPadrao();
  const inputCliente = document.getElementById('filtro-cliente');
  if (inputCliente) inputCliente.value = "";
  carregarDashboard();
}

// Função com atraso para evitar travamentos ao digitar rapidamente
function acionarFiltroComAtraso() {
  clearTimeout(timerFiltro);
  timerFiltro = setTimeout(() => {
    processarEExibirDashboardGeral();
  }, 300);
}

function carregarDashboard() {
  Papa.parse(CSV_URL, {
    download: true,
    header: true,
    skipEmptyLines: true,
    complete: function(results) {
      const dados = results.data;
      if (!dados || dados.length === 0) return;

      todosDadosGlobais = dados;

      // Lê a data e hora da última atualização da primeira linha da planilha
      let textoAtualizacao = "Não informada";
      if (dados.length > 0) {
        const primeiroItem = dados[0];
        const chaves = Object.keys(primeiroItem);
        const chaveAtualizacao = chaves.find(k => k.trim().toLowerCase().includes('ultima') || k.trim().toLowerCase().includes('atualizacao'));
        
        if (chaveAtualizacao && primeiroItem[chaveAtualizacao]) {
          textoAtualizacao = primeiroItem[chaveAtualizacao].toString().trim();
        }
      }

      const elementoAtualizacao = document.getElementById('info-ultima-atualizacao');
      if (elementoAtualizacao) {
        elementoAtualizacao.innerText = `Última atualização da planilha: ${textoAtualizacao}`;
      }

      popularDatalistClientes(dados);
      processarEExibirDashboardGeral();
    }
  });
}

function popularDatalistClientes(dados) {
  const datalist = document.getElementById('lista-clientes');
  if (!datalist) return;

  // Evita reescrever se já estiver populado para poupar processamento
  if (datalist.children.length > 0) return;

  const clientesSet = new Set();
  dados.forEach(item => {
    const chaves = Object.keys(item);
    const getColuna = (nome) => {
      const chave = chaves.find(k => k.trim().toLowerCase() === nome.toLowerCase());
      return chave ? item[chave] : '';
    };
    
    const cliente = getColuna('Cliente') || getColuna('Razão Social');
    if (cliente && cliente.toString().trim() !== '') {
      clientesSet.add(cliente.toString().trim());
    }
  });

  const clientesOrdenados = Array.from(clientesSet).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  
  // Criação em lote para máxima performance
  const fragmento = document.createDocumentFragment();
  clientesOrdenados.forEach(cli => {
    const option = document.createElement('option');
    option.value = cli;
    fragmento.appendChild(option);
  });
  datalist.appendChild(fragmento);
}

function processarEExibirDashboardGeral(filtroCategoriaForcado = null) {
  const inputInicio = document.getElementById('filtro-data-inicio');
  const inputFim = document.getElementById('filtro-data-fim');
  const inputCliente = document.getElementById('filtro-cliente');

  let dataInicio = new Date();
  let dataFim = new Date();

  if (inputInicio && inputInicio.value) {
    const [a, m, d] = inputInicio.value.split('-');
    dataInicio = new Date(parseInt(a, 10), parseInt(m, 10) - 1, parseInt(d, 10), 0, 0, 0);
  }

  if (inputFim && inputFim.value) {
    const [a, m, d] = inputFim.value.split('-');
    dataFim = new Date(parseInt(a, 10), parseInt(m, 10) - 1, parseInt(d, 10), 23, 59, 59);
  }

  const tituloTabela = document.getElementById('titulo-tabela-dia');
  if (tituloTabela) {
    tituloTabela.innerText = `Recebimentos de ${dataInicio.toLocaleDateString('pt-BR')} até ${dataFim.toLocaleDateString('pt-BR')}`;
  }

  const filtroClienteTexto = inputCliente ? inputCliente.value.trim().toLowerCase() : "";

  let totalReceberPeriodo = 0;
  let totalRecebidoCaixa = 0;
  let totalAtrasadoPeriodo = 0;

  const tbodyDia = document.getElementById('tb-dia');
  if (tbodyDia) tbodyDia.innerHTML = '';

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  let linhasParaExibir = [];

  todosDadosGlobais.forEach(item => {
    const chaves = Object.keys(item);
    const getColuna = (nome) => {
      const chave = chaves.find(k => k.trim().toLowerCase() === nome.toLowerCase());
      return chave ? item[chave] : '';
    };

    const cliente = (getColuna('Cliente') || getColuna('Razão Social') || 'Cliente Não Identificado').toString().trim();
    const vencimentoTexto = getColuna('Vencimento');
    const ultimoRecebimentoTexto = getColuna('Último Recebimento');
    const status = getColuna('Status').toString().trim().toLowerCase();
    const notaFiscal = getColuna('Nota Fiscal') || getColuna('NF') || getColuna('Nº NF') || '-';

    const valorOriginal = parseValorBR(getColuna('Valor'));
    const valorRecebido = parseValorBR(getColuna('Valor Recebido'));
    
    const dataVencimento = parseDataBR(vencimentoTexto);
    const dataUltimoRecebimento = parseDataBR(ultimoRecebimentoTexto);

    if (!dataVencimento) return;

    if (filtroClienteTexto !== "") {
      if (!cliente.toLowerCase().includes(filtroClienteTexto)) {
        return;
      }
    }

    const vencimentoNoPeriodo = dataVencimento >= dataInicio && dataVencimento <= dataFim;
    const dataPagamento = dataUltimoRecebimento || (status === 'recebido' ? dataVencimento : null);
    const jaFoiPago = (status === 'recebido' || (dataUltimoRecebimento !== null && !isNaN(dataUltimoRecebimento)));

    if (vencimentoNoPeriodo && !jaFoiPago) {
      if (status === 'atrasado' || dataVencimento < hoje) {
        totalAtrasadoPeriodo += valorOriginal;
      } else {
        totalReceberPeriodo += valorOriginal;
      }
    }

    const pagoNoPeriodo = dataPagamento && (dataPagamento >= dataInicio && dataPagamento <= dataFim);
    if (pagoNoPeriodo) {
      const valorExibicaoLinha = valorRecebido > 0 ? valorRecebido : valorOriginal;
      totalRecebidoCaixa += valorExibicaoLinha;
    }

    let categoriaLinha = null;
    let valorLinhaExibicao = valorOriginal;

    if (pagoNoPeriodo) {
      categoriaLinha = 'Recebido';
      valorLinhaExibicao = valorRecebido > 0 ? valorRecebido : valorOriginal;
    } else if (vencimentoNoPeriodo && !jaFoiPago) {
      if (status === 'atrasado' || dataVencimento < hoje) {
        categoriaLinha = 'Atrasados';
      } else {
        categoriaLinha = 'A Receber';
      }
    }

    if (categoriaLinha) {
      let incluirNaTabela = true;
      if (filtroCategoriaForcado) {
        incluirNaTabela = (categoriaLinha === filtroCategoriaForcado);
      }

      if (incluirNaTabela) {
        let tagStatus = '';
        if (categoriaLinha === 'Recebido') {
          tagStatus = '<span style="color: #E85D17; font-weight: bold;">(Recebido)</span>';
        } else if (categoriaLinha === 'Atrasados') {
          tagStatus = '<span style="color: #e74c3c; font-weight: bold;">(Atrasado)</span>';
        } else {
          tagStatus = '<span style="color: #3498db; font-weight: bold;">(A Receber)</span>';
        }

        linhasParaExibir.push({
          html: `
            <tr>
              <td><strong>${cliente}</strong> ${tagStatus}</td>
              <td>${vencimentoTexto}</td>
              <td><span style="color: #A0A0A0;">${notaFiscal}</span></td>
              <td>${formatarMoeda(valorLinhaExibicao)}</td>
            </tr>`,
          valorSoma: valorLinhaExibicao
        });
      }
    }
  });

  let somaFiltrada = 0;
  let htmlFinalTabela = '';
  linhasParaExibir.forEach(l => {
    htmlFinalTabela += l.html;
    somaFiltrada += l.valorSoma;
  });

  if (tbodyDia) {
    if (linhasParaExibir.length > 0) {
      const textoRodape = filtroCategoriaForcado ? `Total (${filtroCategoriaForcado}):` : 'Total Recebido no Período:';
      const valorRodape = filtroCategoriaForcado === 'Recebido' || !filtroCategoriaForcado ? totalRecebidoCaixa : somaFiltrada;

      htmlFinalTabela += `
        <tr style="background-color: #252525; font-weight: bold; border-top: 2px solid #E85D17;">
          <td colspan="3" style="text-align: right; font-size: 1.05em; color: #FFFFFF;">${textoRodape}</td>
          <td style="color: #E85D17; font-size: 1.1em;">${formatarMoeda(valorRodape)}</td>
        </tr>`;
    } else {
      htmlFinalTabela = `
        <tr>
          <td colspan="4" style="text-align: center; color: #A0A0A0;">Nenhum registro encontrado para esta seleção.</td>
        </tr>`;
    }
    tbodyDia.innerHTML = htmlFinalTabela;
  }

  document.getElementById('kpi-total-receber').innerText = formatarMoeda(totalReceberPeriodo);
  document.getElementById('kpi-total-recebido').innerText = formatarMoeda(totalRecebidoCaixa);
  document.getElementById('kpi-total-atrasado').innerText = formatarMoeda(totalAtrasadoPeriodo);

  if (!filtroCategoriaForcado) {
    renderizarGraficoPizza(totalRecebidoCaixa, totalReceberPeriodo, totalAtrasadoPeriodo, dataInicio, dataFim);
  }
}

function renderizarGraficoPizza(recebido, receber, atrasados, dataInicio, dataFim) {
  const ctx = document.getElementById('graficoPizzaGeral').getContext('2d');

  if (graficoPizza) graficoPizza.destroy();

  graficoPizza = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: ['Recebido', 'A Receber', 'Atrasados'],
      datasets: [{
        data: [recebido, receber, atrasados],
        backgroundColor: ['#E85D17', '#3498db', '#e74c3c'],
        borderColor: '#1A1A1A',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      onClick: (event, elements) => {
        if (elements.length > 0) {
          const indexClicado = elements[0].index;
          const labelClicado = graficoPizza.data.labels[indexClicado];
          
          const tituloTabela = document.getElementById('titulo-tabela-dia');
          if (tituloTabela) {
            tituloTabela.innerText = `Filtro: ${labelClicado} (${dataInicio.toLocaleDateString('pt-BR')} até ${dataFim.toLocaleDateString('pt-BR')})`;
          }

          processarEExibirDashboardGeral(labelClicado);
        }
      },
      plugins: {
        legend: { 
          position: 'bottom',
          labels: { color: '#FFFFFF' }
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              const valor = context.raw || 0;
              return ` ${context.label}: ${formatarMoeda(valor)}`;
            }
          }
        }
      }
    }
  });
}

function exportarTabelaCSV() {
  try {
    const tbody = document.getElementById('tb-dia');
    if (!tbody) {
      alert('Tabela de recebimentos não encontrada.');
      return;
    }

    const linhas = tbody.querySelectorAll('tr');
    if (linhas.length === 0) {
      alert('Não há dados na tabela para exportar.');
      return;
    }

    const textoUnico = tbody.innerText || '';
    if (linhas.length === 1 && textoUnico.includes('Nenhum registro encontrado')) {
      alert('Nenhum registro encontrado para exportar com os filtros atuais.');
      return;
    }

    const separador = ';';
    const linhasCSV = [];
    linhasCSV.push(['Cliente', 'Status', 'Vencimento', 'NF', 'Valor'].join(separador));

    linhas.forEach((tr) => {
      const colunas = tr.querySelectorAll('td');
      if (colunas.length === 0) return;

      if (colunas.length === 2) {
        const labelTotal = (colunas[0].innerText || '').trim().replace(/"/g, '""');
        const valorTotal = (colunas[1].innerText || '').trim().replace(/"/g, '""');
        linhasCSV.push([`"${labelTotal}"`, '', '', '', `"${valorTotal}"`].join(separador));
        return;
      }

      if (colunas.length >= 4) {
        const textoClienteCompleto = (colunas[0].innerText || '').trim();
        const vencimento = (colunas[1].innerText || '').trim();
        const nf = (colunas[2].innerText || '').trim();
        const valor = (colunas[3].innerText || '').trim();

        let cliente = textoClienteCompleto;
        let status = '';
        const matchStatus = textoClienteCompleto.match(/\(([^)]+)\)\s*$/);
        if (matchStatus) {
          status = matchStatus[1].trim();
          cliente = textoClienteCompleto.replace(matchStatus[0], '').trim();
        }

        const formatarCelula = (val) => `"${String(val).replace(/"/g, '""')}"`;

        linhasCSV.push([
          formatarCelula(cliente),
          formatarCelula(status),
          formatarCelula(vencimento),
          formatarCelula(nf),
          formatarCelula(valor)
        ].join(separador));
      }
    });

    const conteudoCSV = '\uFEFF' + linhasCSV.join('\r\n');
    const blob = new Blob([conteudoCSV], { type: 'text/csv;charset=utf-8;' });

    const dataInicio = document.getElementById('filtro-data-inicio')?.value || 'inicio';
    const dataFim = document.getElementById('filtro-data-fim')?.value || 'fim';
    const nomeArquivo = `recebimentos_reach_${dataInicio}_a_${dataFim}.csv`;

    // Suporte para navegadores antigos com msSaveOrOpenBlob
    if (window.navigator && window.navigator.msSaveOrOpenBlob) {
      window.navigator.msSaveOrOpenBlob(blob, nomeArquivo);
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    link.style.display = 'none';

    document.body.appendChild(link);
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));

    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 1000);
  } catch (erro) {
    console.error('Erro ao exportar CSV:', erro);
    alert('Não foi possível gerar o arquivo para download.');
  }
}
