/* Núcleo compartilhado das páginas internas: sessão, chamadas à API, menu lateral e utilitários.
   Todo texto vindo da API entra na tela por textContent (nunca innerHTML). */
(() => {
  "use strict";

  const API = window.API_BASE_URL;
  const K_TOKEN = "colaborae_token";
  const K_USER = "colaborae_usuario";

  const ROTULOS_PERFIL = { usuario: "Usuário", editor: "Editor", administrador: "Administrador" };
  const ROTULOS_STATUS = {
    pendente: "Em análise", aberto: "Aberto", em_andamento: "Em andamento",
    concluido: "Concluído", rejeitado: "Rejeitado", inativo: "Inativo"
  };
  const ROTULOS_INTERESSE = { pendente: "Aguardando resposta", aceito: "Aceito", recusado: "Recusado" };
  const ROTULOS_DENUNCIA = {
    pendente: "Pendente", em_analise: "Em análise", procedente: "Procedente", improcedente: "Improcedente"
  };
  const MODERADORES = ["administrador", "editor"];

  let exigeLogin = false;

  /* ---------- DOM ---------- */
  const $ = (id) => document.getElementById(id);

  function el(tag, classe, texto, atributos) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined && texto !== null) e.textContent = texto;
    if (atributos) Object.entries(atributos).forEach(([k, v]) => e.setAttribute(k, v));
    return e;
  }

  function botao(texto, classe, aoClicar) {
    const b = el("button", classe || "secondary-button", texto, { type: "button" });
    if (aoClicar) b.addEventListener("click", aoClicar);
    return b;
  }

  function limpar(no) { no.replaceChildren(); return no; }

  /* ---------- formatação ---------- */
  function formatarData(valor) {
    const d = new Date(valor);
    if (!valor || Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(d);
  }

  function formatarDataHora(valor) {
    const d = new Date(valor);
    if (!valor || Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
    }).format(d);
  }

  function inicial(nome) {
    return (nome || "?").trim().charAt(0).toUpperCase() || "?";
  }

  function selo(status, rotulos = ROTULOS_STATUS) {
    return el("span", `badge badge-${status}`, rotulos[status] || status);
  }

  /* ---------- sessão ---------- */
  function sessao() {
    const token = localStorage.getItem(K_TOKEN);
    const salvo = localStorage.getItem(K_USER);
    if (!token || !salvo) return null;
    try {
      return { token, usuario: JSON.parse(salvo) };
    } catch {
      encerrarSessao();
      return null;
    }
  }

  function usuario() { return sessao()?.usuario || null; }

  function salvarSessao(token, user) {
    localStorage.setItem(K_TOKEN, token);
    localStorage.setItem(K_USER, JSON.stringify(user));
  }

  function encerrarSessao() {
    localStorage.removeItem(K_TOKEN);
    localStorage.removeItem(K_USER);
  }

  function ehModerador(u) { return Boolean(u) && MODERADORES.includes(u.perfil); }

  function paginaAtual() {
    return location.pathname.split("/").pop() + location.search;
  }

  function irParaLogin() {
    location.href = `../index.html?next=${encodeURIComponent(paginaAtual())}`;
  }

  /* ---------- API ---------- */
  function mensagemDeErro(corpo) {
    let m = corpo?.detail || "Não foi possível concluir a solicitação.";
    if (Array.isArray(m)) {
      m = m.map((e) => String(e.msg || "Campo inválido").replace(/^Value error, /, "")).join(" ");
    }
    return m;
  }

  async function api(caminho, { method = "GET", corpo, auth = true } = {}) {
    const cabecalhos = {};
    const s = auth ? sessao() : null;
    if (s) cabecalhos.Authorization = `Bearer ${s.token}`;
    if (corpo !== undefined) cabecalhos["Content-Type"] = "application/json";

    let resposta;
    try {
      resposta = await fetch(`${API}${caminho}`, {
        method, headers: cabecalhos, body: corpo !== undefined ? JSON.stringify(corpo) : undefined
      });
    } catch {
      throw new Error("Não foi possível conectar à API. Confira se o servidor está iniciado.");
    }

    const dados = resposta.status === 204 ? null : await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      if (resposta.status === 401 && s) {
        encerrarSessao();
        if (exigeLogin) irParaLogin();
      }
      const erro = new Error(mensagemDeErro(dados));
      erro.status = resposta.status;
      throw erro;
    }
    return dados;
  }

  /* ---------- avisos e janelas ---------- */
  function aviso(mensagem, tipo = "info") {
    let area = $("toasts");
    if (!area) {
      area = el("div", "toasts", null, { id: "toasts", "aria-live": "polite" });
      document.body.appendChild(area);
    }
    const t = el("div", `toast ${tipo}`, mensagem);
    area.appendChild(t);
    setTimeout(() => t.remove(), tipo === "error" ? 6000 : 3500);
  }

  function modal(titulo, conteudo) {
    const fundo = el("div", "modal-backdrop");
    const caixa = el("div", "modal", null, { role: "dialog", "aria-modal": "true", "aria-label": titulo });
    const topo = el("div", "modal-head");
    const fechar = botao("×", "modal-close", () => encerrar());
    fechar.setAttribute("aria-label", "Fechar");
    topo.append(el("h3", "", titulo), fechar);
    caixa.append(topo, conteudo);
    fundo.appendChild(caixa);

    function aoTeclar(ev) { if (ev.key === "Escape") encerrar(); }
    function encerrar() {
      document.removeEventListener("keydown", aoTeclar);
      fundo.remove();
    }
    fundo.addEventListener("mousedown", (ev) => { if (ev.target === fundo) encerrar(); });
    document.addEventListener("keydown", aoTeclar);
    document.body.appendChild(fundo);
    const primeiro = caixa.querySelector("input, textarea, select, button.primary-button");
    if (primeiro) primeiro.focus();
    return encerrar;
  }

  function campo(rotulo, controle, dica) {
    const bloco = el("div", "field");
    const id = controle.id || `campo-${Math.random().toString(36).slice(2, 8)}`;
    controle.id = id;
    const l = el("label", "", rotulo, { for: id });
    bloco.append(l, controle);
    if (dica) bloco.appendChild(el("small", "", dica));
    return bloco;
  }

  /* ---------- menu lateral e topo ---------- */
  function itensMenu(u) {
    return [
      { id: "mural", href: "mural.html", icone: "⌂", texto: "Início", ver: true },
      { id: "meus-pedidos", href: "meus-pedidos.html", icone: "▤", texto: "Meus pedidos", ver: !!u },
      { id: "mensagens", href: "mensagens.html", icone: "✉", texto: "Mensagens", ver: !!u, selo: true },
      { id: "perfil", href: "perfil.html", icone: "○", texto: "Perfil", ver: !!u },
      { id: "moderacao", href: "moderacao.html", icone: "✔", texto: "Moderação", ver: ehModerador(u) },
      { id: "administracao", href: "administracao.html", icone: "⚙", texto: "Administração", ver: u?.perfil === "administrador" }
    ].filter((i) => i.ver);
  }

  function montarMenu(ativo, u) {
    const lado = limpar($("sidebar"));
    const marca = el("a", "brand", null, { href: "mural.html", "aria-label": "Colaboraê - mural" });
    marca.append(el("span", "brand-mark", "cê", { "aria-hidden": "true" }), el("span", "", "Colaboraê"));
    lado.append(marca, el("div", "sidebar-label", "MENU PRINCIPAL"));

    const nav = el("nav", "main-nav", null, { "aria-label": "Navegação principal" });
    itensMenu(u).forEach((i) => {
      const a = el("a", `nav-link${i.id === ativo ? " active" : ""}`, null, { href: i.href });
      if (i.id === ativo) a.setAttribute("aria-current", "page");
      a.append(el("span", "nav-icon", i.icone), el("span", "nav-text", i.texto));
      if (i.selo) a.append(el("span", "nav-badge", "0", { id: "badge-mensagens", hidden: "" }));
      nav.appendChild(a);
    });
    lado.appendChild(nav);

    const base = el("div", "sidebar-bottom");
    const nota = el("div", "sidebar-note");
    nota.append(
      el("span", "note-icon", "♡"),
      el("strong", "", "Um gesto faz diferença"),
      el("p", "", "Pequenas ações podem transformar o dia de alguém.")
    );
    base.appendChild(nota);
    if (u) {
      const sair = el("button", "nav-link logout-button", null, { type: "button" });
      sair.append(el("span", "nav-icon", "⇥"), el("span", "nav-text", "Sair"));
      sair.addEventListener("click", () => { encerrarSessao(); location.href = "mural.html"; });
      base.appendChild(sair);
    } else {
      const entrar = el("a", "nav-link", null, { href: `../index.html?next=${encodeURIComponent(paginaAtual())}` });
      entrar.append(el("span", "nav-icon", "↗"), el("span", "nav-text", "Entrar"));
      base.appendChild(entrar);
    }
    lado.appendChild(base);
  }

  function montarTopo(trilha, u) {
    const topo = limpar($("topbar"));
    const menu = el("button", "mobile-menu", "☰", { type: "button", id: "mobile-menu", "aria-label": "Abrir menu", "aria-expanded": "false" });
    const crumb = el("div", "breadcrumb");
    crumb.append("Colaboraê ", el("span", "", "/"), " ", el("strong", "", trilha || "Início"));
    const quem = el("div", "topbar-user");
    quem.append(el("div", "avatar", u ? inicial(u.nome) : "V", { "aria-hidden": "true" }));
    const meta = el("div", "user-meta");
    meta.append(
      el("strong", "", u ? u.nome : "Visitante"),
      el("span", "", u ? ROTULOS_PERFIL[u.perfil] || "Usuário" : "Navegando pelo mural")
    );
    quem.appendChild(meta);
    topo.append(menu, crumb, quem);

    const lado = $("sidebar");
    const sobre = $("sidebar-overlay");
    const fechar = () => {
      lado.classList.remove("is-open");
      sobre.classList.remove("is-visible");
      sobre.hidden = true;
      menu.setAttribute("aria-expanded", "false");
    };
    menu.addEventListener("click", () => {
      const aberto = lado.classList.toggle("is-open");
      sobre.hidden = !aberto;
      sobre.classList.toggle("is-visible", aberto);
      menu.setAttribute("aria-expanded", String(aberto));
    });
    sobre.addEventListener("click", fechar);
  }

  async function atualizarSeloMensagens() {
    const selo = $("badge-mensagens");
    if (!selo) return;
    try {
      const r = await api("/mensagens/nao-lidas");
      selo.textContent = r.total > 99 ? "99+" : String(r.total);
      selo.hidden = !r.total;
    } catch { /* o selo é opcional */ }
  }

  function semPermissao() {
    const area = limpar($("conteudo"));
    const caixa = el("div", "empty-state");
    caixa.append(
      el("div", "empty-icon", "⛔"),
      el("h3", "", "Acesso restrito"),
      el("p", "", "Seu perfil não tem permissão para ver esta página.")
    );
    caixa.appendChild(el("a", "primary-button", "Voltar ao mural", { href: "mural.html" }));
    area.appendChild(caixa);
  }

  /* Prepara a página. Retorna o usuário (ou null para visitante / sem acesso). */
  async function iniciarShell({ ativo, trilha, login = "opcional", perfis = null }) {
    exigeLogin = login === "obrigatorio";
    let u = usuario();

    if (exigeLogin && !u) { irParaLogin(); return null; }

    if (u) {
      try {
        const atual = await api("/auth/me");   // pega mudanças de perfil feitas por um administrador
        u = atual;
        localStorage.setItem(K_USER, JSON.stringify(atual));
      } catch (erro) {
        if (erro.status === 401) u = null;     // sessão expirada (api já limpou e redirecionou se preciso)
      }
    }

    montarMenu(ativo, u);
    montarTopo(trilha, u);
    if (u) atualizarSeloMensagens();

    if (exigeLogin && !u) return null;
    if (perfis && (!u || !perfis.includes(u.perfil))) { semPermissao(); return null; }
    const ano = $("ano");
    if (ano) ano.textContent = new Date().getFullYear();
    return u;
  }

  function criarParametros(obj) {
    const p = new URLSearchParams();
    Object.entries(obj).forEach(([k, v]) => { if (v !== "" && v !== null && v !== undefined) p.set(k, String(v)); });
    return p.toString();
  }

  function paginacao({ total, pagina, limite, aoMudar }) {
    const caixa = el("nav", "pagination", null, { "aria-label": "Paginação" });
    const paginas = Math.max(1, Math.ceil(total / limite));
    if (total <= limite) { caixa.hidden = true; return caixa; }
    const ant = botao("← Anterior", "page-button", () => aoMudar(pagina - 1));
    const prox = botao("Próxima →", "page-button", () => aoMudar(pagina + 1));
    ant.disabled = pagina <= 1;
    prox.disabled = pagina >= paginas;
    caixa.append(ant, el("span", "", `Página ${pagina} de ${paginas}`), prox);
    return caixa;
  }

  window.Colaborae = {
    API, $, el, botao, limpar, campo, modal, aviso, selo, inicial, api, sessao, usuario, salvarSessao,
    encerrarSessao, ehModerador, formatarData, formatarDataHora, iniciarShell, criarParametros, paginacao,
    atualizarSeloMensagens, irParaLogin,
    ROTULOS_PERFIL, ROTULOS_STATUS, ROTULOS_INTERESSE, ROTULOS_DENUNCIA
  };
})();
