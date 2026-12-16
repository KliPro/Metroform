const API_URL = 'https://metroform-backend.onrender.com';

// ==========================================
// VERIFICAÇÃO DE SESSÃO DO GESTOR RH
// ==========================================
const adminStr = localStorage.getItem('adminLogado') || localStorage.getItem('rhLogado');
const adminLogado = adminStr ? JSON.parse(adminStr) : null;

let candidaturaSelecionadaId = null;

if (!adminLogado || !adminLogado.email) {
    alert('Você precisa estar logado para aceder a esta página.');
    window.location.href = 'index.html';
} else {
    const nomeGestorEl = document.querySelector('.rh-perfil-topo .nome-gestor');
    if (nomeGestorEl) {
        nomeGestorEl.textContent = adminLogado.nome || 'Gestor RH';
    }
    carregarPainelRH();
}

function logoutGestor() {
    localStorage.removeItem('adminLogado');
    localStorage.removeItem('rhLogado');
    localStorage.removeItem('candidatoLogado');
    window.location.href = 'index.html';
}

function escaparHtml(valor) {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function urlUpload(nomeArquivo) {
    return `${API_URL}/uploads/${encodeURIComponent(nomeArquivo)}`;
}

// ==========================================
// CARREGAMENTO GERAL DO PAINEL RH
// ==========================================
async function carregarPainelRH() {
    await Promise.all([
        carregarCandidaturasRH(),
        carregarBancoTalentosRH(),
        carregarVagasRH()
    ]);
}

async function carregarCandidaturasRH() {
    const tbody = document.getElementById('tabela-candidatos-rh');
    const contadorCandidatos = document.getElementById('contador-candidatos');
    if (!tbody) return;

    try {
        const resposta = await fetch(`${API_URL}/api/candidaturas`);
        if (!resposta.ok) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;">Nenhuma candidatura encontrada.</td></tr>`;
            if (contadorCandidatos) contadorCandidatos.textContent = '0';
            return;
        }

        const candidaturas = await resposta.json();
        if (contadorCandidatos) {
            contadorCandidatos.textContent = String(candidaturas.length);
        }

        if (!Array.isArray(candidaturas) || candidaturas.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;">Nenhum candidato inscrito até ao momento.</td></tr>`;
            return;
        }

        tbody.innerHTML = '';
        candidaturas.forEach((item) => {
            const idCand = item.id_candidatura || item.id;
            const statusTexto = String(item.status_candidatura || 'Em Análise').trim();
            const statusLower = statusTexto.toLowerCase();
            let classeStatus = 'status-analise';
            if (statusLower === 'aprovado') classeStatus = 'status-aprovado';
            else if (statusLower === 'reprovado') classeStatus = 'status-reprovado';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${escaparHtml(item.nome || item.nome_candidato || 'Candidato')}</td>
                <td>${escaparHtml(item.titulo || item.titulo_vaga || '-')}</td>
                <td>${escaparHtml(item.setor || '-')}</td>
                <td><span class="status-badge ${classeStatus}">${escaparHtml(statusTexto)}</span></td>
                <td>
                    <button type="button" class="btn-acao-ver" onclick="abrirDetalhesCandidatura(${escaparHtml(idCand)})">
                        Ver Perfil
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (erro) {
        console.error('Erro ao carregar candidaturas no RH:', erro);
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;">Erro ao carregar candidaturas.</td></tr>`;
    }
}

async function abrirDetalhesCandidatura(idCandidatura) {
    candidaturaSelecionadaId = idCandidatura;
    try {
        const resposta = await fetch(`${API_URL}/api/candidaturas`);
        if (!resposta.ok) return;
        const lista = await resposta.json();
        const item = lista.find((c) => Number(c.id_candidatura || c.id) === Number(idCandidatura));
        if (!item) return;

        document.getElementById('modal-nome').textContent = item.nome || item.nome_candidato || '---';
        document.getElementById('modal-email').textContent = item.email || '---';
        document.getElementById('modal-telefone').textContent = item.telefone || 'Não informado';
        document.getElementById('modal-cidade').textContent = item.cidade || 'Não informada';
        document.getElementById('modal-formacao').textContent = item.formacao || 'Não informada';
        document.getElementById('modal-vaga').textContent = item.titulo || item.titulo_vaga || '---';
        document.getElementById('modal-setor').textContent = item.setor || '---';
        document.getElementById('modal-resumo').textContent = item.resumo || 'Sem resumo profissional cadastrado.';

        const pdfContainer = document.getElementById('modal-pdf-container');
        if (pdfContainer) {
            if (item.curriculo_pdf && item.curriculo_pdf !== 'null' && item.curriculo_pdf !== 'undefined') {
                pdfContainer.innerHTML = `<a href="${escaparHtml(urlUpload(item.curriculo_pdf))}" target="_blank" rel="noopener">Abrir Currículo (PDF)</a>`;
            } else {
                pdfContainer.textContent = 'Nenhum PDF anexado.';
            }
        }

        const modal = document.getElementById('modal-curriculo');
        if (modal) {
            modal.style.display = 'flex';
            modal.classList.remove('oculto');
        }
    } catch (erro) {
        console.error('Erro ao abrir detalhes da candidatura:', erro);
    }
}

function fecharModal() {
    const modal = document.getElementById('modal-curriculo');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('oculto');
    }
    candidaturaSelecionadaId = null;
}

async function atualizarStatusCandidatura(novoStatus) {
    if (!candidaturaSelecionadaId) return;

    try {
        const resposta = await fetch(`${API_URL}/api/candidaturas/${candidaturaSelecionadaId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status_candidatura: novoStatus })
        });
        const resultado = await resposta.json();

        if (resposta.ok) {
            alert(resultado.mensagem || `Candidatura marcada como ${novoStatus}.`);
            fecharModal();
            carregarCandidaturasRH();
        } else {
            alert(resultado.erro || 'Erro ao atualizar status da candidatura.');
        }
    } catch (erro) {
        console.error('Erro ao atualizar status:', erro);
        alert('Não foi possível conectar ao servidor.');
    }
}

// ==========================================
// BANCO GERAL DE TALENTOS (RH)
// ==========================================
async function carregarBancoTalentosRH() {
    const tbody = document.getElementById('tabela-banco-talentos');
    if (!tbody) return;

    try {
        const resposta = await fetch(`${API_URL}/api/banco-talentos`);
        if (!resposta.ok) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">Nenhum currículo no banco de talentos.</td></tr>`;
            return;
        }

        const talentos = await resposta.json();
        if (!Array.isArray(talentos) || talentos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">Nenhum currículo enviado até ao momento.</td></tr>`;
            return;
        }

        tbody.innerHTML = '';
        talentos.forEach((t) => {
            const idTalento = t.id_talento || t.id;
            const linkPdf = t.curriculo_pdf
                ? `<a href="${escaparHtml(urlUpload(t.curriculo_pdf))}" target="_blank" rel="noopener">Ver PDF</a>`
                : 'Não enviado';
            const dataFormatada = t.data_envio ? new Date(t.data_envio).toLocaleDateString('pt-BR') : '-';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${escaparHtml(t.nome)}</td>
                <td>${escaparHtml(t.email)}</td>
                <td>${escaparHtml(t.telefone || '-')}</td>
                <td>${linkPdf}</td>
                <td>${escaparHtml(dataFormatada)}</td>
                <td>
                    <button type="button" class="btn-excluir-vaga" onclick="excluirTalento(${escaparHtml(idTalento)})">
                        Excluir
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (erro) {
        console.error('Erro ao carregar banco de talentos:', erro);
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">Erro ao carregar banco de talentos.</td></tr>`;
    }
}

async function excluirTalento(idTalento) {
    if (!confirm('Deseja realmente remover este currículo do banco de talentos?')) return;

    try {
        const resposta = await fetch(`${API_URL}/api/banco-talentos/${idTalento}`, {
            method: 'DELETE'
        });
        if (resposta.ok) {
            carregarBancoTalentosRH();
        } else {
            const dados = await resposta.json().catch(() => ({}));
            alert(dados.erro || 'Erro ao excluir registo.');
        }
    } catch (erro) {
        console.error('Erro ao excluir talento:', erro);
        alert('Erro de conexão ao excluir registo.');
    }
}

// ==========================================
// GESTÃO DE VAGAS (RH)
// ==========================================
async function carregarVagasRH() {
    const listaVagas = document.getElementById('lista-vagas-rh');
    const contadorVagas = document.getElementById('contador-vagas');
    if (!listaVagas) return;

    try {
        const resposta = await fetch(`${API_URL}/api/vagas`);
        if (!resposta.ok) {
            listaVagas.innerHTML = '<p>Não foi possível carregar as vagas.</p>';
            if (contadorVagas) contadorVagas.textContent = '0';
            return;
        }

        const vagas = await resposta.json();
        if (contadorVagas) {
            contadorVagas.textContent = String(vagas.length);
        }

        if (!Array.isArray(vagas) || vagas.length === 0) {
            listaVagas.innerHTML = '<p style="color:#666;">Nenhuma vaga cadastrada no momento.</p>';
            return;
        }

        listaVagas.innerHTML = '';
        vagas.forEach((vaga) => {
            const idVaga = vaga.id_vaga || vaga.id;
            const item = document.createElement('div');
            item.className = 'item-vaga-rh';
            item.innerHTML = `
                <div>
                    <strong>${escaparHtml(vaga.titulo)}</strong> — ${escaparHtml(vaga.setor)} (${escaparHtml(vaga.localizacao || 'Guarulhos / SP')})
                    <p style="margin:4px 0 0;font-size:13px;color:#555;">${escaparHtml(vaga.requisitos || '')}</p>
                </div>
                <button type="button" class="btn-excluir-vaga" onclick="excluirVaga(${escaparHtml(idVaga)})">
                    Excluir Vaga
                </button>
            `;
            listaVagas.appendChild(item);
        });
    } catch (erro) {
        console.error('Erro ao carregar vagas no RH:', erro);
        listaVagas.innerHTML = '<p>Erro ao carregar vagas.</p>';
    }
}

function abrirModalVaga() {
    const modal = document.getElementById('modal-nova-vaga');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.remove('oculto');
    }
}

function fecharModalVaga() {
    const modal = document.getElementById('modal-nova-vaga');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.add('oculto');
    }
}

const formCadastrarVaga = document.getElementById('form-cadastrar-vaga');
if (formCadastrarVaga) {
    formCadastrarVaga.addEventListener('submit', async (e) => {
        e.preventDefault();

        const novaVaga = {
            titulo: document.getElementById('input-titulo-vaga').value.trim(),
            setor: document.getElementById('input-setor-vaga').value.trim(),
            localizacao: document.getElementById('input-local-vaga').value.trim(),
            requisitos: document.getElementById('input-requisitos-vaga').value.trim()
        };

        try {
            const resposta = await fetch(`${API_URL}/api/vagas`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(novaVaga)
            });
            const resultado = await resposta.json();

            if (resposta.ok) {
                alert(resultado.mensagem || 'Vaga publicada com sucesso!');
                formCadastrarVaga.reset();
                fecharModalVaga();
                carregarVagasRH();
            } else {
                alert(resultado.erro || 'Erro ao publicar vaga.');
            }
        } catch (erro) {
            console.error('Erro ao cadastrar vaga:', erro);
            alert('Não foi possível conectar ao servidor.');
        }
    });
}

async function excluirVaga(idVaga) {
    if (!confirm('Deseja realmente excluir esta vaga?')) return;

    try {
        const resposta = await fetch(`${API_URL}/api/vagas/${idVaga}`, {
            method: 'DELETE'
        });
        if (resposta.ok) {
            carregarVagasRH();
        } else {
            const dados = await resposta.json().catch(() => ({}));
            alert(dados.erro || 'Erro ao excluir vaga.');
        }
    } catch (erro) {
        console.error('Erro ao excluir vaga:', erro);
        alert('Erro de conexão ao excluir vaga.');
    }
}