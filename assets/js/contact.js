// Contact form: native validation messages per field, then submit to Formspree with fetch.
// Without JavaScript the form still posts to Formspree normally.
(function () {
  const form = document.querySelector(".contact-form");
  if (!form) return;
  const status = form.querySelector(".form-status");
  const fields = ["name", "email", "message"].map((id) => document.getElementById(id));

  function check(input) {
    const err = document.getElementById(input.id + "-error");
    const ok = input.checkValidity() && input.value.trim() !== "";
    err.hidden = ok;
    input.setAttribute("aria-invalid", String(!ok));
    if (!ok) input.setAttribute("aria-describedby", err.id);
    else input.removeAttribute("aria-describedby");
    return ok;
  }

  fields.forEach((f) => f.addEventListener("blur", () => check(f)));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const bad = fields.filter((f) => !check(f));
    if (bad.length) {
      bad[0].focus();
      return;
    }
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    status.textContent = "Sending…";
    try {
      const resp = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!resp.ok) throw new Error(String(resp.status));
      form.reset();
      status.textContent = "Thanks, your message was sent.";
    } catch (err) {
      status.textContent = "Sorry, the message didn't go through. Please email me instead.";
    } finally {
      button.disabled = false;
    }
  });
})();
