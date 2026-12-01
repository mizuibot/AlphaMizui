
const fs = require("fs");
const sharp = require("sharp");
const { loadDB } = require("../../economy");
const { file } = require("../../storage");
const { products, getUserItems } = require("../../utils/shop");

const STATS_FILE = file("stats.json");
const MARRIAGES_FILE = file("marriages.json");
const MARRIAGE_DISPLAY_FILE = file("marriageDisplay.json");
const MARRIAGE_LOVE_FILE = file("marriageLove.json");

// =====================
function loadStats() {
  if (!fs.existsSync(STATS_FILE)) return {};

  try {
    return JSON.parse(fs.readFileSync(STATS_FILE, "utf8"));
  } catch {
    return {};
  }
}

function loadMarriages() {
  if (!fs.existsSync(MARRIAGES_FILE)) return {};

  try {
    return JSON.parse(fs.readFileSync(MARRIAGES_FILE, "utf8"));
  } catch {
    return {};
  }
}


function loadMarriageDisplay() {
  if (!fs.existsSync(MARRIAGE_DISPLAY_FILE)) return {};

  try {
    return JSON.parse(fs.readFileSync(MARRIAGE_DISPLAY_FILE, "utf8"));
  } catch {
    return {};
  }
}

function saveMarriageDisplay(data) {
  fs.writeFileSync(
    MARRIAGE_DISPLAY_FILE,
    JSON.stringify(data, null, 2)
  );
}

function loadMarriageLove() {
  if (!fs.existsSync(MARRIAGE_LOVE_FILE)) return {};

  try {
    return JSON.parse(
      fs.readFileSync(MARRIAGE_LOVE_FILE, "utf8")
    );
  } catch {
    return {};
  }
}

// =====================
const ICONS = {
  coins: "https://cdn-icons-png.magnific.com/256/9382/9382185.png",
  bank: "https://cdn-icons-png.flaticon.com/512/1799/1799926.png",
  love: "https://static.vecteezy.com/system/resources/thumbnails/015/658/513/small/isometric-love-heart-icon-png.png",
  total: "https://static.vecteezy.com/system/resources/thumbnails/041/930/128/small/3d-money-bag-with-dollar-sign-and-coins-on-transparent-background-png.png"
};

async function getBuffer(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Falha ao baixar imagem: ${response.status}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

// =====================
module.exports = {
  name: "prol",

  async execute(message, args) {
    const mentionedUser = message.mentions.users.first();
    const rawTarget = args?.[0]?.trim();

    const targetId =
      mentionedUser?.id ||
      (rawTarget && /^\d+$/.test(rawTarget)
        ? rawTarget
        : message.author.id);

    let targetUser;

    try {
      targetUser = targetId === message.author.id
        ? message.author
        : await message.client.users.fetch(targetId);
    } catch {
      return message.reply("Não consegui encontrar esse usuário.");
    }

    const db = loadDB();
    const userId = targetUser.id;

    const profile = db[userId] || {};

    const wallet = BigInt(profile.coins || "0");
    const bank = BigInt(profile.bank || "0");
    const total = wallet + bank;

    // =====================
    // FORMATADOR BIGINT
    // =====================
    function formatMoney(value) {
      const num = BigInt(value);

      const units = [
        { value: 1000000000000000000n, suffix: "Qi" },
        { value: 1000000000000000n, suffix: "Qa" },
        { value: 1000000000000n, suffix: "T" },
        { value: 1000000000n, suffix: "B" },
        { value: 1000000n, suffix: "M" },
        { value: 1000n, suffix: "K" }
      ];

      for (const unit of units) {
        if (num >= unit.value) {
          const whole = num / unit.value;
          const decimal = (num % unit.value) * 100n / unit.value;

          return `${whole}.${decimal.toString().padStart(2, "0")}${unit.suffix}`;
        }
      }

      return num.toString();
    }

    const walletText = formatMoney(wallet);
    const bankText = formatMoney(bank);
    const totalText = formatMoney(total);

    const bio =
      (profile.bio || "Sem biografia.").length > 60
        ? (profile.bio || "Sem biografia.").slice(0, 57) + "..."
        : profile.bio || "Sem biografia.";

    const background =
      profile.background ||
      "https://i.pinimg.com/originals/5e/7c/ff/5e7cffc0a6ab6990058ba1bd99ff4692.jpg";

    const avatar =
  profile.customAvatar ||
  targetUser.displayAvatarURL({
    extension: "png",
    size: 512
  });

    // =====================
    // STATS
    // =====================
    const stats = loadStats();
    const guildStats = stats[message.guild.id] || {};
    const userStats = guildStats[userId] || {};

    const today = userStats.today?.count || 0;
    const week = userStats.week?.count || 0;
    const month = userStats.month?.count || 0;
    const year = userStats.year?.count || 0;

    // =====================
    // CASAMENTO
    // =====================
const marriages = loadMarriages();

const marriageLove = loadMarriageLove();
const marriageDisplay = loadMarriageDisplay();

const spouses = marriageLove[userId] || [];

const married = spouses.includes(marriageDisplay[userId])
  ? marriageDisplay[userId]
  : spouses[0] || null;

let marriedName = "Solteiro";
let spouseAvatarUrl = null;

if (spouses.length > 0 && !married) {
  marriedName = "Escolha seu cônjuge";
}

if (married) {
  try {
    const spouse = await message.client.users.fetch(married);

    marriedName = `Casado com: ${spouse.username}`;

    spouseAvatarUrl = spouse.displayAvatarURL({
      extension: "png",
      size: 256
    });

  } catch {
    marriedName = "Cônjuge indisponível";
  }
}

const discordDate = new Date(
  targetUser.createdTimestamp
).toLocaleDateString("pt-BR");

const targetMember = await message.guild.members.fetch(targetUser.id).catch(() => null);

const serverDate = targetMember?.joinedTimestamp
  ? new Date(targetMember.joinedTimestamp).toLocaleDateString("pt-BR")
  : "Desconhecida";


    // =====================
    // INVENTÁRIO / ADESIVOS
    // =====================
    const ownedItems = getUserItems(userId);

    const stickerImages = [];

    for (const itemId of ownedItems) {
      const product = products.find(p => p.id === itemId);

      if (!product) continue;

      try {
        const buffer = await getBuffer(product.image);

        const sticker = await sharp(buffer)
          .resize(55, 55, {
            fit: "contain",
            background: { r: 0, g: 0, b: 0, alpha: 0 }
          })
          .png()
          .toBuffer();

        stickerImages.push(sticker.toString("base64"));
      } catch (error) {
        console.log(
          `⚠️ Não foi possível carregar o adesivo: ${product.name}`
        );
      }
    }

    const stickerSvg = stickerImages
      .map((base64, index) => {
        const column = index % 4;
        const row = Math.floor(index / 4);

        const x = 550 + column * 82;
        const y = 335 + row * 55;

        return `
          <image
            href="data:image/png;base64,${base64}"
            x="${x}"
            y="${y}"
            width="55"
            height="55"
            preserveAspectRatio="xMidYMid meet"
          />
        `;
      })
      .join("");

    // =====================
    // IMAGENS
    // =====================
    let bgBuffer;

    try {
      bgBuffer = await getBuffer(background);
    } catch {
      console.log("⚠️ Background inválido. Usando fundo padrão.");

      bgBuffer = Buffer.from(`
        <svg width="900" height="500" xmlns="http://www.w3.org/2000/svg">
          <rect width="900" height="500" fill="#181818"/>
        </svg>
      `);
    }

    const bgImage = await sharp(bgBuffer)
      .resize(900, 500)
      .png()
      .toBuffer();

    let avatarBuffer;

    try {
      avatarBuffer = await sharp(await getBuffer(avatar))
        .resize(160, 160)
        .png()
        .toBuffer();
    } catch {
      avatarBuffer = await sharp(
  await getBuffer(
    targetUser.displayAvatarURL({
      extension: "png",
      size: 512
    })
  )
)
  .resize(160, 160)
  .png()
  .toBuffer();
    }

    const mask = Buffer.from(`
      <svg width="160" height="160">
        <circle cx="80" cy="80" r="80" fill="white"/>
      </svg>
    `);

    const roundedAvatar = await sharp(avatarBuffer)
      .composite([{ input: mask, blend: "dest-in" }])
      .png()
      .toBuffer();

let roundedSpouseAvatar = null;

if (spouseAvatarUrl) {
  try {
    const spouseAvatarBuffer = await sharp(
      await getBuffer(spouseAvatarUrl)
    )
      .resize(80, 80)
      .png()
      .toBuffer();

    const spouseMask = Buffer.from(`
      <svg width="80" height="80">
        <circle cx="40" cy="40" r="40" fill="white"/>
      </svg>
    `);

    roundedSpouseAvatar = await sharp(spouseAvatarBuffer)
      .composite([
        { input: spouseMask, blend: "dest-in" }
      ])
      .png()
      .toBuffer();

  } catch (error) {
    console.log("⚠️ Não foi possível carregar o avatar do cônjuge.");
  }
}
    // =====================
    // ÍCONES
    // =====================
    const coinIcon = (await getBuffer(ICONS.coins)).toString("base64");
    const loveIcon = (await getBuffer(ICONS.love)).toString("base64");
    const totalIcon = (await getBuffer(ICONS.total)).toString("base64");

    // Ícone de banco local
    const bankIcon = Buffer.from(`
      <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">
        <path d="M4 23 L32 7 L60 23 Z" fill="#f5c542"/>
        <rect x="8" y="25" width="48" height="5" fill="#f5c542"/>
        <rect x="12" y="32" width="7" height="23" fill="#f5c542"/>
        <rect x="28" y="32" width="7" height="23" fill="#f5c542"/>
        <rect x="45" y="32" width="7" height="23" fill="#f5c542"/>
        <rect x="5" y="57" width="54" height="5" fill="#f5c542"/>
      </svg>
    `).toString("base64");

    // =====================
    // SVG
    // =====================
    const esc = (v) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, " ");

    const svg = `
    <svg width="900" height="500" xmlns="http://www.w3.org/2000/svg">

      <defs>
        <style>
          text {
            font-family: Arial, sans-serif;
            font-weight: 600;
          }
        </style>
      </defs>

      <!-- BACKGROUND -->
      <image
        href="data:image/png;base64,${bgImage.toString("base64")}"
        width="900"
        height="500"
      />

      <!-- OVERLAY -->
      <rect width="900" height="500" fill="rgba(0,0,0,0.55)"/>

      <!-- AVATAR -->
      <image
        href="data:image/png;base64,${roundedAvatar.toString("base64")}"
        x="40"
        y="160"
        width="160"
        height="160"
      />

      <!-- COINS -->
      <image href="data:image/png;base64,${coinIcon}"
        x="320" y="95" width="34" height="34"/>

      <text x="360" y="120" fill="white" font-size="26">
        Coins: ${esc(walletText)}
      </text>

      <!-- BANK -->
<image
  href="data:image/svg+xml;base64,${bankIcon}"
  x="320"
  y="150"
  width="34"
  height="34"
/>

<text x="360" y="175" fill="white" font-size="26">
  Bank: ${esc(bankText)}
</text>

      <!-- TOTAL -->
      <image href="data:image/png;base64,${totalIcon}"
        x="320" y="205" width="34" height="34"/>

      <text x="360" y="230" fill="white" font-size="26">
        Total: ${esc(totalText)}
      </text>

      <!-- STATS -->
      <text x="320" y="290" fill="white" font-size="22">
        Hoje: ${today} | Semana: ${week}
      </text>

      <text x="320" y="320" fill="white" font-size="22">
        Mês: ${month} | Ano: ${year}
      </text>

      <!-- BIO -->
      <text x="40" y="360" fill="white" font-size="18">
        Bio: ${esc(bio)}
      </text>

      <!-- DATES -->
      <text x="40" y="390" fill="white" font-size="16">
        Discord: ${discordDate}
      </text>

      <text x="40" y="415" fill="white" font-size="16">
        Servidor: ${serverDate}
      </text>

<!-- CASAMENTO -->
<image href="data:image/png;base64,${loveIcon}"
  x="40" y="440" width="28" height="28"/>

${roundedSpouseAvatar ? `
  <image
    href="data:image/png;base64,${roundedSpouseAvatar.toString("base64")}"
    x="75"
    y="420"
    width="40"
    height="40"
  />
` : ""}

<text x="${roundedSpouseAvatar ? 125 : 75}" y="460" fill="white" font-size="18">
  ${esc(marriedName)}
</text>

      <!-- COLEÇÃO -->
      <text x="550" y="320" fill="white" font-size="17">
        Coleção: ${stickerImages.length}/12
      </text>

      ${stickerSvg}

    </svg>
    `;

    const image = await sharp(Buffer.from(svg))
      .png()
      .toBuffer();

    return message.reply({
      files: [{ attachment: image, name: "prol.png" }]
    });
  }
};

