(() => {
  "use strict";

  const C = window.Colaborae;
  const { $, el, botao } = C;
  const LIMITE = 10;
  const estado = { aba: "pedidos", status: "", pagina: 1 };
  const STATUS = ["", "pendente", "aberto", "em_andamento", "concluido", "rejeitado", "inativo"];

  function erro(msg) {
    const f = $("feedback");
    f.textContent = msg;
    f.hidden = !msg;
  }

  function cardPedido(p) {
    const card = el("article", "request-card");
    const topo = el("div", "card-top");
    topo.append(el("span", "category-tag", p.categoria.nome), C.selo(p.status));
    const stats = el("div", "card-stats");
    stats.append(
      el("span", "card-stat", `♡ ${p.total_apoios} apoios`),
      el("span", "card-stat", `▤ ${p.total_comentarios} comentários`),
      el("span", "card-stat", C.formatarData(p.data_publicacao))
    );
    const acoes = el("div", "card-actions");
    acoes.appendChild(el("a", "card-action", "Ver detalhes", { href: `pedido.html?id=${p.id_pedido}` }));
    if (["pendente", "aberto", "rejeitado"].includes(p.status)) {
      acoes.appendChild(el("a", "card-action", "Editar", { href: `publicar-pedido.html?id=${p.id_pedido}` }));
    }
    card.append(topo, el("h3", "", p.titulo), el("p", "card-description", p.descricao), stats, acoes);
    return card;
  }

  async function abaPedidos() {
    const area = C.limpar($("aba-conteudo"));
    const chips = el("div", "chips");
    STATUS.forEach((s) => {
      const b = el("button", `category-chip${estado.status === s ? " selected" : ""}`,
        s ? C.ROTULOS_STATUS[s] : "Todos", { type: "button" });
      b.addEventListener("click", () => { estado.status = s; estado.pagina = 1; abaPedidos(); });
      chips.appendChild(b);
    });
    area.appendChild(chips);

    const lista = el("div", "request-grid");
    area.appendChild(lista);
    lista.appendChild(el("div", "loading-state", "Carregando..."));
    try {
      const qs = C.criarParametros({ status: estado.status, pagina: estado.pagina, limite: LIMITE });
      const dados = await C.api(`/pedidos/meus?${qs}`);
      C.limpar(lista);
      erro("");
      if (!dados.itens.length) {
        const vazio = el("div", "empty-state");
        vazio.append(
          el("div", "empty-icon", "▤"),
          el("h3", "", "Nenhum pedido por aqui"),
          el("p", "", estado.status ? "Você não tem pedidos com esse status." : "Você ainda não publicou nenhum pedido.")
        );
        vazio.appendChild(el("a", "primary-button", "Publicar pedido", { href: "publicar-pedido.html" }));
        area.replaceChild(vazio, lista);
        return;
      }
      dados.itens.forEach((p) => lista.appendChild(cardPedido(p)));
      area.appendChild(C.paginacao({
        total: dados.total, pagina: estado.pagina, limite: LIMITE,
        aoMudar: (n) => { estado.pagina = n; abaPedidos(); }
      }));
    } catch (e) {
      C.limpar(lista);
      erro(e.message);
    }
  }

  async function abaInteresses() {
    const area = C.limpar($("aba-conteudo"));
    area.appendChild(el("div", "loading-state", "Carregando..."));
    try {
      const lista = await C.api("/interesses/meus");
      C.limpar(area);
      erro("");
      if (!lista.length) {
        const vazio = el("div", "empty-state");
        vazio.append(
          el("div", "empty-icon", "♡"),
          el("h3", "", "Você ainda não se ofereceu para ajudar"),
          el("p", "", "Encontre um pedido no mural e clique em “Quero ajudar”.")
        );
        vazio.appendChild(el("a", "primary-button", "Ver o mural", { href: "mural.html" }));
        area.appendChild(vazio);
        return;
      }
      const painel = el("section", "panel");
      lista.forEach((i) => {
        const item = el("div", "list-item");
        const centro = el("div", "grow");
        const quem = el("div", "who");
        quem.append(
          el("a", "", i.pedido.titulo, { href: `pedido.html?id=${i.pedido.id_pedido}`, style: "font-weight:700;color:var(--navy)" }),
          C.selo(i.status, C.ROTULOS_INTERESSE),
          el("span", "muted", C.formatarData(i.data_interesse))
        );
        centro.appendChild(quem);
        if (i.mensagem) centro.appendChild(el("p", "", i.mensagem));
        item.appendChild(centro);

        if (i.status === "pendente") {
          const retirar = botao("Retirar", "danger-button", async () => {
            if (!confirm("Retirar o seu interesse neste pedido?")) return;
            try {
              await C.api(`/interesses/${i.id_interesse}`, { method: "DELETE" });
              C.aviso("Interesse retirado.", "success");
              abaInteresses();
            } catch (e) { C.aviso(e.message, "error"); }
          });
          item.appendChild(el("div", "item-actions")).appendChild(retirar);
        }
        painel.appendChild(item);
      });
      area.appendChild(painel);
    } catch (e) {
      C.limpar(area);
      erro(e.message);
    }
  }

  function mostrarAba(aba) {
    estado.aba = aba;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.aba === aba));
    (aba === "pedidos" ? abaPedidos : abaInteresses)();
  }

  document.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => mostrarAba(b.dataset.aba)));

  (async () => {
    const u = await C.iniciarShell({ ativo: "meus-pedidos", trilha: "Meus pedidos", login: "obrigatorio" });
    if (u) mostrarAba("pedidos");
  })();
})();
