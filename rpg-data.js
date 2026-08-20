// rpg-data.js — camada de flavor RPG por cima dos dados reais de treino (data.js)
// Nada aqui altera séries/reps/RIR; é só cosmético + cálculo de progressão.

const MONSTER_MAP = {
  // UPPER
  "Supino reto (barra ou máquina)": { monster: "Golem de Ferro", rank: "B", icon: "🗿" },
  "Remada curvada (barra)": { monster: "Corvo Sombrio", rank: "B", icon: "🦅" },
  "Desenvolvimento militar (halteres sentado)": { monster: "Sentinela de Pedra", rank: "C", icon: "🛡️" },
  "Puxada supinada (pegada fechada)": { monster: "Harpia das Correntes", rank: "C", icon: "🦉" },
  "Elevação lateral": { monster: "Enxame de Vespas", rank: "D", icon: "🐝" },
  "Tríceps testa (barra EZ ou halteres)": { monster: "Escorpião de Obsidiana", rank: "D", icon: "🦂" },

  // LOWER
  "Agachamento livre": { monster: "Titã de Pedra", rank: "A", icon: "⛰️" },
  "Levantamento terra romeno (RDL)": { monster: "Lobo Alfa", rank: "B", icon: "🐺" },
  "Cadeira extensora": { monster: "Javali Blindado", rank: "C", icon: "🐗" },
  "Mesa flexora": { monster: "Serpente das Sombras", rank: "C", icon: "🐍" },
  "Panturrilha em pé": { monster: "Aranha Venenosa", rank: "D", icon: "🕷️" },

  // PULL
  "Puxada aberta pronada (polia)": { monster: "Grifo das Correntes", rank: "B", icon: "🦅" },
  "Remada baixa sentado (cabo, pegada neutra)": { monster: "Urso das Cavernas", rank: "C", icon: "🐻" },
  "Face pull (corda, polia alta)": { monster: "Duende Arqueiro", rank: "D", icon: "🧝" },
  "Rosca direta com barra": { monster: "Lagarto Ácido", rank: "D", icon: "🦎" },
  "Rosca martelo (halteres)": { monster: "Kobold Ferreiro", rank: "D", icon: "👺" },

  // PUSH
  "Supino inclinado com halteres": { monster: "Minotauro", rank: "A", icon: "🐂" },
  "Elevação lateral no cabo": { monster: "Enxame de Morcegos", rank: "D", icon: "🦇" },
  "Crucifixo em máquina (peck deck)": { monster: "Elemental de Cristal", rank: "C", icon: "💎" },
  "Desenvolvimento máquina (ou Arnold press)": { monster: "Cavaleiro Espectral", rank: "C", icon: "👻" },
  "Tríceps na polia (corda)": { monster: "Rato Gigante", rank: "D", icon: "🐀" },

  // LEGS
  "Leg press 45°": { monster: "Colosso de Granito", rank: "A", icon: "🪨" },
  "Elevação pélvica (hip thrust)": { monster: "Touro Selvagem", rank: "B", icon: "🐃" },
  "Cadeira flexora": { monster: "Hiena das Trevas", rank: "C", icon: "🐆" },
  "Passada ou afundo (halteres)": { monster: "Bandido das Ruínas", rank: "C", icon: "🗡️" },
  "Panturrilha sentado": { monster: "Centopeia Gigante", rank: "D", icon: "🐛" },
};

// Atributo (stat) que cada exercício alimenta
const MUSCLE_STAT_MAP = {
  "Supino reto (barra ou máquina)": "FOR",
  "Remada curvada (barra)": "FOR",
  "Desenvolvimento militar (halteres sentado)": "FOR",
  "Puxada supinada (pegada fechada)": "FOR",
  "Elevação lateral": "FOR",
  "Tríceps testa (barra EZ ou halteres)": "VIG",

  "Agachamento livre": "POT",
  "Levantamento terra romeno (RDL)": "RES",
  "Cadeira extensora": "POT",
  "Mesa flexora": "RES",
  "Panturrilha em pé": "RES",

  "Puxada aberta pronada (polia)": "FOR",
  "Remada baixa sentado (cabo, pegada neutra)": "FOR",
  "Face pull (corda, polia alta)": "FOR",
  "Rosca direta com barra": "VIG",
  "Rosca martelo (halteres)": "VIG",

  "Supino inclinado com halteres": "FOR",
  "Elevação lateral no cabo": "FOR",
  "Crucifixo em máquina (peck deck)": "FOR",
  "Desenvolvimento máquina (ou Arnold press)": "FOR",
  "Tríceps na polia (corda)": "VIG",

  "Leg press 45°": "POT",
  "Elevação pélvica (hip thrust)": "POT",
  "Cadeira flexora": "RES",
  "Passada ou afundo (halteres)": "POT",
  "Panturrilha sentado": "RES",
};

const STAT_INFO = {
  FOR: { label: "Força", desc: "Empurrar/puxar — peito, costas, ombro", icon: "⚔️" },
  POT: { label: "Potência", desc: "Pernas — quadríceps e glúteo", icon: "🦵" },
  RES: { label: "Resistência", desc: "Posterior e panturrilha", icon: "🛡️" },
  VIG: { label: "Vigor", desc: "Braços — bíceps e tríceps", icon: "💪" },
};

// Tema de cada dungeon (dia de treino) + chefe final
const DUNGEON_MAP = {
  "DOMINGO — UPPER": { gate: "Portão do Torso Superior", gateRank: "B", boss: "Guardião do Portão Superior", bossIcon: "👑", bossRank: "A" },
  "SEGUNDA — LOWER": { gate: "Catacumbas do Alicerce", gateRank: "B", boss: "Senhor das Profundezas", bossIcon: "🏯", bossRank: "A" },
  "QUARTA — PULL": { gate: "Covil do Dorso", gateRank: "C", boss: "Arauto das Correntes", bossIcon: "⛓️", bossRank: "A" },
  "QUINTA — PUSH": { gate: "Arena do Impacto", gateRank: "C", boss: "Comandante de Aço", bossIcon: "🛡️", bossRank: "A" },
  "SEXTA — LEGS": { gate: "Abismo das Pernas", gateRank: "A", boss: "Behemoth Final", bossIcon: "👹", bossRank: "S" },
};

const RANK_COLOR = {
  E: "#8b93a1",
  D: "#7fd1ff",
  C: "#8fd15c",
  B: "#e8c94d",
  A: "#ff9d4d",
  S: "#ff5b5b",
};

// Pool de itens (loot cosmético, sem função de jogo — só colecionável)
const ITEM_POOL = {
  common: [
    { name: "Fragmento de Mana", icon: "🔹" },
    { name: "Poção de Vigor Pequena", icon: "🧪" },
    { name: "Moeda de Caçador", icon: "🪙" },
  ],
  rare: [
    { name: "Núcleo de Monstro Rank C", icon: "🔷" },
    { name: "Pergaminho de Fortalecimento", icon: "📜" },
    { name: "Anel de Resistência", icon: "💍" },
  ],
  epic: [
    { name: "Núcleo de Monstro Rank A", icon: "🔮" },
    { name: "Fragmento de Armadura Lendária", icon: "🛡️" },
    { name: "Essência de Titã", icon: "✨" },
  ],
};

// hash determinístico simples (string -> int) — mesmo monstro sempre dropa o mesmo item
function rpgHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function lootForKey(key, guaranteedRare) {
  const h = rpgHash(key);
  let pool, tier;
  if (guaranteedRare) {
    const useEpic = h % 5 === 0; // 20% epic no chefe
    pool = useEpic ? ITEM_POOL.epic : ITEM_POOL.rare;
    tier = useEpic ? "epic" : "rare";
  } else {
    const roll = h % 100;
    if (roll < 65) { pool = ITEM_POOL.common; tier = "common"; }
    else if (roll < 92) { pool = ITEM_POOL.rare; tier = "rare"; }
    else { pool = ITEM_POOL.epic; tier = "epic"; }
  }
  const item = pool[h % pool.length];
  return { ...item, tier };
}

// Curva de XP / nível / rank
function xpToNextLevel(level) {
  return Math.round(70 * Math.pow(level, 1.35));
}

function levelFromXp(totalXp) {
  let level = 1;
  let remaining = totalXp;
  while (remaining >= xpToNextLevel(level)) {
    remaining -= xpToNextLevel(level);
    level++;
  }
  return { level, xpIntoLevel: remaining, xpForThisLevel: xpToNextLevel(level) };
}

function rankFromLevel(level) {
  if (level >= 25) return "S";
  if (level >= 20) return "A";
  if (level >= 15) return "B";
  if (level >= 10) return "C";
  if (level >= 5) return "D";
  return "E";
}

// estima o número médio de reps a partir de uma faixa tipo "6-10" ou "12-20"
function estimateRepsMid(repsStr) {
  const nums = String(repsStr).split("-").map(Number).filter((n) => !isNaN(n));
  if (nums.length === 0) return 8;
  if (nums.length === 1) return nums[0];
  return (nums[0] + nums[1]) / 2;
}

function formatKg(n) {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}

// Árvore de talentos — cosmética, desbloqueada por pontos de atributo ou nível.
// "branch" bate com as chaves de STAT_INFO, ou "GERAL" para marcos de nível.
const SKILL_TREE = {
  FOR: [
    { id: "for1", name: "Postura de Aço", desc: "Base sólida de empurrar e puxar", threshold: 8, icon: "⚔️" },
    { id: "for2", name: "Impacto Duplo", desc: "Peito, costas e ombro em sincronia", threshold: 24, icon: "🗡️" },
    { id: "for3", name: "Fúria do Guerreiro", desc: "Domínio da força do tronco superior", threshold: 50, icon: "👑" },
  ],
  POT: [
    { id: "pot1", name: "Passo Firme", desc: "Base de potência das pernas", threshold: 6, icon: "🦵" },
    { id: "pot2", name: "Explosão de Pernas", desc: "Quadríceps e glúteo trabalhando juntos", threshold: 18, icon: "🌋" },
    { id: "pot3", name: "Titã Desperto", desc: "Potência de elite do trem inferior", threshold: 38, icon: "⛰️" },
  ],
  RES: [
    { id: "res1", name: "Fôlego Extra", desc: "Base de resistência postura/panturrilha", threshold: 6, icon: "🫁" },
    { id: "res2", name: "Núcleo Estável", desc: "Posterior e panturrilha em equilíbrio", threshold: 18, icon: "🛡️" },
    { id: "res3", name: "Muralha Viva", desc: "Resistência de elite sob carga", threshold: 38, icon: "🧱" },
  ],
  VIG: [
    { id: "vig1", name: "Pulso de Ferro", desc: "Base de vigor dos braços", threshold: 5, icon: "💪" },
    { id: "vig2", name: "Braços de Aço", desc: "Bíceps e tríceps fortalecidos", threshold: 14, icon: "🦾" },
    { id: "vig3", name: "Força Bruta", desc: "Vigor de elite nos braços", threshold: 28, icon: "🔨" },
  ],
  GERAL: [
    { id: "g1", name: "Desperto", desc: "Primeiro despertar como caçador", threshold: 5, icon: "🌟", type: "level" },
    { id: "g2", name: "Veterano de Portais", desc: "Sobreviveu a muitas dungeons", threshold: 10, icon: "🧭", type: "level" },
    { id: "g3", name: "Lenda em Formação", desc: "Reconhecido entre os caçadores", threshold: 20, icon: "🔥", type: "level" },
  ],
};
