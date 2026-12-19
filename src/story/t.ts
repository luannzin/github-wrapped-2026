export default {
  meta: {
    title: { en: "Your 2026 on GitHub", pt: "Teu 2026 no GitHub" },
    description: {
      en: "Type your GitHub handle and play your 2026: the total, the biggest day, the latest night and which animal you are. No sign-in.",
      pt: "Digita teu handle do GitHub e vê teu 2026: o total, o maior dia, a hora mais tarde que tu commitou e que bicho tu é. Sem login.",
    },
  },
  door: {
    title: { en: "Your 2026\non GitHub", pt: "Teu 2026\nno GitHub" },
    text: {
      en: "One square a day, {days} so far. Type your handle to see yours, no sign-in.",
      pt: "Um quadradinho por dia, {days} até hoje. Digita teu handle pra ver os teus, sem login.",
    },
    label: { en: "Your GitHub handle", pt: "Teu handle do GitHub" },
    go: { en: "See my 2026", pt: "Ver meu 2026" },
    note: {
      en: "Public data only. Not affiliated with GitHub.",
      pt: "Só dados públicos. Sem vínculo com o GitHub.",
    },
  },
  counting: {
    title: { en: "Gathering\nyour year", pt: "Juntando\nteu ano" },
    // the link was opened with a handle in it: this can be a friend's year
    theirs: {
      en: "Gathering the year\nof @{handle}",
      pt: "Juntando o ano\nde @{handle}",
    },
    slow: {
      en: "GitHub can take about 10 seconds.",
      pt: "O GitHub pode levar uns 10 segundos.",
    },
  },
  missing: {
    // an organization has a handle too, and no year of its own
    title: {
      en: "I can’t find\nthat person",
      pt: "Não achei\nessa pessoa",
    },
    text: {
      en: "Nobody on GitHub goes by @{handle}, and organizations don’t count. Check the spelling.",
      pt: "Ninguém no GitHub usa @{handle}, e organização não vale. Confere se tá escrito certo.",
    },
    go: { en: "Type it again", pt: "Digitar de novo" },
  },
  busy: {
    title: { en: "GitHub\ndidn’t answer", pt: "O GitHub\nnão respondeu" },
    text: {
      en: "Wait a minute and try again.",
      pt: "Espera um minuto e tenta de novo.",
    },
    go: { en: "Try again", pt: "Tentar de novo" },
  },
  graph: {
    title: { en: "This is\nyour 2026", pt: "Esse é\no teu 2026" },
    // the handle has a line of its own: the longest line sets the size of them all
    theirs: { en: "2026, by\n@{handle}", pt: "O 2026 de\n@{handle}" },
    text: {
      en: "Green on {green} of {days} days.",
      pt: "Verde em {green} dos {days} dias.",
    },
    none: {
      en: "Nothing public on any of {days} days. It happens.",
      pt: "Nada público em nenhum dos {days} dias. Acontece.",
    },
    go: { en: "Knock it all down", pt: "Derrubar tudo" },
  },
  hold: {
    title: {
      en: "What does it\nadd up to?",
      pt: "Quanto deu\ntudo isso?",
    },
    text: {
      en: "Hold the button and I’ll count it day by day.",
      pt: "Segura o botão que eu conto dia por dia.",
    },
    early: {
      en: "You let go early. Hold until I tell you to.",
      pt: "Soltou antes do fim. Segura até eu mandar soltar.",
    },
    go: { en: "Hold to count", pt: "Segurar pra contar" },
    keep: { en: "Don’t let go", pt: "Não solta" },
    full: { en: "Let go!", pt: "Solta!" },
  },
  number: {
    title: {
      en: "contributions\nin 2026",
      pt: "contribuições\nem 2026",
    },
    times: {
      en: "{times} times what you had this time last year.",
      pt: "{times} vezes o que tu tinha nessa época do ano passado.",
    },
    more: {
      en: "{percent} more than this time last year.",
      pt: "{percent} a mais que nessa época do ano passado.",
    },
    same: {
      en: "About the same as last year. You had {last} by now.",
      pt: "Quase igual ao ano passado. Nessa época eram {last}.",
    },
    less: {
      en: "It was {last} this time last year. You came up for air.",
      pt: "Nessa época do ano passado eram {last}. Esse ano tu respirou.",
    },
    daily: {
      en: "That’s {pace} a day, Sundays included.",
      pt: "Dá {pace} por dia, contando domingo.",
    },
    slowly: {
      en: "One every {pace} days, no rush.",
      pt: "Uma a cada {pace} dias, sem pressa.",
    },
    none: {
      en: "If your work is private, turn on private contributions in your GitHub profile.",
      pt: "Se o teu trabalho é privado, liga as contribuições privadas no teu perfil do GitHub.",
    },
  },
  go: { en: "Continue", pt: "Continuar" },
  weekday: {
    one: { en: "a {name}", pt: "uma {name}" },
    oneOfWeekend: { en: "a {name}", pt: "um {name}" },
    ask: { en: "Which day\nis yours?", pt: "Qual é\no teu dia?" },
    some: {
      en: "{count} contributions. Weekends? You showed up on {worked} of {of}.",
      pt: "{count} contribuições. Fim de semana? Tu apareceu em {worked} dos {of}.",
    },
    always: {
      en: "{count} contributions. And no rest: you showed up on {worked} of {of} weekends.",
      pt: "{count} contribuições. E sem folga: tu apareceu em {worked} dos {of} fins de semana.",
    },
    never: {
      en: "{count} contributions. And not a single weekend.",
      pt: "{count} contribuições. E nenhum fim de semana.",
    },
  },
  biggest: {
    ask: {
      en: "One day you\nwent too far",
      pt: "Teve um dia\nque tu exagerou",
    },
    unit: { en: "contributions", pt: "contribuições" },
    // {weekday} is "a Friday", "uma sexta"
    answer: {
      en: "{weekday} worth {times} of your normal days.",
      pt: "{weekday} que valeu por {times} dias normais teus.",
    },
    // and where it went: somewhere private, one project, mostly one, or many
    hidden: {
      en: "On what? Only you know, it was private.",
      pt: "Em quê? Só tu sabe, era privado.",
    },
    all: { en: "All of it on {repo}.", pt: "Tudo no {repo}." },
    most: {
      en: "{repo} alone got {commits} commits.",
      pt: "Só no {repo} foram {commits} commits.",
    },
    spread: {
      en: "You committed to {repos} projects.",
      pt: "Teve commit teu em {repos} projetos.",
    },
  },
  streak: {
    ask: { en: "How many days\nin a row?", pt: "Quantos dias\nseguidos?" },
    fell: { en: "And then\nit fell", pt: "E aí\ncaiu" },
    from: {
      en: "{days} days, from {first} to {last}. The next day, nothing.",
      pt: "{days} dias, de {first} a {last}. No dia seguinte, nada.",
    },
    stands: { en: "And it’s\nstill up", pt: "E ainda\ntá de pé" },
    since: {
      en: "{days} days since {first}, without missing one.",
      pt: "{days} dias desde {first}, sem falhar nenhum.",
    },
  },
  age: {
    ask: {
      en: "How old is\nyour code?",
      pt: "Quantos anos\ntem teu código?",
    },
    title: {
      en: "is how old\nyour code is",
      pt: "anos\nnas costas",
    },
    minor: { en: "Too young to vote.", pt: "Ainda não pode dirigir." },
    adult: { en: "Old enough to vote.", pt: "Já pode dirigir." },
    grown: {
      en: "Old enough to rent a car.",
      pt: "Já era pra ter saído de casa.",
    },
    sore: { en: "Its back already hurts.", pt: "A coluna já reclama." },
    old: { en: "Older than the web.", pt: "Mais velho que a web." },
    many: {
      en: "It’s the average of your languages: {oldest} is from {born}, {newest} from {last}.",
      pt: "É a média das tuas linguagens: {oldest} é de {born}, {newest} é de {last}.",
    },
    one: {
      en: "{oldest} came out in {born}.",
      pt: "{oldest} saiu em {born}.",
    },
  },
  // when not all the commits could be read
  least: { en: "at least {count}", pt: "pelo menos {count}" },
  about: { en: "About {share}", pt: "Uns {share}" },
  projects: {
    ask: {
      en: "{count} projects,\none winner",
      pt: "{count} projetos,\num ganha",
    },
    passed: {
      en: "{commits} commits. {before} was winning until {month}.",
      pt: "{commits} commits. Até {month}, quem ganhava era {before}.",
    },
    led: {
      en: "{commits} commits, in front since {month}.",
      pt: "{commits} commits, na frente desde {month}.",
    },
  },
  night: {
    ask: { en: "How late\ndid you go?", pt: "Até que horas\ntu já foi?" },
    bed: { en: "Go to bed,\nplease", pt: "Vai dormir,\ncriatura" }, // past midnight
    evening: { en: "p.m. on\n{day}", pt: "da noite de\n{day}" },
    small: { en: "a.m. on\n{day}", pt: "da madrugada\nde {day}" },
    morning: { en: "a.m. on\n{day}", pt: "da manhã de\n{day}" },
    said: {
      en: "And there you were, committing “{message}” on {repo}.",
      pt: "E tu lá, commitando “{message}” no {repo}.",
    },
    where: {
      en: "And there you were, committing on {repo}.",
      pt: "E tu lá, commitando no {repo}.",
    },
  },
  word: {
    ask: { en: "You repeat\nyourself", pt: "Tu te repete,\nsabia?" },
    title: { en: "in {count}\ncommits", pt: "em {count}\ncommits" },
    often: {
      en: "in 1 of every {of}\ncommits I read",
      pt: "em 1 de cada {of}\ncommits que eu li",
    },
    // what there is to say about the word: facts.tsx knows which one it is
    quip: {
      any: {
        en: "Bet you never noticed.",
        pt: "Aposto que tu nem percebeu.",
      },
      fix: { en: "At least you fix it.", pt: "Pelo menos tu conserta." },
      better: {
        en: "Never good enough for you, is it?",
        pt: "Pra ti nunca tá bom, né?",
      },
      refactor: { en: "It worked before, too.", pt: "Antes já funcionava." },
      test: {
        en: "So somebody does write them.",
        pt: "Então alguém escreve mesmo.",
      },
      remove: {
        en: "Somebody has to take out the trash.",
        pt: "Alguém tem que tirar o lixo.",
      },
      start: {
        en: "Starting is the fun part.",
        pt: "Começar é a parte boa.",
      },
      docs: {
        en: "Somebody will read it. Maybe.",
        pt: "Alguém vai ler. Talvez.",
      },
      bug: { en: "They know you by name.", pt: "Eles já te conhecem." },
      wip: { en: "You’ll finish one day.", pt: "Um dia tu termina." },
    },
  },
  feat: {
    ask: { en: "You had\ncompany", pt: "Tinha alguém\ncontigo" },
    title: { en: "feat.\n{name}", pt: "feat.\n{name}" },
    signed: {
      en: "Signed {count} commits with you.",
      pt: "Assinou {count} commits contigo.",
    },
    often: {
      en: "Signed 1 of every {of} commits I read.",
      pt: "Assinou 1 de cada {of} commits que eu li.",
    },
    ai: {
      en: "Made sure you’d know.",
      pt: "Fez questão de botar o nome.",
    },
    person: { en: "Send them this.", pt: "Manda isso pra essa pessoa." },
  },
  pet: {
    ask: { en: "Which animal\nare you?", pt: "Que bicho\ntu é?" },
    answer: { en: "You’re {pet}", pt: "Tu é {pet}" },
    // the first word is the article, the rest is the name
    name: {
      owl: { en: "an owl", pt: "uma coruja" },
      rooster: { en: "a rooster", pt: "um galo" },
      dog: { en: "a dog", pt: "um caramelo" },
      octopus: { en: "an octopus", pt: "um polvo" },
      bee: { en: "a bee", pt: "uma abelha" },
      rabbit: { en: "a rabbit", pt: "um coelho" },
      cat: { en: "a cat", pt: "um gato" },
      turtle: { en: "a turtle", pt: "uma tartaruga" },
    },
    text: {
      owl: {
        en: "Who needs sleep? {share} of your public commits came after midnight.",
        pt: "Dormir pra quê? {share} dos teus commits públicos saíram depois da meia-noite.",
      },
      rooster: {
        en: "Commit first, coffee later. {share} of your public commits came between 5 and 9 in the morning.",
        pt: "Commit primeiro, café depois. {share} dos teus commits públicos saíram entre 5 e 9 da manhã.",
      },
      dog: {
        en: "You picked one and stayed: {share} of your commits went to {repo}.",
        pt: "Escolheu um e não largou: {share} dos teus commits foram pro {repo}.",
      },
      octopus: {
        en: "One arm on every project. None got more than {share} of your commits.",
        pt: "Um braço em cada projeto. Nenhum passou de {share} dos teus commits.",
      },
      bee: {
        en: "You showed up to work on {seen} of {of} days.",
        pt: "Bateu ponto em {seen} dos {of} dias.",
      },
      rabbit: {
        en: "You move in leaps: half of your year fit in {seen} days.",
        pt: "Vai de salto em salto: metade do teu ano coube em {seen} dias.",
      },
      cat: {
        en: "You only show up when you feel like it: {seen} of {of} days.",
        pt: "Só aparece quando quer: {seen} dos {of} dias.",
      },
      turtle: {
        en: "Slow and steady: you were there in {seen} of {of} months.",
        pt: "Devagar e sempre: tu tava lá em {seen} dos {of} meses.",
      },
    },
  },
  card: {
    making: { en: "Putting it\nall together", pt: "Juntando\ntudo" },
    // true of a friend's year as well
    title: { en: "And that’s\na wrap", pt: "E assim foi\n2026" },
    // what each number on the card is
    total: { en: "contributions on GitHub", pt: "contribuições no GitHub" },
    pet: { en: "animal of the year", pt: "bicho do ano" },
    language: { en: "top language", pt: "linguagem nº 1" },
    project: { en: "project of the year", pt: "projeto do ano" },
    streak: { en: "days in a row", pt: "dias seguidos" },
    night: { en: "still committing", pt: "e eu commitando" },
    word: { en: "word of the year", pt: "palavra do ano" },
    feat: { en: "feat. of the year", pt: "feat. do ano" },
    weekday: { en: "strongest day", pt: "dia mais forte" },
    biggest: { en: "in a single day", pt: "num dia só" },
    age: { en: "age of the code", pt: "idade do código" },
  },
  guess: {
    title: { en: "Guess your\nnumber 1", pt: "Chuta tua\nnúmero 1" },
    text: {
      en: "Which language got most of your commits?",
      pt: "Em qual linguagem tu mais commitou?",
    },
    race: { en: "Is it\n{guess}?", pt: "Será que\né {guess}?" },
  },
  winner: {
    share: {
      en: "of your public commits",
      pt: "dos teus commits públicos",
    },
    right: {
      en: "You called it. {second} came second, with {share}.",
      pt: "Tu acertou. Em segundo veio {second}, com {share}.",
    },
    close: {
      en: "So close: {guess} got {share}.",
      pt: "Foi por pouco: {guess} ficou com {share}.",
    },
    wrong: {
      en: "You guessed {guess}, which got {share}.",
      pt: "Tu chutou {guess}, que ficou com {share}.",
    },
    far: {
      en: "Not even close: {guess} got {share}.",
      pt: "Nem perto: {guess} ficou com {share}.",
    },
  },
  again: { en: "Try another @", pt: "Ver outro @" },
  mine: { en: "Do mine", pt: "Fazer o meu" }, // they came to see a friend's
  bar: {
    back: { en: "Back one screen", pt: "Voltar uma tela" },
    step: { en: "Screen {at} of {of}", pt: "Tela {at} de {of}" },
    mute: { en: "Turn the sound off", pt: "Desligar o som" },
    unmute: { en: "Turn the sound on", pt: "Ligar o som" },
  },
};
