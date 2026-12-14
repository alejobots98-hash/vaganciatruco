require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Options,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionsBitField,
  ChannelType,
  UserSelectMenuBuilder,
} = require("discord.js");

const discordTranscripts = require("discord-html-transcripts");

// =====================================================
// CLIENTE
// =====================================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  makeCache: Options.cacheWithLimits({
    MessageManager: 25,
    GuildMemberManager: 200,
    UserManager: 200,
    ThreadManager: 0,
    ReactionManager: 0,
    PresenceManager: 0,
  }),
});

// =====================================================
// CONFIGURACIÓN
// =====================================================

const PREFIX = "!truco";
const CLOSE_COMMAND = "!close";

const CANAL_FILA_ID = "1491738368927596574";
const CANAL_INTERMEDIARIOS_ID = "1506448806697238682";

const CREAR_FILA_ROLE_ID = "1486959938038136912";
const STAFF_ROLE_ID = "1476541425263968391";
const EXTRA_MOD_ROLE_ID = "1211760228673257524";

const INTERMEDIARIO_ROLE_ID = "1476541425263968391";
const LOG_CHANNEL_ID = "1486176116413825206";

const URL_THUMBNAIL_PERSONALIZADO =
  "https://i.imgur.com/b7XMeUs.png";

// Cantidad máxima de compañeros que puede agregar CADA jugador
const MAX_COMPANEROS_POR_JUGADOR = 2;

// =====================================================
// MAPAS
// =====================================================

const estadosFilas = new Map();
const filasIntermediarios = new Map();

// canalId -> {
//   jugadores: [id, id],
//   intermediarioId: string | null,
//   companeros: { [jugadorId]: [ids] }
// }
const mesasData = new Map();

// =====================================================
// EMOJIS
// =====================================================

const EMOJI_CARTAS_MESA =
  "<:white_cartas_worclay:1491745807794438195>";

const EMOJI_DINERO_ANIMADO =
  "<a:money_sign:1491745833190690847>";

const EMOJI_CARTAS = "🃏";
const EMOJI_FUEGO = "🔥";
const EMOJI_MATE = "🧉";

// =====================================================
// INTERMEDIARIOS AUTORIZADOS
// =====================================================

const METODOS_INTERMEDIARIOS = {
  "1548764206592032871": {
    banco: "Mercado Pago",
    nombre: "lautaro jose nehuen figueroa",
    alias: "vg.lauty7",
    link:
      "https://onetouch.astropay.com/payment?external_reference_id=n0iFPqlqR711ohBNW4hEEGbzRkxsTbwo",
  },

  "1049772413161836585": {
    banco: "AstroPay",
    nombre: "Candela Yazmin Bustamante",
    alias: "cxn.apos",
  },

  "1270282979037679659": {
    banco: "Naranja X",
    nombre: "Hernan Guevara",
    alias: "7hernann",
  },

  "1293263654250217549": {
    banco: "Uala",
    nombre: "Lucca demian Nuñez",
    alias: "vg.luk7",
  },

  "636714624552534016": {
    banco: "Uala",
    nombre: "Anabela Magali Martin",
    alias: "mailen.uala26",
  },

  "779427469009879040": {
    banco: "AstroPay",
    nombre: "Angela Malena Canete",
    alias: "vgkuchito",
  },

  "1291407413584592896": {
    banco: "Uala",
    nombre: "Antonella Sheila Porpora",
    alias: "vg.pepou",
  },

  "587775871902023701": {
    banco: "Uala",
    nombre: "Marcos Agustín Zalazar",
    alias: "zalazaruala",
  },

  "1243904670163013653": {
    banco: "Naranja X",
    nombre: "Emanuel Nahir Silva",
    alias: "0800.nx",
  },

  "835682598398853151": {
    banco: "Naranja X",
    nombre: "Valentina Fernandez",
    alias: "Valfernandez7",
    link:
      "https://onetouch.astropay.com/payment?external_reference_id=C4eOqcgbkW08U8lVwmtMz8VuQ0TJfj1j",
  },
};

// =====================================================
// PERMISOS
// =====================================================

const PERMISOS_MESA = [
  PermissionsBitField.Flags.ViewChannel,
  PermissionsBitField.Flags.SendMessages,
  PermissionsBitField.Flags.ReadMessageHistory,
];

function puedeCrearFila(member) {
  return (
    member.permissions.has(
      PermissionsBitField.Flags.Administrator
    ) ||
    member.roles.cache.has(CREAR_FILA_ROLE_ID)
  );
}

function tienePermisoStaff(member) {
  return (
    member.permissions.has(
      PermissionsBitField.Flags.Administrator
    ) ||
    member.roles.cache.has(STAFF_ROLE_ID) ||
    member.roles.cache.has(EXTRA_MOD_ROLE_ID)
  );
}

// Solo el intermediario asignado a la mesa o un Administrador pueden cerrarla
function puedeCerrarMesa(member, canalId) {
  const mesa = mesasData.get(canalId);

  return (
    member.permissions.has(
      PermissionsBitField.Flags.Administrator
    ) ||
    (mesa?.intermediarioId &&
      mesa.intermediarioId === member.id)
  );
}

// =====================================================
// HELPERS DE CANAL
// =====================================================

async function obtenerCanalTexto(guild, channelId) {
  const cached =
    guild.channels.cache.get(channelId) ||
    client.channels.cache.get(channelId);
  if (cached?.isTextBased()) return cached;

  const fetched = await guild.channels
    .fetch(channelId)
    .catch(() => null);
  return fetched?.isTextBased() ? fetched : null;
}

// =====================================================
// EMBED DE PAGOS Y REGLAS
// =====================================================

function embedPagos() {
  return new EmbedBuilder()
    .setColor(0x006400)
    .setTitle(`${EMOJI_CARTAS} REGLAS DEL TRUCO`)
    .setDescription(
      `━━━━━━━━━━━━━━━━━━

📝 **REGLAMENTO DE APUESTAS**

🌐 **Única página válida para jugar:**
┗ https://trucogame.com/game

📸 **Validación de victoria:**
┗ El ganador debe enviar captura de la victoria obligatoriamente.

💰 **Comisión:**
┗ $400 ARS en apuestas de $3.000 en adelante.

━━━━━━━━━━━━━━━━━━

**VAGANCIA SYSTEM**

⚔️ Sistema automático de apuestas

🛡️ **VAGANCIA • Sistema oficial**`
    )
    .setFooter({
      text: "TRUCO GAMING • ¡Quiero vale cuatro!",
      iconURL: URL_THUMBNAIL_PERSONALIZADO,
    });
}

// =====================================================
// EMBED DE LA FILA
// =====================================================

function crearEmbedFila(
  data = {
    f1: null,
    f2: null,
    f3: null,
  }
) {
  const p1 = data.f1
    ? `<@${data.f1}>`
    : "*Esperando retador...*";

  const p2 = data.f2
    ? `<@${data.f2}>`
    : "*Esperando retador...*";

  const p3 = data.f3
    ? `<@${data.f3}>`
    : "*Esperando retador...*";

  return new EmbedBuilder()
    .setColor(0xFFA500)
    .setTitle(`${EMOJI_MATE} | ¿QUIÉN SE PRENDE A UN TRUCO?`)
    .setDescription(
      `**Modalidad:** Apostado ${EMOJI_DINERO_ANIMADO}

**Puntos:** A 15 o 30 tantos

**Mesas disponibles:**

${EMOJI_CARTAS_MESA} **Mesa 1:** ${p1}

${EMOJI_CARTAS_MESA} **Mesa 2:** ${p2}

${EMOJI_CARTAS_MESA} **Mesa 3:** ${p3}

*Hacé clic en el botón para sentarte en la mesa.*`
    )
    .setThumbnail(URL_THUMBNAIL_PERSONALIZADO)
    .setFooter({
      text: "TRUCO GAMING • El sistema de los timberos",
    });
}

// =====================================================
// BOTONES DE FILA
// =====================================================

function botonesTripleFila() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("btn_f1")
      .setLabel("Mesa 1")
      .setEmoji("🎴")
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId("btn_f2")
      .setLabel("Mesa 2")
      .setEmoji("🎴")
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId("btn_f3")
      .setLabel("Mesa 3")
      .setEmoji("🎴")
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId("salir_fila")
      .setLabel("Levantarse")
      .setEmoji("🚫")
      .setStyle(ButtonStyle.Danger)
  );
}

// =====================================================
// AVISO DE INTERMEDIARIOS
// =====================================================

function crearAvisoIntermediario(jugadores) {
  return new EmbedBuilder()
    .setColor(0x00AE86)
    .setTitle("🃏 NUEVA FILA DE TRUCO")
    .setDescription(
      `🔥 **¡HAY UNA PARTIDA DISPONIBLE!**

👤 **Jugadores:**

<@${jugadores[0]}>
<@${jugadores[1]}>

💰 **Modalidad:** Truco apostado

🤝 Un intermediario puede tomar esta fila.

⚠️ El primer intermediario que tome la fila será asignado.`
    )
    .setFooter({
      text: "VAGANCIA SYSTEM • INTERMEDIARIOS",
    });
}

async function avisarIntermediarios(
  interaction,
  jugadores,
  canal
) {
  try {
    const canalIntermediarios = await obtenerCanalTexto(
      interaction.guild,
      CANAL_INTERMEDIARIOS_ID
    );

    if (!canalIntermediarios) {
      throw new Error(
        "El canal de intermediarios no existe o no es de texto."
      );
    }

    const mensaje =
      await canalIntermediarios.send({
        content:
          `🔔 **NUEVA PARTIDA DISPONIBLE**

<@&${INTERMEDIARIO_ROLE_ID}>`,

        embeds: [
          crearAvisoIntermediario(jugadores),
        ],

        components: [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId(`tomar_fila_${canal.id}`)
              .setLabel("TOMAR FILA")
              .setEmoji("🤝")
              .setStyle(ButtonStyle.Success)
          ),
        ],

        allowedMentions: {
          roles: [INTERMEDIARIO_ROLE_ID],
        },
      });

    filasIntermediarios.set(canal.id, {
      jugadores,
      canalId: canal.id,
      mensajeId: mensaje.id,
      intermediarioId: null,
    });

    console.log(
      `✅ Aviso de intermediario enviado: ${canal.id}`
    );
  } catch (error) {
    console.error(
      "❌ ERROR AL ENVIAR AVISO DE INTERMEDIARIO:",
      error
    );
  }
}

// =====================================================
// DATOS DE PAGO
// =====================================================

function crearDatosPago(intermediario) {
  return `🏦 **Método:** ${intermediario.banco}
👤 **Titular:** ${intermediario.nombre}
🔗 **Alias:** \`${intermediario.alias}\`
${
  intermediario.link
    ? `🌐 **Link:** ${intermediario.link}`
    : ""
}`;
}

// =====================================================
// BORRAR AVISO DE INTERMEDIARIO
// =====================================================

async function borrarAvisoIntermediario(
  guild,
  canalId
) {
  const fila = filasIntermediarios.get(canalId);

  if (!fila) return;

  try {
    const canalIntermediarios = await obtenerCanalTexto(
      guild,
      CANAL_INTERMEDIARIOS_ID
    );

    if (canalIntermediarios) {
      const aviso =
        await canalIntermediarios.messages
          .fetch(fila.mensajeId)
          .catch(() => null);

      if (aviso) {
        await aviso.delete().catch(() => {});
      }
    }
  } catch (error) {
    console.error(
      "❌ Error al borrar aviso:",
      error
    );
  }

  filasIntermediarios.delete(canalId);
}

// =====================================================
// LIMPIEZA DE FILAS BORRADAS
// =====================================================

client.on("messageDelete", (msg) => {
  estadosFilas.delete(msg.id);
});

client.on("messageDeleteBulk", (msgs) => {
  msgs.forEach((m) => estadosFilas.delete(m.id));
});

// =====================================================
// COMANDOS DE MENSAJES
// =====================================================

client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  const comando = message.content.trim();

  // ===================================================
  // !TRUCO
  // ===================================================

  if (comando === PREFIX) {
    if (message.channel.id !== CANAL_FILA_ID) {
      return;
    }

    if (!puedeCrearFila(message.member)) {
      return message.reply(
        "❌ No tenés permiso para crear una fila."
      );
    }

    try {
      const msg = await message.channel.send({
        embeds: [crearEmbedFila()],
        components: [botonesTripleFila()],
      });

      estadosFilas.set(msg.id, {
        f1: null,
        f2: null,
        f3: null,
      });

      console.log(`✅ Fila creada: ${msg.id}`);
    } catch (error) {
      console.error("❌ Error al crear fila:", error);
    }

    return;
  }

  // ===================================================
  // !CLOSE EN CANAL PRIVADO (SOLO MESAS DE TRUCO)
  // ===================================================

  if (comando === CLOSE_COMMAND) {
    if (
      message.channel.id === CANAL_FILA_ID ||
      message.channel.id === CANAL_INTERMEDIARIOS_ID
    ) {
      return;
    }

    if (
      message.channel.type !== ChannelType.GuildText ||
      !message.channel.name.startsWith("🃏")
    ) {
      return message.reply(
        "❌ Este comando solo se puede usar dentro de una mesa de Truco activa."
      );
    }

    if (!puedeCerrarMesa(message.member, message.channel.id)) {
      return message.reply(
        "❌ Solo el intermediario de la mesa puede cerrarla."
      );
    }

    const canalPartida = message.channel;

    try {
      await message.reply(
        "⏳ Guardando la transcripción y cerrando la mesa..."
      );

      // OPTIMIZACIÓN DE MEMORIA RAM
      const attachment =
        await discordTranscripts.createTranscript(
          canalPartida,
          {
            limit: 100,
            fileName:
              `mesa-${canalPartida.id}-${Date.now()}.html`,
            saveImages: false,
            poweredBy: false,
          }
        );

      const logChannel = await obtenerCanalTexto(
        message.guild,
        LOG_CHANNEL_ID
      );

      if (!logChannel) {
        throw new Error(
          "El canal de logs no existe o no es de texto."
        );
      }

      await logChannel.send({
        content:
          `📝 **MESA CERRADA CON !close**

📌 Canal: \`${canalPartida.name}\`
👤 Cerrada por: <@${message.author.id}>`,
        files: [attachment],
      });

      await borrarAvisoIntermediario(
        message.guild,
        canalPartida.id
      );

      mesasData.delete(canalPartida.id);

      await canalPartida.send(
        "✅ Transcripción guardada. La mesa se cerrará en 3 segundos."
      );

      setTimeout(async () => {
        try {
          if (canalPartida.deletable) {
            await canalPartida.delete();
          }
        } catch (error) {
          console.error(
            "❌ Error al eliminar canal:",
            error
          );
        }
      }, 3000);
    } catch (error) {
      console.error(
        "❌ ERROR AL EJECUTAR !close:",
        error
      );

      await message.reply(
        "❌ Ocurrió un error al guardar el HTML o cerrar el canal."
      ).catch(() => {});
    }

    return;
  }
});

// =====================================================
// INTERACCIONES
// =====================================================

client.on("interactionCreate", async (interaction) => {
  // =================================================
  // SELECTOR DE COMPAÑEROS
  // =================================================

  if (
    interaction.isUserSelectMenu() &&
    interaction.customId === "sel_companero"
  ) {
    const canal = interaction.channel;
    const mesa = mesasData.get(canal.id);

    if (!mesa || !mesa.jugadores.includes(interaction.user.id)) {
      return interaction.reply({
        content:
          "❌ Solo los jugadores de esta mesa pueden agregar compañeros.",
        ephemeral: true,
      });
    }

    const propios = (mesa.companeros[interaction.user.id] ||= []);
    const disponibles =
      MAX_COMPANEROS_POR_JUGADOR - propios.length;

    if (disponibles <= 0) {
      return interaction.update({
        content: `⚠️ Ya agregaste el máximo de ${MAX_COMPANEROS_POR_JUGADOR} compañeros.`,
        components: [],
      });
    }

    const agregados = [];
    const rechazados = [];

    for (const user of interaction.users.values()) {
      const yaEstaAdentro =
        mesa.jugadores.includes(user.id) ||
        mesa.intermediarioId === user.id ||
        Object.values(mesa.companeros).some((lista) =>
          lista.includes(user.id)
        );

      if (
        user.bot ||
        yaEstaAdentro ||
        agregados.length >= disponibles
      ) {
        rechazados.push(user.id);
        continue;
      }

      try {
        await canal.permissionOverwrites.create(user, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
        });

        propios.push(user.id);
        agregados.push(user.id);
      } catch (error) {
        console.error(
          "❌ Error al agregar compañero:",
          error
        );
        rechazados.push(user.id);
      }
    }

    await interaction.update({
      content:
        (agregados.length
          ? `✅ Agregado(s): ${agregados
              .map((id) => `<@${id}>`)
              .join(", ")}`
          : "⚠️ No se agregó a nadie.") +
        (rechazados.length
          ? `\n❌ No se pudo agregar (bot, ya estaba o límite): ${rechazados
              .map((id) => `<@${id}>`)
              .join(", ")}`
          : ""),
      components: [],
    });

    if (agregados.length) {
      await canal
        .send(
          `➕ <@${interaction.user.id}> agregó a su equipo: ${agregados
            .map((id) => `<@${id}>`)
            .join(" ")}`
        )
        .catch(() => {});
    }

    return;
  }

  if (!interaction.isButton()) return;

  // =================================================
  // BOTÓN AGREGAR COMPAÑERO
  // =================================================

  if (interaction.customId === "agregar_companero") {
    const mesa = mesasData.get(interaction.channel.id);

    if (!mesa || !mesa.jugadores.includes(interaction.user.id)) {
      return interaction.reply({
        content:
          "❌ Solo los jugadores enfrentados pueden agregar compañeros.",
        ephemeral: true,
      });
    }

    const propios = mesa.companeros[interaction.user.id] || [];
    const disponibles =
      MAX_COMPANEROS_POR_JUGADOR - propios.length;

    if (disponibles <= 0) {
      return interaction.reply({
        content: `⚠️ Ya agregaste el máximo de ${MAX_COMPANEROS_POR_JUGADOR} compañeros.`,
        ephemeral: true,
      });
    }

    return interaction.reply({
      content: `👥 Elegí a tus compañeros (podés agregar ${disponibles} más):`,
      components: [
        new ActionRowBuilder().addComponents(
          new UserSelectMenuBuilder()
            .setCustomId("sel_companero")
            .setPlaceholder("Seleccioná usuarios")
            .setMinValues(1)
            .setMaxValues(disponibles)
        ),
      ],
      ephemeral: true,
    });
  }

  // =================================================
  // TOMAR FILA
  // =================================================

  if (
    interaction.customId.startsWith("tomar_fila_")
  ) {
    const canalId =
      interaction.customId.replace("tomar_fila_", "");

    const fila = filasIntermediarios.get(canalId);

    if (!fila) {
      return interaction.reply({
        content: "❌ Esta fila ya no está disponible.",
        ephemeral: true,
      });
    }

    const intermediario =
      METODOS_INTERMEDIARIOS[interaction.user.id];

    if (!intermediario) {
      return interaction.reply({
        content: "❌ No estás autorizado como intermediario.",
        ephemeral: true,
      });
    }

    if (fila.intermediarioId) {
      return interaction.reply({
        content:
          "⚠️ Esta fila ya fue tomada por otro intermediario.",
        ephemeral: true,
      });
    }

    // Se reserva la fila enseguida para evitar que dos la tomen a la vez
    fila.intermediarioId = interaction.user.id;

    const canalPartida = await obtenerCanalTexto(
      interaction.guild,
      canalId
    );

    if (!canalPartida) {
      filasIntermediarios.delete(canalId);
      mesasData.delete(canalId);

      return interaction.reply({
        content: "❌ El canal de la partida no existe.",
        ephemeral: true,
      });
    }

    // El intermediario que la toma es el único (además de los
    // jugadores) que puede ver el canal
    try {
      await canalPartida.permissionOverwrites.create(
        interaction.user,
        {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true,
        }
      );
    } catch (error) {
      console.error(
        "❌ Error al dar acceso al intermediario:",
        error
      );

      fila.intermediarioId = null;

      return interaction.reply({
        content:
          "❌ No pude darte acceso al canal. Intentá de nuevo.",
        ephemeral: true,
      });
    }

    const mesa = mesasData.get(canalId);
    if (mesa) mesa.intermediarioId = interaction.user.id;

    await interaction.update({
      embeds: [
        new EmbedBuilder()
          .setColor(0x808080)
          .setTitle("🤝 FILA TOMADA")
          .setDescription(
            `✅ **Intermediario asignado:** <@${interaction.user.id}>

🃏 La partida ya tiene un intermediario.`
          ),
      ],
      components: [],
    });

    const datosPago = crearDatosPago(intermediario);

    await canalPartida.send({
      content: `<@${interaction.user.id}>`,

      embeds: [
        new EmbedBuilder()
          .setColor(0x00AE86)
          .setTitle("🤝 INTERMEDIARIO ASIGNADO")
          .setDescription(
            `🎴 **El intermediario de esta partida es:**

<@${interaction.user.id}>

━━━━━━━━━━━━━━━━━━

💰 **DATOS DE PAGO**

${datosPago}

━━━━━━━━━━━━━━━━━━

✅ Ya pueden coordinar la partida con el intermediario.`
          ),
      ],
    });

    return;
  }

  // =================================================
  // LEVANTAR MESA
  // =================================================

  if (interaction.customId === "cerrar_partida") {
    if (
      !puedeCerrarMesa(
        interaction.member,
        interaction.channel.id
      )
    ) {
      return interaction.reply({
        content:
          "❌ Solo el intermediario de la mesa puede cerrarla.",
        ephemeral: true,
      });
    }

    const canalDestino = interaction.channel;

    await interaction.reply({
      content: "⏳ Guardando la transcripción...",
      ephemeral: true,
    });

    try {
      // OPTIMIZACIÓN DE MEMORIA RAM
      const attachment =
        await discordTranscripts.createTranscript(
          canalDestino,
          {
            limit: 100,
            fileName:
              `mesa-${canalDestino.id}-${Date.now()}.html`,
            saveImages: false,
            poweredBy: false,
          }
        );

      const logChannel = await obtenerCanalTexto(
        interaction.guild,
        LOG_CHANNEL_ID
      );

      if (!logChannel) {
        throw new Error("Canal de logs no encontrado.");
      }

      await logChannel.send({
        content:
          `📝 **MESA FINALIZADA**

📌 Sala: \`${canalDestino.name}\`
👤 Cerrada por: <@${interaction.user.id}>`,
        files: [attachment],
      });

      await borrarAvisoIntermediario(
        interaction.guild,
        canalDestino.id
      );

      mesasData.delete(canalDestino.id);

      await canalDestino.send(
        "✅ Registro guardado. La mesa se cerrará en 3 segundos."
      );

      setTimeout(async () => {
        try {
          if (canalDestino.deletable) {
            await canalDestino.delete();
          }
        } catch (error) {
          console.error(
            "❌ Error al eliminar mesa:",
            error
          );
        }
      }, 3000);
    } catch (error) {
      console.error(
        "❌ Error al guardar transcripción:",
        error
      );

      await interaction.followUp({
        content: "❌ No se pudo guardar la transcripción.",
        ephemeral: true,
      }).catch(() => {});
    }

    return;
  }

  // =================================================
  // BOTONES DE FILA
  // =================================================

  const data = estadosFilas.get(
    interaction.message.id
  );

  if (!data) {
    return interaction.reply({
      content: "❌ Fila no encontrada.",
      ephemeral: true,
    });
  }

  const userId = interaction.user.id;

  // =================================================
  // SALIR DE FILA
  // =================================================

  if (interaction.customId === "salir_fila") {
    if (data.f1 === userId) data.f1 = null;
    if (data.f2 === userId) data.f2 = null;
    if (data.f3 === userId) data.f3 = null;

    return interaction.update({
      embeds: [crearEmbedFila(data)],
    });
  }

  // =================================================
  // IDENTIFICAR MESA
  // =================================================

  const mapping = {
    btn_f1: "f1",
    btn_f2: "f2",
    btn_f3: "f3",
  };

  const filaKey = mapping[interaction.customId];

  if (!filaKey) return;

  // =================================================
  // EVITAR DOS MESAS
  // =================================================

  if (
    data.f1 === userId ||
    data.f2 === userId ||
    data.f3 === userId
  ) {
    if (data[filaKey] !== userId) {
      return interaction.reply({
        content: "⚠️ Ya estás sentado en una mesa.",
        ephemeral: true,
      });
    }
  }

  // =================================================
  // SENTARSE EN MESA VACÍA
  // =================================================

  if (!data[filaKey]) {
    data[filaKey] = userId;

    return interaction.update({
      embeds: [crearEmbedFila(data)],
    });
  }

  // =================================================
  // YA ESTÁ SENTADO
  // =================================================

  if (data[filaKey] === userId) {
    return interaction.reply({
      content: "⚠️ Ya estás sentado en esta mesa.",
      ephemeral: true,
    });
  }

  // =================================================
  // CREAR PARTIDA
  // =================================================

  const rivalId = data[filaKey];

  data[filaKey] = null;

  await interaction.update({
    embeds: [crearEmbedFila(data)],
  });

  try {
    await crearCanalPrivado(
      interaction,
      [rivalId, userId]
    );
  } catch (error) {
    console.error("❌ Error al crear partida:", error);
  }
});

// =====================================================
// CREAR CANAL PRIVADO
// =====================================================

async function crearCanalPrivado(
  interaction,
  jugadores
) {
  const guild = interaction.guild;
  const parent = interaction.channel.parent;

  const nombres = jugadores
    .map((id) => {
      const member = guild.members.cache.get(id);

      return member?.user.username || "jugador";
    })
    .join("-vs-")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 80);

  // Al crearse, SOLO ven el canal los 2 jugadores y el bot.
  // El intermediario que tome la fila recibe acceso después.
  const canal = await guild.channels.create({
    name: `🃏┃${nombres}`,
    type: ChannelType.GuildText,
    parent,

    permissionOverwrites: [
      {
        id: guild.id,
        deny: [
          PermissionsBitField.Flags.ViewChannel,
        ],
      },
      {
        id: guild.members.me.id,
        allow: [
          ...PERMISOS_MESA,
          PermissionsBitField.Flags.ManageChannels,
        ],
      },
      ...jugadores.map((id) => ({
        id,
        allow: PERMISOS_MESA,
      })),
    ],
  });

  mesasData.set(canal.id, {
    jugadores,
    intermediarioId: null,
    companeros: {
      [jugadores[0]]: [],
      [jugadores[1]]: [],
    },
  });

  // ===================================================
  // EMBED DE LA PARTIDA
  // ===================================================

  const embedMatch = new EmbedBuilder()
    .setColor(0x2f3136)
    .setTitle(`${EMOJI_FUEGO} ¡DUELO DE TRUCO INICIADO!`)
    .setDescription(
      `🎴 **LOS DESAFIANTES**

<@${jugadores[0]}> **v.s** <@${jugadores[1]}>

━━━━━━━━━━━━━━━━━━

🔹 ¡Buena suerte a ambos!

━━━━━━━━━━━━━━━━━━`
    );

  await canal.send({
    content: jugadores.map((id) => `<@${id}>`).join(" "),

    embeds: [embedMatch],

    components: [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("agregar_companero")
          .setLabel("AGREGAR COMPAÑERO")
          .setEmoji("➕")
          .setStyle(ButtonStyle.Primary),

        new ButtonBuilder()
          .setCustomId("cerrar_partida")
          .setLabel("LEVANTAR MESA")
          .setEmoji("🤝")
          .setStyle(ButtonStyle.Danger)
      ),
    ],
  });

  // ===================================================
  // REGLAS
  // ===================================================

  await canal.send({
    embeds: [embedPagos()],
  });

  // ===================================================
  // AVISO A INTERMEDIARIOS
  // ===================================================

  await avisarIntermediarios(
    interaction,
    jugadores,
    canal
  );
}

// =====================================================
// BOT CONECTADO
// =====================================================

client.once("ready", () => {
  console.log(
    `🃏 Bot conectado correctamente: ${client.user.tag}`
  );
});

// =====================================================
// LOGIN
// =====================================================

client.login(process.env.TOKEN);