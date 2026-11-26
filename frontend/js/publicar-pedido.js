(() => {
  "use strict";

  const API = window.API_BASE_URL;
  const $ = (id) => document.getElementById(id);
  const form = $("request-form");
  const botaoEnviar = $("submit-button");
  const idEdicao = Number(new URLSearchParams(location.search).get("id")) || null;
  const MODERADORES = ["administrador", "editor"];

  function obterSessao() {
    const token = localStorage.getItem("colaborae_token");
    const usuarioTexto = localStorage.getItem("colaborae_usuario");
    if (!token || !usuarioTexto) return null;
    try {
      return { token, usuario: JSON.parse(usuarioTexto) };
    } catch {
      localStorage.removeItem("colaborae_token");
      localStorage.removeItem("colaborae_usuario");
      return null;
    }
  }

  let sessao = obterSessao();

  function feedback(mensagem, tipo = "info") {
    $("feedback").textContent = mensagem;
    $("feedback").className = `feedback ${tipo}`;
    $("feedback").hidden = false;
  }

  function linkLogin() {
    const destino = `publicar-pedido.html${idEdicao ? `?id=${idEdicao}` : ""}`;
    return `../index.html?next=${encodeURIComponent(destino)}`;
  }

  async function requisicao(caminho, opcoes = {}) {
    let resposta;
    try {
      resposta = await fetch(`${API}${caminho}`, {
        ...opcoes,
        headers: {
          ...(opcoes.headers || {}),
          ...(sessao ? { Authorization: `Bearer ${sessao.token}` } : {})
        }
      });
    } catch {
      throw new Error("Não foi possível conectar à API. Confira se o servidor está iniciado.");
    }

    const corpo = resposta.status === 204 ? null : await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      if (resposta.status === 401 && sessao) {
        localStorage.removeItem("colaborae_token");
        localStorage.removeItem("colaborae_usuario");
        location.href = linkLogin();
      }
      let detalhe = corpo?.detail || "Não foi possível concluir a solicitação.";
      if (Array.isArray(detalhe)) {
        detalhe = detalhe.map((item) => String(item.msg || "Campo inválido").replace(/^Value error, /, "")).join(" ");
      }
      const erro = new Error(detalhe);
      erro.status = resposta.status;
      throw erro;
    }
    return corpo;
  }

  async function carregarCategorias() {
    const seletor = $("id_categoria");
    try {
      const categorias = await requisicao("/categorias");
      seletor.replaceChildren(new Option("Selecione uma categoria", ""));
      if (!Array.isArray(categorias) || categorias.length === 0) {
        seletor.replaceChildren(new Option("Nenhuma categoria disponível", ""));
        seletor.disabled = true;
        return;
      }
      categorias.forEach((categoria) => {
        seletor.add(new Option(categoria.nome, String(categoria.id_categoria)));
      });
    } catch (erro) {
      seletor.replaceChildren(new Option("Não foi possível carregar", ""));
      feedback(`Erro ao carregar categorias: ${erro.message}`, "error");
    }
  }

  function modoEdicao() {
    document.title = "Editar pedido | Colaboraê";
    $("page-title").textContent = "Editar pedido";
    $("page-intro").textContent = "Atualize as informações do pedido.";
    botaoEnviar.textContent = "Salvar alterações";
    $("notice-text").textContent = MODERADORES.includes(sessao.usuario.perfil)
      ? "Alterações feitas pela moderação não mudam o status do pedido. Se você for o autor, um pedido já publicado volta para análise após a edição."
      : "Se o pedido já estiver no mural, ele volta para análise depois de editado e só reaparece depois de aprovado.";
    $("success-link").href = `pedido.html?id=${idEdicao}`;
    $("success-link").textContent = "Ver pedido";
  }

  async function carregarPedido() {
    try {
      const p = await requisicao(`/pedidos/${idEdicao}`);
      $("titulo").value = p.titulo;
      $("descricao").value = p.descricao;
      $("description-count").textContent = `${p.descricao.length}/2000`;
      $("id_categoria").value = String(p.categoria.id_categoria);
    } catch (erro) {
      form.hidden = true;
      feedback(erro.status === 404 ? "Pedido não encontrado." : erro.message, "error");
    }
  }

  $("descricao").addEventListener("input", () => {
    $("description-count").textContent = `${$("descricao").value.length}/2000`;
  });

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    $("feedback").hidden = true;

    if (!sessao) {
      feedback("Sua sessão não foi encontrada. Faça login novamente.", "error");
      return;
    }

    const titulo = $("titulo").value.trim().replace(/\s+/g, " ");
    const descricao = $("descricao").value.trim();
    const idCategoria = Number($("id_categoria").value);

    if (titulo.length < 5 || titulo.length > 150) {
      feedback("O título deve ter entre 5 e 150 caracteres.", "error");
      $("titulo").focus();
      return;
    }
    if (!idCategoria) {
      feedback("Selecione uma categoria para continuar.", "error");
      $("id_categoria").focus();
      return;
    }
    if (descricao.length < 10 || descricao.length > 2000) {
      feedback("A descrição deve ter entre 10 e 2000 caracteres.", "error");
      $("descricao").focus();
      return;
    }

    const textoOriginal = botaoEnviar.textContent;
    botaoEnviar.disabled = true;
    botaoEnviar.textContent = "Enviando...";
    try {
      const resultado = await requisicao(idEdicao ? `/pedidos/${idEdicao}` : "/pedidos", {
        method: idEdicao ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titulo, descricao, id_categoria: idCategoria })
      });
      if (idEdicao) {
        $("success-title").textContent = "Pedido atualizado!";
        $("success-text").textContent = resultado.status === "pendente"
          ? "As alterações foram salvas e o pedido voltou para análise da moderação."
          : "As alterações foram salvas.";
      }
      form.hidden = true;
      $("success-panel").hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (erro) {
      feedback(erro.message, "error");
    } finally {
      botaoEnviar.disabled = false;
      botaoEnviar.textContent = textoOriginal;
    }
  });

  if (!sessao) {
    form.hidden = true;
    feedback("Para publicar um pedido, entre na sua conta primeiro.", "error");
    const aviso = document.createElement("p");
    const link = document.createElement("a");
    link.href = linkLogin();
    link.textContent = "Ir para login e cadastro";
    aviso.appendChild(link);
    $("feedback").appendChild(aviso);
  } else {
    if (idEdicao) modoEdicao();
    carregarCategorias().then(() => { if (idEdicao) carregarPedido(); });
  }
})();
