let data;
let guest;
let opened = false;

const openInvite = document.getElementById("openInvite");
const intro = document.getElementById("intro");
const invitation = document.getElementById("invitation");

initInvitation();

async function initInvitation() {
  try {
    const params = new URLSearchParams(window.location.search);
    const guestSlug = params.get("id");
    const guestToken = params.get("t");

    data = await getInvitationData(guestSlug, guestToken);

    guest = data.guests.find((item) => {
      return (
        item.guestSlug === guestSlug ||
        item.guest_slug === guestSlug ||
        item.id === guestSlug
      );
    });

    applyTheme();
    renderPreview();
    renderInvitation();
    bindOpenAnimation();
    setupMusic();
  } catch (error) {
    console.error("Error cargando invitación:", error);

    document.body.innerHTML = `
      <main style="min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center;font-family:system-ui">
        <div>
          <h1>No se pudo cargar la invitación</h1>
          <p>Revisa la conexión o la configuración de Supabase.</p>
        </div>
      </main>
    `;
  }
}

function setupMusic() {
  const music = document.getElementById("bgMusic");

  if (!music || !data.event.musicUrl) return;

  music.src = data.event.musicUrl;
  music.volume = 0.55;
}

async function playMusicIfAvailable() {
  const music = document.getElementById("bgMusic");

  if (!music || !music.src) return;

  try {
    await music.play();
  } catch (error) {
    console.warn("El navegador bloqueó la reproducción automática:", error);
  }
}

function applyTheme() {
  const theme = data.event.theme || {};

  document.documentElement.style.setProperty(
    "--olive-main",
    theme.primaryColor || "rgb(125, 141, 92)",
  );

  document.documentElement.style.setProperty(
    "--olive-dark",
    theme.primaryDark || "rgb(91, 104, 66)",
  );

  document.documentElement.style.setProperty(
    "--red",
    theme.accentColor || "rgb(163, 40, 53)",
  );

  document.documentElement.style.setProperty(
    "--background",
    theme.backgroundColor || "rgb(255, 250, 242)",
  );
}

function renderPreview() {
  const names = data.event.coupleNames || "Viviana & René";
  const firstLetters = getMonogram(names);

  document.title = `Invitación | ${names}`;

  document.getElementById("previewNames").innerHTML = escapeHtml(names).replace(
    "&amp;",
    "<br>&amp;",
  );

  document.getElementById("monogram").textContent = firstLetters;

  if (guest) {
    document.getElementById("previewGuest").textContent = `Para ${guest.name}`;
  } else {
    document.getElementById("previewGuest").textContent = "Toca para abrir";
  }
}

function getMonogram(names) {
  const clean = names.replace(/&/g, " ");

  const parts = clean
    .split(" ")
    .map((part) => part.trim())
    .filter(Boolean);

  const letters = parts
    .filter((part) => part.length > 1)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase());

  if (letters.length >= 2) {
    return `${letters[0]} & ${letters[1]}`;
  }

  return "V & R";
}

function renderInvitation() {
  invitation.innerHTML = "";

  const enabledSections = data.sections.filter((section) => {
    return section.enabled !== false;
  });

  enabledSections.forEach((section) => {
    if (section.type === "hero") {
      invitation.appendChild(renderHeroSection(section));
      return;
    }

    if (section.type === "photo_text") {
      invitation.appendChild(renderPhotoTextSection(section));
      return;
    }

    if (section.type === "details") {
      invitation.appendChild(renderDetailsSection(section));
      return;
    }

    if (section.type === "rsvp") {
      invitation.appendChild(renderRsvpSection(section));
      return;
    }
  });

  invitation.appendChild(renderFooterSection());
}

function renderHeroSection(section) {
  const hero = document.createElement("section");
  hero.className = "hero";

  const image = section.image || data.event.heroImage;

  if (image) {
    hero.style.backgroundImage = `url("${escapeCssUrl(image)}")`;
  }

  const title = section.title || data.event.coupleNames || "Viviana & René";
  const date = section.text || data.event.date || "FECHA PENDIENTE";

  hero.innerHTML = `
    <div class="hero-content">
      <p class="eyebrow">${escapeHtml(section.subtitle || "Save the Date")}</p>
      <h1>${escapeHtml(title).replace("&amp;", "<br>&amp;")}</h1>
      <div class="divider"></div>
      <p class="hero-date">${escapeHtml(date)}</p>
      ${
        guest
          ? `<p class="guest-greeting">Invitación especial para<br><strong>${escapeHtml(guest.name)}</strong></p>`
          : `<p class="guest-greeting">Invitación especial</p>`
      }
    </div>
  `;

  return hero;
}

function renderPhotoTextSection(section) {
  const wrapper = document.createElement("section");
  const image = section.image || data.event.storyImage;

  wrapper.innerHTML = `
    <div class="photo-wrap">
      ${
        image
          ? `
            <div class="photo">
              <img src="${escapeAttribute(image)}" alt="${escapeAttribute(section.title || "Foto")}">
            </div>
          `
          : ""
      }

      <h2 class="section-title">${escapeHtml(section.title || "")}</h2>
      <p class="section-text">${escapeHtml(section.text || "")}</p>
    </div>
  `;

  return wrapper;
}

function renderDetailsSection(section) {
  const wrapper = document.createElement("section");
  const hasButton = section.buttonText && section.buttonUrl;

  wrapper.innerHTML = `
    <div class="details-card">
      ${section.label ? `<p class="details-label">${escapeHtml(section.label)}</p>` : ""}
      <h2>${escapeHtml(section.title || "")}</h2>
      ${section.time ? `<p>${escapeHtml(section.time)}</p>` : ""}
      ${section.place ? `<p>${escapeHtml(section.place)}</p>` : ""}
      ${section.address ? `<p>${escapeHtml(section.address)}</p>` : ""}
      ${
        hasButton
          ? `<a class="btn" href="${escapeAttribute(section.buttonUrl)}" target="_blank" rel="noopener">${escapeHtml(section.buttonText)}</a>`
          : section.buttonText
            ? `<button class="btn" type="button">${escapeHtml(section.buttonText)}</button>`
            : ""
      }
    </div>
  `;

  return wrapper;
}

function renderRsvpSection(section) {
  const wrapper = document.createElement("section");

  if (!guest) {
    wrapper.innerHTML = `
      <div class="details-card">
        ${section.label ? `<p class="details-label">${escapeHtml(section.label)}</p>` : ""}
        <h2>${escapeHtml(section.title || "Confirma tu asistencia")}</h2>
        <p>No encontramos el invitado de este link.</p>
        <p>Revisa que la URL tenga un ID válido.</p>
      </div>
    `;

    return wrapper;
  }

  const currentCompanions = Array.isArray(guest.companions)
    ? guest.companions
    : [];
  const allowedCompanions = Number(guest.allowedCompanions || 0);

  wrapper.innerHTML = `
    <div class="details-card">
      ${section.label ? `<p class="details-label">${escapeHtml(section.label)}</p>` : ""}
      <h2>${escapeHtml(section.title || "Confirma tu asistencia")}</h2>
      <p>${escapeHtml(section.text || "Por favor confirma tu asistencia.")}</p>

      ${
        guest.status && guest.status !== "pending"
          ? `
            <div class="rsvp-status">
              Estado actual:
              <strong>${guest.status === "confirmed" ? "Confirmado" : "No asistirá"}</strong>
            </div>
          `
          : ""
      }

      <form class="rsvp-form" id="rsvpForm">
        <input type="text" value="${escapeAttribute(guest.name)}" readonly>

        <select id="willAttend" required>
          <option value="">¿Asistirás?</option>
          <option value="yes" ${guest.willAttend === true ? "selected" : ""}>Sí asistiré</option>
          <option value="no" ${guest.willAttend === false ? "selected" : ""}>No podré asistir</option>
        </select>

        ${
          allowedCompanions > 0
            ? `
              <select id="companionsCount">
                ${Array.from({ length: allowedCompanions + 1 })
                  .map((_, index) => {
                    return `
                      <option value="${index}" ${currentCompanions.length === index ? "selected" : ""}>
                        ${index} acompañante${index === 1 ? "" : "s"}
                      </option>
                    `;
                  })
                  .join("")}
              </select>

              <div class="companions-box" id="companionsBox"></div>
            `
            : `<input type="hidden" id="companionsCount" value="0">`
        }

        <textarea id="guestMessage" placeholder="Mensaje para ${escapeAttribute(data.event.coupleNames)}">${escapeHtml(guest.message || "")}</textarea>

        <button class="btn" type="submit">Enviar confirmación</button>
      </form>
    </div>
  `;

  setTimeout(() => {
    setupRsvpForm(guest, allowedCompanions);
  }, 0);

  return wrapper;
}

function setupRsvpForm(guest, allowedCompanions) {
  const form = document.getElementById("rsvpForm");
  const companionsCount = document.getElementById("companionsCount");
  const companionsBox = document.getElementById("companionsBox");

  if (!form) return;

  function renderCompanionInputs() {
    if (!companionsBox) return;

    const count = Number(companionsCount.value || 0);
    const current = Array.isArray(guest.companions) ? guest.companions : [];

    companionsBox.innerHTML = "";

    for (let i = 0; i < count; i += 1) {
      const input = document.createElement("input");

      input.type = "text";
      input.className = "companion-input";
      input.placeholder = `Nombre de acompañante ${i + 1}`;
      input.value = current[i] || "";

      companionsBox.appendChild(input);
    }
  }

  if (companionsCount && allowedCompanions > 0) {
    companionsCount.addEventListener("change", renderCompanionInputs);
    renderCompanionInputs();
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const submitButton = form.querySelector('button[type="submit"]');
    const willAttendValue = document.getElementById("willAttend").value;
    const message = document.getElementById("guestMessage").value.trim();

    if (!willAttendValue) {
      alert("Selecciona si asistirás o no.");
      return;
    }

    const companionInputs = Array.from(
      document.querySelectorAll(".companion-input"),
    );

    const companions = companionInputs
      .map((input) => input.value.trim())
      .filter(Boolean);

    try {
      submitButton.disabled = true;
      submitButton.textContent = "Guardando...";

      const params = new URLSearchParams(window.location.search);
      const guestSlug = params.get("id");
      const guestToken = params.get("t");

      await updateGuestRsvp(guestSlug, guestToken, {
        status: willAttendValue === "yes" ? "confirmed" : "declined",
        willAttend: willAttendValue === "yes",
        companions: willAttendValue === "yes" ? companions : [],
        message,
        confirmedAt: new Date().toISOString(),
      });

      alert("Confirmación guardada. Gracias.");

      window.location.reload();
    } catch (error) {
      console.error("Error guardando RSVP:", error);
      alert("No se pudo guardar la confirmación. Intenta de nuevo.");

      submitButton.disabled = false;
      submitButton.textContent = "Enviar confirmación";
    }
  });
}

function renderFooterSection() {
  const section = document.createElement("section");
  section.className = "footer-section";

  section.innerHTML = `
    <div>
      <h2 class="section-title">${escapeHtml(data.event.coupleNames || "Viviana & René")}</h2>
      <p class="section-text">
        Gracias por acompañarnos en este día tan especial.
      </p>
    </div>
  `;

  return section;
}

function bindOpenAnimation() {
  if (!openInvite) return;

  openInvite.addEventListener("click", openInvitation);

  openInvite.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openInvitation();
    }
  });
}

function openInvitation() {
  if (opened) return;

  opened = true;

  playMusicIfAvailable();

  if (typeof gsap === "undefined") {
    intro.style.display = "none";
    invitation.style.display = "block";
    invitation.style.opacity = "1";
    return;
  }

  const tl = gsap.timeline();

  tl.to(".tap-icon", {
    scale: 0,
    opacity: 0,
    duration: 0.28,
    ease: "back.in",
  });

  tl.to(
    ".hint",
    {
      opacity: 0,
      y: 10,
      duration: 0.28,
      ease: "power2.out",
    },
    "<",
  );

  tl.to(".seal", {
    scale: 0,
    opacity: 0,
    rotation: -18,
    duration: 0.42,
    ease: "back.in(1.8)",
  });

  tl.to(
    ".flap",
    {
      rotateX: 180,
      duration: 1,
      ease: "power3.inOut",
    },
    "-=0.08",
  );

  tl.to(
    ".card-preview",
    {
      y: "-52vh",
      scale: 1.03,
      duration: 1,
      ease: "power3.out",
    },
    "-=0.55",
  );

  tl.to(
    ".folder-left",
    {
      x: "-22%",
      rotate: -3,
      duration: 0.85,
      ease: "power3.inOut",
    },
    "-=0.65",
  );

  tl.to(
    ".folder-right",
    {
      x: "22%",
      rotate: 3,
      duration: 0.85,
      ease: "power3.inOut",
    },
    "<",
  );

  tl.to(
    ".envelope",
    {
      scale: 1.04,
      duration: 0.45,
      ease: "power2.out",
    },
    "-=0.25",
  );

  tl.to("#intro", {
    opacity: 0,
    duration: 0.8,
    ease: "power2.inOut",
    onComplete: () => {
      intro.style.display = "none";
      invitation.style.display = "block";

      gsap.to("#invitation", {
        opacity: 1,
        duration: 0.85,
        ease: "power2.out",
      });

      window.scrollTo({
        top: 0,
        behavior: "instant",
      });

      initScrollAnimations();
    },
  });
}

function initScrollAnimations() {
  if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") {
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  gsap.utils.toArray("section").forEach((section) => {
    const children = section.children;

    gsap.from(children, {
      opacity: 0,
      y: 54,
      duration: 0.95,
      ease: "power3.out",
      scrollTrigger: {
        trigger: section,
        start: "top 76%",
        once: true,
      },
    });
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

function escapeCssUrl(value) {
  return String(value ?? "")
    .replaceAll('"', "%22")
    .replaceAll("'", "%27");
}
