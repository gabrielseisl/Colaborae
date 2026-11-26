(() => {
  "use strict";

  const C = window.Colaborae;
  const { $, el } = C;

  function painelDados(u) {
    const painel = el("section", "panel");
    painel.appendChild(el("h2", "", "Dados pessoais"));
    const feed = el("div", "feedback", null, { hidden: "" });
    const form = el("form");
    const nome = el("input", "", null, { type: "text", maxlength: "100", minlength: "3", required: "", autocomplete: "name" });
    nome.value = u.nome;
    const email = el("input", "", null, { type: "email", disabled: "" });
    email.value = u.email;
    const tel = el("input", "", null, { type: "tel", maxlength: "20", autocomplete: "tel", placeholder: "(00) 00000-0000" });
    tel.value = u.telefone || "";
    const perfil = el("input", "", null, { type: "text", disabled: "" });
    perfil.value = C.ROTULOS_PERFIL[u.perfil] || u.perfil;

    const grade = el("div", "form-grid");
    grade.append(
      C.campo("Nome completo", nome), C.campo("Telefone (opcional)", tel),
      C.campo("E-mail", email, "O e-mail não pode ser alterado."), C.campo("Perfil", perfil)
    );
    const salvar = el("button", "primary-button", "Salvar alterações", { type: "submit" });
    form.append(feed, grade, salvar);

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      feed.hidden = true;
      salvar.disabled = true;
      try {
        const atual = await C.api("/auth/me", { method: "PATCH", corpo: { nome: nome.value.trim(), telefone: tel.value.trim() } });
        const s = C.sessao();
        if (s) C.salvarSessao(s.token, atual);
        feed.className = "feedback success";
        feed.textContent = "Dados atualizados!";
        feed.hidden = false;
        C.aviso("Perfil atualizado.", "success");
        C.iniciarShell({ ativo: "perfil", trilha: "Perfil", login: "obrigatorio" });
      } catch (e) {
        feed.className = "feedback error";
        feed.textContent = e.message;
        feed.hidden = false;
      } finally {
        salvar.disabled = false;
      }
    });
    painel.appendChild(form);
    return painel;
  }

  function painelSenha() {
    const painel = el("section", "panel");
    painel.appendChild(el("h2", "", "Alterar senha"));
    const feed = el("div", "feedback", null, { hidden: "" });
    const form = el("form");
    const atual = el("input", "", null, { type: "password", maxlength: "72", required: "", autocomplete: "current-password" });
    const nova = el("input", "", null, { type: "password", minlength: "8", maxlength: "72", required: "", autocomplete: "new-password" });
    const conf = el("input", "", null, { type: "password", minlength: "8", maxlength: "72", required: "", autocomplete: "new-password" });
    const grade = el("div", "form-grid");
    grade.append(
      C.campo("Senha atual", atual),
      el("div"),
      C.campo("Nova senha", nova, "Mínimo de 8 caracteres, com letras e números."),
      C.campo("Confirmar nova senha", conf)
    );
    const salvar = el("button", "primary-button", "Alterar senha", { type: "submit" });
    form.append(feed, grade, salvar);

    function mostrar(msg, tipo) {
      feed.className = `feedback ${tipo}`;
      feed.textContent = msg;
      feed.hidden = false;
    }

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      feed.hidden = true;
      if (nova.value !== conf.value) return mostrar("A confirmação não confere com a nova senha.", "error");
      if (!/[A-Za-zÀ-ÿ]/.test(nova.value) || !/\d/.test(nova.value)) {
        return mostrar("A nova senha deve ter letras e números.", "error");
      }
      salvar.disabled = true;
      try {
        await C.api("/auth/senha", { method: "POST", corpo: { senha_atual: atual.value, senha_nova: nova.value } });
        form.reset();
        mostrar("Senha alterada com sucesso!", "success");
        C.aviso("Senha alterada.", "success");
      } catch (e) {
        mostrar(e.message, "error");
      } finally {
        salvar.disabled = false;
      }
    });
    painel.appendChild(form);
    return painel;
  }

  (async () => {
    const u = await C.iniciarShell({ ativo: "perfil", trilha: "Perfil", login: "obrigatorio" });
    if (!u) return;
    $("perfil-area").append(painelDados(u), painelSenha());
  })();
})();
