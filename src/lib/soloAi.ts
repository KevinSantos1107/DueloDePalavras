import type { Mark } from "./game";
import type { Guess } from "@/components/room/useRoom";

/** Curated pool of everyday 5-letter Brazilian Portuguese words for fair AI secrets and human-like guesses. */
export const COMMON_PORTUGUESE_WORDS = [
  "ABRIR", "ACASO", "ACHAR", "ACIMA", "AGORA", "AGUAS", "AINDA", "AJUDA", "ALGOZ", "ALMAS",
  "ALTAR", "ALTOS", "ALUNO", "AMADO", "AMIGO", "AMPLO", "ANDAR", "ANJOS", "ANTES", "ANUIR",
  "APELO", "APOIO", "ARCAR", "AREIA", "ARMAS", "AROMA", "ARTES", "ASSIM", "ASTRO", "ATRAS",
  "AUDIO", "AULAS", "AUTOR", "AVIAO", "AVISO", "AZUIS", "BACIA", "BAILE", "BAIXO", "BALAO",
  "BANCO", "BANDA", "BANHO", "BARCO", "BARRO", "BASTA", "BATER", "BEBER", "BEIJO", "BELOS",
  "BENTO", "BICHO", "BLOCO", "BLUSA", "BOBOS", "BOCAS", "BOLAS", "BOLHA", "BOLSA", "BOLSO",
  "BOMBA", "BONDE", "BONUS", "BORDA", "BOTAO", "BRACO", "BRASA", "BRAVO", "BREVE", "BRIGA",
  "BRISA", "BROTO", "BRUTO", "BUCHA", "BURRO", "BUSCA", "CABER", "CABOS", "CACHO", "CAIXA",
  "CALAR", "CALDA", "CALMA", "CALOR", "CALVO", "CAMAS", "CAMPO", "CANAL", "CANOA", "CANTO",
  "CAPAZ", "CAPIM", "CARGA", "CARGO", "CARNE", "CARRO", "CARTA", "CASAL", "CASAR", "CASCA",
  "CASOS", "CAUSA", "CAVAR", "CEDER", "CEGAR", "CENAS", "CENSO", "CERCA", "CERTO", "CESTA",
  "CESTO", "CHAMA", "CHAPA", "CHATO", "CHAVE", "CHEFE", "CHEGA", "CHEIO", "CHORO", "CHUVA",
  "CICLO", "CINCO", "CINTO", "CINZA", "CIRCO", "CLARA", "CLARO", "CLAVE", "CLIMA", "CLUBE",
  "COBRA", "COBRE", "COFRE", "COISA", "COLAR", "COMER", "COMUM", "CONDE", "CONTA", "CONTO",
  "COPAS", "COPOS", "CORAL", "CORDA", "CORES", "CORPO", "CORRE", "CORTE", "COSTA", "COURO",
  "COVAS", "COZER", "CRAVO", "CREME", "CRIME", "CRISE", "CRUEL", "CUBOS", "CULPA", "CULTO",
  "CUNHA", "CURAR", "CURSO", "CURTO", "CURVA", "CUSTO", "DADOS", "DAMAS", "DANCA", "DARDO",
  "DATAS", "DEIXA", "DENSO", "DENTE", "DEPOR", "DESDE", "DEUSA", "DEVER", "DIABO", "DICAS",
  "DIETA", "DIGNO", "DISCO", "DIZER", "DOBRO", "DOCES", "DOIDO", "DOLAR", "DOMAR", "DONOS",
  "DORES", "DORME", "DOSES", "DOURO", "DRAMA", "DROGA", "DUPLA", "DUPLO", "DURAR", "DUROU",
  "ELITE", "ENFIM", "ENTAO", "ENTRE", "ENVIO", "EPOCA", "ERRAR", "ERROS",
  "ESTAR", "ETAPA", "ETICA", "EXAME", "EXATO", "EXITO", "EXTRA", "FACAS", "FACIL",
  "FADAS", "FAIXA", "FALAR", "FALHA", "FALSA", "FALSO", "FALTA", "FAMAS", "FARDO", "FAROL",
  "FARSA", "FASES", "FATAL", "FATIA", "FATOS", "FAUNA", "FAVOR", "FAZER", "FEBRE", "FEITA",
  "FEDER", "FEIRA", "FEITO", "FEIXE", "FELIZ", "FENDA", "FERAS", "FERIA", "FERIR", "FERRO",
  "FESTA", "FEUDO", "FIBRA", "FICAR", "FICHA", "FILHA", "FILHO", "FILME", "FINAL", "FINAS",
  "FINOS", "FIRMA", "FIRME", "FISCO", "FITAS", "FIXAR", "FLORA", "FLUIR", "FLUXO", "FOBIA",
  "FOCOS", "FOGAO", "FOGOS", "FOLGA", "FOLHA", "FONTE", "FORCA", "FORMA", "FORNO", "FORTE",
  "FORUM", "FOSSA", "FOTOS", "FRACO", "FRADE", "FRAGA", "FRASE", "FREIO", "FRENTE", "FRESCO",
  "FRIOS", "FRITA", "FRITO", "FROTA", "FRUTA", "FRUTO", "FUGIR", "FUMAR", "FUNDO", "FUNIL",
  "FURAR", "FURIA", "FURTO", "FUSAO", "FUSCA", "FUTIL", "GAITA", "GALHO", "GALOS", "GANHA",
  "GANHO", "GARFO", "GARRA", "GASES", "GASTO", "GATOS", "GEADA", "GEMAS", "GEMEO", "GENRO",
  "GENTE", "GERAL", "GERAR", "GESTO", "GIRAR", "GLOBO", "GOLFE", "GOLPE", "GORDA", "GORDO",
  "GOSTO", "GOTAS", "GRACA", "GRADE", "GRAMA", "GRANA", "GRATO", "GRAVE", "GRAXA", "GREGO",
  "GREVE", "GRIFE", "GRILO", "GRIPE", "GRITO", "GRUPO", "GRUTA", "GUIAR", "GUIAS", "GURIA",
  "HABIL", "HARPA", "HASTE", "HAVER", "HEROI", "HIATO", "HIFEN", "HINOS", "HOMEM", "HONRA",
  "HORAS", "HORTA", "HOTEL", "HUMOR", "ICONE", "IDADE", "IDEAL", "IDEIA", "IDOSO", "IGUAL",
  "ILHAS", "IMPAR", "IMPOR", "IMUNE", "INDIO", "IRMAO", "ISCAS", "JANTA", "JARRA",
  "JAULA", "JEITO", "JEJUM", "JOGAR", "JOGOS", "JOIAS", "JOVEM", "JUIZO", "JULHO", "JUNHO",
  "JUNTO", "JURAR", "JUSTA", "JUSTO", "LABIO", "LABOR", "LACOS", "LADOS", "LADRA", "LAGOA",
  "LAGOS", "LAJES", "LAMBA", "LANCE", "LANCA", "LAPIS", "LARES", "LARGA", "LARGO", "LASCA",
  "LATAS", "LATIM", "LAUDO", "LAVAR", "LAZER", "LEAIS", "LEBRE", "LEGAL", "LEIGO", "LEITE",
  "LEITO", "LEMES", "LENCO", "LENDA", "LENHA", "LENTO", "LEOES", "LEPRA", "LERDO", "LESAO",
  "LESTE", "LETRA", "LEVAR", "LEVES", "LHAMA", "LIBRA", "LICEU", "LIDAR", "LIDER", "LIGAR",
  "LILAS", "LIMAO", "LIMBO", "LIMPA", "LIMPO", "LINDA", "LINDO", "LINHA", "LINHO", "LIRIO",
  "LISTA", "LITRO", "LIVRE", "LIVRO", "LIXAR", "LOBOS", "LOCAL", "LOCAO", "LOJAS", "LOMBO",
  "LONGE", "LONGO", "LOTAR", "LOTES", "LOUCA", "LOUCO", "LOUSA", "LUCRO", "LUGAR", "LULAS",
  "LUNAR", "LUPAS", "LUTAR", "LUTAS", "LUVAS", "LUXOS", "MACAS", "MACHO", "MACIA", "MACIO",
  "MACRO", "MADRE", "MAGIA", "MAGOA", "MAGRA", "MAGRO", "MAIOR", "MALAS", "MALES", "MALHA",
  "MALTE", "MAMAE", "MAMAO", "MANCO", "MANDA", "MANGA", "MANHA", "MANIA", "MANSO", "MANTA",
  "MANTO", "MAPAS", "MARCA", "MARCO", "MARES", "MARIA", "MARTE", "MASSA", "MATAR", "MATOS",
  "MEADA", "MEDIA", "MEDIR", "MEDOS", "MEIAS", "MEIGO", "MEIOS", "MELAO", "MELHOR", "MENOR",
  "MENOS", "MENTE", "MENTI", "MERDA", "MESAS", "MESES", "MESMO", "METAL", "METER", "METRO",
  "MEXER", "MICRO", "MIDIA", "MILHA", "MILHO", "MIMAR", "MINAR", "MINAS", "MINHA", "MIOLO",
  "MIRAR", "MISSA", "MISTA", "MISTO", "MITOS", "MOEDA", "MOELA", "MOFAR", "MOITA", "MOLAR",
  "MOLDE", "MOLES", "MOLHO", "MONGE", "MONTA", "MONTE", "MORAL", "MORAR", "MORDA", "MORNO",
  "MORRO", "MORTE", "MORTO", "MOSCA", "MOSTO", "MOTEL", "MOTOR", "MOTOS", "MOUSO", "MOVEL",
  "MOVER", "MUDAR", "MUDOS", "MUITA", "MUITO", "MULAS", "MULTA", "MUNDO", "MURAL", "MUROS",
  "MUSGO", "MUSAS", "MUSEU", "MUTUO", "NADAR", "NAIPE", "NARIZ", "NASCE", "NATAL", "NAVAL",
  "NAVES", "NAVIO", "NEGAR", "NEGRO", "NERVO", "NESSA", "NESSE", "NESTA", "NESTE", "NETOS",
  "NEVAR", "NEVOA", "NINHO", "NIVEL", "NOBRE", "NOITE", "NOIVA", "NOIVO", "NOMES", "NORMA",
  "NORTE", "NOSSA", "NOSSO", "NOTAR", "NOTAS", "NOVAS", "NOVEL", "NOVOS", "NOZES", "NUDEZ",
  "NUNCA", "NUVEM", "OASIS", "OBESA", "OBESO", "OBRAS", "OBVIO", "OCASO", "OCUPA", "ODIAR",
  "ODIOS", "OESTE", "OGIVA", "OLHAR", "OLHOS", "OLIVA", "OMBRO", "ONDAS", "ONTEM", "OPACO",
  "OPALA", "OPCAO", "OPERA", "OPINA", "OPTAR", "ORDEM", "ORFAO", "ORGAO", "OSSOS",
  "OSTRA", "OTIMO", "OUROS", "OUSAR", "OUTRA", "OUTRO", "OUVIR", "OVAIS", "OVULO",
  "OXALA", "PACTO", "PADRE", "PAGAR", "PAGOS", "PAIRA", "PALCO", "PALHA", "PALMA",
  "PALMO", "PAMPA", "PANCA", "PANDA", "PANOS", "PAPAI", "PAPEL", "PAPOS", "PARAR", "PARCA",
  "PARCO", "PARDA", "PARDO", "PARES", "PARIR", "PARTE", "PARTO", "PASMO", "PASSA", "PASSE",
  "PASSO", "PASTA", "PASTO", "PATAS", "PATIO", "PATOS", "PATUA", "PAUSA", "PAUTA", "PAVAO",
  "PAVIO", "PAVOR", "PECAS", "PEDAL", "PEDIR", "PEDRA", "PEGAR", "PEITO", "PEIXE", "PELES",
  "PELOS", "PENAL", "PENAR", "PENAS", "PENCA", "PENDE", "PENHA", "PENSO", "PENTE", "PERAS",
  "PERCA", "PERDA", "PERDE", "PERNA", "PERSA", "PERTO", "PESAR", "PESCA", "PESOS", "PESTE",
  "PETIZ", "PIADA", "PIANO", "PICAR", "PICOS", "PISTA", "PITAR", "PIZZA", "PLACA", "PLANO",
  "PLATO", "PLEBE", "PLENA", "PLENO", "PLUMA", "POBRE", "POCAO", "POCOS", "PODER", "PODIO",
  "PODRE", "POEMA", "POETA", "POLAR", "POLPA", "POLVO", "POMAR", "POMBA", "POMBO", "PONTA",
  "PONTE", "PONTO", "PORAO", "PORCA", "PORCO", "POREM", "POROS", "PORTA", "PORTE", "PORTO",
  "POSAR", "POSES", "POSSE", "POSTA", "POSTE", "POSTO", "POTES", "POUCA", "POUCO", "POUPA",
  "POUSA", "POUSO", "POVOS", "PRACA", "PRADO", "PRAGA", "PRAIA", "PRATA", "PRATO", "PRAXE",
  "PRAZO", "PRECE", "PRECO", "PREGA", "PREGO", "PRELO", "PRESA", "PRESO", "PRETA",
  "PRETO", "PREVE", "PRIMA", "PRIMO", "PRIOR", "PRIVA", "PROSA", "PROVA", "PRUMO", "PUDER",
  "PUDIM", "PUDOR", "PULAR", "PULGA", "PULOS", "PULSO", "PUNHA", "PUNHO", "PUNIR", "PURAS",
  "PUROS", "PUXAR", "QUASE", "QUEDA", "QUINA", "QUOTA", "RABOS", "RACAO", "RACAS", "RADAR",
  "RADIO", "RAIOS", "RAIVA", "RAIZ", "RALAR", "RAMAL", "RAMOS", "RANCO", "RANGO", "RAPAZ",
  "RAPTO", "RARAS", "RAROS", "RASAS", "RASGO", "RASOS", "RASTO", "RATOS", "RAZAO", "REAIS",
  "RECEM", "RECUA", "REDES", "REGAR", "REGER", "REGIA", "REGRA", "REINO", "RELAX", "REMAR",
  "REMOS", "RENDA", "RENDE", "RESTO", "RETAR", "RETER", "RETRO", "REUNA", "REVER", "REVES",
  "REZAR", "RIACHO", "RICAS", "RICOS", "RIFLE", "RIGOR", "RIMAR", "RIMAS", "RINDO", "RISCO",
  "RISOS", "RITMO", "RIVAL", "ROBOS", "ROCAS", "ROCHA", "RODAR", "RODAS", "RODEO", "ROGAR",
  "ROLAR", "ROLHA", "ROMBO", "RONCO", "RONDA", "ROSAS", "ROSCA", "ROSTO", "ROTAS", "ROUBA",
  "ROUBO", "ROUPA", "ROXAS", "ROXOS", "RUBRO", "RUDAS", "RUDES", "RUGAS", "RUIDO", "RUINA",
  "RUINS", "RUMAR", "RUMOR", "RUMOS", "RURAL", "RUSSO", "SABAO", "SABER", "SABIA", "SABIO",
  "SABOR", "SACAR", "SACOS", "SACRA", "SACRO", "SADIO", "SAFAR", "SAFRA", "SAGAZ", "SAIDA",
  "SAIDO", "SALAO", "SALAS", "SALDO", "SALGA", "SALMO", "SALSA", "SALTO", "SALVA", "SALVE",
  "SALVO", "SAMBA", "SANAR", "SANTO", "SAPOS", "SARAR", "SARDA", "SARNA", "SAUDE", "SAUNA",
  "SEBES", "SEBOS", "SECAR", "SECAS", "SECOS", "SEDAS", "SEDES", "SEGUE", "SEIOS", "SEITA",
  "SEIVA", "SEIXO", "SELAR", "SELIM", "SELOS", "SELVA", "SENDO", "SENHA", "SENIL", "SENSO",
  "SENTA", "SENTE", "SENTI", "SERAO", "SEREM", "SERIA", "SERIE", "SERIO", "SERRA", "SERVO",
  "SESTA", "SETAS", "SETOR", "SEXTA", "SEXTO", "SIGLA", "SIGNO", "SILVA", "SINAL", "SINOS",
  "SINTO", "SIRIO", "SISMO", "SITIO", "SOBRA", "SOBRE", "SOCIO", "SOCOS", "SODIO",
  "SOFAS", "SOFRE", "SOGRA", "SOGRO", "SOLAR", "SOLAS", "SOLDA", "SOLDO", "SOLOS", "SOLTA",
  "SOLTO", "SOMAR", "SOMAS", "SOMOS", "SONDA", "SONHO", "SONOS", "SONSA", "SONSO", "SOPAS",
  "SOPRO", "SORRI", "SORTE", "SORVE", "SOUBE", "SOUSA", "SUAVE", "SUBIR", "SUCOS", "SUDAO",
  "SUECO", "SUGAR", "SUICA", "SUICO", "SUJAR", "SUJAS", "SUJOS", "SULCO", "SUMIR", "SUNGA",
  "SUPER", "SUPOR", "SURDA", "SURDO", "SURFE", "SURGE", "SURRA", "SURTO", "SUSTO", "SUTIL",
  "TABUA", "TACAR", "TACOS", "TALCO", "TALHA", "TALHO", "TALOS", "TAMPA", "TANGA", "TANGO",
  "TANTO", "TAPAR", "TAPAS", "TARDE", "TARJA", "TATUA", "TAXAS", "TAXIS", "TECER", "TECLA",
  "TEDIO", "TEIAS", "TEIMA", "TELAS", "TELHA", "TEMAS", "TEMER", "TEMOR", "TEMPO", "TENAZ",
  "TENDA", "TENDO", "TENHA", "TENIS", "TENOR", "TENRA", "TENRO", "TENSA", "TENSO", "TENTA",
  "TENTO", "TENUE", "TERCA", "TERCO", "TERMO", "TERNA", "TERNO", "TERRA", "TESAO", "TESES",
  "TESTA", "TESTE", "TEXTO", "TIARA", "TIBIA", "TIGRE", "TIMES", "TINHA", "TINIR",
  "TINTA", "TINTO", "TIPOS", "TIRAR", "TIROS", "TITAN", "TITIA", "TITIO", "TOADA", "TOCAR",
  "TOCHA", "TODAS", "TODOS", "TOGAS", "TOLDO", "TOLOS", "TOMAR", "TOMBO", "TONEL", "TONTA",
  "TONTO", "TOPAR", "TOPOS", "TOQUE", "TORAX", "TORCA", "TORCO", "TORNA", "TORNO", "TORPE",
  "TORRE", "TORTA", "TORTO", "TOSCA", "TOSCO", "TOSSE", "TOTAL", "TOTEM", "TOUCA", "TOURO",
  "TRACO", "TRAGO", "TRAIR", "TRAJE", "TRAMA", "TRAPO", "TRARA", "TRATA", "TRATO", "TRAVA",
  "TRAVE", "TRECO", "TREMA", "TREME", "TREMO", "TRENO", "TRENS", "TRETA", "TREVA", "TREVO",
  "TREZE", "TRIBO", "TRIGO", "TRIO", "TRIPA", "TROCA", "TROCO", "TROIA", "TRONO", "TROPA",
  "TROTE", "TROVA", "TRUCO", "TRUFO", "TUBOS", "TUFAO", "TUMBA", "TUMOR", "TUNEL", "TURBA",
  "TURCO", "TURMA", "TURNO", "TURVO", "TUTOR", "UFANO", "UIVAR", "ULTRA", "UMIDA", "UMIDO",
  "UNIAO", "UNICA", "UNICO", "UNIDA", "UNIDO", "UNHAS", "UNTAR", "URANO", "URDIR", "URGIR",
  "URINA", "URNAS", "URROS", "URSOS", "URUBU", "USADA", "USADO", "USINA", "USUAL", "USURA",
  "UTEIS", "UTERO", "VACAS", "VACUO", "VADIA", "VADIO", "VAGAO", "VAGAR", "VAGAS", "VAGOS",
  "VALER", "VALES", "VALHA", "VALOR", "VALSA", "VAMOS", "VAPOR", "VARAL", "VARAO", "VARAS",
  "VARIA", "VARIO", "VASCO", "VASOS", "VASTA", "VASTO", "VAZAO", "VAZAR", "VAZIA", "VAZIO",
  "VEADO", "VEDAR", "VEIAS", "VELAR", "VELAS", "VELHA", "VELHO", "VELOZ", "VEMOS", "VENAL",
  "VENCE", "VENDA", "VENDE", "VENDO", "VENHA", "VENHO", "VENTO", "VERAO", "VERBA", "VERBO",
  "VERDE", "VEREM", "VERME", "VERSO", "VESGO", "VESPA", "VESTE", "VESTI", "VETAR", "VETOR",
  "VEZES", "VIADO", "VIAJA", "VIANA", "VIBRA", "VICIO", "VIDAS", "VIDEO", "VIDRO", "VIELA",
  "VIENA", "VIERA", "VIGAS", "VIGIA", "VIGOR", "VILAO", "VILAS", "VIMOS", "VINCO", "VINDA",
  "VINDO", "VINHA", "VINHO", "VINIL", "VINTE", "VIOLA", "VIRAR", "VIRAO", "VIRIA", "VIRIL",
  "VIRUS", "VISAO", "VISAR", "VISCO", "VISOR", "VISTA", "VISTO", "VITAL", "VIUVA", "VIUVO",
  "VIVAS", "VIVER", "VIVOS", "VIZIR", "VOADO", "VOCAL", "VOCES", "VODCA", "VOGAL", "VOLTA",
  "VOLTE", "VOLTO", "VORAZ", "VOSSA", "VOSSO", "VOTAR", "VOTOS", "VOVOS", "VULGO", "VULTO",
  "XALES", "XAMPU", "XEQUE", "XEROX", "XINGA", "ZEBRA", "ZELAR", "ZERAR", "ZEROS",
  "ZINCO", "ZOMBA", "ZONAS", "ZONZO", "ZUMBI", "ZUNIR",
].filter((w) => /^[A-Z]{5}$/.test(w));

/** Evaluates a 5-letter guess against a 5-letter secret using the same rules as Postgres `evaluate_guess`. */
export function evaluateGuess(guess: string, secret: string): Mark[] {
  const res: Mark[] = ["a", "a", "a", "a", "a"];
  const pool: string[] = [];

  for (let i = 0; i < 5; i++) {
    const gChar = guess[i];
    const sChar = secret[i];
    if (gChar && sChar && gChar === sChar) {
      res[i] = "c";
    } else if (sChar) {
      pool.push(sChar);
    }
  }

  for (let i = 0; i < 5; i++) {
    if (res[i] === "c") continue;
    const gChar = guess[i];
    if (!gChar) continue;
    const idx = pool.indexOf(gChar);
    if (idx !== -1) {
      res[i] = "p";
      pool.splice(idx, 1);
    }
  }

  return res;
}

/** Picks everyday common Portuguese words for the AI's secrets so the player gets fair, recognizable words. */
export function pickAiSecrets(words: string[], count: number): string[] {
  const dictSet = new Set(words);
  const commonPool = COMMON_PORTUGUESE_WORDS.filter((w) => dictSet.has(w));
  const pool = commonPool.length >= count ? commonPool : words;

  const chosen: string[] = [];
  const used = new Set<string>();
  while (chosen.length < count && used.size < pool.length) {
    const candidate = pool[Math.floor(Math.random() * pool.length)];
    if (candidate && !used.has(candidate)) {
      used.add(candidate);
      chosen.push(candidate);
    }
  }
  return chosen;
}

const STARTERS = ["TERMO", "AUDIO", "PARTO", "SERIA", "LIMPO", "CORAL", "MUNDO", "PEDRA", "PLANO", "FORTE", "CARNE", "SONHO"];
const COMMON_LETTERS = new Set(["A", "E", "I", "O", "U", "R", "S", "N", "L", "C", "T", "P", "M", "D"]);

function sameFeedback(a: Mark[], b: Mark[]): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3] && a[4] === b[4];
}

function isConsistentWithGrid(candidate: string, aiGuesses: Guess[], grid: number): boolean {
  for (const g of aiGuesses) {
    const fb = g.feedback[grid];
    if (!fb) continue;
    if (!sameFeedback(evaluateGuess(g.guess, candidate), fb)) return false;
  }
  return true;
}

function countClues(fb: (Mark[] | null)[] | undefined): number {
  if (!fb) return 0;
  let total = 0;
  for (const row of fb) {
    if (!row) continue;
    for (const m of row) if (m === "c" || m === "p") total++;
  }
  return total;
}

function pickScoredWord(pool: string[], testedLetters: Set<string>, commonWordsSet: Set<string>): string {
  // Score candidates to prefer unique letters, untested letters, and everyday words, with mild randomness so it plays like a human.
  let bestWord = pool[0] ?? "TERMO";
  let bestScore = -Infinity;

  for (const w of pool) {
    const unique = new Set(w);
    let score = unique.size * 5;
    for (const ch of unique) {
      if (!testedLetters.has(ch)) score += 1.6;
      if (COMMON_LETTERS.has(ch)) score += 0.35;
    }
    if (commonWordsSet.has(w)) score += 2.5;
    score += Math.random() * 4.5;
    if (score > bestScore) {
      bestScore = score;
      bestWord = w;
    }
  }
  return bestWord;
}

/**
 * Picks a balanced, human-like guess:
 * - Never repeats eliminated (gray) letters or breaks known green/yellow constraints on the target grid.
 * - Explores with fresh distinct letters on Turn 2 if Turn 1 yielded few clues.
 * - Prefers words without repeated internal letters and everyday Portuguese words without using unbeatable minimax entropy.
 */
export function pickAiGuess(words: string[], aiGuesses: Guess[], size: number): string {
  const tried = new Set(aiGuesses.map((g) => g.guess));
  const dictSet = new Set(words);
  const commonPool = COMMON_PORTUGUESE_WORDS.filter((w) => dictSet.has(w) && !tried.has(w));
  const commonWordsSet = new Set(COMMON_PORTUGUESE_WORDS);
  const fallbackPool = words.filter((w) => !tried.has(w));
  const basePool = commonPool.length > 0 ? commonPool : fallbackPool;

  const testedLetters = new Set<string>();
  for (const g of aiGuesses) {
    for (const ch of g.guess) testedLetters.add(ch);
  }

  // Turn 1: pick a balanced 5-unique-letter opener.
  if (aiGuesses.length === 0) {
    const validStarters = STARTERS.filter((w) => dictSet.has(w));
    const pool = validStarters.length > 0 ? validStarters : basePool;
    return pool[Math.floor(Math.random() * pool.length)] ?? "TERMO";
  }

  // Turn 2: if Turn 1 gave <= 2 clues across grids, try a second 5-unique-letter probe with 0 overlap (like a normal player).
  const firstGuess = aiGuesses[0];
  if (aiGuesses.length === 1 && firstGuess && countClues(firstGuess.feedback) <= 2) {
    const freshCommon = commonPool.filter((w) => {
      const uniq = new Set(w);
      if (uniq.size !== 5) return false;
      for (const ch of uniq) if (testedLetters.has(ch)) return false;
      return true;
    });
    const freshAny = freshCommon.length > 0
      ? freshCommon
      : fallbackPool.filter((w) => {
          const uniq = new Set(w);
          if (uniq.size !== 5) return false;
          for (const ch of uniq) if (testedLetters.has(ch)) return false;
          return true;
        });
    if (freshAny.length > 0) {
      return pickScoredWord(freshAny, testedLetters, commonWordsSet);
    }
  }

  // Identify unsolved grids and pick the one closest to being solved (fewest consistent candidates).
  const unsolvedGrids: number[] = [];
  for (let grid = 0; grid < size; grid++) {
    const solved = aiGuesses.some((g) => {
      const fb = g.feedback[grid];
      return fb && fb.every((m) => m === "c");
    });
    if (!solved) unsolvedGrids.push(grid);
  }

  let bestGrid = unsolvedGrids[0] ?? 0;
  let bestCommon: string[] = [];
  let bestAll: string[] = [];
  let minCount = Infinity;

  for (const grid of unsolvedGrids) {
    const consistentAll = fallbackPool.filter((w) => isConsistentWithGrid(w, aiGuesses, grid));
    const consistentCommon = consistentAll.filter((w) => commonWordsSet.has(w));
    if (consistentAll.length > 0 && consistentAll.length < minCount) {
      minCount = consistentAll.length;
      bestGrid = grid;
      bestAll = consistentAll;
      bestCommon = consistentCommon;
    }
  }

  // When only 1 consistent word exists in the dictionary, a human spots it on Turn 3+ (or if common has 1-2 left).
  if (bestCommon.length > 0) {
    return pickScoredWord(bestCommon, testedLetters, commonWordsSet);
  }
  if (bestAll.length > 0) {
    return pickScoredWord(bestAll, testedLetters, commonWordsSet);
  }

  // Defensive fallback (should not be reached when secrets are in `words`).
  const safeFallback = fallbackPool.filter((w) => isConsistentWithGrid(w, aiGuesses, bestGrid));
  const pool = safeFallback.length > 0 ? safeFallback : basePool;
  return pool[Math.floor(Math.random() * pool.length)] ?? "TERMO";
}
