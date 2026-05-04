let data;

const $ = (selector) => document.querySelector(selector);

const coupleNamesInput = $("#coupleNames");
const eventDateInput = $("#eventDate");
const mainPlaceInput = $("#mainPlace");
const musicUrlInput = $("#musicUrl");
const heroImageInput = $("#heroImage");
const storyImageInput = $("#storyImage");
const musicFileInput = $("#musicFile");
const primaryColorInput = $("#primaryColor");
const primaryDarkInput = $("#primaryDark");
const accentColorInput = $("#accentColor");

const sectionsList = $("#sectionsList");
const guestsTable = $("#guestsTable");
const sectionTemplate = $("#sectionTemplate");

initAdmin();

async function initAdmin() {
  try {
    data = await getInvitationData();

    hydrateGeneralForm();
    renderSections();
    renderGuests();
  } catch (error) {
    console.error("Error cargando admin:", error);
    alert(
      "No se pudieron cargar los datos. Revisa storage.js, config.js o Supabase.",
    );
  }
}
async function uploadMusicFile(file) {
  if (!file) return null;

  if (APP_CONFIG.DATA_MODE !== "supabase") {
    alert("La subida de archivos requiere Supabase.");
    return null;
  }

  const allowedTypes = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/ogg"];

  if (!allowedTypes.includes(file.type)) {
    alert("Sube un archivo de audio válido: MP3, WAV u OGG.");
    return null;
  }

  const maxSizeMb = 12;
  const maxSizeBytes = maxSizeMb * 1024 * 1024;

  if (file.size > maxSizeBytes) {
    alert(`El archivo es muy pesado. Máximo ${maxSizeMb} MB.`);
    return null;
  }

  const fileExtension = file.name.split(".").pop().toLowerCase();
  const safeName = slugify(file.name.replace(/\.[^/.]+$/, ""));
  const filePath = `music/${APP_CONFIG.EVENT_SLUG}/${Date.now()}-${safeName}.${fileExtension}`;

  const { error } = await supabaseClient.storage
    .from("invitation-assets")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: true,
    });

  if (error) {
    console.error("Error subiendo música:", error);
    alert("No se pudo subir la música.");
    return null;
  }

  const { data: publicUrlData } = supabaseClient.storage
    .from("invitation-assets")
    .getPublicUrl(filePath);

  return publicUrlData.publicUrl;
}

async function persistData() {
  const result = await saveInvitationData(data);

  /*
    En modo Supabase, saveInvitationData puede regresar la data actualizada
    con UUIDs reales. En modo local puede regresar undefined.
  */
  if (result) {
    data = result;
  }
}

function slugify(text) {
  return text
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/&/g, "y")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getGuestPublicId(guest) {
  return guest.guestSlug || guest.guest_slug || guest.id;
}

function getGuestToken(guest) {
  return guest.guestToken || guest.guest_token || "";
}

function generateGuestToken() {
  if (window.crypto && crypto.randomUUID) {
    return crypto.randomUUID().replaceAll("-", "");
  }

  return `${Date.now()}-${Math.random()}`
    .replaceAll(".", "")
    .replaceAll("-", "");
}

function uniqueGuestSlug(baseSlug) {
  let slug = baseSlug || `invitado-${Date.now()}`;
  let counter = 2;

  while (
    data.guests.some((guest) => {
      const currentSlug = guest.guestSlug || guest.guest_slug || guest.id;
      return currentSlug === slug;
    })
  ) {
    slug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  return slug;
}

function getGuestUrl(guest) {
  const guestPublicId =
    typeof guest === "string" ? guest : getGuestPublicId(guest);
  const guestToken = typeof guest === "string" ? "" : getGuestToken(guest);

  const base = window.location.href
    .replace("admin.html", "invitacion.html")
    .split("?")[0];

  const params = new URLSearchParams();
  params.set("id", guestPublicId);

  if (guestToken) {
    params.set("t", guestToken);
  }

  return `${base}?${params.toString()}`;
}

function hydrateGeneralForm() {
  coupleNamesInput.value = data.event.coupleNames || "";
  eventDateInput.value = data.event.date || "";
  mainPlaceInput.value = data.event.mainPlace || "";
  musicUrlInput.value = data.event.musicUrl || "";
  heroImageInput.value = data.event.heroImage || "";
  storyImageInput.value = data.event.storyImage || "";

  primaryColorInput.value = normalizeColorInput(
    data.event.theme?.primaryColor || "#7d8d5c",
  );

  primaryDarkInput.value = normalizeColorInput(
    data.event.theme?.primaryDark || "#5b6842",
  );

  accentColorInput.value = normalizeColorInput(
    data.event.theme?.accentColor || "#a32835",
  );
}

function normalizeColorInput(value) {
  if (!value) return "#000000";

  if (value.startsWith("#")) return value;

  const rgbMatch = value.match(/\d+/g);

  if (!rgbMatch || rgbMatch.length < 3) return "#000000";

  const [r, g, b] = rgbMatch.map(Number);

  return rgbToHex(r, g, b);
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((number) => {
        const hex = number.toString(16);
        return hex.length === 1 ? "0" + hex : hex;
      })
      .join("")
  );
}

async function saveGeneralForm() {
  try {
    data.event.coupleNames = coupleNamesInput.value.trim();
    data.event.date = eventDateInput.value.trim();
    data.event.mainPlace = mainPlaceInput.value.trim();
    data.event.musicUrl = musicUrlInput.value.trim();
    data.event.heroImage = heroImageInput.value.trim();
    data.event.storyImage = storyImageInput.value.trim();

    data.event.theme = {
      ...data.event.theme,
      primaryColor: primaryColorInput.value,
      primaryDark: primaryDarkInput.value,
      accentColor: accentColorInput.value,
      backgroundColor: data.event.theme?.backgroundColor || "#fffaf2",
    };

    const heroSection = data.sections.find((section) => {
      return section.sectionKey === "hero" || section.id === "hero";
    });

    if (heroSection) {
      heroSection.title = data.event.coupleNames;
      heroSection.text = data.event.date;
    }

    await persistData();

    renderSections();
    renderGuests();

    alert("Datos generales guardados.");
  } catch (error) {
    console.error("Error guardando datos generales:", error);
    alert("No se pudieron guardar los datos generales.");
  }
}

function normalizeSection(section) {
  return {
    id: section.id || `section-${Date.now()}`,
    sectionKey:
      section.sectionKey ||
      section.section_key ||
      section.id ||
      `section-${Date.now()}`,
    type: section.type || "details",
    enabled: section.enabled !== false,
    sortOrder: section.sortOrder ?? section.sort_order ?? 0,
    label: section.label || "",
    subtitle: section.subtitle || "",
    title: section.title || "",
    text: section.text || "",
    time: section.time || "",
    place: section.place || "",
    address: section.address || "",
    image: section.image || "",
    buttonText: section.buttonText || "",
    buttonUrl: section.buttonUrl || "",
  };
}

function renderSections() {
  sectionsList.innerHTML = "";

  if (!data.sections || !data.sections.length) {
    sectionsList.innerHTML = "<p>No hay secciones todavía.</p>";
    return;
  }

  data.sections.forEach((rawSection, index) => {
    const section = normalizeSection(rawSection);
    data.sections[index] = section;

    const node = sectionTemplate.content.cloneNode(true);

    const article = node.querySelector(".section-editor");
    const titlePreview = node.querySelector(".section-title-preview");
    const typePreview = node.querySelector(".section-type-preview");

    const enabled = node.querySelector(".section-enabled");
    const type = node.querySelector(".section-type");
    const label = node.querySelector(".section-label");
    const subtitle = node.querySelector(".section-subtitle");
    const title = node.querySelector(".section-title");
    const text = node.querySelector(".section-text");
    const time = node.querySelector(".section-time");
    const place = node.querySelector(".section-place");
    const address = node.querySelector(".section-address");
    const image = node.querySelector(".section-image");
    const buttonText = node.querySelector(".section-button-text");
    const buttonUrl = node.querySelector(".section-button-url");
    const deleteBtn = node.querySelector(".section-delete");

    titlePreview.textContent =
      section.title || section.label || "Sección sin título";
    typePreview.textContent = `Tipo: ${section.type}`;

    enabled.checked = section.enabled;
    type.value = section.type;
    label.value = section.label;
    subtitle.value = section.subtitle;
    title.value = section.title;
    text.value = section.text;
    time.value = section.time;
    place.value = section.place;
    address.value = section.address;
    image.value = section.image;
    buttonText.value = section.buttonText;
    buttonUrl.value = section.buttonUrl;

    let saveTimer;

    function updateSectionLocally() {
      section.enabled = enabled.checked;
      section.type = type.value;
      section.label = label.value.trim();
      section.subtitle = subtitle.value.trim();
      section.title = title.value.trim();
      section.text = text.value.trim();
      section.time = time.value.trim();
      section.place = place.value.trim();
      section.address = address.value.trim();
      section.image = image.value.trim();
      section.buttonText = buttonText.value.trim();
      section.buttonUrl = buttonUrl.value.trim();
      section.sortOrder = index;

      data.sections[index] = section;

      titlePreview.textContent =
        section.title || section.label || "Sección sin título";
      typePreview.textContent = `Tipo: ${section.type}`;
    }

    function scheduleSectionSave() {
      updateSectionLocally();

      clearTimeout(saveTimer);

      saveTimer = setTimeout(async () => {
        try {
          await persistData();
        } catch (error) {
          console.error("Error guardando sección:", error);
        }
      }, 600);
    }

    article.addEventListener("input", scheduleSectionSave);
    article.addEventListener("change", scheduleSectionSave);

    deleteBtn.addEventListener("click", async () => {
      const confirmed = confirm("¿Eliminar esta sección?");
      if (!confirmed) return;

      try {
        data.sections.splice(index, 1);

        /*
          Nota:
          Si estás usando Supabase, asegúrate de que tu storage.js tenga lógica
          para borrar registros que ya no existen, o crea una función deleteSection.
          Para prototipo local, esto funciona directo.
        */
        await persistData();

        renderSections();
      } catch (error) {
        console.error("Error eliminando sección:", error);
        alert("No se pudo eliminar la sección.");
      }
    });

    sectionsList.appendChild(node);
  });
}

async function addSection() {
  try {
    data.sections.push({
      id: `section-${Date.now()}`,
      sectionKey: `section-${Date.now()}`,
      type: "details",
      enabled: true,
      sortOrder: data.sections.length,
      label: "Nueva sección",
      title: "Nueva sección",
      text: "Placeholder de texto.",
      time: "",
      place: "",
      address: "",
      image: "",
      buttonText: "",
      buttonUrl: "",
    });

    await persistData();

    renderSections();
  } catch (error) {
    console.error("Error agregando sección:", error);
    alert("No se pudo agregar la sección.");
  }
}

function renderGuests() {
  guestsTable.innerHTML = "";

  if (!data.guests || !data.guests.length) {
    guestsTable.innerHTML = "<p>No hay invitados todavía.</p>";
    return;
  }

  data.guests.forEach((guest) => {
    const row = document.createElement("article");
    row.className = "guest-row";

    const statusClass = guest.status || "pending";
    const guestUrl = getGuestUrl(guest);
    const guestPublicId = getGuestPublicId(guest);

    row.innerHTML = `
      <div class="guest-info">
        <strong>${escapeHtml(guest.name)}</strong>
        <small>ID público: ${escapeHtml(guestPublicId)}</small>
        <small>Token: ${escapeHtml(getGuestToken(guest).slice(0, 10))}...</small>
        <small>Acompañantes permitidos: ${Number(guest.allowedCompanions || 0)}</small>
        <small>Confirmados: ${guest.companions?.length || 0}</small>
        <small>
          Link:
          <a class="guest-link" href="${guestUrl}" target="_blank">${guestUrl}</a>
        </small>
        <span class="status ${statusClass}">${getStatusLabel(guest)}</span>
      </div>

      <div class="guest-actions">
        <button class="btn ghost copy-link" type="button">Copiar link</button>
        <button class="btn ghost open-link" type="button">Abrir</button>
        <button class="btn danger delete-guest" type="button">Eliminar</button>
      </div>
    `;

    row.querySelector(".copy-link").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(guestUrl);
        alert("Link copiado.");
      } catch (error) {
        console.error("Error copiando link:", error);
        prompt("Copia este link:", guestUrl);
      }
    });

    row.querySelector(".open-link").addEventListener("click", () => {
      window.open(guestUrl, "_blank");
    });

    if (musicFileInput) {
      musicFileInput.addEventListener("change", async (event) => {
        const file = event.target.files[0];

        if (!file) return;

        try {
          musicFileInput.disabled = true;

          const publicUrl = await uploadMusicFile(file);

          if (!publicUrl) return;

          musicUrlInput.value = publicUrl;
          data.event.musicUrl = publicUrl;

          await persistData();

          alert("Música subida y guardada correctamente.");
        } catch (error) {
          console.error("Error procesando música:", error);
          alert("No se pudo procesar la música.");
        } finally {
          musicFileInput.disabled = false;
          musicFileInput.value = "";
        }
      });
    }

    row.querySelector(".delete-guest").addEventListener("click", async () => {
      const confirmed = confirm(`¿Eliminar a ${guest.name}?`);
      if (!confirmed) return;

      try {
        data.guests = data.guests.filter((item) => item.id !== guest.id);

        /*
          Nota:
          Igual que con secciones, para Supabase conviene agregar deleteGuest
          en storage.js. Para localStorage esto funciona directo.
        */
        await persistData();

        renderGuests();
      } catch (error) {
        console.error("Error eliminando invitado:", error);
        alert("No se pudo eliminar el invitado.");
      }
    });

    guestsTable.appendChild(row);
  });
}

function getStatusLabel(guest) {
  if (guest.status === "confirmed") return "Confirmado";
  if (guest.status === "declined") return "No asistirá";
  return "Pendiente";
}

$("#guestForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = $("#guestName").value.trim();
  const allowedCompanions = Number($("#guestCompanions").value || 0);

  if (!name) {
    alert("Escribe el nombre del invitado.");
    return;
  }

  try {
    const baseSlug = slugify(name);
    const guestSlug = uniqueGuestSlug(baseSlug);
    const guestToken = generateGuestToken();

    data.guests.push({
      id: guestSlug,
      guestSlug,
      guestToken,
      name,
      allowedCompanions,
      status: "pending",
      willAttend: null,
      companions: [],
      message: "",
      createdAt: new Date().toISOString(),
      confirmedAt: "",
    });

    await persistData();

    $("#guestName").value = "";
    $("#guestCompanions").value = "0";

    renderGuests();

    const createdGuest = data.guests.find((guest) => {
      return getGuestPublicId(guest) === guestSlug;
    });

    if (createdGuest) {
      const url = getGuestUrl(createdGuest);
      prompt("Invitado creado. Copia su link:", url);
    }
  } catch (error) {
    console.error("Error creando invitado:", error);
    alert("No se pudo crear el invitado.");
  }
});

$("#saveGeneralBtn").addEventListener("click", saveGeneralForm);
$("#addSectionBtn").addEventListener("click", addSection);

$("#exportJsonBtn").addEventListener("click", async () => {
  try {
    const currentData = await getInvitationData();
    downloadJson(currentData, "invitacion-data.json");
  } catch (error) {
    console.error("Error exportando JSON:", error);
    alert("No se pudo exportar el JSON.");
  }
});

$("#importJsonInput").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const importedData = await readJsonFile(file);

    data = importedData;

    await persistData();

    hydrateGeneralForm();
    renderSections();
    renderGuests();

    alert("JSON importado correctamente.");
  } catch (error) {
    console.error("Error importando JSON:", error);
    alert("No se pudo importar el JSON.");
  }

  event.target.value = "";
});

$("#resetBtn").addEventListener("click", async () => {
  const confirmed = confirm(
    "¿Seguro que quieres borrar los datos locales y volver al inicio?",
  );

  if (!confirmed) return;

  try {
    if (typeof resetInvitationData === "function") {
      resetInvitationData();
    }

    data = await getInvitationData();

    hydrateGeneralForm();
    renderSections();
    renderGuests();
  } catch (error) {
    console.error("Error reseteando:", error);
    alert("No se pudo resetear.");
  }
});

function downloadJson(value, filename) {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

function readJsonFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      try {
        resolve(JSON.parse(reader.result));
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = reject;
    reader.readAsText(file);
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

function initAdminTabs() {
  const tabButtons = document.querySelectorAll(".tab-btn");
  const tabPanels = document.querySelectorAll(".tab-panel");

  if (!tabButtons.length || !tabPanels.length) return;

  function activateTab(tabName) {
    tabButtons.forEach((button) => {
      const isActive = button.dataset.tab === tabName;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    tabPanels.forEach((panel) => {
      const isActive = panel.id === `tab-${tabName}`;
      panel.classList.toggle("active", isActive);
    });

    localStorage.setItem("admin_active_tab", tabName);
  }

  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activateTab(button.dataset.tab);
    });
  });

  const savedTab = localStorage.getItem("admin_active_tab");

  if (savedTab && document.getElementById(`tab-${savedTab}`)) {
    activateTab(savedTab);
  }
}

initAdminTabs();
