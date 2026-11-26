(() => {
  "use strict";

  const C = window.Colaborae;
  const { $, el, botao } = C;
  const LIMITE = 10;
  const estado = { pagina: 1, q: "", perfil: "", ativo: "" };
  let eu = null;

  /* ---------- estatísticas ---------- */
  function cartao(valor, rotulo) {
    const c = el("div", "stat-card");
    c.append(el("strong", "", String(valor)), el("span", "", rotulo));
    return c;
  }

  function quebra(titulo, mapa, rotulos) {
    const bloco = el("section", "panel");
    bloco.appendChild(el("h3", "panel-title", titulo));
    Object.entries(mapa).forEach(([k, v]) => {
      const l = el("div", "kv");
      l.append(el("span", "", rotulos?.[k] || k), el("b", "", String(v)));
      bloco.appendChild(l);
    });
    return bloco;
  }

  async function carregarEstatisticas() {
    const caixa = C.limpar($("estatisticas"));
    try {
      const e = await C.api("/admin/estatisticas");
      const grade = el("div", "stat-grid");
      grade.append(
        cartao(e.usuarios_total, "Usuários"),
        cartao(e.usuarios_ativos, "Usuários ativos"),
        cartao(e.pedidos_total, "Pedidos"),
        cartao(e.interesses_total, "Interesses"),
        cartao(e.respostas_total, "Comentários"),
        cartao(e.mensagens_total, "Mensagens"),
        cartao(e.denuncias_total, "Denúncias")
      );
      const dist = el("div", "breakdown");
      const porCat = {};
      e.pedidos_por_categoria.forEach((c) => { porCat[c.categoria] = c.total_pedidos; });
      dist.append(
        quebra("Usuários por perfil", e.usuarios_por_perfil, C.ROTULOS_PERFIL),
        quebra("Pedidos por status", e.pedidos_por_status, C.ROTULOS_STATUS),
        quebra("Pedidos por categoria", porCat),
        quebra("Denúncias por status", e.denuncias_por_status, C.ROTULOS_DENUNCIA)
      );
      caixa.append(grade, dist);
    } catch (erro) {
      caixa.appendChild(el("div", "feedback error", erro.message));
    }
  }

  /* ---------- usuários ---------- */
  async function carregarUsuarios() {
    const caixa = C.limpar($("usuarios"));
    caixa.appendChild(el("div", "loading-state", "Carregando..."));
    try {
      const qs = C.criarParametros({ q: estado.q, perfil: estado.perfil, ativo: estado.ativo, pagina: estado.pagina, limite: LIMITE });
      const dados = await C.api(`/admin/usuarios?${qs}`);
      C.limpar(caixa);
      if (!dados.itens.length) {
        caixa.appendChild(el("p", "muted", "Nenhum usuário encontrado."));
        return;
      }
      const tabela = el("table", "tabela");
      const cab = el("tr");
      ["Nome", "E-mail", "Perfil", "Situação", "Cadastro", "Ações"].forEach((t) => cab.appendChild(el("th", "", t)));
      tabela.appendChild(el("thead")).appendChild(cab);
      const corpo = el("tbody");

      dados.itens.forEach((u) => {
        const souEu = u.id_usuario === eu.id_usuario;
        const tr = el("tr");
        const nome = el("td", "titulo-cel", u.nome);
        if (souEu) nome.appendChild(el("span", "badge badge-em_andamento", "você", { style: "margin-left:8px" }));

        const tdPerfil = el("td");
        const sel = el("select", "inline-input", null, { "aria-label": `Perfil de ${u.nome}` });
        Object.entries(C.ROTULOS_PERFIL).forEach(([v, r]) => sel.add(new Option(r, v)));
        sel.value = u.perfil;
        sel.disabled = souEu;
        sel.addEventListener("change", async () => {
          const novo = sel.value;
          if (!confirm(`Alterar o perfil de ${u.nome} para ${C.ROTULOS_PERFIL[novo]}?`)) { sel.value = u.perfil; return; }
          sel.disabled = true;
          try {
            await C.api(`/admin/usuarios/${u.id_usuario}/perfil`, { method: "PATCH", corpo: { perfil: novo } });
            C.aviso("Perfil atualizado.", "success");
            carregarEstatisticas();
            carregarUsuarios();
          } catch (e) {
            C.aviso(e.message, "error");
            sel.value = u.perfil;
            sel.disabled = false;
          }
        });
        tdPerfil.appendChild(sel);

        const tdSit = el("td");
        tdSit.appendChild(el("span", `badge ${u.ativo ? "badge-aberto" : "badge-inativo"}`, u.ativo ? "Ativo" : "Inativo"));

        const tdAcoes = el("td");
        if (!souEu) {
          const alternar = botao(u.ativo ? "Desativar" : "Reativar", u.ativo ? "danger-button" : "success-button");
          alternar.addEventListener("click", async () => {
            const msg = u.ativo
              ? `Desativar a conta de ${u.nome}? A pessoa não conseguirá mais entrar.`
              : `Reativar a conta de ${u.nome}?`;
            if (!confirm(msg)) return;
            alternar.disabled = true;
            try {
              await C.api(`/admin/usuarios/${u.id_usuario}/ativo`, { method: "PATCH", corpo: { ativo: !u.ativo } });
              C.aviso(u.ativo ? "Conta desativada." : "Conta reativada.", "success");
              carregarEstatisticas();
              carregarUsuarios();
            } catch (e) {
              C.aviso(e.message, "error");
              alternar.disabled = false;
            }
          });
          tdAcoes.appendChild(alternar);
        }
        tr.append(nome, el("td", "", u.email), tdPerfil, tdSit, el("td", "", C.formatarData(u.data_cadastro)), tdAcoes);
        corpo.appendChild(tr);
      });
      tabela.appendChild(corpo);
      const embrulho = el("div", "table-wrap");
      embrulho.appendChild(tabela);
      caixa.append(
        embrulho,
        el("p", "muted", `${dados.total} ${dados.total === 1 ? "usuário" : "usuários"} no total`, { style: "margin-top:10px" }),
        C.paginacao({ total: dados.total, pagina: estado.pagina, limite: LIMITE, aoMudar: (n) => { estado.pagina = n; carregarUsuarios(); } })
      );
    } catch (e) {
      C.limpar(caixa).appendChild(el("div", "feedback error", e.message));
    }
  }

  $("filtro-usuarios").addEventListener("submit", (ev) => {
    ev.preventDefault();
    estado.q = $("u-busca").value.trim();
    estado.perfil = $("u-perfil").value;
    estado.ativo = $("u-ativo").value;
    estado.pagina = 1;
    carregarUsuarios();
  });

  (async () => {
    eu = await C.iniciarShell({
      ativo: "administracao", trilha: "Administração", login: "obrigatorio", perfis: ["administrador"]
    });
    if (!eu) return;
    carregarEstatisticas();
    carregarUsuarios();
  })();
})();
