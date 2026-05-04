const LOCAL_STORAGE_KEY = "invitation_builder_data_v1";

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

async function getInvitationData(guestSlug = null, guestToken = null) {
  if (APP_CONFIG.DATA_MODE === "supabase") {
    return await getInvitationDataFromSupabase(guestSlug, guestToken);
  }

  return getInvitationDataFromLocalStorage();
}

async function saveInvitationData(data) {
  if (APP_CONFIG.DATA_MODE === "supabase") {
    return await saveInvitationDataToSupabase(data);
  }

  saveInvitationDataToLocalStorage(data);
  return data;
}

async function updateGuestRsvp(guestSlug, guestToken, payload) {
  if (APP_CONFIG.DATA_MODE === "supabase") {
    return await updateGuestRsvpInSupabase(guestSlug, guestToken, payload);
  }

  return updateGuestRsvpInLocalStorage(guestSlug, guestToken, payload);
}

function resetInvitationData() {
  localStorage.removeItem(LOCAL_STORAGE_KEY);
}

function getInvitationDataFromLocalStorage() {
  const saved = localStorage.getItem(LOCAL_STORAGE_KEY);

  if (!saved) {
    return deepClone(defaultInvitationData);
  }

  try {
    return JSON.parse(saved);
  } catch (error) {
    console.error(error);
    return deepClone(defaultInvitationData);
  }
}

function saveInvitationDataToLocalStorage(data) {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
}

function updateGuestRsvpInLocalStorage(guestSlug, guestToken, payload) {
  const data = getInvitationDataFromLocalStorage();

  const guestIndex = data.guests.findIndex((guest) => {
    const currentSlug = guest.guestSlug || guest.guest_slug || guest.id;
    const currentToken = guest.guestToken || guest.guest_token;

    return currentSlug === guestSlug && currentToken === guestToken;
  });

  if (guestIndex === -1) {
    throw new Error("Invitado no encontrado o token inválido.");
  }

  data.guests[guestIndex] = {
    ...data.guests[guestIndex],
    ...payload
  };

  saveInvitationDataToLocalStorage(data);

  return data.guests[guestIndex];
}

async function getInvitationDataFromSupabase(guestSlug = null, guestToken = null) {
  /*
    Si viene guestSlug + guestToken, estamos en invitacion.html.
    Usamos RPC para regresar solo ese invitado.
  */
  if (guestSlug && guestToken) {
    const { data, error } = await supabaseClient.rpc("public_get_invitation", {
      p_event_slug: APP_CONFIG.EVENT_SLUG,
      p_guest_slug: guestSlug,
      p_guest_token: guestToken
    });

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error("No se encontró la invitación.");
    }

    return data;
  }

  /*
    Si no viene guestSlug + guestToken, estamos en admin.html.
    Aquí cargamos todo para administrar.
  */
  const { data: event, error: eventError } = await supabaseClient
    .from("events")
    .select("*")
    .eq("slug", APP_CONFIG.EVENT_SLUG)
    .single();

  if (eventError) {
    throw eventError;
  }

  const { data: sections, error: sectionsError } = await supabaseClient
    .from("sections")
    .select("*")
    .eq("event_id", event.id)
    .order("sort_order", { ascending: true });

  if (sectionsError) {
    throw sectionsError;
  }

  const { data: guests, error: guestsError } = await supabaseClient
    .from("guests")
    .select("*")
    .eq("event_id", event.id)
    .order("created_at", { ascending: true });

  if (guestsError) {
    throw guestsError;
  }

  return mapSupabaseToInvitationData(event, sections, guests);
}

function mapSupabaseToInvitationData(event, sections, guests) {
  return {
    event: {
      id: event.id,
      slug: event.slug,
      coupleNames: event.couple_names,
      date: event.event_date,
      mainPlace: event.main_place,
      heroImage: event.hero_image,
      storyImage: event.story_image,
      musicUrl: event.music_url,
      theme: event.theme || {}
    },

    sections: sections.map((section) => ({
      id: section.id,
      sectionKey: section.section_key,
      type: section.type,
      enabled: section.enabled,
      sortOrder: section.sort_order,
      ...section.content
    })),

    guests: guests.map((guest) => ({
      id: guest.id,
      guestSlug: guest.guest_slug,
      guestToken: guest.guest_token,
      name: guest.name,
      allowedCompanions: guest.allowed_companions,
      status: guest.status,
      willAttend: guest.will_attend,
      companions: guest.companions || [],
      message: guest.message || "",
      createdAt: guest.created_at,
      confirmedAt: guest.confirmed_at
    }))
  };
}

async function saveInvitationDataToSupabase(data) {
  const eventId = data.event.id;

  if (!eventId) {
    throw new Error("Falta event.id. Primero carga el evento desde Supabase.");
  }

  const { error: eventError } = await supabaseClient
    .from("events")
    .update({
      couple_names: data.event.coupleNames,
      event_date: data.event.date,
      main_place: data.event.mainPlace,
      hero_image: data.event.heroImage,
      story_image: data.event.storyImage,
      music_url: data.event.musicUrl,
      theme: data.event.theme,
      updated_at: new Date().toISOString()
    })
    .eq("id", eventId);

  if (eventError) {
    throw eventError;
  }

  for (const [index, section] of data.sections.entries()) {
    const content = {
      label: section.label || "",
      subtitle: section.subtitle || "",
      title: section.title || "",
      text: section.text || "",
      time: section.time || "",
      place: section.place || "",
      address: section.address || "",
      image: section.image || "",
      buttonText: section.buttonText || "",
      buttonUrl: section.buttonUrl || ""
    };

    if (section.id && isUuid(section.id)) {
      const { error } = await supabaseClient
        .from("sections")
        .update({
          type: section.type,
          enabled: section.enabled,
          sort_order: index,
          content,
          updated_at: new Date().toISOString()
        })
        .eq("id", section.id);

      if (error) throw error;
    } else {
      const { error } = await supabaseClient
        .from("sections")
        .insert({
          event_id: eventId,
          section_key: section.sectionKey || `section-${Date.now()}`,
          type: section.type,
          enabled: section.enabled,
          sort_order: index,
          content
        });

      if (error) throw error;
    }
  }

  for (const guest of data.guests) {
    const guestSlug = guest.guestSlug || guest.guest_slug || guest.id;
    const guestToken = guest.guestToken || guest.guest_token || generateGuestToken();

    if (guest.id && isUuid(guest.id)) {
      const { error } = await supabaseClient
        .from("guests")
        .update({
          name: guest.name,
          guest_slug: guestSlug,
          guest_token: guestToken,
          allowed_companions: Number(guest.allowedCompanions || 0),
          status: guest.status || "pending",
          will_attend: guest.willAttend,
          companions: guest.companions || [],
          message: guest.message || "",
          confirmed_at: guest.confirmedAt || null
        })
        .eq("id", guest.id);

      if (error) throw error;
    } else {
      const { error } = await supabaseClient
        .from("guests")
        .insert({
          event_id: eventId,
          name: guest.name,
          guest_slug: guestSlug,
          guest_token: guestToken,
          allowed_companions: Number(guest.allowedCompanions || 0),
          status: guest.status || "pending",
          will_attend: guest.willAttend || null,
          companions: guest.companions || [],
          message: guest.message || ""
        });

      if (error) throw error;
    }
  }

  return await getInvitationDataFromSupabase();
}

async function updateGuestRsvpInSupabase(guestSlug, guestToken, payload) {
  const { data, error } = await supabaseClient.rpc("public_submit_rsvp", {
    p_guest_slug: guestSlug,
    p_guest_token: guestToken,
    p_will_attend: payload.willAttend,
    p_companions: payload.companions || [],
    p_message: payload.message || ""
  });

  if (error) {
    throw error;
  }

  return data;
}

function generateGuestToken() {
  if (window.crypto && crypto.randomUUID) {
    return crypto.randomUUID().replaceAll("-", "");
  }

  return `${Date.now()}-${Math.random()}`
    .replaceAll(".", "")
    .replaceAll("-", "");
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}