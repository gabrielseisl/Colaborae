(() => {
  "use strict";

  const API = window.API_BASE_URL;
  const $ = (id) => document.getElementById(id);
  const form = $("request-form");
  const botaoEnviar = $("submit-button");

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

  const sessao = obterSessao();

  function feedback(mensagem, tipo = "info") {
    $("feedback").textContent = mensagem;
    $("feedback").className = `feedback ${tipo}`;
    $("feedback").hidden = false;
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
      let detalhe = corpo?.detail || "Não foi possível concluir a solicitação.";
      if (Array.isArray(detalhe)) detalhe = detalhe.map((item) => item.msg || "Campo inválido").join(" ");
      throw new Error(detalhe);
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

  $("descricao").addEventListener("input", () => {
    $("description-count").textContent = `${$("descricao").value.length}/2000`;
  });

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    $("feedback").hidden = true;

    if (!sessao) {
      feedback("Sua sessão não foi encontrada. Faça login novamente para publicar um pedido.", "error");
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

    botaoEnviar.disabled = true;
    botaoEnviar.textContent = "Enviando...";
    try {
      await requisicao("/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titulo, descricao, id_categoria: idCategoria })
      });
      form.hidden = true;
      $("success-panel").hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (erro) {
      feedback(erro.message, "error");
    } finally {
      botaoEnviar.disabled = false;
      botaoEnviar.textContent = "Enviar para análise";
    }
  });

  if (!sessao) {
    form.hidden = true;
    feedback("Para publicar um pedido, entre na sua conta primeiro.", "error");
    const aviso = document.createElement("p");
    aviso.innerHTML = '<a href="../index.html">Ir para login e cadastro</a>';
    $("feedback").appendChild(aviso);
  } else {
    carregarCategorias();
  }
})();
