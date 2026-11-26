(() => {
  "use strict";

  const API = window.API_BASE_URL;
  const $ = (id) => document.getElementById(id);
  const feedback = $("feedback");

  function mostrarFeedback(mensagem, tipo = "error") {
    feedback.textContent = mensagem;
    feedback.className = `feedback ${tipo}`;
    feedback.hidden = false;
  }

  function limparFeedback() {
    feedback.hidden = true;
    feedback.textContent = "";
    feedback.className = "feedback";
    document.querySelectorAll("input").forEach((campo) => campo.classList.remove("invalid"));
  }

  function alternarAba(aba) {
    const loginAtivo = aba === "login";
    $("tab-login").classList.toggle("is-active", loginAtivo);
    $("tab-register").classList.toggle("is-active", !loginAtivo);
    $("tab-login").setAttribute("aria-selected", String(loginAtivo));
    $("tab-register").setAttribute("aria-selected", String(!loginAtivo));
    $("panel-login").hidden = !loginAtivo;
    $("panel-register").hidden = loginAtivo;
    limparFeedback();
  }

  $("tab-login").addEventListener("click", () => alternarAba("login"));
  $("tab-register").addEventListener("click", () => alternarAba("register"));
  document.querySelectorAll("[data-toggle]").forEach((botao) => {
    botao.addEventListener("click", () => {
      const campo = $(botao.dataset.toggle);
      const mostrar = campo.type === "password";
      campo.type = mostrar ? "text" : "password";
      botao.textContent = mostrar ? "Ocultar" : "Mostrar";
      botao.setAttribute("aria-label", mostrar ? "Ocultar senha" : "Mostrar senha");
    });
  });

  function somenteDigitos(valor) {
    return valor.replace(/\D/g, "");
  }

  function cpfValido(valor) {
    const cpf = somenteDigitos(valor);
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
    let soma = 0;
    for (let i = 0; i < 9; i++) soma += Number(cpf[i]) * (10 - i);
    let digito = (soma * 10) % 11;
    if (digito === 10) digito = 0;
    if (digito !== Number(cpf[9])) return false;
    soma = 0;
    for (let i = 0; i < 10; i++) soma += Number(cpf[i]) * (11 - i);
    digito = (soma * 10) % 11;
    if (digito === 10) digito = 0;
    return digito === Number(cpf[10]);
  }

  $("register-cpf").addEventListener("input", (evento) => {
    const numeros = somenteDigitos(evento.target.value).slice(0, 11);
    evento.target.value = numeros
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2");
  });

  function validarEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function definirCarregamento(formulario, carregando, textoOriginal) {
    const botao = formulario.querySelector('button[type="submit"]');
    botao.disabled = carregando;
    botao.querySelector("span").textContent = carregando ? "Aguarde..." : textoOriginal;
  }

  async function requisicao(caminho, dados) {
    let resposta;
    try {
      resposta = await fetch(`${API}${caminho}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados)
      });
    } catch {
      throw new Error("Não foi possível conectar à API. Confira se o servidor está iniciado.");
    }

    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      let mensagem = corpo.detail || "Ocorreu um erro. Tente novamente.";
      if (Array.isArray(mensagem)) {
        mensagem = mensagem.map((erro) => erro.msg || "Campo inválido").join(" ");
      }
      throw new Error(mensagem);
    }
    return corpo;
  }

  // Só aceita destinos internos simples (ex.: pedido.html?id=3), nunca endereços externos.
  function destinoSeguro() {
    const proximo = new URLSearchParams(window.location.search).get("next");
    if (proximo && /^[a-z0-9-]+\.html(\?[A-Za-z0-9_=&%.-]*)?$/i.test(proximo)) return `pages/${proximo}`;
    return null;
  }

  function redirecionarPorPerfil(usuario) {
    const destino = destinoSeguro();
    if (destino) {
      window.location.href = destino;
    } else if (usuario.perfil === "administrador") {
      window.location.href = "pages/administracao.html";
    } else if (usuario.perfil === "editor") {
      window.location.href = "pages/moderacao.html";
    } else {
      window.location.href = "pages/mural.html";
    }
  }

  $("login-form").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    limparFeedback();
    const formulario = evento.currentTarget;
    const email = $("login-email").value.trim().toLowerCase();
    const senha = $("login-password").value;

    if (!validarEmail(email) || !senha) {
      mostrarFeedback("Informe um e-mail válido e sua senha.");
      if (!validarEmail(email)) $("login-email").classList.add("invalid");
      if (!senha) $("login-password").classList.add("invalid");
      return;
    }

    definirCarregamento(formulario, true, "Entrar na plataforma");
    try {
      const dados = await requisicao("/auth/login", { email, senha });
      localStorage.setItem("colaborae_token", dados.access_token);
      localStorage.setItem("colaborae_usuario", JSON.stringify(dados.usuario));
      mostrarFeedback("Login realizado! Redirecionando...", "success");
      redirecionarPorPerfil(dados.usuario);
    } catch (erro) {
      mostrarFeedback(erro.message);
    } finally {
      definirCarregamento(formulario, false, "Entrar na plataforma");
    }
  });

  $("register-form").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    limparFeedback();
    const formulario = evento.currentTarget;
    const nome = $("register-name").value.trim().replace(/\s+/g, " ");
    const email = $("register-email").value.trim().toLowerCase();
    const cpf = somenteDigitos($("register-cpf").value);
    const telefone = $("register-phone").value.trim();
    const senha = $("register-password").value;

    if (nome.length < 3) return mostrarFeedback("Informe seu nome completo (mínimo de 3 caracteres).");
    if (!validarEmail(email)) return mostrarFeedback("Informe um e-mail válido.");
    if (!cpfValido(cpf)) {
      $("register-cpf").classList.add("invalid");
      return mostrarFeedback("Confira o CPF informado.");
    }
    if (senha.length < 8 || senha.length > 72 || !/[A-Za-zÀ-ÿ]/.test(senha) || !/\d/.test(senha)) {
      $("register-password").classList.add("invalid");
      return mostrarFeedback("A senha deve ter de 8 a 72 caracteres, incluindo letras e números.");
    }

    const dados = { nome, email, cpf, senha, telefone: telefone || null };
    definirCarregamento(formulario, true, "Criar minha conta");
    try {
      await requisicao("/auth/cadastro", dados);
      mostrarFeedback("Cadastro realizado com sucesso! Agora entre com seu e-mail e senha.", "success");
      formulario.reset();
      alternarAba("login");
      $("login-email").value = email;
      mostrarFeedback("Cadastro realizado! Entre com seu e-mail e senha.", "success");
    } catch (erro) {
      mostrarFeedback(erro.message);
    } finally {
      definirCarregamento(formulario, false, "Criar minha conta");
    }
  });

  $("current-year").textContent = new Date().getFullYear();
})();
