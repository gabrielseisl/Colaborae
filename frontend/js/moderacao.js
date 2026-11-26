(() => {
  "use strict";

  const C = window.Colaborae;
  const { $, el, botao } = C;
  const LIMITE = 10;
  const estado = { aba: "pendentes", pagina: 1, denStatus: "pendente", q: "", status: "", categoria: "" };

  const area = () => $("aba-conteudo");

  function carregando() {
    C.limpar(area()).appendChild(el("div", "loading-state", "Carregando..."));
  }

  function falhou(e) {
    const caixa = C.limpar(area());
    caixa.appendChild(el("div", "feedback error", e.message));
  }

  function vazio(icone, titulo, texto) {
    const v = el("div", "empty-state");
    v.append(el("div", "empty-icon", icone), el("h3", "", titulo), el("p", "", texto));
    return v;
  }

  async function agir(b, acao, sucesso, recarregar) {
    b.disabled = true;
    try {
      await acao();
      C.aviso(sucesso, "success");
      await recarregar();
      atualizarContadores();
    } catch (e) {
      C.aviso(e.message, "error");
      b.disabled = false;
    }
  }

  /* contadores nas abas */
  async function atualizarContadores() {
    const alvo = { pendentes: "/pedidos/pendentes?limite=1", denuncias: "/denuncias?status=pendente&limite=1" };
    for (const [aba, caminho] of Object.entries(alvo)) {
      const botaoAba = document.querySelector(`.tab-btn[data-aba="${aba}"]`);
      botaoAba.querySelector(".tab-count")?.remove();
      try {
        const r = await C.api(caminho);
        if (r.total) botaoAba.appendChild(el("span", "tab-count", String(r.total)));
      } catch { /* contador é opcional */ }
    }
  }

  /* ---------- pedidos pendentes ---------- */
  async function abaPendentes() {
    carregando();
    try {
      const dados = await C.api(`/pedidos/pendentes?${C.criarParametros({ pagina: estado.pagina, limite: LIMITE })}`);
      const caixa = C.limpar(area());
      if (!dados.itens.length) {
        caixa.appendChild(vazio("✔", "Tudo em dia!", "Não há pedidos aguardando análise."));
        return;
      }
      const painel = el("section", "panel");
      dados.itens.forEach((p) => {
        const item = el("div", "list-item");
        const centro = el("div", "grow");
        const quem = el("div", "who");
        quem.append(
          el("a", "", p.titulo, { href: `pedido.html?id=${p.id_pedido}`, style: "font-weight:800;color:var(--navy)" }),
          el("span", "category-tag", p.categoria.nome)
        );
        centro.append(quem,
          el("p", "", p.descricao.length > 260 ? `${p.descricao.slice(0, 260)}…` : p.descricao),
          el("div", "muted", `Por ${p.autor.nome} · ${C.formatarDataHora(p.data_publicacao)}`));
        const acoes = el("div", "item-actions");
        const aprovar = botao("Aprovar", "success-button");
        aprovar.addEventListener("click", () => agir(aprovar, () => C.api(`/pedidos/${p.id_pedido}/aprovar`, { method: "POST" }), "Pedido aprovado!", abaPendentes));
        const rejeitar = botao("Rejeitar", "danger-button");
        rejeitar.addEventListener("click", () => {
          if (!confirm("Rejeitar este pedido?")) return;
          agir(rejeitar, () => C.api(`/pedidos/${p.id_pedido}/rejeitar`, { method: "POST" }), "Pedido rejeitado.", abaPendentes);
        });
        acoes.append(
          el("a", "secondary-button btn-sm", "Editar", { href: `publicar-pedido.html?id=${p.id_pedido}` }),
          aprovar, rejeitar
        );
        item.append(centro, acoes);
        painel.appendChild(item);
      });
      caixa.append(painel, C.paginacao({
        total: dados.total, pagina: estado.pagina, limite: LIMITE,
        aoMudar: (n) => { estado.pagina = n; abaPendentes(); }
      }));
    } catch (e) { falhou(e); }
  }

  /* ---------- denúncias ---------- */
  async function abaDenuncias() {
    carregando();
    try {
      const dados = await C.api(`/denuncias?${C.criarParametros({ status: estado.denStatus, pagina: estado.pagina, limite: LIMITE })}`);
      const caixa = C.limpar(area());

      const chips = el("div", "chips");
      ["pendente", "em_analise", "procedente", "improcedente", ""].forEach((s) => {
        const b = el("button", `category-chip${estado.denStatus === s ? " selected" : ""}`,
          s ? C.ROTULOS_DENUNCIA[s] : "Todas", { type: "button" });
        b.addEventListener("click", () => { estado.denStatus = s; estado.pagina = 1; abaDenuncias(); });
        chips.appendChild(b);
      });
      caixa.appendChild(chips);

      if (!dados.itens.length) {
        caixa.appendChild(vazio("⚑", "Nenhuma denúncia", "Não há denúncias com este filtro."));
        return;
      }
      const painel = el("section", "panel");
      dados.itens.forEach((d) => {
        const item = el("div", "list-item");
        const centro = el("div", "grow");
        const quem = el("div", "who");
        quem.append(el("strong", "", d.motivo_rotulo), C.selo(d.status, C.ROTULOS_DENUNCIA),
          el("span", "muted", C.formatarDataHora(d.data_denuncia)));
        const pedidoLinha = el("div", "muted");
        pedidoLinha.append("Pedido: ", el("a", "", d.pedido.titulo, { href: `pedido.html?id=${d.pedido.id_pedido}`, style: "color:var(--blue);font-weight:700" }),
          ` (${C.ROTULOS_STATUS[d.pedido.status] || d.pedido.status}) · autor ${d.pedido.autor.nome}`);
        centro.append(quem);
        if (d.descricao) centro.appendChild(el("p", "", d.descricao));
        centro.append(pedidoLinha, el("div", "muted", `Denunciado por ${d.denunciante.nome}`));

        const acoes = el("div", "item-actions");
        if (d.status === "pendente") {
          const analisar = botao("Iniciar análise", "primary-button btn-sm");
          analisar.addEventListener("click", () => agir(analisar, () => C.api(`/denuncias/${d.id_denuncia}/analisar`, { method: "POST" }), "Denúncia em análise.", abaDenuncias));
          acoes.appendChild(analisar);
        } else if (d.status === "em_analise") {
          const decidir = (decisao, remover, msg, rotulo, classe) => {
            const b = botao(rotulo, classe);
            b.addEventListener("click", () => {
              if (remover && !confirm("Dar procedência e remover este pedido do mural?")) return;
              agir(b, () => C.api(`/denuncias/${d.id_denuncia}/resolver`, { method: "POST", corpo: { decisao, remover_pedido: remover } }), msg, abaDenuncias);
            });
            acoes.appendChild(b);
          };
          decidir("improcedente", false, "Denúncia marcada como improcedente.", "Improcedente", "secondary-button btn-sm");
          decidir("procedente", false, "Denúncia procedente.", "Procedente", "secondary-button btn-sm");
          decidir("procedente", true, "Denúncia procedente e pedido removido.", "Procedente + remover pedido", "danger-button");
        }
        item.append(centro, acoes);
        painel.appendChild(item);
      });
      caixa.append(painel, C.paginacao({
        total: dados.total, pagina: estado.pagina, limite: LIMITE,
        aoMudar: (n) => { estado.pagina = n; abaDenuncias(); }
      }));
    } catch (e) { falhou(e); }
  }

  /* ---------- todos os pedidos ---------- */
  async function abaTodos() {
    carregando();
    try {
      const [dados, categorias] = await Promise.all([
        C.api(`/pedidos/todos?${C.criarParametros({ q: estado.q, status: estado.status, categoria: estado.categoria, pagina: estado.pagina, limite: LIMITE })}`),
        C.api("/categorias")
      ]);
      const caixa = C.limpar(area());

      const form = el("form", "row", null, { style: "margin-bottom:14px" });
      const busca = el("input", "inline-input", null, { type: "search", placeholder: "Buscar título ou descrição", maxlength: "100", style: "min-width:230px" });
      busca.value = estado.q;
      const st = el("select", "inline-input", null, { "aria-label": "Status" });
      st.add(new Option("Todos os status", ""));
      Object.entries(C.ROTULOS_STATUS).forEach(([v, r]) => st.add(new Option(r, v)));
      st.value = estado.status;
      const cat = el("select", "inline-input", null, { "aria-label": "Categoria" });
      cat.add(new Option("Todas as categorias", ""));
      categorias.forEach((c) => cat.add(new Option(c.nome, String(c.id_categoria))));
      cat.value = estado.categoria;
      form.append(busca, st, cat, el("button", "primary-button btn-sm", "Filtrar", { type: "submit" }));
      form.addEventListener("submit", (ev) => {
        ev.preventDefault();
        estado.q = busca.value.trim(); estado.status = st.value; estado.categoria = cat.value; estado.pagina = 1;
        abaTodos();
      });
      caixa.appendChild(form);

      if (!dados.itens.length) {
        caixa.appendChild(vazio("⌕", "Nenhum pedido encontrado", "Ajuste os filtros e tente de novo."));
        return;
      }
      const tabela = el("table", "tabela");
      const cab = el("tr");
      ["Título", "Categoria", "Autor", "Status", "Data", "Ações"].forEach((t) => cab.appendChild(el("th", "", t)));
      tabela.appendChild(el("thead")).appendChild(cab);
      const corpo = el("tbody");
      dados.itens.forEach((p) => {
        const tr = el("tr");
        const tit = el("td", "titulo-cel");
        tit.appendChild(el("a", "", p.titulo, { href: `pedido.html?id=${p.id_pedido}`, style: "font-weight:700;color:var(--navy)" }));
        const acoes = el("td");
        const linha = el("div", "item-actions", null, { style: "justify-content:flex-start;flex-wrap:nowrap" });
        const excluir = botao("Excluir", "danger-button");
        excluir.addEventListener("click", () => {
          if (!confirm(`Excluir definitivamente “${p.titulo}”?`)) return;
          agir(excluir, () => C.api(`/pedidos/${p.id_pedido}`, { method: "DELETE" }), "Pedido excluído.", abaTodos);
        });
        linha.append(
          el("a", "secondary-button btn-sm", "Editar", { href: `publicar-pedido.html?id=${p.id_pedido}` }),
          excluir
        );
        acoes.appendChild(linha);
        tr.append(tit, el("td", "", p.categoria.nome), el("td", "", p.autor.nome), (() => {
          const td = el("td"); td.appendChild(C.selo(p.status)); return td;
        })(), el("td", "", C.formatarData(p.data_publicacao)), acoes);
        corpo.appendChild(tr);
      });
      tabela.appendChild(corpo);
      const embrulho = el("div", "table-wrap");
      embrulho.appendChild(tabela);
      caixa.append(embrulho, C.paginacao({
        total: dados.total, pagina: estado.pagina, limite: LIMITE,
        aoMudar: (n) => { estado.pagina = n; abaTodos(); }
      }));
    } catch (e) { falhou(e); }
  }

  /* ---------- categorias ---------- */
  async function abaCategorias() {
    carregando();
    try {
      const lista = await C.api("/categorias");
      const caixa = C.limpar(area());

      const nova = el("section", "panel");
      nova.appendChild(el("h2", "", "Nova categoria"));
      const form = el("form", "row", null, { style: "align-items:flex-end" });
      const nome = el("input", "inline-input", null, { type: "text", minlength: "2", maxlength: "50", required: "", placeholder: "Nome", "aria-label": "Nome" });
      const desc = el("input", "inline-input", null, { type: "text", maxlength: "150", placeholder: "Descrição (opcional)", "aria-label": "Descrição", style: "min-width:280px" });
      const criar = el("button", "primary-button btn-sm", "Adicionar", { type: "submit" });
      form.append(nome, desc, criar);
      form.addEventListener("submit", (ev) => {
        ev.preventDefault();
        agir(criar, () => C.api("/categorias", { method: "POST", corpo: { nome: nome.value, descricao: desc.value || null } }), "Categoria criada.", abaCategorias);
      });
      nova.appendChild(form);

      const painel = el("section", "panel");
      painel.appendChild(el("h2", "", `Categorias (${lista.length})`));
      lista.forEach((c) => {
        const item = el("div", "list-item");
        const n = el("input", "inline-input", null, { type: "text", minlength: "2", maxlength: "50", "aria-label": "Nome" });
        n.value = c.nome;
        const d = el("input", "inline-input", null, { type: "text", maxlength: "150", "aria-label": "Descrição", style: "min-width:260px" });
        d.value = c.descricao || "";
        const campos = el("div", "row grow");
        campos.append(n, d);
        const salvar = botao("Salvar", "primary-button btn-sm");
        salvar.addEventListener("click", () =>
          agir(salvar, () => C.api(`/categorias/${c.id_categoria}`, { method: "PATCH", corpo: { nome: n.value, descricao: d.value || null } }), "Categoria atualizada.", abaCategorias));
        const excluir = botao("Excluir", "danger-button");
        excluir.addEventListener("click", () => {
          if (!confirm(`Excluir a categoria “${c.nome}”?`)) return;
          agir(excluir, () => C.api(`/categorias/${c.id_categoria}`, { method: "DELETE" }), "Categoria excluída.", abaCategorias);
        });
        const acoes = el("div", "item-actions");
        acoes.append(salvar, excluir);
        item.append(campos, acoes);
        painel.appendChild(item);
      });
      caixa.append(nova, painel);
    } catch (e) { falhou(e); }
  }

  const ABAS = { pendentes: abaPendentes, denuncias: abaDenuncias, todos: abaTodos, categorias: abaCategorias };

  function mostrarAba(aba) {
    estado.aba = aba;
    estado.pagina = 1;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.aba === aba));
    ABAS[aba]();
  }

  document.querySelectorAll(".tab-btn").forEach((b) => b.addEventListener("click", () => mostrarAba(b.dataset.aba)));

  (async () => {
    const u = await C.iniciarShell({
      ativo: "moderacao", trilha: "Moderação", login: "obrigatorio", perfis: ["administrador", "editor"]
    });
    if (!u) { $("abas").hidden = true; return; }
    const inicial = new URLSearchParams(location.search).get("aba");
    mostrarAba(ABAS[inicial] ? inicial : "pendentes");
    atualizarContadores();
  })();
})();
