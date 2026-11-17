(() => {
  "use strict";

  const API = window.API_BASE_URL;
  const $ = (id) => document.getElementById(id);
  const LIMITE = 12;

  const estado = {
    pagina: 1,
    total: 0,
    categoria: "",
    busca: "",
    categorias: [],
    usuario: null
  };

  function lerSessao() {
    const token = localStorage.getItem("colaborae_token");
    const usuarioSalvo = localStorage.getItem("colaborae_usuario");
    if (!token || !usuarioSalvo) return null;
    try {
      return { token, usuario: JSON.parse(usuarioSalvo) };
    } catch {
      localStorage.removeItem("colaborae_token");
      localStorage.removeItem("colaborae_usuario");
      return null;
    }
  }

  function encerrarSessao() {
    localStorage.removeItem("colaborae_token");
    localStorage.removeItem("colaborae_usuario");
    estado.usuario = null;
    atualizarCabecalho();
  }

  function atualizarCabecalho() {
    const usuario = estado.usuario;
    $("user-name").textContent = usuario?.nome || "Visitante";
    $("user-role").textContent = usuario ? (usuario.perfil || "Usuário") : "Navegando pelo mural";
    $("user-avatar").textContent = usuario?.nome?.trim()?.charAt(0)?.toUpperCase() || "V";

    document.querySelectorAll(".auth-only").forEach((item) => {
      item.hidden = !usuario;
    });
    document.querySelectorAll(".admin-only").forEach((item) => {
      item.hidden = usuario?.perfil !== "administrador";
    });

    $("login-link").hidden = Boolean(usuario);
    $("logout-button").hidden = !usuario;
    $("publish-button").href = usuario ? "publicar-pedido.html" : "../index.html";
    $("publish-button").textContent = usuario ? "＋ Publicar pedido" : "＋ Entre para publicar";
    $("welcome-title").textContent = usuario
      ? `Bem-vindo(a), ${usuario.nome.split(" ")[0]}!`
      : "Encontre uma forma de ajudar.";
  }

  async function requisicao(caminho, opcoes = {}) {
    const cabecalhos = { ...(opcoes.headers || {}) };
    if (estado.usuario) {
      const sessao = lerSessao();
      if (sessao?.token) cabecalhos.Authorization = `Bearer ${sessao.token}`;
    }

    let resposta;
    try {
      resposta = await fetch(`${API}${caminho}`, { ...opcoes, headers: cabecalhos });
    } catch {
      throw new Error("Não foi possível conectar à API. Confira se o servidor está iniciado.");
    }

    if (resposta.status === 401 && estado.usuario) {
      encerrarSessao();
      throw new Error("Sua sessão expirou. Você saiu da conta; faça login novamente para acessar sua área.");
    }

    const corpo = resposta.status === 204 ? null : await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      let mensagem = corpo?.detail || "Não foi possível concluir a solicitação.";
      if (Array.isArray(mensagem)) {
        mensagem = mensagem.map((erro) => erro.msg || "Campo inválido").join(" ");
      }
      throw new Error(mensagem);
    }
    return corpo;
  }

  function mostrarFeedback(mensagem, tipo = "info") {
    $("feedback").textContent = mensagem;
    $("feedback").className = `feedback ${tipo}`;
    $("feedback").hidden = false;
  }

  function limparFeedback() {
    $("feedback").hidden = true;
    $("feedback").textContent = "";
    $("feedback").className = "feedback";
  }

  function formatarData(valor) {
    if (!valor) return "";
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return "";
    return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(data);
  }

  function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
  }

  function renderizarCategorias() {
    const lista = $("category-list");
    lista.replaceChildren();

    const todas = criarElemento("button", `category-chip${estado.categoria === "" ? " selected" : ""}`, "Todas");
    todas.type = "button";
    todas.dataset.category = "";
    lista.appendChild(todas);

    estado.categorias.forEach((categoria) => {
      const botao = criarElemento(
        "button",
        `category-chip${String(estado.categoria) === String(categoria.id_categoria) ? " selected" : ""}`,
        categoria.nome
      );
      botao.type = "button";
      botao.dataset.category = String(categoria.id_categoria);
      lista.appendChild(botao);
    });
  }

  function criarCard(pedido) {
    const card = criarElemento("article", "request-card");

    const topo = criarElemento("div", "card-top");
    topo.append(
      criarElemento("span", "category-tag", pedido.categoria?.nome || "Comunidade"),
      criarElemento("time", "card-date", formatarData(pedido.data_publicacao))
    );

    const titulo = criarElemento("h3", "", pedido.titulo);
    const descricao = criarElemento("p", "card-description", pedido.descricao);
    const autor = criarElemento("div", "card-author");
    const iniciais = criarElemento("span", "author-avatar", pedido.autor?.nome?.trim()?.charAt(0)?.toUpperCase() || "?");
    const nomeAutor = criarElemento("span", "author-name", pedido.autor?.nome || "Pessoa da comunidade");
    autor.append(iniciais, nomeAutor);

    const estatisticas = criarElemento("div", "card-stats");
    const apoios = criarElemento("span", "card-stat", `♡ ${Number(pedido.total_apoios || 0)} apoios`);
    const comentarios = criarElemento("span", "card-stat", `▤ ${Number(pedido.total_comentarios || 0)} comentários`);
    estatisticas.append(apoios, comentarios);

    const acoes = criarElemento("div", "card-actions");
    const detalhes = criarElemento("a", "card-action", "Ver mais");
    detalhes.href = `pedido.html?id=${encodeURIComponent(pedido.id_pedido)}`;
    detalhes.setAttribute("aria-label", `Ver detalhes do pedido: ${pedido.titulo}`);

    const textoWhatsApp = `Olha este pedido no Colaboraê: ${pedido.titulo} — ${pedido.descricao}`;
    const whatsapp = criarElemento("a", "card-action whatsapp", "Compartilhar pelo WhatsApp");
    whatsapp.href = `https://wa.me/?text=${encodeURIComponent(textoWhatsApp)}`;
    whatsapp.target = "_blank";
    whatsapp.rel = "noopener noreferrer";
    whatsapp.setAttribute("aria-label", `Compartilhar pelo WhatsApp: ${pedido.titulo}`);

    acoes.append(detalhes, whatsapp);
    card.append(topo, titulo, descricao, autor, estatisticas, acoes);
    return card;
  }

  function atualizarPaginacao() {
    const totalPaginas = Math.max(1, Math.ceil(estado.total / LIMITE));
    $("pagination").hidden = estado.total <= LIMITE;
    $("page-indicator").textContent = `Página ${estado.pagina} de ${totalPaginas}`;
    $("previous-page").disabled = estado.pagina <= 1;
    $("next-page").disabled = estado.pagina >= totalPaginas;
  }

  async function carregarPedidos() {
    limparFeedback();
    $("loading-state").hidden = false;
    $("empty-state").hidden = true;
    $("request-grid").replaceChildren();
    $("pagination").hidden = true;

    const parametros = new URLSearchParams({
      pagina: String(estado.pagina),
      limite: String(LIMITE)
    });
    if (estado.busca) parametros.set("q", estado.busca);
    if (estado.categoria) parametros.set("categoria", estado.categoria);

    try {
      const dados = await requisicao(`/pedidos?${parametros.toString()}`);
      estado.total = Number(dados.total || 0);
      $("results-count").textContent = `${estado.total} ${estado.total === 1 ? "pedido" : "pedidos"}`;
      $("results-summary").textContent = estado.busca || estado.categoria
        ? "Resultados conforme os filtros selecionados."
        : "Veja oportunidades de colaboração compartilhadas pela comunidade.";

      if (!Array.isArray(dados.itens) || dados.itens.length === 0) {
        $("empty-state").hidden = false;
      } else {
        const fragmento = document.createDocumentFragment();
        dados.itens.forEach((pedido) => fragmento.appendChild(criarCard(pedido)));
        $("request-grid").appendChild(fragmento);
      }
      atualizarPaginacao();
    } catch (erro) {
      mostrarFeedback(erro.message, "error");
      $("results-summary").textContent = "Não foi possível carregar os pedidos.";
      $("results-count").textContent = "— pedidos";
    } finally {
      $("loading-state").hidden = true;
    }
  }

  async function carregarCategorias() {
    try {
      const categorias = await requisicao("/categorias");
      estado.categorias = Array.isArray(categorias) ? categorias : [];
      renderizarCategorias();
    } catch (erro) {
      mostrarFeedback(`Não foi possível carregar as categorias: ${erro.message}`, "error");
    }
  }

  $("search-form").addEventListener("submit", (evento) => {
    evento.preventDefault();
    estado.busca = $("search-input").value.trim();
    estado.pagina = 1;
    $("clear-search").hidden = !estado.busca;
    carregarPedidos();
  });

  $("search-input").addEventListener("input", () => {
    $("clear-search").hidden = !$("search-input").value;
  });

  $("clear-search").addEventListener("click", () => {
    $("search-input").value = "";
    $("clear-search").hidden = true;
    estado.busca = "";
    estado.pagina = 1;
    carregarPedidos();
  });

  $("category-list").addEventListener("click", (evento) => {
    const botao = evento.target.closest("button[data-category]");
    if (!botao) return;
    estado.categoria = botao.dataset.category;
    estado.pagina = 1;
    renderizarCategorias();
    carregarPedidos();
  });

  $("reset-filters").addEventListener("click", () => {
    estado.categoria = "";
    estado.busca = "";
    estado.pagina = 1;
    $("search-input").value = "";
    $("clear-search").hidden = true;
    renderizarCategorias();
    carregarPedidos();
  });

  $("previous-page").addEventListener("click", () => {
    if (estado.pagina > 1) {
      estado.pagina -= 1;
      carregarPedidos();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  $("next-page").addEventListener("click", () => {
    if (estado.pagina * LIMITE < estado.total) {
      estado.pagina += 1;
      carregarPedidos();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  $("logout-button").addEventListener("click", () => {
    encerrarSessao();
    mostrarFeedback("Você saiu da sua conta. O mural continua disponível para visitantes.");
    carregarPedidos();
  });

  function configurarMenuMobile() {
    const sidebar = $("sidebar");
    const overlay = $("sidebar-overlay");
    const botao = $("mobile-menu");

    function fechar() {
      sidebar.classList.remove("is-open");
      overlay.classList.remove("is-visible");
      overlay.hidden = true;
      botao.setAttribute("aria-expanded", "false");
    }

    botao.addEventListener("click", () => {
      const aberto = sidebar.classList.toggle("is-open");
      overlay.hidden = !aberto;
      overlay.classList.toggle("is-visible", aberto);
      botao.setAttribute("aria-expanded", String(aberto));
    });
    overlay.addEventListener("click", fechar);
  }

  function iniciar() {
    const sessao = lerSessao();
    estado.usuario = sessao?.usuario || null;
    atualizarCabecalho();
    configurarMenuMobile();
    carregarCategorias();
    carregarPedidos();
  }

  iniciar();
})();
