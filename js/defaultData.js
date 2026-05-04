const defaultInvitationData = {
  event: {
    coupleNames: "Viviana & René",
    date: "FECHA PENDIENTE",
    mainPlace: "Quinta El Nogalar",
    heroImage: "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1200&auto=format&fit=crop",
    storyImage: "https://images.unsplash.com/photo-1523438885200-e635ba2c371e?q=80&w=900&auto=format&fit=crop",
    musicUrl: "",
    theme: {
      primaryColor: "#46513a",
      primaryDark: "#303826",
      accentColor: "#9f1f1f",
      backgroundColor: "#fffaf2"
    }
  },
  sections: [
    {
      id: "hero",
      type: "hero",
      enabled: true,
      subtitle: "Save the Date",
      title: "Viviana & René",
      text: "FECHA PENDIENTE",
      image: ""
    },
    {
      id: "story",
      type: "photo_text",
      enabled: true,
      title: "Nuestra historia",
      text: "Placeholder para texto romántico, frase especial o una pequeña introducción de la invitación.",
      image: ""
    },
    {
      id: "ceremony",
      type: "details",
      enabled: true,
      label: "Ceremonia",
      title: "Ceremonia",
      time: "Hora pendiente",
      place: "Lugar pendiente",
      address: "Dirección pendiente",
      buttonText: "Ver ubicación",
      buttonUrl: ""
    },
    {
      id: "reception",
      type: "details",
      enabled: true,
      label: "Recepción",
      title: "Quinta El Nogalar",
      time: "Hora pendiente",
      place: "Quinta El Nogalar",
      address: "Dirección pendiente",
      buttonText: "Ver ubicación",
      buttonUrl: ""
    },
    {
      id: "info",
      type: "details",
      enabled: true,
      label: "Detalles",
      title: "Información",
      time: "",
      place: "Dress code pendiente",
      address: "Mesa de regalos pendiente",
      buttonText: "Más detalles",
      buttonUrl: ""
    },
    {
      id: "rsvp",
      type: "rsvp",
      enabled: true,
      label: "RSVP",
      title: "Confirma tu asistencia",
      text: "Por favor confirma tu asistencia."
    }
  ],
  guests: [
    {
      id: "juan-perez",
      name: "Juan Pérez",
      allowedCompanions: 2,
      status: "pending",
      willAttend: null,
      companions: [],
      message: "",
      createdAt: "",
      confirmedAt: ""
    }
  ]
};