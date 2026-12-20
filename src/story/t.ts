export default {
  meta: {
    title: { en: "Your 2026 on GitHub", pt: "Seu 2026 no GitHub" },
    description: {
      en: "Type your GitHub handle and play your 2026: the total, the biggest day, the latest night and which animal you are. No sign-in needed.",
      pt: "Digita seu @ do GitHub e vê seu 2026: o total, o maior dia, a hora mais tarde que tu commitou e que bicho tu é. Sem precisar de login.",
    },
  },
  door: {
    title: { en: "Your 2026\non GitHub", pt: "Seu 2026\nno GitHub" },
    text: {
      en: "One square a day, {days} so far. Type your handle to see yours.",
      pt: "Um quadradinho por dia, {days} até hoje. Digita seu @ pra ver os seus.",
    },
    label: { en: "Your GitHub handle", pt: "Seu @ do GitHub" },
    go: { en: "See my 2026", pt: "Ver meu 2026" },
    signIn: { en: "Sign in with GitHub", pt: "Fazer login com o GitHub" },
    // under the button: signing in is the only way a private repository gets in
    private: {
      en: "To count your private repos too. It only reads, and keeps nothing.",
      pt: "Pra contar os repositórios privados também. Só lê, não guarda nada.",
    },
    note: {
      en: "Not affiliated with GitHub.",
      pt: "Sem vínculo com o GitHub.",
    },
  },
  counting: {
    title: { en: "Gathering\nyour year", pt: "Juntando\nseu ano" },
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
      en: "Nobody on GitHub goes by @{handle}. Organizations don’t count.",
      pt: "Ninguém no GitHub usa @{handle}. Se for organização, não vale.",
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
    title: { en: "This is\nyour 2026", pt: "Esse é\no seu 2026" },
    // the handle has a line of its own: the longest line sets the size of them all
    theirs: { en: "2026, by\n@{handle}", pt: "O 2026 de\n@{handle}" },
    text: {
      en: "Green on {green} of {days} days.",
      pt: "Verde em {green} dos {days} dias.",
    },
    // a friend's year is told as if the visitor were the friend
    visiting: {
      en: "Green on {green} of {days} days. From here on, you’re @{handle}.",
      pt: "Verde em {green} dos {days} dias. Daqui pra frente, tu é @{handle}.",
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
      en: "You let go early. Keep holding until I say so.",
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
    one: { en: "contribution\nin 2026", pt: "contribuição\nem 2026" },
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
      pt: "Se o seu trabalho é privado, liga as contribuições privadas no seu perfil do GitHub.",
    },
  },
  go: { en: "Continue", pt: "Continuar" },
  weekday: {
    one: { en: "a {name}", pt: "uma {name}" },
    oneOfWeekend: { en: "a {name}", pt: "um {name}" },
    ask: { en: "Which day\nis yours?", pt: "Qual é\no seu dia?" },
    // and the day that got least
    some: {
      en: "{count} contributions. {worst} got by on {low}.",
      pt: "{count} contribuições. {worst} se virou com {low}.",
    },
    nothing: {
      en: "{count} contributions. {worst} got none.",
      pt: "{count} contribuições. {worst} ficou sem nenhuma.",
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
      pt: "{weekday} que valeu por {times} dias normais.",
    },
    // and where it went: somewhere private, one project, mostly one, or many
    hidden: {
      en: "On what? Only you know, it was private.",
      pt: "Em quê? Só tu sabe, era privado.",
    },
    all: { en: "All of it on {repo}.", pt: "Tudo no {repo}." },
    nearly: {
      en: "Nearly all of it on {repo}.",
      pt: "Quase tudo no {repo}.",
    },
    most: {
      en: "{repo} alone got {commits} commits.",
      pt: "Só no {repo} foram {commits} commits.",
    },
    spread: {
      en: "You committed to {repos} projects.",
      pt: "Teve commit seu em {repos} projetos.",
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
      pt: "Quantos anos\ntem seu código?",
    },
    title: {
      en: "years old and\nstill running",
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
      pt: "É a média das suas linguagens: {oldest} é de {born}, {newest} é de {last}.",
    },
    one: {
      en: "{oldest} came out in {born}.",
      pt: "{oldest} saiu em {born}.",
    },
  },
  // when not all the commits could be read
  least: { en: "at least {count}", pt: "pelo menos {count}" },
  about: { en: "About {share}", pt: "Uns {share}" },
  // nobody says "7.7 days"
  almost: { en: "almost {count}", pt: "quase {count}" },
  over: { en: "more than {count}", pt: "mais de {count}" },
  projects: {
    ask: {
      en: "{count} projects,\none winner",
      pt: "{count} projetos,\nsó um ganha",
    },
    passed: {
      en: "{commits} commits. {before} was winning until {month}.",
      pt: "{commits} commits. Até {month}, quem ganhava era {before}.",
    },
    led: {
      en: "{commits} commits, in the lead since {month}.",
      pt: "{commits} commits, na frente desde {month}.",
    },
    // every one of them in the same month
    sudden: {
      en: "{commits} commits, all in {month}.",
      pt: "{commits} commits, todos em {month}.",
    },
    overtook: {
      en: "{commits} commits, all in {month}. Until then, {before} was winning.",
      pt: "{commits} commits, todos em {month}. Até ali, quem ganhava era {before}.",
    },
  },
  night: {
    ask: { en: "How late\nwere you up?", pt: "Até que horas\ntu ficou?" },
    bed: { en: "Go to bed,\nplease", pt: "Vai dormir,\ncriatura" }, // past midnight
    evening: { en: "at night,\non {day}", pt: "da noite de\n{day}" },
    small: { en: "in the morning,\non {day}", pt: "da madrugada\nde {day}" },
    morning: { en: "in the morning,\non {day}", pt: "da manhã de\n{day}" },
    said: {
      en: "And there you were, committing “{message}” to {repo}.",
      pt: "E tu lá, commitando “{message}” no {repo}.",
    },
    where: {
      en: "And there you were, committing to {repo}.",
      pt: "E tu lá, commitando no {repo}.",
    },
  },
  word: {
    ask: { en: "You repeat\nyourself", pt: "Tu te repete,\nsabia?" },
    title: { en: "in {count}\ncommits", pt: "em {count}\ncommits" },
    often: {
      en: "in about 1 in {of}\ncommits",
      pt: "em mais ou menos\n1 de cada {of} commits",
    },
    // what there is to say about the word: facts.tsx knows which one it is
    quip: {
      any: {
        en: "Bet you never noticed.",
        pt: "Aposto que tu nem percebeu.",
      },
      name: {
        en: "Well, it’s in the project’s name.",
        pt: "Também, tá no nome do projeto.",
      },
      fix: { en: "At least you fix it.", pt: "Pelo menos tu conserta." },
      better: {
        en: "Never good enough for you, is it?",
        pt: "Pra você nunca tá bom, né?",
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
      pt: "Assinou {count} commits com você.",
    },
    often: {
      en: "Signed about 1 in {of} of your commits.",
      pt: "Assinou mais ou menos 1 de cada {of} commits seus.",
    },
    ai: {
      en: "Made sure you’d know.",
      pt: "Fez questão de botar o nome.",
    },
    person: { en: "You owe them a coffee.", pt: "Tu tá devendo um café." },
  },
  // a trading card for each project, with the animal it was
  pack: {
    ask: { en: "This pack\nis yours", pt: "Esse pacotinho\né seu" },
    title: {
      en: "{count} projects,\n{count} animals",
      pt: "{count} projetos,\n{count} bichos",
    },
    text: {
      en: "The gold one is your favorite. The commits say so.",
      pt: "A dourada é do seu xodó. Os commits te entregam.",
    },
    next: { en: "Next card", pt: "Próxima figurinha" },
    previous: { en: "Previous card", pt: "Figurinha anterior" },
    // printed on the card, for whoever sees it: nobody says "you" here
    line: {
      ghost: {
        en: "{commits} commits until {month}. Then silence.",
        pt: "{commits} commits até {month}. Depois, silêncio.",
      },
      cat: {
        en: "Gone for {count} months. Came back like nothing happened.",
        pt: "Sumiu por {count} meses e voltou na maior cara de pau.",
      },
      chick: {
        en: "Born in {month}, and already at {commits} commits.",
        pt: "Nasceu em {month} e já tem {commits} commits.",
      },
      bear: {
        en: "Slept until {month}, then woke up to {commits} commits.",
        pt: "Dormiu até {month} e acordou com {commits} commits.",
      },
      mouse: {
        en: "{commits} commits. The smallest of the bunch.",
        pt: "{commits} commits. O menorzinho da turma.",
      },
      dog: {
        en: "Got {share} of the year’s commits. Very loyal.",
        pt: "Ficou com {share} dos commits do ano. Não desgruda.",
      },
      owl: {
        en: "{share} of its commits came after midnight.",
        pt: "{share} dos commits foram depois da meia-noite.",
      },
      rooster: {
        en: "{share} of its commits came between 5 and 9 a.m.",
        pt: "{share} dos commits foram entre 5 e 9 da manhã.",
      },
      rabbit: {
        en: "{count} commits in {month} alone.",
        pt: "{count} commits só em {month}.",
      },
      rabbitOnce: {
        en: "{count} commits, all of them in {month}.",
        pt: "{count} commits, todos em {month}.",
      },
      turtle: {
        en: "Showed up in {seen} of {of} months. Never in a hurry.",
        pt: "Teve commit em {seen} dos {of} meses. Sem pressa.",
      },
      turtleAlways: {
        en: "{commits} commits, and not one month missed.",
        pt: "{commits} commits, e não faltou nenhum mês.",
      },
      bee: {
        en: "{commits} commits in {seen} months. No drama.",
        pt: "{commits} commits em {seen} meses. Sem drama.",
      },
      beeOnce: {
        en: "{commits} commits in a single month. No drama.",
        pt: "{commits} commits num mês só. Sem drama.",
      },
    },
  },
  pet: {
    ask: { en: "Which animal\nare you?", pt: "Que bicho\ntu é?" },
    // after the ones their projects are
    too: { en: "And which\nare you?", pt: "E tu,\nque bicho é?" },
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
      // only a project can be one of these
      ghost: { en: "a ghost", pt: "um fantasma" },
      chick: { en: "a chick", pt: "um pintinho" },
      bear: { en: "a bear", pt: "um urso" },
      mouse: { en: "a mouse", pt: "um ratinho" },
    },
    text: {
      owl: {
        en: "Who needs sleep? {share} of your public commits came after midnight.",
        pt: "Dormir pra quê? {share} dos seus commits públicos saíram depois da meia-noite.",
      },
      rooster: {
        en: "Commit first, coffee later. {share} of your public commits came between 5 and 9 in the morning.",
        pt: "Commit primeiro, café depois. {share} dos seus commits públicos saíram entre 5 e 9 da manhã.",
      },
      dog: {
        en: "You picked one and stayed: {share} of your commits went to {repo}.",
        pt: "Escolheu um e não largou: {share} dos seus commits foram pro {repo}.",
      },
      octopus: {
        en: "One arm on every project. None got more than {share} of your commits.",
        pt: "Um braço em cada projeto. Nenhum passou de {share} dos seus commits.",
      },
      bee: {
        en: "You showed up to work on {seen} of {of} days.",
        pt: "Bateu ponto em {seen} dos {of} dias.",
      },
      rabbit: {
        en: "You move in leaps: half of your year fit in {seen} days.",
        pt: "Vai de salto em salto: metade do seu ano coube em {seen} dias.",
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
    // a turtle with all of them. The person can say it just like this too
    everyMonth: {
      en: "Slow and steady: not one month missed.",
      pt: "Devagar e sempre: não faltou nenhum mês.",
    },
  },
  card: {
    making: { en: "Putting it\nall together", pt: "Juntando\ntudo" },
    // true of a friend's year as well
    title: { en: "And that’s\na wrap", pt: "E assim foi\n2026" },
    // what each number on the card is
    total: { en: "contributions on GitHub", pt: "contribuições no GitHub" },
    one: { en: "contribution on GitHub", pt: "contribuição no GitHub" },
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
    title: { en: "Guess your\nnumber 1", pt: "Chuta seu\nnúmero 1" },
    text: {
      en: "Which language got the most commits?",
      pt: "Em qual linguagem tu mais commitou?",
    },
    race: { en: "Is it\n{guess}?", pt: "Será que\né {guess}?" },
  },
  winner: {
    share: {
      en: "of your public commits",
      pt: "dos seus commits públicos",
    },
    right: {
      en: "You called it. {second} came second, with {share}.",
      pt: "Tu acertou. Em segundo veio {second}, com {share}.",
    },
    close: {
      en: "So close: {guess} came {place}, with {share}.",
      pt: "Quase: {guess} ficou em {place}, com {share}.",
    },
    wrong: {
      en: "Not this time: {guess} came {place}, with {share}.",
      pt: "Não foi dessa vez: {guess} ficou em {place}, com {share}.",
    },
    far: {
      en: "Not even close: {guess} came {place}, with {share}.",
      pt: "Nem perto: {guess} ficou em {place}, com {share}.",
    },
    tiny: { en: "less than 1%", pt: "menos de 1%" },
    place: {
      second: { en: "second", pt: "segundo" },
      third: { en: "third", pt: "terceiro" },
      last: { en: "last", pt: "último" },
    },
  },
  again: { en: "Try another @", pt: "Ver outro @" },
  mine: { en: "Do mine", pt: "Fazer o meu" }, // they came to see a friend's
  bar: {
    back: { en: "Back one screen", pt: "Voltar uma tela" },
    again: { en: "Play this screen again", pt: "Rodar essa tela de novo" },
    // the other language, said in it: whoever needs it reads that one
    language: { en: "PT, ver em português", pt: "EN, see it in English" },
    steps: { en: "Go to a screen", pt: "Ir pra uma tela" },
    step: { en: "{name}, {at} of {of}", pt: "{name}, {at} de {of}" },
    // under the finger, while it goes over the little squares
    name: {
      number: { en: "The total", pt: "O total" },
      biggest: { en: "Biggest day", pt: "Maior dia" },
      streak: { en: "Streak", pt: "Dias seguidos" },
      weekday: { en: "Day of the week", pt: "Dia da semana" },
      languages: { en: "Languages", pt: "Linguagens" },
      age: { en: "Age of the code", pt: "Idade do código" },
      projects: { en: "Projects", pt: "Projetos" },
      night: { en: "Latest hour", pt: "Hora mais tarde" },
      word: { en: "Word of the year", pt: "Palavra do ano" },
      feat: { en: "Feat. of the year", pt: "Feat. do ano" },
      pack: { en: "Trading cards", pt: "Figurinhas" },
      pet: { en: "Your animal", pt: "Seu bicho" },
      card: { en: "The whole year", pt: "O ano todo" },
    },
    mute: { en: "Turn the sound off", pt: "Desligar o som" },
    unmute: { en: "Turn the sound on", pt: "Ligar o som" },
  },
};
