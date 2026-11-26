(() => {
  "use strict";

  const C = window.Colaborae;
  const { $, el, botao } = C;
  const id = Number(new URLSearchParams(location.search).get("id"));
  const PUBLICOS = ["aberto", "em_andamento", "concluido"];
  const ATIVOS = ["aberto", "em_andamento"];
  const MOTIVOS_PADRAO = [
    ["ofensivo", "Conteúdo ofensivo"], ["discriminatorio", "Conteúdo discriminatório"],
    ["falso", "Informação falsa"], ["spam", "Spam ou propaganda"],
    ["inadequado", "Conteúdo inadequado"], ["outro", "Outro motivo"]
  ];

  let usuario = null;
  let pedido = null;

  function mostrarErro(texto) {
    $("carregando").hidden = true;
    $("pedido-area").hidden = true;
    const e = $("erro");
    e.textContent = texto;
    e.hidden = false;
  }

  /* executa uma ação, avisa o resultado e recarrega a página de detalhes */
  async function executar(botaoClicado, acao, sucesso) {
    if (botaoClicado) botaoClicado.disabled = true;
    try {
      await acao();
      if (sucesso) C.aviso(sucesso, "success");
      await carregar();
    } catch (erro) {
      C.aviso(erro.message, "error");
      if (botaoClicado) botaoClicado.disabled = false;
    }
  }

  /* ---------- janelas ---------- */
  function janelaInteresse() {
    const form = el("form");
    const texto = el("textarea", "", null, { maxlength: "500", rows: "4", placeholder: "Ex.: Posso ajudar aos sábados pela manhã." });
    form.append(
      C.campo("Mensagem para o autor (opcional)", texto, "Conte como você pode ajudar. Máximo de 500 caracteres.")
    );
    const enviar = el("button", "primary-button", "Quero ajudar", { type: "submit" });
    const cancelar = botao("Cancelar", "secondary-button", () => fechar());
    form.appendChild(el("div", "modal-actions")).append(cancelar, enviar);
    const fechar = C.modal("Quero ajudar", form);
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      enviar.disabled = true;
      try {
        await C.api(`/pedidos/${id}/interesses`, { method: "POST", corpo: { mensagem: texto.value.trim() || null } });
        fechar();
        C.aviso("Interesse enviado! O autor foi avisado.", "success");
        await carregar();
      } catch (erro) {
        C.aviso(erro.message, "error");
        enviar.disabled = false;
      }
    });
  }

  async function janelaDenuncia() {
    let motivos = MOTIVOS_PADRAO;
    try {
      const r = await C.api("/denuncias/motivos", { auth: false });
      motivos = r.map((m) => [m.valor, m.rotulo]);
    } catch { /* usa a lista padrão */ }

    const form = el("form");
    const sel = el("select");
    sel.add(new Option("Selecione o motivo", ""));
    motivos.forEach(([v, r]) => sel.add(new Option(r, v)));
    const desc = el("textarea", "", null, { maxlength: "500", rows: "4", placeholder: "Explique o que há de errado neste pedido." });
    form.append(C.campo("Motivo", sel), C.campo("Detalhes", desc, "Obrigatório se escolher “Outro motivo”."));
    const enviar = el("button", "primary-button", "Enviar denúncia", { type: "submit" });
    const cancelar = botao("Cancelar", "secondary-button", () => fechar());
    form.appendChild(el("div", "modal-actions")).append(cancelar, enviar);
    const fechar = C.modal("Denunciar pedido", form);
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!sel.value) { C.aviso("Selecione o motivo da denúncia.", "error"); return; }
      enviar.disabled = true;
      try {
        await C.api(`/pedidos/${id}/denuncias`, { method: "POST", corpo: { motivo: sel.value, descricao: desc.value.trim() || null } });
        fechar();
        C.aviso("Denúncia enviada. A equipe vai analisar.", "success");
      } catch (erro) {
        C.aviso(erro.message, "error");
        enviar.disabled = false;
      }
    });
  }

  /* ---------- blocos da página ---------- */
  function blocoPrincipal(ehAutor, ehMod) {
    const painel = el("section", "panel");

    if (pedido.status === "pendente" && (ehAutor || ehMod)) {
      painel.appendChild(el("div", "notice-box", ehAutor
        ? "Seu pedido está em análise. Ele só aparece no mural depois de aprovado pela moderação."
        : "Este pedido aguarda aprovação."));
    } else if (pedido.status === "rejeitado" && (ehAutor || ehMod)) {
      painel.appendChild(el("div", "notice-box danger", ehAutor
        ? "Este pedido foi rejeitado pela moderação. Edite o conteúdo para enviá-lo novamente para análise."
        : "Este pedido está rejeitado e fora do mural."));
    } else if (pedido.status === "inativo" && (ehAutor || ehMod)) {
      painel.appendChild(el("div", "notice-box info", "Este pedido está inativo e não aparece no mural."));
    }

    const meta = el("div", "detail-meta");
    meta.append(
      el("span", "category-tag", pedido.categoria.nome),
      C.selo(pedido.status),
      el("span", "card-date", `Publicado em ${C.formatarData(pedido.data_publicacao)}`)
    );
    painel.append(meta, el("h1", "detail-title", pedido.titulo), el("p", "detail-desc", pedido.descricao));

    const autor = el("div", "author-line");
    autor.appendChild(el("span", "author-avatar", C.inicial(pedido.autor.nome)));
    const info = el("div");
    info.append(el("div", "author-name", pedido.autor.nome), el("div", "muted", "Autor do pedido"));
    autor.appendChild(info);
    painel.appendChild(autor);

    const stats = el("div", "card-stats");
    stats.append(
      el("span", "card-stat", `♡ ${pedido.total_apoios} ${pedido.total_apoios === 1 ? "apoio" : "apoios"}`),
      el("span", "card-stat", `▤ ${pedido.total_comentarios} ${pedido.total_comentarios === 1 ? "comentário" : "comentários"}`)
    );
    painel.appendChild(stats);
    return painel;
  }

  function blocoInteressados(interesses, ehAutor) {
    const painel = el("section", "panel");
    painel.appendChild(el("h2", "", `Pessoas dispostas a ajudar (${interesses.length})`));
    if (!interesses.length) {
      painel.appendChild(el("p", "muted", "Ninguém demonstrou interesse ainda."));
      return painel;
    }
    interesses.forEach((i) => {
      const item = el("div", "list-item");
      const centro = el("div", "grow");
      const quem = el("div", "who");
      quem.append(
        el("strong", "", i.usuario.nome),
        C.selo(i.status, C.ROTULOS_INTERESSE),
        el("span", "muted", C.formatarDataHora(i.data_interesse))
      );
      centro.appendChild(quem);
      if (i.mensagem) centro.appendChild(el("p", "", i.mensagem));

      const acoes = el("div", "item-actions");
      if (ehAutor && i.status === "pendente" && ATIVOS.includes(pedido.status)) {
        const aceitar = botao("Aceitar", "success-button");
        aceitar.addEventListener("click", () =>
          executar(aceitar, () => C.api(`/interesses/${i.id_interesse}/aceitar`, { method: "POST" }), "Interesse aceito!"));
        const recusar = botao("Recusar", "danger-button");
        recusar.addEventListener("click", () =>
          executar(recusar, () => C.api(`/interesses/${i.id_interesse}/recusar`, { method: "POST" }), "Interesse recusado."));
        acoes.append(aceitar, recusar);
      }
      if (usuario && i.usuario.id_usuario !== usuario.id_usuario) {
        acoes.appendChild(el("a", "secondary-button btn-sm", "Conversar", {
          href: `mensagens.html?${C.criarParametros({ com: i.usuario.id_usuario, nome: i.usuario.nome })}`
        }));
      }
      item.append(centro, acoes);
      painel.appendChild(item);
    });
    return painel;
  }

  function blocoComentarios(respostas) {
    const painel = el("section", "panel");
    painel.appendChild(el("h2", "", `Comentários (${respostas.length})`));
    if (!respostas.length) painel.appendChild(el("p", "muted", "Seja a primeira pessoa a comentar."));

    respostas.forEach((r) => {
      const item = el("div", "list-item");
      const centro = el("div", "grow");
      const quem = el("div", "who");
      quem.append(el("strong", "", r.autor.nome), el("span", "muted", C.formatarDataHora(r.data_resposta)));
      centro.append(quem, el("p", "", r.mensagem));
      item.appendChild(centro);
      if (usuario && (r.autor.id_usuario === usuario.id_usuario || C.ehModerador(usuario))) {
        const apagar = botao("Excluir", "danger-button");
        apagar.addEventListener("click", () => {
          if (!confirm("Excluir este comentário?")) return;
          executar(apagar, () => C.api(`/respostas/${r.id_resposta}`, { method: "DELETE" }), "Comentário excluído.");
        });
        item.appendChild(el("div", "item-actions")).appendChild(apagar);
      }
      painel.appendChild(item);
    });

    if (!ATIVOS.includes(pedido.status)) return painel;
    if (!usuario) {
      const caixa = el("div", "comment-form");
      caixa.appendChild(el("a", "secondary-button", "Entre para comentar", {
        href: `../index.html?next=${encodeURIComponent(`pedido.html?id=${id}`)}`
      }));
      painel.appendChild(caixa);
      return painel;
    }
    const form = el("form", "comment-form");
    const texto = el("textarea", "", null, { maxlength: "1000", rows: "3", placeholder: "Escreva um comentário...", "aria-label": "Comentário" });
    const enviar = el("button", "primary-button btn-sm", "Comentar", { type: "submit" });
    const linha = el("div", "row");
    linha.appendChild(enviar);
    form.append(texto, linha);
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const conteudo = texto.value.trim();
      if (!conteudo) { C.aviso("Escreva um comentário antes de enviar.", "error"); return; }
      executar(enviar, () => C.api(`/pedidos/${id}/respostas`, { method: "POST", corpo: { mensagem: conteudo } }), "Comentário publicado!");
    });
    painel.appendChild(form);
    return painel;
  }

  function blocoAcoes(ehAutor, ehMod, meuInteresse) {
    const painel = el("section", "panel");
    painel.appendChild(el("h2", "", "Ações"));
    const lado = el("div", "side-actions");
    const publico = PUBLICOS.includes(pedido.status);

    if (!ehAutor && ATIVOS.includes(pedido.status)) {
      if (!usuario) {
        lado.appendChild(el("a", "primary-button", "Entre para ajudar", {
          href: `../index.html?next=${encodeURIComponent(`pedido.html?id=${id}`)}`
        }));
      } else if (!meuInteresse) {
        lado.appendChild(botao("♡ Quero ajudar", "primary-button", janelaInteresse));
      } else {
        lado.appendChild(el("div", "notice-box info", `Seu interesse: ${C.ROTULOS_INTERESSE[meuInteresse.status] || meuInteresse.status}.`));
        if (meuInteresse.status === "pendente") {
          const retirar = botao("Retirar interesse", "secondary-button");
          retirar.addEventListener("click", () =>
            executar(retirar, () => C.api(`/interesses/${meuInteresse.id_interesse}`, { method: "DELETE" }), "Interesse retirado."));
          lado.appendChild(retirar);
        }
      }
    }

    if (usuario && !ehAutor && publico) {
      lado.appendChild(el("a", "secondary-button", "✉ Enviar mensagem ao autor", {
        href: `mensagens.html?${C.criarParametros({ com: pedido.autor.id_usuario, nome: pedido.autor.nome })}`
      }));
    }

    if (ehAutor) {
      if (["pendente", "aberto", "rejeitado"].includes(pedido.status)) {
        lado.appendChild(el("a", "secondary-button", "✎ Editar pedido", { href: `publicar-pedido.html?id=${id}` }));
      }
      if (ATIVOS.includes(pedido.status)) {
        const concluir = botao("✓ Marcar como concluído", "success-button");
        concluir.addEventListener("click", () => {
          if (!confirm("Marcar este pedido como concluído? Ele deixa de receber novos interesses.")) return;
          executar(concluir, () => C.api(`/pedidos/${id}/concluir`, { method: "POST" }), "Pedido concluído!");
        });
        lado.appendChild(concluir);
      }
      if (!["inativo", "concluido"].includes(pedido.status)) {
        const inativar = botao("Inativar pedido", "secondary-button");
        inativar.addEventListener("click", () => {
          if (!confirm("Inativar este pedido? Ele sai do mural.")) return;
          executar(inativar, () => C.api(`/pedidos/${id}/inativar`, { method: "POST" }), "Pedido inativado.");
        });
        lado.appendChild(inativar);
      }
    }

    if (ehMod) {
      if (!ehAutor) lado.appendChild(el("a", "secondary-button", "✎ Editar (moderação)", { href: `publicar-pedido.html?id=${id}` }));
      if (["pendente", "rejeitado"].includes(pedido.status)) {
        const aprovar = botao("✔ Aprovar", "success-button");
        aprovar.addEventListener("click", () =>
          executar(aprovar, () => C.api(`/pedidos/${id}/aprovar`, { method: "POST" }), "Pedido aprovado e publicado no mural."));
        lado.appendChild(aprovar);
      }
      if (["pendente", "aberto"].includes(pedido.status)) {
        const rejeitar = botao("✕ Rejeitar", "danger-button");
        rejeitar.addEventListener("click", () => {
          if (!confirm("Rejeitar este pedido?")) return;
          executar(rejeitar, () => C.api(`/pedidos/${id}/rejeitar`, { method: "POST" }), "Pedido rejeitado.");
        });
        lado.appendChild(rejeitar);
      }
    }

    if (ehAutor || ehMod) {
      const excluir = botao("Excluir definitivamente", "danger-button");
      excluir.addEventListener("click", async () => {
        if (!confirm("Excluir este pedido para sempre? Interesses, comentários e denúncias também serão apagados.")) return;
        excluir.disabled = true;
        try {
          await C.api(`/pedidos/${id}`, { method: "DELETE" });
          location.href = ehAutor ? "meus-pedidos.html" : "moderacao.html";
        } catch (erro) {
          C.aviso(erro.message, "error");
          excluir.disabled = false;
        }
      });
      lado.appendChild(excluir);
    }

    if (usuario && !ehAutor && publico) {
      lado.appendChild(botao("⚑ Denunciar pedido", "secondary-button", janelaDenuncia));
    }

    if (publico) {
      const texto = `Olha este pedido no Colaboraê: ${pedido.titulo}\n${location.href}`;
      lado.appendChild(el("a", "secondary-button", "Compartilhar no WhatsApp", {
        href: `https://wa.me/?text=${encodeURIComponent(texto)}`, target: "_blank", rel: "noopener noreferrer"
      }));
    }
    painel.appendChild(lado);
    return painel;
  }

  /* ---------- carregamento ---------- */
  async function carregar() {
    $("erro").hidden = true;
    try {
      pedido = await C.api(`/pedidos/${id}`);
    } catch (erro) {
      mostrarErro(erro.status === 404 ? "Pedido não encontrado ou ainda não publicado." : erro.message);
      return;
    }
    const ehAutor = Boolean(usuario) && usuario.id_usuario === pedido.autor.id_usuario;
    const ehMod = C.ehModerador(usuario);

    const [respostas, interesses, meus] = await Promise.all([
      C.api(`/pedidos/${id}/respostas`).catch(() => []),
      ehAutor || ehMod ? C.api(`/pedidos/${id}/interesses`).catch(() => []) : Promise.resolve([]),
      usuario && !ehAutor ? C.api("/interesses/meus").catch(() => []) : Promise.resolve([])
    ]);
    const meuInteresse = meus.find((i) => i.pedido.id_pedido === id) || null;

    const grade = el("div", "detail-grid");
    const principal = el("div");
    principal.appendChild(blocoPrincipal(ehAutor, ehMod));
    if (ehAutor || ehMod) principal.appendChild(blocoInteressados(interesses, ehAutor));
    principal.appendChild(blocoComentarios(respostas));
    grade.append(principal, blocoAcoes(ehAutor, ehMod, meuInteresse));

    const area = C.limpar($("pedido-area"));
    area.appendChild(grade);
    area.hidden = false;
    $("carregando").hidden = true;
    document.title = `${pedido.titulo} | Colaboraê`;
  }

  (async () => {
    usuario = await C.iniciarShell({ ativo: "mural", trilha: "Pedido", login: "opcional" });
    if (!id) { mostrarErro("Pedido não informado."); return; }
    await carregar();
  })();
})();
