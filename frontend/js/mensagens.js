(() => {
  "use strict";

  const C = window.Colaborae;
  const { $, el } = C;
  const params = new URLSearchParams(location.search);

  let conversas = [];
  let atual = null;            // { id, nome }
  let ultimoIdMostrado = 0;
  let temporizador = null;

  function erro(msg) {
    const f = $("feedback");
    f.textContent = msg || "";
    f.hidden = !msg;
  }

  /* ---------- lista de conversas ---------- */
  function renderLista() {
    const lista = C.limpar($("chat-list"));
    const itens = [...conversas];
    if (atual && !itens.some((c) => c.usuario.id_usuario === atual.id)) {
      itens.unshift({
        usuario: { id_usuario: atual.id, nome: atual.nome },
        ultima_mensagem: null, nao_lidas: 0
      });
    }
    if (!itens.length) {
      lista.appendChild(el("div", "thread-empty", "Você ainda não tem conversas. Abra um pedido e use “Enviar mensagem ao autor”."));
      return;
    }
    itens.forEach((c) => {
      const b = el("button", `chat-item${atual && atual.id === c.usuario.id_usuario ? " is-active" : ""}`, null, { type: "button" });
      const info = el("div", "info");
      const previa = c.ultima_mensagem
        ? `${c.ultima_mensagem.minha ? "Você: " : ""}${c.ultima_mensagem.conteudo}`
        : "Nova conversa";
      info.append(el("strong", "", c.usuario.nome), el("span", "", previa));
      b.append(el("span", "author-avatar", C.inicial(c.usuario.nome)), info);
      if (c.nao_lidas) b.appendChild(el("span", "unread", String(c.nao_lidas)));
      b.addEventListener("click", () => abrir(c.usuario.id_usuario, c.usuario.nome));
      lista.appendChild(b);
    });
  }

  async function carregarConversas() {
    try {
      conversas = await C.api("/mensagens/conversas");
      erro("");
    } catch (e) {
      erro(e.message);
    }
    renderLista();
  }

  /* ---------- conversa aberta ---------- */
  function desenharMensagens(msgs, forcarFim) {
    const corpo = $("thread-body");
    if (!corpo) return;
    const pertoDoFim = corpo.scrollHeight - corpo.scrollTop - corpo.clientHeight < 80;
    C.limpar(corpo);
    if (!msgs.length) {
      corpo.appendChild(el("div", "thread-empty", `Comece a conversa com ${atual.nome}.`));
    }
    msgs.forEach((m) => {
      const b = el("div", `bubble-msg${m.minha ? " mine" : ""}`, m.conteudo);
      b.appendChild(el("time", "", C.formatarDataHora(m.data_envio)));
      corpo.appendChild(b);
    });
    ultimoIdMostrado = msgs.length ? msgs[msgs.length - 1].id_mensagem : 0;
    if (forcarFim || pertoDoFim) corpo.scrollTop = corpo.scrollHeight;
  }

  async function atualizarConversa(forcarFim = false) {
    if (!atual) return;
    const msgs = await C.api(`/mensagens/conversa/${atual.id}`);
    const ultimo = msgs.length ? msgs[msgs.length - 1].id_mensagem : 0;
    if (forcarFim || ultimo !== ultimoIdMostrado) desenharMensagens(msgs, forcarFim);
  }

  function montarThread() {
    const t = C.limpar($("chat-thread"));
    const topo = el("div", "thread-head");
    const voltar = el("button", "thread-back", "←", { type: "button", "aria-label": "Voltar às conversas" });
    voltar.addEventListener("click", () => {
      $("chat").classList.remove("is-thread");
      atual = null;
      ultimoIdMostrado = 0;
      renderLista();
      montarVazio();
    });
    topo.append(voltar, el("span", "author-avatar", C.inicial(atual.nome)), el("span", "", atual.nome));

    const corpo = el("div", "thread-body", null, { id: "thread-body" });
    const form = el("form", "thread-form");
    const texto = el("textarea", "", null, { rows: "1", maxlength: "2000", placeholder: "Escreva uma mensagem...", "aria-label": "Mensagem" });
    const enviar = el("button", "primary-button", "Enviar", { type: "submit" });
    form.append(texto, enviar);

    texto.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); form.requestSubmit(); }
    });
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const conteudo = texto.value.trim();
      if (!conteudo) return;
      enviar.disabled = true;
      try {
        await C.api("/mensagens", { method: "POST", corpo: { id_destinatario: atual.id, conteudo } });
        texto.value = "";
        await atualizarConversa(true);
        await carregarConversas();
      } catch (e) {
        C.aviso(e.message, "error");
      } finally {
        enviar.disabled = false;
        texto.focus();
      }
    });
    t.append(topo, corpo, form);
  }

  function montarVazio() {
    const t = C.limpar($("chat-thread"));
    t.appendChild(el("div", "thread-empty", "Selecione uma conversa para ver as mensagens."));
  }

  async function abrir(id, nome) {
    atual = { id, nome };
    $("chat").classList.add("is-thread");
    montarThread();
    renderLista();
    try {
      await atualizarConversa(true);
      await carregarConversas();      // atualiza as "não lidas" da lista
      C.atualizarSeloMensagens();
    } catch (e) {
      C.limpar($("thread-body")).appendChild(el("div", "thread-empty", e.message));
    }
  }

  function atualizarPeriodicamente() {
    clearInterval(temporizador);
    temporizador = setInterval(async () => {
      if (document.hidden) return;
      try {
        await carregarConversas();
        await atualizarConversa(false);
        C.atualizarSeloMensagens();
      } catch { /* tenta de novo no próximo ciclo */ }
    }, 10000);
  }

  (async () => {
    const u = await C.iniciarShell({ ativo: "mensagens", trilha: "Mensagens", login: "obrigatorio" });
    if (!u) return;
    montarVazio();
    await carregarConversas();
    const com = Number(params.get("com"));
    if (com && com !== u.id_usuario) {
      const existente = conversas.find((c) => c.usuario.id_usuario === com);
      await abrir(com, existente?.usuario.nome || params.get("nome") || "Pessoa da comunidade");
    }
    atualizarPeriodicamente();
  })();
})();
