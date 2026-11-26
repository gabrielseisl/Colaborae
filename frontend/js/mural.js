(() => {
  "use strict";

  const C = window.Colaborae;
  const { $, el } = C;
  const LIMITE = 12;
  const estado = { pagina: 1, total: 0, categoria: "", busca: "", categorias: [], usuario: null };

  function atualizarCabecalho() {
    const u = estado.usuario;
    const botao = $("publish-button");
    botao.href = u ? "publicar-pedido.html" : "../index.html?next=publicar-pedido.html";
    botao.textContent = u ? "＋ Publicar pedido" : "＋ Entre para publicar";
    $("welcome-title").textContent = u
      ? `Bem-vindo(a), ${u.nome.split(" ")[0]}!`
      : "Encontre uma forma de ajudar.";
  }

  function mostrarFeedback(mensagem, tipo = "info") {
    const f = $("feedback");
    f.textContent = mensagem;
    f.className = `feedback ${tipo}`;
    f.hidden = false;
  }

  function limparFeedback() {
    const f = $("feedback");
    f.hidden = true;
    f.textContent = "";
    f.className = "feedback";
  }

  function renderizarCategorias() {
    const lista = C.limpar($("category-list"));
    const criar = (id, nome) => {
      const b = el("button", `category-chip${String(estado.categoria) === String(id) ? " selected" : ""}`, nome, { type: "button" });
      b.dataset.category = String(id);
      lista.appendChild(b);
    };
    criar("", "Todas");
    estado.categorias.forEach((c) => criar(c.id_categoria, c.nome));
  }

  function criarCard(pedido) {
    const card = el("article", "request-card");
    const topo = el("div", "card-top");
    topo.append(
      el("span", "category-tag", pedido.categoria?.nome || "Comunidade"),
      el("time", "card-date", C.formatarData(pedido.data_publicacao))
    );

    const autor = el("div", "card-author");
    autor.append(
      el("span", "author-avatar", C.inicial(pedido.autor?.nome)),
      el("span", "author-name", pedido.autor?.nome || "Pessoa da comunidade")
    );

    const stats = el("div", "card-stats");
    stats.append(
      el("span", "card-stat", `♡ ${Number(pedido.total_apoios || 0)} apoios`),
      el("span", "card-stat", `▤ ${Number(pedido.total_comentarios || 0)} comentários`)
    );

    const acoes = el("div", "card-actions");
    const ver = el("a", "card-action", "Ver mais", {
      href: `pedido.html?id=${encodeURIComponent(pedido.id_pedido)}`,
      "aria-label": `Ver detalhes do pedido: ${pedido.titulo}`
    });
    const link = new URL(`pedido.html?id=${encodeURIComponent(pedido.id_pedido)}`, location.href).href;
    const texto = `Olha este pedido no Colaboraê: ${pedido.titulo}\n${link}`;
    const zap = el("a", "card-action whatsapp", "Compartilhar pelo WhatsApp", {
      href: `https://wa.me/?text=${encodeURIComponent(texto)}`,
      target: "_blank", rel: "noopener noreferrer",
      "aria-label": `Compartilhar pelo WhatsApp: ${pedido.titulo}`
    });
    acoes.append(ver, zap);

    card.append(topo, el("h3", "", pedido.titulo), el("p", "card-description", pedido.descricao), autor, stats, acoes);
    return card;
  }

  function atualizarPaginacao() {
    const paginas = Math.max(1, Math.ceil(estado.total / LIMITE));
    $("pagination").hidden = estado.total <= LIMITE;
    $("page-indicator").textContent = `Página ${estado.pagina} de ${paginas}`;
    $("previous-page").disabled = estado.pagina <= 1;
    $("next-page").disabled = estado.pagina >= paginas;
  }

  async function carregarPedidos() {
    limparFeedback();
    $("loading-state").hidden = false;
    $("empty-state").hidden = true;
    C.limpar($("request-grid"));
    $("pagination").hidden = true;

    const qs = C.criarParametros({ pagina: estado.pagina, limite: LIMITE, q: estado.busca, categoria: estado.categoria });
    try {
      const dados = await C.api(`/pedidos?${qs}`);
      estado.total = Number(dados.total || 0);
      $("results-count").textContent = `${estado.total} ${estado.total === 1 ? "pedido" : "pedidos"}`;
      $("results-summary").textContent = estado.busca || estado.categoria
        ? "Resultados conforme os filtros selecionados."
        : "Veja oportunidades de colaboração compartilhadas pela comunidade.";

      if (!dados.itens?.length) {
        $("empty-state").hidden = false;
      } else {
        const frag = document.createDocumentFragment();
        dados.itens.forEach((p) => frag.appendChild(criarCard(p)));
        $("request-grid").appendChild(frag);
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
      const lista = await C.api("/categorias");
      estado.categorias = Array.isArray(lista) ? lista : [];
      renderizarCategorias();
    } catch (erro) {
      mostrarFeedback(`Não foi possível carregar as categorias: ${erro.message}`, "error");
    }
  }

  function filtrar() { estado.pagina = 1; carregarPedidos(); }

  $("search-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    estado.busca = $("search-input").value.trim();
    $("clear-search").hidden = !estado.busca;
    filtrar();
  });
  $("search-input").addEventListener("input", () => { $("clear-search").hidden = !$("search-input").value; });
  $("clear-search").addEventListener("click", () => {
    $("search-input").value = "";
    $("clear-search").hidden = true;
    estado.busca = "";
    filtrar();
  });
  $("category-list").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-category]");
    if (!b) return;
    estado.categoria = b.dataset.category;
    renderizarCategorias();
    filtrar();
  });
  $("reset-filters").addEventListener("click", () => {
    estado.categoria = "";
    estado.busca = "";
    $("search-input").value = "";
    $("clear-search").hidden = true;
    renderizarCategorias();
    filtrar();
  });
  $("previous-page").addEventListener("click", () => {
    if (estado.pagina > 1) { estado.pagina -= 1; carregarPedidos(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  });
  $("next-page").addEventListener("click", () => {
    if (estado.pagina * LIMITE < estado.total) { estado.pagina += 1; carregarPedidos(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  });

  (async () => {
    estado.usuario = await C.iniciarShell({ ativo: "mural", trilha: "Início", login: "opcional" });
    atualizarCabecalho();
    carregarCategorias();
    carregarPedidos();
  })();
})();
